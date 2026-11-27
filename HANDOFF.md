# IoT Club 网站部署和交接

目标是让 `iotclubtc.com` 独立运行在香港 Ubuntu 云服务器上。关掉原负责人的电脑后，网站仍可访问。技术组用自己的账号改代码，指定发布人负责上线。

## 1. 服务器和供应商

| 项目 | 采购条件 |
|---|---|
| 截图中的套餐 | 30 元/月档，标称 4 vCPU、4 GB 内存、80 GB 磁盘、25 Mbps |
| 系统 | Ubuntu 24.04 LTS，管理员可用 SSH 和 sudo |
| 公网 | 固定公网 IPv4，能开放 TCP 80、443，SSH 管理端口可用 |
| 首次购买 | 先买一个月，或先用同线路测试地址验证校园网与手机流量 |
| 配置依据 | 本地 Node 24.22.1 生产构建的最大子进程 RSS 约 1.1 GiB，4 GB 给系统、安装依赖和维护留余量。2 GB 可试跑。实际并发能力需上线前按活动人数压测 |

问卖家是否提供固定公网 IP、自主管理面板、重装系统及 SSH/sudo，确认续费价格、带宽与流量政策。线路、库存、实际 CPU 和网络表现都需在租用机器上验收。技术组保管服务器和域名账号，不向卖家发送后台密码、GitHub 凭据或真实答卷。

## 2. 把代码变成可多人协作的仓库

当前 GitHub 私有仓库 `hilarylee2007318-ai/iot-club` 的已知提交存放的是旧 ZIP。需要把本交接包里 `iot-club` **文件夹的内容**放入工作仓库根目录，让 `package.json`、`app/` 和 `deploy/` 直接可见。保留隐藏文件和现有 Git 历史。通过分支提交这一版，由负责人审核合并。旧 ZIP 可以在同一个 PR 中从当前目录移除，历史版本仍在。

| 角色 | 权限 |
|---|---|
| 社团负责人，建议两人 | GitHub 组织 Owner、云主机与域名的管理及续费权限按职责分配 |
| 多名开发者 | GitHub 私有仓库 Write，各自账号和分支，通过 PR 合并 |
| 发布负责人 | 独立 SSH 账号和自己的公钥，授权更新、重启和备份 |
| 活动运营 | 仅使用网站后台处理问卷和报名 |

可将现有仓库转入社团的 GitHub 组织，再邀请指定成员。先核对转移目标和访问权限。多人验收时，让两名开发者从各自账号各提交一个测试 PR，指定发布人审核并部署。发布时每次由一人操作生产服务器。

**当前网站后台使用一个共享管理员口令**，不同浏览器可各自登录，但没有独立管理员账号或按人审计。日常发问卷只给确需管理权限的人。有人离任时移除其 GitHub 和 SSH 权限，轮换共享管理员口令。如需每位运营者单独授权和审计，要再升级后台账户功能。

