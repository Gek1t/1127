# 物联网社网站 Render 部署

## 1. 推送源码到 GitHub

1. 解压压缩包。在里面的 `iot-club` 文件夹右键选择 **Open in Terminal**。运行 `Get-Item package.json`，能找到文件就表示目录正确。
2. 在 GitHub 建立一个名为 `iot-club` 的空白 **Private** 仓库。源码含题库答案，请保持仓库私有。不要勾选初始化 README。
3. 在项目 PowerShell 中运行下列命令，把 `YOUR-GITHUB-NAME` 换成 GitHub 用户名。仓库名如果不同，也要替换。Git 如果要求登录，按终端提示完成 GitHub 登录。

```powershell
git init -b main
git add .
git commit -m "Prepare IoT Club for Render"
git remote add origin https://github.com/YOUR-GITHUB-NAME/iot-club.git
git push -u origin main
```

## 2. 创建 Render 服务

打开 [Render Dashboard](https://dashboard.render.com/)，选择 **New → Web Service**。连接 GitHub 并选择刚推送的仓库。如果仓库没出现在列表，检查 Render 的 GitHub 授权是否包含该私有仓库。

| 配置项 | 填写内容 |
| --- | --- |
| Name | `iotclubtc`，若已被占用可换一个 |
| Branch | `main` |
| Language | `Node` |
| Root Directory | 留空，仓库根目录应直接包含 `package.json` |
| Build Command | `npm ci --include=dev && npm run build:render` |
| Start Command | `npm run start:render` |
| 环境变量 `NODE_VERSION` | `24.22.1` |
| 环境变量 `ADMIN_PASSWORD` | 自己设置的随机密码，至少 16 个字符 |

点 **Deploy Web Service**。服务启动时自动应用数据库迁移，无需手动执行 `db:init`。等状态变为 **Live**，打开面板显示的 `*.onrender.com` 地址。

## 3. 测试和持久化数据

- 可先选 **Free** 测试。用手机流量和校内网络访问，再用虚拟成员试一遍管理员开通、首次登录改密码、填写问卷和提交测评。
- 正式收集数据前，选付费 Web Service，在服务的 **Disks** 中添加持久磁盘，挂载路径设为 `/var/data`。在 **Environment** 里加 `SQLITE_PATH`，值为 `/var/data/club.sqlite`，保存并部署。
- 付费服务也需要挂载磁盘。数据库文件必须位于挂载路径下，才会跨重启和重新部署保留。免费测试产生的记录不会自动复制到新磁盘。
- 题库包含在源码中。旧环境的账号、报名、问卷和答卷需要单独备份迁移。旧站已积累数据时，在切换前先验证迁移结果。

## 4. 绑定原域名

确认 Render 地址在目标网络可访问后，进入 **Settings → Custom Domains → Add Custom Domain**，输入 `iotclubtc.com`。保留现有 DNS 记录截图，按 Render 提示更新这条域名对应的 DNS 记录，再回到 Render 点 **Verify**。等 HTTPS 可用后，再从手机和电脑访问 `https://iotclubtc.com` 并检查登录与提交。

官方说明分别见 [Web Services](https://render.com/docs/web-services)、[Persistent Disks](https://render.com/docs/disks) 和 [Custom Domains](https://render.com/docs/custom-domains)。
