# MyBlogSource
Hugo + Blowfish，发布流程见 .github/workflows/gh-pages.yaml。推送 main 会对外发布；本地验证使用独立输出目录。
static/moepcb 只放 MoePCB 的静态构建产物，不在此修改生成文件。更新用 scripts/sync-moepcb.sh，勿复制固件、原始工程或发布压缩包。配置器与博客同源，子路径不隔离设备授权。
