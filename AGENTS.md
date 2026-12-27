# MyBlogSource
Hugo + Blowfish，发布流程见 .github/workflows/gh-pages.yaml。推送 main 会对外发布；本地验证使用独立输出目录。
static/moepcb 只放 MoePCB 的静态构建产物，不在此修改生成文件。更新用 scripts/sync-moepcb.sh，勿复制固件、原始工程或发布压缩包。配置器与博客同源，子路径不隔离设备授权。

/moepcb/ 入口由 Hugo 模板 layouts/_default/moepcb.html 生成，勿同步独立版 index.html。构建后运行 python3 scripts/check-moepcb.py 输出目录；本地 127.0.0.1:1313 提供该输出时，用 node scripts/test-moepcb.mjs 验证主题和离线交互。