官方文档见 [GitHub 仓库转移](https://docs.github.com/en/repositories/creating-and-managing-repositories/transferring-a-repository) 和 [组织仓库权限](https://docs.github.com/en/organizations/managing-user-access-to-your-organizations-repositories/managing-repository-roles/repository-roles-for-an-organization)。

## 3. 在 Ubuntu 部署

从服务器控制台设好 SSH。用发布人员自己的账号登录，先在云平台防火墙开放 80/443，保留管理端口。应用监听 `127.0.0.1:3000`，公网入口交给 Caddy。

准备 Node.js 24 LTS，参照 [Node.js 官方下载](https://nodejs.org/en/download) 安装对应架构的 Linux 发行包到 `/opt/nodejs`（解包后应存在 `/opt/nodejs/bin/node` 和 `/opt/nodejs/bin/npm`）。按 [Caddy 官方安装说明](https://caddyserver.com/docs/install#debian-ubuntu-raspbian) 安装其系统服务。

```bash
sudo apt update
sudo apt install -y git unzip sqlite3
export PATH="/opt/nodejs/bin:$PATH"
node --version
npm --version

getent passwd iotclub >/dev/null ||
  sudo useradd --system --user-group --no-create-home --shell /usr/sbin/nologin iotclub

sudo install -d -m 0755 /opt/iotclub
sudo install -d -o "$(id -un)" -g "$(id -gn)" -m 0755 /opt/iotclub/app
sudo install -d -m 0700 /etc/iotclub
```

首次可用 SCP 上传交接 ZIP 并把解压后 `iot-club/` 内的文件复制到 `/opt/iotclub/app/`。多人协作时，完成第 2 节后把私有仓库克隆到这个空目录，服务器仅用仓库只读部署密钥拉取源码。两种方式选一个，后续发布命令按 Git 克隆方式说明。

```bash
cd /opt/iotclub/app
npm ci --include=dev
npm run build:render

# 仅首次创建生产配置
sudo install -m 0600 deploy/ubuntu/site.env.example /etc/iotclub/site.env
sudoedit /etc/iotclub/site.env

sudo install -m 0644 deploy/ubuntu/iotclub.service /etc/systemd/system/iotclub.service
sudo systemctl daemon-reload
sudo systemctl enable --now iotclub
curl -fsS http://127.0.0.1:3000/ >/dev/null
sudo journalctl -u iotclub -n 60 --no-pager
```

在 `sudoedit` 打开的文件中填至少 16 个字符的随机 `ADMIN_PASSWORD`。SQLite 由网站初始化，位置为 `/var/lib/iotclub/club.sqlite`，和源码目录分开。

### HTTPS 和 DNS 切换

建议先把 `test.iotclubtc.com` 的 DNS A 记录指向新主机公网 IPv4，并在 Caddyfile 暂用该测试子域名。Cloudflare 管理 DNS 时可为这条记录选 DNS only。浏览器用 HTTPS 测试后再切正式域名。记录旧根域名的解析值，以便回退。确认现有旧 A、AAAA 或 CNAME 不会把同一主机名继续指向旧站。测试和正式上线都要使用相应域名的有效证书。

新机器仅运行此站时，将 `deploy/ubuntu/Caddyfile` 安装到 `/etc/caddy/Caddyfile`。有其他站点时，将其中的站点块合并进已有配置。新机器上可运行 `sudo install -m 0644 deploy/ubuntu/Caddyfile /etc/caddy/Caddyfile` 安装正式配置。若仍在测试子域名阶段，先用 `sudoedit /etc/caddy/Caddyfile` 将站点块域名改成测试子域名。DNS 指向新主机后执行：

```bash
sudo caddy validate --config /etc/caddy/Caddyfile
sudo systemctl enable --now caddy
sudo systemctl reload caddy
curl -fsS https://iotclubtc.com/ >/dev/null  # 测试阶段换成测试子域名
```

用校园网和手机流量验证 HTTPS、后台登录、报名及提交。用虚拟账号和虚拟数据试跑，再启用正式报名。重启服务器后再测试一次。旧部署的 SQLite 数据不会随源码自动迁移，有现有生产记录时应先备份、迁移和核对，再切域名。

## 4. 更新、备份和恢复

发布前记下当前 `git rev-parse HEAD`，按下面做一次备份，然后安排短维护窗口。停止应用后，执行 `git pull --ff-only`、`npm ci --include=dev` 和 `npm run build:render`，都成功后执行 `sudo systemctl start iotclub`。检查首页和日志。构建失败时回到记录的已知可用提交重建，再启动。涉及数据库迁移时，回滚应用前先确认旧版本是否兼容新数据结构。

使用 SQLite 在线备份命令取得一致副本。备份含报名和答卷，只给负责数据的人访问，定期复制到受控的异机存储。

```bash
sudo install -d -m 0700 /var/backups/iotclub
backup="/var/backups/iotclub/club-$(date -u +%Y%m%dT%H%M%SZ).sqlite"
sudo sh -c 'umask 077; sqlite3 /var/lib/iotclub/club.sqlite ".backup $1"' sh "$backup"
sudo sqlite3 -readonly "$backup" 'PRAGMA quick_check;'
```

恢复前先用测试环境打开备份，核对数据。生产恢复时先停服务，将现有数据库及存在的 `-wal`、`-shm` 文件一起移到隔离目录保留。然后用 `sudo install -o iotclub -g iotclub -m 0600 <备份文件> /var/lib/iotclub/club.sqlite` 安装备份，再启动服务并验收。恢复会让数据回到备份时点，备份之后的提交需要另行处理。

参考 [SQLite 在线备份](https://sqlite.org/backup.html) 和 [Caddy 反向代理](https://caddyserver.com/docs/quick-starts/reverse-proxy)。

## 5. 交接验收

- 两名开发者各用自己的账号提交并审核一次 PR。
- 发布人用自己的 SSH 登录，能查日志、备份、部署并重启网站。
- 原负责人的电脑关机后，校园网和手机流量都能完成访问。
- 重启服务器后，后台、虚拟报名和数据仍可用。
- 把服务器管理入口、域名管理入口、仓库入口和续费日期记录在社团受控文档。密码、私钥和真实答卷单独保管。

## 成员口令迁移

部署本版本前，先在独立目录完成 `npm run build:render`，并备份生产 SQLite。由服务器管理员在停止旧服务后亲自执行下方命令，再启动新版本。旧版本仍会创建共享初始密码，因此迁移与切换期间应暂停旧服务。

```bash
sudo /opt/nodejs/bin/node scripts/render/rotate-shared-member-passwords.mjs /var/lib/iotclub/club.sqlite /root/iotclub-member-credentials.json
```

脚本只处理仍匹配旧版共享初始密码的账号，并撤销这些账号的会话。结果文件权限为 0600。逐人发送对应的初始密码，交付后移除该文件。升级后验证新成员首次登录和「我的」改密，以及活动照片与竞赛通知的展示。

## 指定内容编辑账号

新版本首次启动并完成数据库迁移后，在应用目录执行：

```bash
sudo sqlite3 -bail /var/lib/iotclub/club.sqlite < deploy/ubuntu/grant-content-editors.sql
```

输出列出授权成功的现有网站登录名。缺失的账号需在后台开通后再运行同一命令。获授权的成员用个人账号登录，从「主办方入口」进入内容编辑，只可新建、更新或发布往期活动和竞赛通知。

## 项目登记、活动报名与组队升级

已有新版正式站升级时，保留正在使用的 SQLite 和网站环境配置。新版本启动时自动创建美赛报名、候选名额及项目登记表。已有队伍和测评结果保留。尚未成队的成员需要主动点击「组队 → 美赛组队 → 报名美赛组队」，才能进入推荐池。
