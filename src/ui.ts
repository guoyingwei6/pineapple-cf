export function renderIconSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#ffd54f"/>
      <stop offset="100%" stop-color="#f59e0b"/>
    </linearGradient>
  </defs>
  <rect width="512" height="512" rx="112" fill="url(#bg)"/>
  <rect x="96" y="108" width="320" height="304" rx="34" fill="#fffdf7"/>
  <rect x="96" y="108" width="320" height="68" rx="34" fill="#f59e0b"/>
  <rect x="96" y="146" width="320" height="30" fill="#f59e0b"/>
  <path d="M148 228h216M148 286h216M148 344h148" stroke="#374151" stroke-width="22" stroke-linecap="round"/>
</svg>`;
}

export function renderManifest(): string {
  return JSON.stringify(
    {
      name: "Pineapple CF",
      short_name: "Pineapple",
      start_url: "/",
      display: "standalone",
      background_color: "#f6f5f0",
      theme_color: "#f59e0b",
      icons: [
        {
          src: "/icon.svg",
          sizes: "any",
          type: "image/svg+xml",
          purpose: "any maskable",
        },
      ],
    },
    null,
    2,
  );
}

export function renderPwaHtml(): string {
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
  <meta name="apple-mobile-web-app-capable" content="yes" />
  <meta name="apple-mobile-web-app-status-bar-style" content="default" />
  <meta name="apple-mobile-web-app-title" content="Pineapple" />
  <meta name="theme-color" content="#f59e0b" />
  <title>Pineapple CF · 备忘录与同步</title>
  <link rel="manifest" href="/manifest.webmanifest" />
  <link rel="icon" href="/icon.svg" type="image/svg+xml" />
  <link rel="apple-touch-icon" href="/icon.svg" />
  <style>
    :root {
      --bg: #f6f5f1;
      --panel: #ffffff;
      --sidebar: #efede6;
      --border: #e3dfd4;
      --text: #1f2328;
      --muted: #6b7280;
      --accent: #d97706;
      --accent-soft: #fef3c7;
      --danger: #dc2626;
      --danger-soft: #fee2e2;
      --radius: 10px;
    }
    * { box-sizing: border-box; }
    html, body {
      margin: 0; height: 100%; background: var(--bg); color: var(--text);
      font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", "Helvetica Neue", sans-serif;
      -webkit-font-smoothing: antialiased;
    }
    button, input, select, textarea { font: inherit; color: inherit; }
    button {
      cursor: pointer; border: 1px solid var(--border); background: var(--panel);
      border-radius: 8px; padding: 6px 10px; transition: background 0.15s;
    }
    button:hover { background: #f3f1eb; }
    button.primary { background: var(--accent); color: #fff; border-color: var(--accent); }
    button.primary:hover { filter: brightness(0.95); }
    button.danger { color: var(--danger); border-color: #fecaca; background: #fff5f5; }
    button.ghost { border-color: transparent; background: transparent; }
    .hidden { display: none !important; }

    /* Login */
    #login-screen {
      min-height: 100%; display: flex; align-items: center; justify-content: center; padding: 20px;
    }
    .login-card {
      width: 100%; max-width: 360px; background: var(--panel); border: 1px solid var(--border);
      border-radius: 16px; padding: 28px; box-shadow: 0 12px 32px rgba(0,0,0,0.06);
    }
    .login-card h1 { margin: 0 0 6px; font-size: 20px; }
    .login-card p { margin: 0 0 18px; color: var(--muted); font-size: 13px; }
    .field { margin-bottom: 12px; }
    .field label { display: block; font-size: 12px; color: var(--muted); margin-bottom: 4px; }
    .field input {
      width: 100%; padding: 9px 11px; border: 1px solid var(--border); border-radius: 8px; background: #fafaf8;
    }
    .err-msg { color: var(--danger); font-size: 13px; min-height: 18px; margin-bottom: 10px; }

    /* App Layout */
    #app {
      display: grid;
      grid-template-columns: 220px 290px 1fr;
      height: 100vh;
      overflow: hidden;
    }
    .sidebar {
      background: var(--sidebar); border-right: 1px solid var(--border);
      display: flex; flex-direction: column; padding: 12px; gap: 10px; overflow-y: auto;
    }
    .brand { display: flex; align-items: center; justify-content: space-between; font-weight: 700; font-size: 15px; padding: 4px; }
    .nav-group { display: flex; flex-direction: column; gap: 4px; }
    .nav-item {
      display: flex; align-items: center; justify-content: space-between;
      padding: 7px 10px; border-radius: 8px; border: none; background: transparent; text-align: left; width: 100%;
    }
    .nav-item:hover { background: rgba(0,0,0,0.04); }
    .nav-item.active { background: var(--accent-soft); color: #92400e; font-weight: 600; }
    .nav-count { font-size: 12px; color: var(--muted); }
    .sidebar-actions { margin-top: auto; display: flex; flex-direction: column; gap: 6px; padding-top: 10px; border-top: 1px solid var(--border); }

    .note-list-pane {
      background: #fbfaf7; border-right: 1px solid var(--border);
      display: flex; flex-direction: column; overflow: hidden;
    }
    .list-header { padding: 10px; border-bottom: 1px solid var(--border); display: flex; gap: 6px; align-items: center; }
    .list-header input {
      flex: 1; padding: 7px 10px; border: 1px solid var(--border); border-radius: 8px; background: var(--panel); font-size: 13px;
    }
    .note-list { flex: 1; overflow-y: auto; padding: 8px; display: flex; flex-direction: column; gap: 6px; }
    .note-card {
      padding: 10px 12px; border-radius: var(--radius); border: 1px solid transparent;
      background: var(--panel); cursor: pointer; text-align: left;
    }
    .note-card:hover { border-color: var(--border); }
    .note-card.active { background: var(--accent-soft); border-color: #fcd34d; }
    .note-card-title { font-weight: 600; font-size: 14px; margin-bottom: 4px; display: flex; justify-content: space-between; gap: 6px; }
    .note-card-meta { font-size: 12px; color: var(--muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

    .editor-pane {
      background: var(--panel); display: flex; flex-direction: column; overflow: hidden; position: relative;
    }
    .editor-toolbar {
      padding: 10px 14px; border-bottom: 1px solid var(--border);
      display: flex; flex-wrap: wrap; align-items: center; gap: 8px;
    }
    .editor-toolbar select {
      border: 1px solid var(--border); border-radius: 8px; padding: 5px 8px; background: var(--panel); font-size: 13px;
    }
    .status-pill { font-size: 12px; color: var(--muted); margin-left: auto; }
    .conflict-banner {
      background: var(--danger-soft); color: #991b1b; padding: 10px 14px; font-size: 13px;
      display: flex; align-items: center; justify-content: space-between; gap: 10px; border-bottom: 1px solid #fecaca;
    }
    .title-input {
      border: none; outline: none; font-size: 21px; font-weight: 700; padding: 14px 20px 6px; width: 100%; background: transparent;
    }
    .editor-body { flex: 1; overflow: hidden; display: flex; }
    #note-content {
      width: 100%; height: 100%; border: none; outline: none; resize: none; padding: 8px 20px 24px;
      font-family: ui-monospace, "SF Mono", Menlo, Consolas, monospace; font-size: 14px; line-height: 1.65;
    }
    #note-preview {
      width: 100%; height: 100%; overflow-y: auto; padding: 8px 22px 28px; line-height: 1.7; font-size: 15px;
    }
    #note-preview h1, #note-preview h2, #note-preview h3 { margin: 14px 0 8px; }
    #note-preview blockquote { margin: 8px 0; padding: 4px 12px; border-left: 3px solid var(--accent); color: var(--muted); background: #faf8f2; }
    #note-preview pre { background: #f3f4f6; padding: 12px; border-radius: 8px; overflow-x: auto; font-size: 13px; }
    #note-preview code { background: #f3f4f6; padding: 2px 5px; border-radius: 4px; font-size: 0.9em; }
    #note-preview pre code { background: transparent; padding: 0; }
    #note-preview label.todo { display: flex; align-items: flex-start; gap: 8px; margin: 4px 0; cursor: pointer; }
    #note-preview label.todo input { margin-top: 4px; width: 16px; height: 16px; accent-color: var(--accent); }
    #note-preview label.todo.done span { text-decoration: line-through; color: var(--muted); }
    .empty-state { flex: 1; display: flex; align-items: center; justify-content: center; color: var(--muted); font-size: 14px; }

    /* Drawer & Modal */
    .drawer {
      position: absolute; top: 49px; right: 0; bottom: 0; width: 320px; max-width: 100%;
      background: #fcfbf8; border-left: 1px solid var(--border); box-shadow: -8px 0 24px rgba(0,0,0,0.08);
      display: flex; flex-direction: column; z-index: 20;
    }
    .drawer-header { padding: 12px 14px; border-bottom: 1px solid var(--border); display: flex; justify-content: space-between; align-items: center; font-weight: 600; }
    .drawer-body { flex: 1; overflow-y: auto; padding: 10px; display: flex; flex-direction: column; gap: 8px; }
    .rev-item { padding: 10px; border: 1px solid var(--border); border-radius: 8px; background: var(--panel); font-size: 12px; }
    .rev-item pre { white-space: pre-wrap; margin: 6px 0; color: var(--muted); font-family: inherit; max-height: 70px; overflow: hidden; }

    .modal-backdrop {
      position: fixed; inset: 0; background: rgba(0,0,0,0.35); display: flex; align-items: center; justify-content: center; padding: 16px; z-index: 50;
    }
    .modal-card {
      width: 100%; max-width: 560px; max-height: 85vh; overflow-y: auto; background: var(--panel);
      border-radius: 14px; padding: 20px; border: 1px solid var(--border);
    }
    .modal-card h2 { margin-top: 0; font-size: 18px; }
    .code-box {
      background: #f3f4f6; padding: 10px 12px; border-radius: 8px; font-family: ui-monospace, monospace;
      font-size: 12px; overflow-x: auto; white-space: pre-wrap; word-break: break-all;
    }
    .mobile-only { display: none; }

    @media (max-width: 820px) {
      #app { grid-template-columns: 1fr; }
      .sidebar, .note-list-pane, .editor-pane { display: none; height: 100vh; }
      body[data-view="folders"] .sidebar { display: flex; }
      body[data-view="list"] .note-list-pane { display: flex; }
      body[data-view="editor"] .editor-pane { display: flex; }
      .mobile-only { display: inline-block; }
    }
  </style>
</head>
<body data-view="list">
  <section id="login-screen" class="hidden">
    <form id="login-form" class="login-card">
      <h1>Pineapple CF</h1>
      <p>输入与 CalDAV / WebDAV 相同的账号密码登录</p>
      <div class="field">
        <label for="auth-user">用户名</label>
        <input id="auth-user" autocomplete="username" required />
      </div>
      <div class="field">
        <label for="auth-pass">密码</label>
        <input id="auth-pass" type="password" autocomplete="current-password" required />
      </div>
      <div id="login-error" class="err-msg"></div>
      <button type="submit" class="primary" style="width:100%">登录</button>
    </form>
  </section>

  <main id="app" class="hidden">
    <aside class="sidebar">
      <div class="brand">
        <span>🍍 Pineapple CF</span>
        <button class="mobile-only ghost" onclick="setMobileView('list')">列表</button>
      </div>
      <div class="nav-group" id="folder-list"></div>
      <div class="nav-group">
        <button class="nav-item" id="btn-trash" onclick="selectTrash()">
          <span>🗑️ 废纸篓</span>
        </button>
      </div>
      <div class="sidebar-actions">
        <button onclick="createFolder()">+ 新建文件夹</button>
        <button onclick="openGuideModal()">📱 连接与同步地址</button>
        <button onclick="exportAllNotes()">⬇️ 导出全部 JSON</button>
        <button class="danger" onclick="logout()">退出登录</button>
      </div>
    </aside>

    <section class="note-list-pane">
      <div class="list-header">
        <button class="mobile-only" onclick="setMobileView('folders')">目录</button>
        <input id="search-input" type="search" placeholder="搜索标题或正文…" oninput="onSearchInput()" />
        <button class="primary" onclick="createNewNote()">+</button>
      </div>
      <div id="note-list" class="note-list"></div>
    </section>

    <section class="editor-pane">
      <div class="editor-toolbar">
        <button class="mobile-only" onclick="setMobileView('list')">← 返回</button>
        <select id="folder-select" onchange="onFolderChange()"></select>
        <button id="btn-pin" onclick="togglePin()">📌 置顶</button>
        <button id="btn-mode" onclick="toggleMode()">预览</button>
        <button id="btn-revisions" onclick="toggleRevisions()">历史版本</button>
        <button id="btn-restore" class="primary hidden" onclick="restoreCurrentNote()">恢复</button>
        <button id="btn-delete" class="danger" onclick="deleteCurrentNote()">删除</button>
        <span id="save-status" class="status-pill">已同步</span>
      </div>

      <div id="conflict-banner" class="conflict-banner hidden">
        <span>检测到云端版本较新，保存未覆盖。</span>
        <div style="display:flex;gap:6px">
          <button onclick="reloadFromServer()">拉取云端</button>
          <button class="danger" onclick="forceOverwrite()">强制覆盖</button>
        </div>
      </div>

      <div id="empty-editor" class="empty-state">选择或新建一条备忘录</div>

      <div id="editor-container" class="hidden" style="display:flex;flex-direction:column;flex:1;overflow:hidden;">
        <input id="note-title" class="title-input" placeholder="标题" oninput="scheduleSave()" />
        <div class="editor-body">
          <textarea id="note-content" placeholder="支持 Markdown 与 - [ ] 待办清单…" oninput="scheduleSave()"></textarea>
          <div id="note-preview" class="hidden"></div>
        </div>
      </div>

      <div id="revisions-drawer" class="drawer hidden">
        <div class="drawer-header">
          <span>历史版本（最多保留 20 条）</span>
          <button class="ghost" onclick="toggleRevisions(false)">✕</button>
        </div>
        <div id="revisions-list" class="drawer-body"></div>
      </div>
    </section>
  </main>

  <div id="guide-modal" class="modal-backdrop hidden" onclick="if(event.target===this) closeGuideModal()">
    <div class="modal-card">
      <h2>Apple 设备与桌面端接入地址</h2>
      <p><strong>1. Apple 日历与提醒事项（CalDAV）：</strong></p>
      <div class="code-box" id="guide-caldav"></div>
      <p style="font-size:12px;color:var(--muted)">macOS：系统设置 → 互联网账户 → 添加其他账户 → CalDAV 账户（手动）。<br/>iOS：设置 → App → 日历/提醒事项 → 账户 → 添加账户 → 其他 → 添加 CalDAV 账户。</p>
      <p><strong>2. WebDAV 笔记目录（Obsidian / Joplin / 访达）：</strong></p>
      <div class="code-box" id="guide-webdav"></div>
      <p><strong>3. iOS 快捷指令速记（POST /api/quick）：</strong></p>
      <div class="code-box" id="guide-quick"></div>
      <hr style="border:none;border-top:1px solid var(--border);margin:16px 0" />
      <p><strong>4. 日历与提醒清单管理：</strong></p>
      <div id="cal-list" style="display:flex;flex-direction:column;gap:6px;margin-bottom:10px"></div>
      <div style="display:flex;gap:6px;flex-wrap:wrap">
        <input id="new-cal-name" placeholder="新日历或清单名称" style="flex:1;min-width:140px;padding:6px 8px;border:1px solid var(--border);border-radius:8px" />
        <select id="new-cal-type" style="padding:6px 8px;border:1px solid var(--border);border-radius:8px;background:var(--panel)">
          <option value="VEVENT">日历 (VEVENT)</option>
          <option value="VTODO">提醒清单 (VTODO)</option>
        </select>
        <button class="primary" onclick="createCalendar()">新增</button>
      </div>
      <div style="text-align:right;margin-top:14px">
        <button onclick="closeGuideModal()">关闭</button>
      </div>
    </div>
  </div>

  <script>
    const AUTH_KEY = "pineapple_cf_basic";
    let authHeader = localStorage.getItem(AUTH_KEY) || "";
    let folders = [];
    let notes = [];
    let currentFolder = "Inbox";
    let isTrash = false;
    let searchQuery = "";
    let activeNote = null;
    let previewMode = false;
    let saveTimer = null;
    let searchTimer = null;

    function setMobileView(v) {
      document.body.setAttribute("data-view", v);
    }

    function escapeHtml(s) {
      return String(s)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
    }

    function encodeBasic(user, pass) {
      const bytes = new TextEncoder().encode(user + ":" + pass);
      let bin = "";
      for (const b of bytes) bin += String.fromCharCode(b);
      return "Basic " + btoa(bin);
    }

    async function apiFetch(path, opts = {}) {
      const headers = new Headers(opts.headers || {});
      if (authHeader) headers.set("Authorization", authHeader);
      if (opts.body && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
      const res = await fetch(path, { ...opts, headers });
      if (res.status === 401) {
        authHeader = "";
        localStorage.removeItem(AUTH_KEY);
        showLogin();
        throw new Error("未登录或账号密码错误");
      }
      return res;
    }

    function showLogin() {
      document.getElementById("login-screen").classList.remove("hidden");
      document.getElementById("app").classList.add("hidden");
    }

    function showApp() {
      document.getElementById("login-screen").classList.add("hidden");
      document.getElementById("app").classList.remove("hidden");
    }

    document.getElementById("login-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const errEl = document.getElementById("login-error");
      errEl.textContent = "";
      const user = document.getElementById("auth-user").value.trim();
      const pass = document.getElementById("auth-pass").value;
      const candidate = encodeBasic(user, pass);
      try {
        const res = await fetch("/api/folders", { headers: { Authorization: candidate } });
        if (!res.ok) {
          errEl.textContent = "用户名或密码错误";
          return;
        }
        authHeader = candidate;
        localStorage.setItem(AUTH_KEY, authHeader);
        showApp();
        await refreshAll();
      } catch (err) {
        errEl.textContent = err.message || "网络错误";
      }
    });

    function logout() {
      authHeader = "";
      localStorage.removeItem(AUTH_KEY);
      activeNote = null;
      notes = [];
      showLogin();
    }

    async function refreshAll() {
      await loadFolders();
      await loadNotes();
    }

    async function loadFolders() {
      const res = await apiFetch("/api/folders");
      const data = await res.json();
      folders = data.folders || [];
      renderFolders();
      renderFolderSelect();
    }

    function renderFolders() {
      const el = document.getElementById("folder-list");
      el.innerHTML = folders.map((f) => {
        const active = !isTrash && currentFolder === f.name ? "active" : "";
        const delBtn = f.name !== "Inbox"
          ? '<span title="删除文件夹" style="opacity:0.55;padding:0 4px" data-del-folder="' + escapeHtml(f.name) + '" onclick="event.stopPropagation();deleteFolder(this.dataset.delFolder)">×</span>'
          : "";
        return '<button class="nav-item ' + active + '" data-folder="' + escapeHtml(f.name) + '" onclick="selectFolder(this.dataset.folder)">' +
          '<span>📁 ' + escapeHtml(f.name) + '</span>' +
          '<span class="nav-count">' + (f.count || 0) + delBtn + '</span></button>';
      }).join("");
      document.getElementById("btn-trash").classList.toggle("active", isTrash);
    }

    function renderFolderSelect() {
      const sel = document.getElementById("folder-select");
      sel.innerHTML = folders.map((f) => '<option value="' + escapeHtml(f.name) + '">' + escapeHtml(f.name) + '</option>').join("");
      if (activeNote) sel.value = activeNote.folder;
    }

    async function selectFolder(name) {
      isTrash = false;
      currentFolder = name;
      renderFolders();
      await loadNotes();
      setMobileView("list");
    }

    async function selectTrash() {
      isTrash = true;
      renderFolders();
      await loadNotes();
      setMobileView("list");
    }

    async function createFolder() {
      const name = prompt("新文件夹名称（不能包含斜杠）：");
      if (!name || !name.trim()) return;
      const res = await apiFetch("/api/folders", { method: "POST", body: JSON.stringify({ name: name.trim() }) });
      if (res.ok) {
        currentFolder = name.trim();
        isTrash = false;
        await refreshAll();
      }
    }

    async function deleteFolder(name) {
      if (!confirm("删除文件夹「" + name + "」？其中笔记将移入 Inbox。")) return;
      const res = await apiFetch("/api/folders/" + encodeURIComponent(name), { method: "DELETE" });
      if (res.ok) {
        if (currentFolder === name) currentFolder = "Inbox";
        await refreshAll();
      }
    }

    function onSearchInput() {
      clearTimeout(searchTimer);
      searchTimer = setTimeout(() => {
        searchQuery = document.getElementById("search-input").value.trim();
        loadNotes();
      }, 220);
    }

    async function loadNotes() {
      const qs = new URLSearchParams();
      if (isTrash) qs.set("trash", "1");
      else if (currentFolder) qs.set("folder", currentFolder);
      if (searchQuery) qs.set("q", searchQuery);
      const res = await apiFetch("/api/notes?" + qs.toString());
      const data = await res.json();
      notes = data.notes || [];
      renderNotes();
      if (activeNote) {
        const refreshed = notes.find((n) => n.id === activeNote.id);
        if (!refreshed) {
          activeNote = null;
          renderEditor();
        }
      }
    }

    function renderNotes() {
      const el = document.getElementById("note-list");
      if (!notes.length) {
        el.innerHTML = '<div class="empty-state" style="padding:30px 10px">暂无备忘录</div>';
        return;
      }
      el.innerHTML = notes.map((n) => {
        const active = activeNote && activeNote.id === n.id ? "active" : "";
        const pin = n.pinned ? "📌 " : "";
        const dateStr = new Date(n.updated_at * 1000).toLocaleString("zh-CN", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" });
        const snippet = (n.content || "").replace(/\\s+/g, " ").slice(0, 60);
        return '<button class="note-card ' + active + '" data-id="' + escapeHtml(n.id) + '" onclick="openNote(this.dataset.id)">' +
          '<div class="note-card-title"><span>' + pin + escapeHtml(n.title || "无标题") + '</span></div>' +
          '<div class="note-card-meta">' + escapeHtml(dateStr) + " · " + escapeHtml(snippet || "空白") + '</div>' +
        '</button>';
      }).join("");
    }

    async function openNote(id) {
      const res = await apiFetch("/api/notes/" + encodeURIComponent(id));
      if (!res.ok) return;
      const data = await res.json();
      activeNote = data.note;
      renderNotes();
      renderEditor();
      setMobileView("editor");
      if (!document.getElementById("revisions-drawer").classList.contains("hidden")) {
        renderRevisions(data.revisions || []);
      }
    }

    function renderEditor() {
      const empty = document.getElementById("empty-editor");
      const box = document.getElementById("editor-container");
      document.getElementById("conflict-banner").classList.add("hidden");
      if (!activeNote) {
        empty.classList.remove("hidden");
        box.classList.add("hidden");
        return;
      }
      empty.classList.add("hidden");
      box.classList.remove("hidden");
      document.getElementById("note-title").value = activeNote.title || "";
      document.getElementById("note-content").value = activeNote.content || "";
      document.getElementById("folder-select").value = activeNote.folder;
      document.getElementById("btn-pin").textContent = activeNote.pinned ? "取消置顶" : "📌 置顶";
      document.getElementById("btn-restore").classList.toggle("hidden", !activeNote.deleted_at);
      document.getElementById("btn-delete").textContent = activeNote.deleted_at ? "彻底删除" : "删除";
      document.getElementById("note-title").disabled = Boolean(activeNote.deleted_at);
      document.getElementById("note-content").disabled = Boolean(activeNote.deleted_at);
      document.getElementById("save-status").textContent = activeNote.deleted_at ? "废纸篓只读" : "已同步";
      applyPreviewState();
    }

    function applyPreviewState() {
      const textarea = document.getElementById("note-content");
      const preview = document.getElementById("note-preview");
      const btn = document.getElementById("btn-mode");
      if (previewMode && activeNote) {
        textarea.classList.add("hidden");
        preview.classList.remove("hidden");
        preview.innerHTML = renderMarkdown(textarea.value);
        btn.textContent = "编辑";
      } else {
        textarea.classList.remove("hidden");
        preview.classList.add("hidden");
        btn.textContent = "预览";
      }
    }

    function toggleMode() {
      previewMode = !previewMode;
      applyPreviewState();
    }

    function renderInline(escaped) {
      let s = escaped;
      s = s.replace(/\`([^\`]+)\`/g, "<code>$1</code>");
      s = s.replace(/\\*\\*([^*]+)\\*\\*/g, "<strong>$1</strong>");
      s = s.replace(/\\*([^*]+)\\*/g, "<em>$1</em>");
      s = s.replace(/\\[([^\\]]+)\\]\\((https?:\\/\\/[^)\\s]+)\\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
      return s;
    }

    function renderMarkdown(raw) {
      const lines = (raw || "").split(/\\r?\\n/);
      const out = [];
      let inCode = false;
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        if (line.trim().startsWith("\`\`\`")) {
          out.push(inCode ? "</code></pre>" : "<pre><code>");
          inCode = !inCode;
          continue;
        }
        if (inCode) {
          out.push(escapeHtml(line) + "\\n");
          continue;
        }
        const todo = line.match(/^\\s*[-*]\\s+\\[([ xX])\\]\\s+(.*)$/);
        if (todo) {
          const checked = todo[1].toLowerCase() === "x";
          out.push(
            '<label class="todo ' + (checked ? "done" : "") + '">' +
              '<input type="checkbox" data-line="' + i + '" ' + (checked ? "checked" : "") + ' onchange="toggleTodoLine(' + i + ', this.checked)" />' +
              '<span>' + renderInline(escapeHtml(todo[2])) + '</span></label>',
          );
          continue;
        }
        const esc = escapeHtml(line);
        if (esc.startsWith("### ")) out.push("<h3>" + renderInline(esc.slice(4)) + "</h3>");
        else if (esc.startsWith("## ")) out.push("<h2>" + renderInline(esc.slice(3)) + "</h2>");
        else if (esc.startsWith("# ")) out.push("<h1>" + renderInline(esc.slice(2)) + "</h1>");
        else if (esc.startsWith("&gt; ")) out.push("<blockquote>" + renderInline(esc.slice(5)) + "</blockquote>");
        else if (/^[-*]\\s+/.test(esc)) out.push("<div>• " + renderInline(esc.replace(/^[-*]\\s+/, "")) + "</div>");
        else if (!esc.trim()) out.push('<div style="height:8px"></div>');
        else out.push("<div>" + renderInline(esc) + "</div>");
      }
      if (inCode) out.push("</code></pre>");
      return out.join("");
    }

    function toggleTodoLine(lineIdx, checked) {
      if (!activeNote || activeNote.deleted_at) return;
      const textarea = document.getElementById("note-content");
      const lines = textarea.value.split(/\\r?\\n/);
      if (!lines[lineIdx]) return;
      lines[lineIdx] = lines[lineIdx].replace(/^(\\s*[-*]\\s+\\[)[ xX](\\]\\s+)/, "$1" + (checked ? "x" : " ") + "$2");
      textarea.value = lines.join("\\n");
      applyPreviewState();
      saveCurrentNote();
    }

    async function createNewNote() {
      const folder = isTrash ? "Inbox" : currentFolder;
      const res = await apiFetch("/api/notes", {
        method: "POST",
        body: JSON.stringify({ title: "新备忘录", content: "", folder }),
      });
      if (!res.ok) return;
      const data = await res.json();
      isTrash = false;
      currentFolder = folder;
      activeNote = data.note;
      previewMode = false;
      await refreshAll();
      renderEditor();
      setMobileView("editor");
      document.getElementById("note-title").focus();
    }

    function scheduleSave() {
      if (!activeNote || activeNote.deleted_at) return;
      document.getElementById("save-status").textContent = "编辑中…";
      clearTimeout(saveTimer);
      saveTimer = setTimeout(() => saveCurrentNote(), 700);
    }

    async function saveCurrentNote(force = false) {
      if (!activeNote || activeNote.deleted_at) return;
      document.getElementById("save-status").textContent = "保存中…";
      const payload = {
        title: document.getElementById("note-title").value,
        content: document.getElementById("note-content").value,
        folder: document.getElementById("folder-select").value,
        expectedEtag: activeNote.etag,
        force,
      };
      const res = await apiFetch("/api/notes/" + encodeURIComponent(activeNote.id), {
        method: "PUT",
        body: JSON.stringify(payload),
      });
      if (res.status === 409) {
        const data = await res.json();
        activeNote._serverNote = data.note;
        document.getElementById("conflict-banner").classList.remove("hidden");
        document.getElementById("save-status").textContent = "版本冲突";
        return;
      }
      if (!res.ok) {
        document.getElementById("save-status").textContent = "保存失败";
        return;
      }
      const data = await res.json();
      activeNote = data.note;
      document.getElementById("conflict-banner").classList.add("hidden");
      document.getElementById("save-status").textContent = "已保存";
      await refreshAll();
    }

    function reloadFromServer() {
      if (activeNote && activeNote._serverNote) {
        activeNote = activeNote._serverNote;
        renderEditor();
      } else if (activeNote) {
        openNote(activeNote.id);
      }
    }

    function forceOverwrite() {
      saveCurrentNote(true);
    }

    async function onFolderChange() {
      if (!activeNote || activeNote.deleted_at) return;
      await saveCurrentNote();
      currentFolder = activeNote.folder;
      await refreshAll();
    }

    async function togglePin() {
      if (!activeNote || activeNote.deleted_at) return;
      const res = await apiFetch("/api/notes/" + encodeURIComponent(activeNote.id), {
        method: "PUT",
        body: JSON.stringify({ pinned: !activeNote.pinned, expectedEtag: activeNote.etag }),
      });
      if (res.ok) {
        const data = await res.json();
        activeNote = data.note;
        renderEditor();
        await loadNotes();
      }
    }

    async function deleteCurrentNote() {
      if (!activeNote) return;
      const permanent = Boolean(activeNote.deleted_at);
      if (permanent && !confirm("彻底删除后无法找回，确定继续？")) return;
      const res = await apiFetch(
        "/api/notes/" + encodeURIComponent(activeNote.id) + (permanent ? "?permanent=1" : ""),
        { method: "DELETE" },
      );
      if (res.ok) {
        activeNote = null;
        renderEditor();
        await refreshAll();
        setMobileView("list");
      }
    }

    async function restoreCurrentNote() {
      if (!activeNote) return;
      const res = await apiFetch("/api/notes/" + encodeURIComponent(activeNote.id) + "/restore", { method: "POST" });
      if (res.ok) {
        activeNote = null;
        renderEditor();
        await refreshAll();
      }
    }

    async function toggleRevisions(forceState) {
      const drawer = document.getElementById("revisions-drawer");
      const open = typeof forceState === "boolean" ? forceState : drawer.classList.contains("hidden");
      drawer.classList.toggle("hidden", !open);
      if (open && activeNote) {
        const res = await apiFetch("/api/notes/" + encodeURIComponent(activeNote.id));
        if (res.ok) {
          const data = await res.json();
          renderRevisions(data.revisions || []);
        }
      }
    }

    function renderRevisions(revs) {
      const el = document.getElementById("revisions-list");
      if (!revs.length) {
        el.innerHTML = '<div class="empty-state">暂无历史快照</div>';
        return;
      }
      el.innerHTML = revs.map((r) => {
        const dt = new Date(r.saved_at * 1000).toLocaleString("zh-CN");
        return '<div class="rev-item">' +
          '<div><strong>' + escapeHtml(r.title) + '</strong></div>' +
          '<div style="color:var(--muted)">' + escapeHtml(dt) + '</div>' +
          '<pre>' + escapeHtml(r.preview || "") + '</pre>' +
          '<button data-rev-id="' + escapeHtml(r.id) + '" onclick="restoreRevision(this.dataset.revId)">恢复此版本</button>' +
        '</div>';
      }).join("");
    }

    async function restoreRevision(revId) {
      if (!activeNote || !confirm("用该历史快照覆盖当前内容？当前内容会先存为一条新快照。")) return;
      const res = await apiFetch(
        "/api/notes/" + encodeURIComponent(activeNote.id) + "/restore-revision/" + encodeURIComponent(revId),
        { method: "POST" },
      );
      if (res.ok) {
        const data = await res.json();
        activeNote = data.note;
        renderEditor();
        await toggleRevisions(true);
        await loadNotes();
      }
    }

    async function exportAllNotes() {
      const res = await apiFetch("/api/export");
      if (!res.ok) return;
      const blob = await res.blob();
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "pineapple-notes-export.json";
      a.click();
      URL.revokeObjectURL(a.href);
    }

    function openGuideModal() {
      const origin = location.origin;
      document.getElementById("guide-caldav").textContent = origin + "/dav/";
      document.getElementById("guide-webdav").textContent = origin + "/notes/";
      document.getElementById("guide-quick").textContent =
        "curl -X POST " + origin + "/api/quick \\\\\\n" +
        '  -H "Authorization: Bearer <QUICK_TOKEN>" \\\\\\n' +
        '  -H "Content-Type: application/json" \\\\\\n' +
        '  -d \\'{"title":"速记","content":"内容","folder":"Inbox"}\\'';
      document.getElementById("guide-modal").classList.remove("hidden");
      loadCalendars();
    }

    async function loadCalendars() {
      const res = await apiFetch("/api/calendars");
      if (!res.ok) return;
      const data = await res.json();
      const el = document.getElementById("cal-list");
      el.innerHTML = (data.calendars || []).map((c) => {
        const label = c.components && c.components.includes("VTODO") ? "提醒清单" : "日历";
        const isDefault = c.slug === "calendar" || c.slug === "reminders";
        const del = isDefault
          ? '<span style="font-size:12px;color:var(--muted)">默认</span>'
          : '<button class="danger" style="padding:3px 8px;font-size:12px" data-cal-slug="' + escapeHtml(c.slug) + '" onclick="deleteCalendar(this.dataset.calSlug)">删除</button>';
        return '<div style="display:flex;align-items:center;justify-content:space-between;padding:6px 10px;border:1px solid var(--border);border-radius:8px;font-size:13px">' +
          '<span>' + escapeHtml(c.display_name) + ' <span style="color:var(--muted)">(' + label + ' · ' + escapeHtml(c.slug) + ')</span></span>' +
          del + '</div>';
      }).join("");
    }

    async function createCalendar() {
      const nameInput = document.getElementById("new-cal-name");
      const typeInput = document.getElementById("new-cal-type");
      const displayName = nameInput.value.trim();
      if (!displayName) return;
      const res = await apiFetch("/api/calendars", {
        method: "POST",
        body: JSON.stringify({ displayName, type: typeInput.value }),
      });
      if (res.ok) {
        nameInput.value = "";
        await loadCalendars();
      }
    }

    async function deleteCalendar(slug) {
      if (!confirm("确定删除集合「" + slug + "」及其全部日程/提醒事项？")) return;
      const res = await apiFetch("/api/calendars/" + encodeURIComponent(slug), { method: "DELETE" });
      if (res.ok) await loadCalendars();
    }

    function closeGuideModal() {
      document.getElementById("guide-modal").classList.add("hidden");
    }

    (async function init() {
      if (!authHeader) {
        showLogin();
        return;
      }
      try {
        await refreshAll();
        showApp();
      } catch {
        showLogin();
      }
    })();
  </script>
</body>
</html>`;
}
