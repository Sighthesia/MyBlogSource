---
title: "Linux下开启立创EDA WebGPU加速的一些方法（浏览器网页版和客户端）"
date: 2026-03-15T13:00:53+08:00
draft: false
description: ""
tags: ["Linux","硬件"]
---
## 前情
最近看到了关于立创EDA开启GPU加速的B站专栏，评论区中`Chucaaa_`网友提到了Linux下开启WebGPU加速的方法，我分别在N卡(3050Ti Laptop)和AMD核显(6800H，Radeon 680M)的机器上测试了，均能正常加速。

![评论](/attachments/Screenshot_2026-03-15-13-22-39.png)

> 文中 Chromium/Electron 相关结论基于 Electron 44 / Chromium 134+ / Mesa 26.2，Firefox 相关结论基于 Firefox 160，测试时间 2026-11。版本演进较快，旧版本的行为可能不同。

## 方法

### 前提
首先需要确保已经安装了支持Vulkan的GPU驱动。如果没有安装，可以先根据不同显卡和发行版，参考不同的教程或询问AI先安装好。

需要添加一个启动参数：

- `--enable-features=Vulkan`：将 Chromium/Electron 的底层图形绘制接口从 OpenGL 切换为 Vulkan。**这是关键参数**——在默认的 ANGLE/OpenGL 路径下，WebGPU 的 `navigator.gpu.requestAdapter()` 会直接返回 `null`（API 在，但拿不到适配器），页面根本用不上 WebGPU；启用 Vulkan 后才能拿到真实的硬件适配器。

实测对照（Electron 44，AMD 680M）：

| 启动参数 | `requestAdapter()` 结果 |
|---|---|
| 无 | `null`（不可用） |
| `--enable-features=Vulkan` | `amd` 硬件适配器 ✅ |
| `--enable-unsafe-webgpu` | `google`（SwiftShader **软件渲染**）⚠️ |
| 两者都加 | `amd` 硬件适配器 ✅ |

也就是说，`--enable-unsafe-webgpu` 在新版 Chromium 里既不需要也没好处：WebGPU 早已默认启用，而这个开关的作用只是"拿不到硬件适配器时给你一个软件适配器"，反而会让人误以为加速成功，实际是 CPU 在扛。

另外注意 **`--enable-features` 多次出现时后者覆盖前者**，别在多处重复传这个参数，否则可能把 Vulkan 覆盖掉。

### 客户端
1. 先在终端中加入参数测试是否有效：

    ```bash
    lceda-pro --enable-features=Vulkan
    ```

2. 如果有效，可以复制一份立创EDA客户端的`.desktop`文件（`/usr/share/applications/lceda-pro.desktop`）到`~/.local/share/applications`目录下，并在启动参数（`Exec`）行中追加 `--enable-features=Vulkan`，如：

    ```bash
    Exec=lceda-pro %f --no-sandbox --enable-features=Vulkan
    ```

    这样通过桌面快捷方式或启动器打开EDA客户端时，就能直接开启加速。

3. 两个容易踩的启动坑：
    - 若通过 `/usr/bin/electron`（Arch 的 electron 包装脚本）启动，`electron-flags.conf` 里注入的开关会残留在 `process.argv` 中，嘉立创的 CLI 解析器会报 `UNKNOWN_COMMAND` 直接退出。绕过办法是直调真实的 electron 二进制，或者用一个启动垫片（shim）包一层。
    - 客户端异常退出后可能在 `/tmp` 留下一个死掉的 `JLCEDAPro*.sock`。下次启动时 CLI 会先去连这个 socket，重试 15 秒后报 `ENDPOINT_UNAVAILABLE` 并退出，窗口根本不出现。删掉残留的 socket 再启动即可，也可以在启动垫片里加一句自动清理。

### 浏览器网页版

- 如果客户端能加速还是优先使用客户端的，经过测试客户端性能更好一些。

### EDA PCB渲染引擎设置
嘉立创EDA的`PCB/封装`中有的`显示`里有渲染引擎的选项，需要改为**WebGPU**，不然可能仍无法加速。
![EDA设置](/attachments/Screenshot_2026-09-23-12-48-12.png)

#### Chromium系浏览器（Chrome、Edge）
如上面所说，`--enable-features=Vulkan`可以将 Chromium 的底层图形绘制接口切换为Vulkan API，所以也可以参考上面的方法，通过加入`--enable-features=Vulkan`参数来启动浏览器，开启WebGPU加速。

#### Firefox
Firefox 不需要任何命令行参数——`--enable-features=Vulkan` 是 Chromium/Electron 专用的开关，Firefox 根本不解析它。Firefox 通过自己的 WebRender/Mesa 路径选择图形后端，只需开启隐藏设置：

1. 地址栏输入 `about:config` 进入隐藏设置界面。
2. 搜索并将以下选项改为 `true`：
   - `dom.webgpu.enabled` = `true` (开启 WebGPU)
   - `gfx.webgpu.force-enabled` = `true` (强制启用，绕过默认关闭)
   - `gfx.webgpu.ignore-blocklist` = `true` (绕过 Linux 黑名单限制)
3. 重启 Firefox 即可，正常窗口下 `navigator.gpu.requestAdapter()` 就能拿到硬件适配器。

`gfx.webrender.all` = `true`（开启完整 WebRender）不是必须的，开着也不冲突，可以顺手打开。

## 后记
这篇写到最后貌似像是开启WebGPU的教程了。这个问题从我用Arch Linux到现在困扰我一年了，立创EDA确实是我较高强度使用的软件，画板的时候卡真的很影响效率。

排查下来最反直觉的一点：网上流传的 `--enable-unsafe-webgpu` 方案在旧版本 Chromium 上确实有用，但在新版本上它只会给你一个软件适配器，而真正决定"能不能用上 GPU"的是 `--enable-features=Vulkan`。
