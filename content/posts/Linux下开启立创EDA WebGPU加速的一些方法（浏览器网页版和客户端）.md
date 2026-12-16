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

#### Wayland 下画布全空白
- **现象**：菜单、面板、图层等 DOM 界面正常，但原理图、PCB、3D 画布只剩纯背景色（无网格），控制台无 JS 报错。浏览器网页版同机打开同一工程正常，可排除工程数据问题，属 GPU 合成问题。
- **原因**：Chromium 的 Vulkan 路径不支持原生 Wayland 表面。Wayland 会话下默认启用 `--ozone-platform=wayland`，与 `--enable-features=Vulkan` 冲突：
  > `'--ozone-platform=wayland' is not compatible with Vulkan. Consider switching to '--ozone-platform=x11' or disabling Vulkan`
  关闭 Vulkan 会导致 WebGPU 拿不到硬件适配器；保留 Vulkan 则必须走 XWayland。
- **无效做法**：
  - 直接在命令行或 `.desktop` 加 `--ozone-platform=x11`：嘉立创 CLI 校验参数白名单，会报 `UNKNOWN_FLAG: Unknown global flag: --ozone-platform=x11`。
  - 传入 `--ozone-platform-hint=x11` 或 `ELECTRON_OZONE_PLATFORM_HINT=x11`：Electron 44 下仍会选 Wayland。
- **解决方法**：用启动垫片（shim）去掉 `WAYLAND_DISPLAY` 和 `XDG_SESSION_TYPE`，让 Chromium 自动落到 XWayland，同时保留 `--enable-features=Vulkan`：

    ```bash
    #!/bin/sh
    rm -f /tmp/JLCEDAPro*.sock
    exec env -u WAYLAND_DISPLAY -u XDG_SESSION_TYPE /usr/bin/lceda-pro "$@"
    ```

    将 `.desktop` 的 `Exec` 改为调用该垫片即可。GPU 进程命令行同时出现 `--ozone-platform=x11` 和 `--enable-features=Vulkan` 即生效。

实测对照（Electron 44）：

| 组合 | 画布渲染 | WebGPU `requestAdapter()` |
|---|---|---|
| Vulkan + Wayland | 纯背景色空白 ⚠️ | — |
| Vulkan + 去 Wayland 环境（XWayland） | 正常 ✅ | 硬件适配器 ✅ |
| 不加 Vulkan | 正常 ✅ | `null` ⚠️ |

#### 启动器与 CLI 注意事项
- **启动器变化**：4.1.99 起官方包依赖版本化的 `electronXY`（当前为 `electron44`），`/usr/bin/electron` 已不存在。`/usr/bin/lceda-pro` 实际执行：

    ```bash
    exec env -u ELECTRON_FORCE_IS_PACKAGED <electronXY>/electron /usr/lib/lceda-pro/resources/app/ "$@"
    ```

    启动垫片直接委托 `/usr/bin/lceda-pro` 即可；若自行直调 electron 二进制，Chromium 开关需放在 app 路径之前，`"$@"` 放在最后。
- **CLI 参数白名单**：`UNKNOWN_FLAG` 为不认识的全局参数，`UNKNOWN_COMMAND` 为不认识的命令（旧版通过 `/usr/bin/electron` 注入 `electron-flags.conf` 会触发后者）。已确认在白名单内的参数有 `--enable-features`、`--disable-features`、`--no-sandbox`、`--gtk-version`、`--enable-logging`、`--disable-gpu`、`--user-data-dir`、`--remote-debugging-port`、`--lang`、`--force-device-scale-factor`、`--high-dpi-support`、`--proxy-server` 等；`--ozone-platform*` 不在名单内。
- **残留 socket**：异常退出后可能在 `/tmp` 残留 `JLCEDAPro*.sock`，下次启动连接重试 15 秒后报 `ENDPOINT_UNAVAILABLE` 并退出。删掉残留 socket 即可（或写在上述垫片中自动清理）。
- **与加速/空白无关的日志噪音**：
  - `SQLITE_READONLY`：每次启动都会出现，固有报错（手动 `sqlite3` 写库正常），与画布空白无关。
  - `ws://127.0.0.1:4962x/eda`（`ERR_CONNECTION_REFUSED`）、`updateLayerMgrIcon ... null (classList)`、`POST /datacollect/dataAccess/logs`（405）、`wss://pro.lceda.cn/api/ws/notify`（`ERR_CONNECTION_CLOSED`）、`ENDPOINT_UNAVAILABLE`（残留 socket 所致）。

