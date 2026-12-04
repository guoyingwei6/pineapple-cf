# Pineapple CF

面向 **Cloudflare Workers + Durable Objects SQLite + Cloudflare R2（免费无服务器）** 的轻量个人同步服务，受 [pineapple-cloud](https://github.com/jaganganesh/pineapple-cloud) 启发但独立从零重写，用单 Worker + Durable Object 内置 SQLite（不占用 D1 数据库名额）+ 独立 R2 桶实现：

- **Apple 日历（`/dav/` CalDAV `VEVENT`）**：原生 macOS / iOS「日历」接入、增删改查、集合属性修改与 `getctag` / `sync-token` 增量同步（支持 RFC 5689 Extended `MKCOL` 与网页端管理新增集合）。
- **Apple 提醒事项（`/dav/` CalDAV `VTODO`）**：原生 macOS / iOS「提醒事项」清单与待办同步。
- **备忘录（Durable Objects SQLite 共享存储）**：
  - 仿 Apple Notes 风格 **PWA 网页端**（`/`），支持深浅色自适应、手机「添加到主屏幕」、文件夹分类、置顶、搜索、交互式 `- [ ]` 勾选清单、冲突保护、废纸篓与历史版本回溯（每条保留最近 20 个版本）、JSON 导出；
  - 轻量两级纯文本 **Markdown WebDAV**（`/notes/<folder>/<filename>.md`），支持 macOS 访达或普通 `.md`/`.txt` 目录客户端直接挂载；
  - **iOS 快捷指令速记 API**（`POST /api/quick`），支持 Bearer Token 鉴权写入任意文件夹。
- **通用 WebDAV（`/webdav/`，独立 Cloudflare R2 桶 `pineapple-webdav`）**：
  - 支持任意层级目录、保留原始文件名与点开头目录/文件（如 `info.json`、`.resource/`、`.sync/`）、二进制附件读写与完整常用方法（`OPTIONS`、`PROPFIND`、`MKCOL`、`GET`、`HEAD`、`PUT`、`DELETE`、`MOVE`、`COPY`）；
  - 适用于 **Joplin** 等通用 WebDAV 客户端（与网页备忘录 / `/notes/` 的 SQLite 数据完全隔离）。

> 边界说明：因 Cloudflare 免费无服务器不对外开放原始 IMAP（143/993）入站端口，本项目不包含通讯录（CardDAV）与邮箱（IMAP）服务；苹果系统自带「备忘录」App 仅支持 iCloud 或 IMAP，需改用自带的 PWA 网页端 / 快捷指令或 WebDAV 笔记客户端。

---

## 1. 本地开发与调试

```bash
npm install
cp .dev.vars.example .dev.vars
# 编辑 .dev.vars，填入本地调试账号密码与 QUICK_TOKEN
npm run dev
```

默认监听 `http://127.0.0.1:8787`。首次收到请求时，Durable Object 会自动建表并初始化默认日历、提醒事项和 `Inbox` 文件夹，无需手动迁移。

---

## 2. 部署到 Cloudflare（Workers Free + Durable Objects SQLite）

### 2.1 检查自定义域名配置

已在 [wrangler.jsonc](./wrangler.jsonc) 配置自定义域名路由：

```jsonc
"routes": [{ "pattern": "pineapple.guoyingwei.top", "custom_domain": true }]
```

如需更换成其他子域名（如 `sync.guoyingwei.top` 或 `dav.guoyingwei.top`），修改上述 `pattern` 后重新部署即可。

### 2.2 创建 R2 桶、设置线上 Secrets 并部署

```bash
wrangler r2 bucket create pineapple-webdav
wrangler secret put AUTH_USER
wrangler secret put AUTH_PASS
wrangler secret put QUICK_TOKEN
npm run deploy
```

> 建议 `AUTH_USER` 使用纯字母或数字（避免包含 `@` 等特殊字符），以规避部分 iOS 版本 CalDAV 账户登录流程的 URL 编码兼容问题。

### 2.3 Cloudflare 域名防火墙提示

如果为 Worker 绑定了自己的域名（Zone），请注意在 Cloudflare 控制台检查该子域名的 **Bot Fight Mode** 与自定义 WAF 规则：确保不会拦截 `PROPFIND`、`REPORT`、`MKCOL`、`MOVE`、`PROPPATCH` 等 WebDAV/CalDAV HTTP 方法。

> **Cloudflare `workerd` 运行时说明**：Cloudflare Workers 入口解析器目前会在进入代码前拒绝非标准方法 `MKCALENDAR` 并返回 `501`（见 `workerd` issue #6877），因此无法直接在 Apple 日历/提醒事项客户端内点「新建日历/新建清单」。日程与提醒条目的日常增删改查（`PROPFIND`、`PROPPATCH`、`REPORT`、`GET`、`PUT`、`DELETE`）均可原生同步；如需新增额外的日历或提醒清单，可在 PWA 网页端「连接与同步地址 → 日历与提醒清单管理」、`POST /api/calendars` 或 Extended `MKCOL` 中创建。

---

## 3. 设备与客户端接入方法

假设你的 Worker 访问地址为 `https://sync.example.com`：

### macOS（日历 & 提醒事项）

1. 打开「系统设置」→「互联网账户」→「添加账户」→「添加其他账户」→「**CalDAV 账户**」。
2. 账户类型选择「**手动**」：
   - 用户名：`<AUTH_USER>`
   - 密码：`<AUTH_PASS>`
   - 服务器地址：`https://sync.example.com/dav/`（也可仅填域名，已配置 `/.well-known/caldav` 重定向）
3. 登录后默认会出现两个集合：
   - **日历**（`VEVENT`，供「日历」App 使用）
   - **提醒事项**（`VTODO`，供「提醒事项」App 使用）
4. 多端自动同步频率：可在「日历 → 设置 → 账户 → 刷新日历」选择 `每 1 分钟` 或 `每 5 分钟`（`Cmd + R` 可立即刷新）。

### iOS（日历 & 提醒事项）

1. 打开「设置」→「App」→「日历」（或「提醒事项」）→「账户」→「添加账户」→「其他」→「**添加 CalDAV 账户**」。
2. 服务器填 `https://sync.example.com/dav/`，填写 `<AUTH_USER>` 与 `<AUTH_PASS>`，开启 HTTPS。
3. 多端自动同步频率：在「设置 → App → 日历 / 提醒事项 → 账户 → 获取新数据」中将该 CalDAV 账户设为「**获取**」，下方同步频率选 `每 15 分钟`（后台定时拉取最低间隔为 15 分钟；打开 App 下拉可立即刷新）。

### Joplin 与通用 WebDAV 客户端（独立 R2 存储）

- **WebDAV 地址**：`https://sync.example.com/webdav/`
- **用户名 / 密码**：与 `<AUTH_USER>` / `<AUTH_PASS>` 相同
- 支持任意嵌套目录、隐藏点文件与二进制附件，数据独立存放在 R2 桶 `pineapple-webdav`，不混入网页备忘录。

### 轻量 Markdown WebDAV（与网页备忘录共享 SQLite）

- **WebDAV 地址**：`https://sync.example.com/notes/`
- **用户名 / 密码**：与 `<AUTH_USER>` / `<AUTH_PASS>` 相同
- 默认已建好 `Inbox` 目录；仅支持两级路径（`<folder>/<filename>.md`）与纯文本 `.md`/`.txt`，不支持 Joplin。

### PWA 网页端（手机 / 桌面浏览器）

直接用 Safari / Chrome 打开 `https://sync.example.com/`，使用 `<AUTH_USER>` 与 `<AUTH_PASS>` 登录；iOS Safari 点底部「分享 → 添加到主屏幕」即可作为独立 App 使用。

### iOS 快捷指令（Shortcuts）速记

向 `https://sync.example.com/api/quick` 发送 `POST` 请求：

- 请求头：`Authorization: Bearer <QUICK_TOKEN>`（或 `X-Quick-Token: <QUICK_TOKEN>`）
- 请求体支持 JSON 或纯文本（`text/plain`）：

```bash
curl -X POST https://sync.example.com/api/quick \
  -H "Authorization: Bearer <QUICK_TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{"title":"灵感速记","content":"- [ ] 整理文献","folder":"Inbox","pinned":false}'
```
