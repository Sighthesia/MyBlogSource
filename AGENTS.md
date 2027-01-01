# MyBlogSource

Hugo + Blowfish。推送 main 会由 .github/workflows/gh-pages.yaml 公开发布到 Sighthesia/sighthesia.github.io。本地验证用独立输出目录，避免混入旧资源。

## 在线工具 · MoePCB DAPLink（/moepcb/）

- 改灯效、交互或设备协议：源码在 ../Hardware-Misc/MoePCB_DAPLink/web，先读该目录 AGENTS.md 和 README.md。预览从同一工作树的固件编译，不要只复制 web 目录。博客只维护页面外壳与发布，不在 static/moepcb 手改生成文件。
- 更新：在博客根目录运行 scripts/sync-moepcb.sh（可传实际 web 路径）。它会构建并替换整个 static/moepcb。不要同步独立版 index.html、固件、原始工程或发布压缩包。入口由 layouts/_default/moepcb.html 生成，保留末尾斜杠、相对路径、Shadow DOM 主题和 /moepcb/ 离线缓存范围。更换不兼容的 WASM 接口时同时更新资源路径，防止旧缓存和新脚本混用。
- 与博客同源，子路径不隔离设备授权。此页不引入第三方脚本，连接须用户主动选择。Firefox 等无设备接口时仍须能使用模拟；浏览器测试不等于实板验收。
- 验收：Hugo 构建后运行 python3 scripts/check-moepcb.py 输出目录；在 127.0.0.1:1313 提供该目录时运行 node scripts/test-moepcb.mjs（可传 web 路径，CHROMIUM 可指定浏览器）。检查主题、离线、退出预览、窄屏和固定视口。发布后核对线上 /moepcb/ 入口所引 JS、CSS 及预览资源与本次构建一致。
