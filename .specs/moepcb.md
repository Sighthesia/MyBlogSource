# MoePCB 博客工具

2027-01-01：已获授权通过 main 发布 /moepcb/，替代旧的仅本地预览约定。维护入口见 AGENTS.md。当前为四标签配置器，预览资源在 slots/；不随博客分发固件。发布前通过 Hugo 静态资源比对和 Chromium 主题、离线、退出预览及七档宽度测试，实板另验。

2027-01-01 更新：加入 USB 脚本与事件编辑（能力位 6）和「多板与伙伴 → 无线串口与 DAP」（能力位 7）。仅专用双板固件支持后者。实板流程见源码工程 docs/WIRELESS_HANDOFF.md。网页发布不代表硬件通过验收。

2027-01-01 换角：上位机支持 USB OTA 单板换角色、双板互换和保留配对切本地。公开站点不含 roles 目录；从可信 USB-OTA 包解压并选择包含 manifest.json 的 firmware/build 文件夹。旧版先按实际 PCB 逐板升级对应 *_app_wireless_*.bin，不要使用 factory 或旧的零地址独立版。私有随包构建 build:roles 不用于博客同步。
