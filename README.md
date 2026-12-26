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

## 架构与数据流程图

### 整体系统架构

```mermaid
flowchart TB
  subgraph CLIENTS["多端接入层 · Clients"]
    direction LR
    C_APPLE["Apple 日历 & 提醒事项<br/>iPhone · iPad · Mac (CalDAV)"]
    C_PWA["仿 Apple Notes PWA<br/>Safari / Chrome / 主屏幕"]
    C_SHORT["iOS 快捷指令<br/>Shortcuts 速记"]
    C_MD["纯文本 Markdown 客户端<br/>macOS 访达 / WebDAV"]
    C_JOPLIN["Joplin 多端客户端<br/>macOS · iOS · Android"]
  end

  subgraph CICD["自动化交付 · GitHub → Cloudflare"]
    direction LR
    GH["GitHub main<br/>git push"] --> CFB["Workers Builds<br/>tsc --noEmit + wrangler deploy"]
  end

  subgraph EDGE["Cloudflare 边缘网关 · Worker pineapple-cf (src/index.ts)"]
    DNS["HTTPS 自定义域名入口<br/>/.well-known/caldav → 301 /dav/"]
    AUTH_PUB["公开静态资源<br/>GET / · /icon.svg · /manifest"]
    AUTH_API["无弹窗 Basic 鉴权<br/>/api/* (401 不下发质询头)"]
    AUTH_TOK["Token 鉴权<br/>POST /api/quick (Bearer / Header)"]
    AUTH_DAV["标准 Basic 质询鉴权<br/>/dav/* · /notes/* · /webdav/*"]
    DNS --> AUTH_PUB
    DNS --> AUTH_API
    DNS --> AUTH_TOK
    DNS --> AUTH_DAV
  end

  subgraph ENGINES["双引擎业务与物理隔离存储层"]
    direction LR
    subgraph DO_BOX["Durable Objects SQLite · PineappleVault (env.VAULT)"]
      ENG_CAL["CalDAV 引擎 · src/caldav.ts<br/>VEVENT / VTODO · getctag · sync-token"]
      ENG_NOTE["Notes API & 轻量 WebDAV<br/>src/notes-api.ts · src/webdav.ts"]
      DB_SQL[("SQLite 持久化表<br/>cal_* · notes · folders · revisions(20)")]
      ENG_CAL --> DB_SQL
      ENG_NOTE --> DB_SQL
    end

    subgraph R2_BOX["Cloudflare R2 · pineapple-webdav (env.WEBDAV_BUCKET)"]
      ENG_R2["通用 R2 WebDAV · src/r2-webdav.ts<br/>边缘直连 · 流式读写 · 分页列举"]
      DB_R2[("R2 隔离桶 (APAC)<br/>任意目录 · .resource/ · info.json · 二进制")]
      ENG_R2 --> DB_R2
    end
  end

  C_APPLE -->|CalDAV| DNS
  C_PWA -->|HTML & REST| DNS
  C_SHORT -->|JSON / Text| DNS
  C_MD -->|Markdown WebDAV| DNS
  C_JOPLIN -->|Generic WebDAV| DNS
  CFB -.->|推送即部署| DNS

  AUTH_API -->|Notes / Folders| ENG_NOTE
  AUTH_API -.->|/api/calendars| ENG_CAL
  AUTH_TOK -->|速记写入| ENG_NOTE
  AUTH_DAV -->|/dav/*| ENG_CAL
  AUTH_DAV -->|/notes/*| ENG_NOTE
  AUTH_DAV -->|/webdav/* 直连 R2| ENG_R2

  classDef client fill:#0f172a,stroke:#38bdf8,stroke-width:2px,color:#f8fafc
  classDef gateway fill:#172554,stroke:#60a5fa,stroke-width:2px,color:#f8fafc
  classDef auth fill:#1e1b4b,stroke:#a78bfa,stroke-width:2px,color:#f8fafc
  classDef doEngine fill:#064e3b,stroke:#34d399,stroke-width:2px,color:#f8fafc
  classDef r2Engine fill:#431407,stroke:#fb923c,stroke-width:2px,color:#f8fafc
  classDef dbNode fill:#18181b,stroke:#facc15,stroke-width:2px,color:#fef08a
  classDef cicd fill:#3b0764,stroke:#e879f9,stroke-width:2px,color:#f8fafc

  class C_APPLE,C_PWA,C_SHORT,C_MD,C_JOPLIN client
  class DNS gateway
  class AUTH_PUB,AUTH_API,AUTH_TOK,AUTH_DAV auth
  class ENG_CAL,ENG_NOTE doEngine
  class ENG_R2 r2Engine
  class DB_SQL,DB_R2 dbNode
  class GH,CFB cicd

  style CLIENTS fill:none,stroke:#38bdf8,stroke-width:1.5px,stroke-dasharray:6 4
  style CICD fill:none,stroke:#e879f9,stroke-width:1.5px,stroke-dasharray:6 4
  style EDGE fill:none,stroke:#60a5fa,stroke-width:1.5px,stroke-dasharray:6 4
  style ENGINES fill:none,stroke:#94a3b8,stroke-width:1.5px,stroke-dasharray:6 4
  style DO_BOX fill:none,stroke:#34d399,stroke-width:1.5px
  style R2_BOX fill:none,stroke:#fb923c,stroke-width:1.5px
```