### 浏览器网页版

- 如果客户端能加速还是优先使用客户端的，经过测试客户端性能更好一些。

### EDA PCB渲染引擎设置
嘉立创EDA的`PCB/封装`中有的`显示`里有渲染引擎的选项，需要改为**WebGPU**，不然可能仍无法加速。改完需要重启 PCB；若仍空白可临时切回 **Canvas2D**。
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

---

## 更新（2026-12-16）：客户端 4.1.128 捆绑 Electron 36 时 WebGPU 全面失效，解法是换系统 Electron 运行

### 症状

升级到客户端 4.1.128 后，PCB 渲染引擎设为 WebGPU 时一直卡在加载界面、画布纯黑（DOM 界面正常）；Canvas 2D 模式则非常卡。本文上面几节的方法（`--enable-features=Vulkan`、走 XWayland 等）全部无效。

### 定位

用 CDP 直连编辑器页面（`--remote-debugging-port` 在客户端 CLI 白名单内）执行 `navigator.gpu.requestAdapter()`，返回 `null`，控制台报 `Failed to create WebGPU Context Provider`。也就是说不是画布呈现问题，而是**客户端捆绑的 Electron 36.3.1（Chromium 136）在 Linux 上根本枚举不到 Dawn 适配器**。已实测无效的组合：只加 `Vulkan`、`Vulkan,WebGPU`、`WebGPUDeveloperFeatures`、`AllowSwiftShaderFallback`、配置 `unsafeWebgpu`、软件渲染的 SwiftShader Vulkan、原生 Wayland、`MESA_VK_WSI_PRESENT_MODE=immediate/mailbox`——adapter 始终为 null。

与之对照，同一台机器（AMD 680M）上系统 Electron 44、43 用相同参数都正常返回硬件适配器（`vendor: amd`）。4.1.99 前官方包曾委托系统 electronXY 运行时，4.1.128 改为捆绑 Electron 二进制后引入了这个问题。

### 解法：用系统较新 Electron 跑官方 app 目录

客户端的 app 本体是标准 Electron 应用结构（`/opt/lceda-pro/resources/app`，`package.json` 的 `main` 为 `app.js`），可以直接用系统 Electron 43+ 的二进制运行，不需要魔改 app 本身。启动垫片示例（Arch Linux）：

```bash
#!/bin/sh
# 不走 Arch 的 electronXX wrapper：~/.config/electron-flags.conf 注入的
# --enable-wayland-ime 会被 app.js 的 CLI 解析器以 Unknown command 拒绝并退出。
# 直调二进制，并去掉 Wayland 环境变量走 XWayland（见上文）。
ELECTRON_BIN=""
for b in $(printf '%s\n' /usr/lib/electron*/electron | sort -V); do
    [ -x "$b" ] && ELECTRON_BIN=$b
done
exec env -u WAYLAND_DISPLAY -u XDG_SESSION_TYPE -u ELECTRON_OZONE_PLATFORM_HINT \
    "$ELECTRON_BIN" /opt/lceda-pro/resources/app \
    --no-sandbox --gtk-version=3 --enable-features=Vulkan,WebGPU \
    --force-device-scale-factor=1.75 "$@"
```

注意：

- 新版 Chromium 下只给 `--enable-features=Vulkan` 时 `requestAdapter()` 仍为 null，须 `Vulkan,WebGPU` 一起给（`--enable-features` 后者覆盖前者，桌面文件和垫片不要各传一份互相覆盖）。
- `--enable-unsafe-webgpu` 不要手动写到命令行/`.desktop`：它不在客户端 CLI 白名单内，会报 `UNKNOWN_FLAG` 直接退出。需要时用客户端自己的配置项 `~/LCEDA-Pro/config.json` 里的 `unsafeWebgpu: true`（应用启动时自行追加该开关）。
- 非 Arch 发行版同理：核心是换一个较新的 Electron 二进制直跑 `resources/app`，wrapper 注入问题为 Arch 特有。
- 系统没有可用 Electron 时回退官方启动器，WebGL/Canvas 渲染不受影响。

### 验证

修复后 PCB 文档秒级打开（此前 `openDocument` 永不返回）、画布完整渲染且交互正常。排查时还确认：客户端 CLI 的完整参数白名单可在 `app.js` 中搜 `--force-device-scale-factor` 附近的数组找到，`--remote-debugging-port`、`--enable-logging`、`--use-gl` 等都在内，可用于后续排障。
