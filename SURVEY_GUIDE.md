> 此文件仅供原问卷功能参考。升级后的完整系统、身份模式和部署步骤以 README.md 为准。

# 问序 Formora · 全栈在线问卷系统

一个可实际保存数据的单页问卷应用。前端为 React 19 + TypeScript；后端为 Vinext API / Cloudflare Workers；持久化使用 Cloudflare D1（SQLite）。这是全栈项目，不是仅使用 localStorage 的演示页面。

## 已实现

- 问卷广场、关键词搜索、分类与排序、分享直达链接。
- 单选、多选、评分（2–10 分）、日期、下拉，以及额外的文字题。
- 前后端必填校验、类型/选项/日期校验、提交加载状态与成功回执。
- 服务端唯一索引防重复，前端禁止重复点击，浏览器 HttpOnly Cookie 标识。
- 管理员登录（8 小时 HttpOnly 会话），服务端授权，登录限流。
- 创建、编辑、复制、发布、关闭、删除问卷。
- 提交总数、提交明细分页、当前页答案分布、全部数据 CSV 导出。
- 已有回答的问卷锁定题目结构；编辑版本冲突保护。
- 响应式桌面/手机布局、键盘焦点样式、减少动态效果偏好支持。
- 内置 3 份可一键添加的问卷，包括美赛组队意向调查。

## 1. 环境要求

- Windows / macOS / Linux，Node.js **22.13+**（推荐 Node 24 LTS）和 npm。
- 首次安装依赖需要网络。云部署需要自己的 Cloudflare 账号及 Workers / D1 权限。
- 数据库在本地可模拟运行，无需单独安装 MySQL、Redis 或 Docker。

## 2. 本地运行（PowerShell 也可用）

解压后在包含 package.json 的目录执行：

```sh
npm ci
```

将 `.env.example` 复制为 `.dev.vars`，将 `ADMIN_PASSWORD` 替换为自己生成的长随机口令。不要使用示例文本作为正式口令。

Windows PowerShell：

```powershell
Copy-Item .env.example .dev.vars
notepad .dev.vars
```

macOS / Linux：

```sh
cp .env.example .dev.vars
```

构建、初始化本地数据库并运行：

```sh
npm run build
npm run db:init
npm run dev
```

打开终端输出的网址（通常为 http://localhost:5173）。点击右上角「管理员入口」，输入 `.dev.vars` 中的口令。首次进入管理页可点击「添加示例问卷」，或直接「创建问卷」。将问卷状态设为「发布」后，访客便可以填写。

本地数据库保存在 `.wrangler/state`；不要删除该目录，除非你确实希望清空本地数据。本地数据与云端数据互相独立。首次需要 build 是为了生成本地数据库配置，后续日常编辑直接 `npm run dev`。

## 3. 部署到自己的 Cloudflare 账号（公开使用）

以下命令在项目根目录运行。前端静态资源和后端 API 一起部署，避免跨域配置；数据持久化到 D1。

### 3.1 登录并创建数据库

```sh
npx wrangler login
npx wrangler d1 create formora-db
```

记录命令返回的 `database_id`。这是数据库 ID，不是账号 ID。

### 3.2 构建并绑定自己的数据库

```sh
npm run build
node scripts/configure-deploy.mjs YOUR_D1_DATABASE_ID
```

将 `YOUR_D1_DATABASE_ID` 替换为上一步的真实 UUID。

`configure-deploy.mjs` 会更新生成的 `dist/server/wrangler.json`，默认 Worker 名为 `formora-survey`。如账号内已存在同名应用，可手动修改该文件的 `name`。**每次重新 build 都要再次运行 configure-deploy**，否则配置会恢复为本地占位数据库。

### 3.3 初始化生产数据库

首次部署：

```sh
npx wrangler d1 execute DB --remote --config dist/server/wrangler.json --file drizzle/0000_wild_micromax.sql
```

这是创建表的迁移，仅在新的生产数据库上执行一次。不要重复执行同一迁移。后续升级应新增迁移文件，依序应用尚未执行的迁移。

### 3.4 首次部署、设置生产口令、完成上线

```sh
npx wrangler deploy --config dist/server/wrangler.json
npx wrangler secret put ADMIN_PASSWORD --config dist/server/wrangler.json
```

`secret put` 会交互式提示输入口令，请使用你自己的长随机口令；不会从 `.dev.vars` 自动复制到生产。首次 deploy 后，在设置口令前管理员接口会保持关闭。

打开 deploy 返回的 `https://...workers.dev` 地址。访客可以浏览已发布的问卷；管理员通过口令进入后台。首次上线需要管理员创建问卷或点击「添加示例问卷」。

Cloudflare Workers 的标准部署地址可公开访问；本次交付附带的 ChatGPT 托管预览则默认仅你可访问，两者访问权限独立。

### 3.5 后续更新

```sh
npm ci
npm run build
node scripts/configure-deploy.mjs YOUR_D1_DATABASE_ID
npx wrangler deploy --config dist/server/wrangler.json
```

口令已保存在云端，不需每次重新设置。任何新增数据库迁移要在部署前单独应用。

## 4. 操作指南