### 核心请求与同步流程

```mermaid
sequenceDiagram
  autonumber
  participant CAL as Apple 日历 / 提醒事项
  participant PWA as 网页 PWA (Apple Notes)
  participant JOP as Joplin 多端
  participant EDGE as Cloudflare Worker (src/index.ts)
  participant DO as DO SQLite (PineappleVault)
  participant R2 as R2 (pineapple-webdav)

  rect rgba(56, 189, 248, 0.08)
    Note over CAL,DO: 1. 多设备 CalDAV 自动同步（Mac 1-5 分钟 / iOS 15 分钟轮询）
    CAL->>EDGE: PUT /dav/calendars/user/.../event.ics (Basic Auth)
    EDGE->>DO: 写入 VEVENT / VTODO 并递增 ctag 与 sync-token
    DO-->>CAL: 201 Created + ETag
    CAL->>EDGE: PROPFIND / REPORT sync-collection
    EDGE->>DO: 按 sync-token 查询增量变更
    DO-->>CAL: 207 Multi-Status（仅返回新增/修改/删除项）
  end

  rect rgba(167, 139, 250, 0.08)
    Note over PWA,DO: 2. 网页端 PWA 无原生弹窗登录与 ETag 冲突保护
    PWA->>EDGE: GET / (读取 HTML / icon.svg / manifest)
    EDGE-->>PWA: 200 OK（渲染 Apple Notes 界面与登录页）
    PWA->>EDGE: GET /api/folders (若未登录或凭据失效)
    EDGE-->>PWA: 401 JSON（不返回 WWW-Authenticate，不弹系统框）
    PWA->>EDGE: PUT /api/notes/id (携带 expectedEtag)
    EDGE->>DO: 校验 ETag 后更新笔记并保留历史快照（最多 20 版）
    DO-->>PWA: 200 OK（若远端已变更则返回 409 冲突提示）
  end

  rect rgba(251, 146, 60, 0.08)
    Note over JOP,R2: 3. Joplin 通用 WebDAV 直连 R2（与 SQLite 完全隔离）
    JOP->>EDGE: GET /webdav/info.json (Basic Auth)
    EDGE->>R2: env.WEBDAV_BUCKET.get("info.json")
    R2-->>JOP: 404 Not Found（首次）或 200 OK
    JOP->>EDGE: MKCOL .resource/ + PUT 二进制附件与 .md 对象
    EDGE->>R2: 边缘流式直写（支持任意目录与点文件）
    R2-->>JOP: 201 Created + ETag
  end
```

### 端点与存储隔离速查表

| 路径前缀 | 鉴权方式 | 底层存储 | 适用场景与边界 |
| :--- | :--- | :--- | :--- |
| `/`、`/icon.svg`、`/manifest.webmanifest` | 公开静态（前端内置登录态） | Worker 输出 + `/api/*` | 仿 Apple Notes PWA 网页端，桌面三栏 / 手机端独立 App |
| `/api/*`（含 `/api/calendars`） | HTTP Basic（`401` 无质询头） | Durable Objects SQLite | 网页端备忘录、文件夹、历史版本与 CalDAV 集合管理，不弹浏览器原生框 |
| `POST /api/quick` | Bearer / `X-Quick-Token` | Durable Objects SQLite | iOS 快捷指令速记入口，支持写入任意一级文件夹 |
| `/dav/*`（`/.well-known/caldav` 301） | HTTP Basic（带质询头） | Durable Objects SQLite | iOS / macOS 原生「日历 (`VEVENT`)」与「提醒事项 (`VTODO`)」多端同步 |
| `/notes/*` | HTTP Basic（带质询头） | Durable Objects SQLite | 两级纯文本 `.md`/`.txt` 目录挂载，与网页端备忘录互通 |
| `/webdav/*` | HTTP Basic（带质询头） | Cloudflare R2 (`pineapple-webdav`) | Joplin 等通用 WebDAV 客户端（任意层级、点文件、二进制附件），与 SQLite 隔离 |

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

在 [wrangler.jsonc](./wrangler.jsonc) 中将 `routes.pattern` 改为你自己的自定义子域名（如 `sync.example.com` 或 `dav.example.com`）：

```jsonc
"routes": [{ "pattern": "sync.example.com", "custom_domain": true }]
```

修改 `routes.pattern` 后重新部署即可生效。

### 2.2 创建 R2 桶、设置线上 Secrets 并部署

```bash
wrangler r2 bucket create pineapple-webdav
wrangler secret put AUTH_USER
wrangler secret put AUTH_PASS
wrangler secret put QUICK_TOKEN
npm run deploy
```

> 建议 `AUTH_USER` 使用纯字母或数字（避免包含 `@` 等特殊字符），以规避部分 iOS 版本 CalDAV 账户登录流程的 URL 编码兼容问题。

> **推荐：GitHub `main` → Cloudflare Workers Builds 自动部署**：在 Cloudflare Dashboard 绑定该仓库后，推送至 `main` 分支会自动执行 `npm run typecheck` 和 `npx wrangler deploy`，无需在本地手动运行 `wrangler deploy`（R2 桶与 Secrets 仍需提前配置一次）。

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

---

## 许可证

本项目采用 [MIT License](./LICENSE) 许可。