1. **新建**：登录后台 → 创建问卷 → 填写标题、说明、分类 → 添加题目 → 选择题型、必填、选项 → 保存草稿或直接发布。
2. **填写**：问卷广场 → 开始填写 → 完成必填题 → 提交。也可通过管理员复制的直达链接进入。
3. **关闭**：编辑问卷 → 发布状态选择「关闭」→ 保存。服务端立即拒绝新提交。
4. **修改**：未有提交时可自由调整题目；已有提交时只允许修改标题、说明、分类、状态。需要改题时用「复制为新问卷」。
5. **查看**：「数据与统计」→ 查看提交与统计。每页最多 100 条；上方题目分布统计当前页，CSV 导出全部记录。
6. **删除**：删除按钮 → 确认。会永久删除问卷与全部回答，建议先导出。
7. **更换管理员口令**：重新执行 `wrangler secret put ADMIN_PASSWORD`。旧会话最多持续 8 小时；如需立即失效，可在数据库控制台执行 `DELETE FROM sessions`。

## 5. API 约定

统一 JSON 响应，错误为 `{ "error": "说明" }`。

| 方法 | 路径 | 权限 / 作用 |
| --- | --- | --- |
| GET | /api/surveys | 公开问卷列表 |
| GET | /api/surveys/:id | 已发布问卷详情 |
| POST | /api/surveys/:id/submit | 提交 `{version, answers}` |
| GET | /api/auth | 查询管理员会话 |
| POST | /api/auth | 口令登录 `{password}` |
| DELETE | /api/auth | 退出登录 |
| GET / POST | /api/admin/surveys | 管理列表 / 新建 |
| PUT / DELETE | /api/admin/surveys/:id | 编辑 / 删除 |
| GET | /api/admin/responses?survey=:id&page=1 | 提交分页与总数 |
| POST | /api/admin/seed | 幂等添加 3 份示例 |

常见状态码：400 输入错误；401 未登录；403 来源被拒；404 不存在或未公开；409 重复提交、版本冲突或题目结构被锁定；429 登录限流；503 口令或数据库未配置。

## 6. 项目结构

```text
app/page.tsx                     单页前端及问卷编辑器
app/globals.css                  响应式视觉样式
app/lib.ts                       领域类型、种子数据、服务端校验
app/api/[[...path]]/route.ts      后端 API、权限、会话与提交逻辑
db/schema.ts                     数据库模型
drizzle/                         数据库迁移与元数据
scripts/run-tests.mjs            隔离数据库集成测试
scripts/smoke-test.mjs            HTTP 行为测试
scripts/init-local.mjs           本地数据库初始化
scripts/configure-deploy.mjs     独立部署配置
worker/                          Workers 运行入口
vite.config.ts                   构建与本地绑定配置
.openai/hosting.json             ChatGPT 托管配置
```

## 7. 验证

```sh
npm run typecheck
npm test
npm run build
```

测试使用 Miniflare 在隔离的内存数据库中运行真实后端，无需先启动服务器，不接触你的真实问卷。验证登录与权限、全部题型、必填校验、无效日期、版本冲突、并发防重复、数据落库、题目锁定、关闭问卷及清理测试数据。

## 8. 边界与维护

- **防重复是浏览器级**：清除 Cookie、无痕模式或更换设备可再次填写。此版没有实名登录，不能保证“同一个自然人一次”。需要按学号严格限填时，需接入学校身份或邮箱验证，并以已验证身份建立唯一索引。
- 「累计提交」为提交份数，不是跨问卷去重的自然人数；每份问卷的提交数按同一浏览器限制统计。
- 此版完成问卷收集与基础管理；附件中的能力画像、队友推荐、双向选择、队伍审核不包含在本次功能范围。
- 管理端采用单管理员口令，不含多角色、多管理员账号和密码找回；不要向填写者透露口令。
- 会话有效期 8 小时；数据库仅保存会话令牌摘要。启用 HTTPS 时自动使用 Secure Cookie，生产环境必须 HTTPS。
- 登录按源 IP 在 15 分钟内限制 10 次尝试。独立生产部署建议结合 Cloudflare 的站点级访问和流量规则配置容量；不要只依赖浏览器端校验。
- CSV 对公式前缀做转义，React 默认转义显示文本。答卷数据仅由已授权管理员接口返回。
- Google Fonts 仅改善字体显示，无法加载时自动退回系统字体，不影响功能。若需要完全避免外部字体请求，删除 CSS 开头的 `@import` 即可。
- 数据备份：在 Cloudflare D1 控制台导出，或执行 `npx wrangler d1 export DB --remote --config dist/server/wrangler.json --output backup.sql`。备份包含答卷，应妥善保护。
- 不承诺任何软件绝对无 bug；请在正式活动前使用实际题目做验收，并根据收集的信息提供适用的隐私说明和数据保留期限。

## 9. 常见故障

- **数据库未配置 / no such table**：检查 DB 绑定，执行本地 `npm run db:init`；生产检查真实 database_id 和首次迁移。
- **口令尚未配置**：本地检查 `.dev.vars` 并重启 dev；生产执行 `wrangler secret put ADMIN_PASSWORD`。
- **问卷不出现在广场**：确认保存状态为「发布」。草稿与已关闭问卷不会公开展示。
- **提交提示已更新**：关闭填写窗口并刷新页面，重新填写最新版。
- **部署后数据为空**：本地 D1 和生产 D1 是独立数据库；在生产后台重新创建问卷或添加示例。
- **构建提示内存不足**：关闭其他大型任务，使用 Node 24，并预留数 GB 内存。
