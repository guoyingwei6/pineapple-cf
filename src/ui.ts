export function renderIconSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <defs>
    <linearGradient id="noteTop" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#FFD646"/>
      <stop offset="100%" stop-color="#EFA900"/>
    </linearGradient>
    <linearGradient id="bgPlate" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#FFFFFF"/>
      <stop offset="100%" stop-color="#F7F7FA"/>
    </linearGradient>
  </defs>
  <rect width="512" height="512" rx="112" fill="url(#bgPlate)"/>
  <rect x="0.5" y="0.5" width="511" height="511" rx="111.5" fill="none" stroke="#E5E5EA"/>
  <path d="M0 112C0 50.144 50.144 0 112 0h288c61.856 0 112 50.144 112 112v28H0v-28z" fill="url(#noteTop)"/>
  <path d="M24 156h464" stroke="#D1D1D6" stroke-width="4" stroke-dasharray="10 10" stroke-linecap="round"/>
  <path d="M56 232h400M56 308h400M56 384h296" stroke="#D1D1D6" stroke-width="10" stroke-linecap="round"/>
</svg>`;
}

export function renderManifest(): string {
  return JSON.stringify(
    {
      name: "备忘录 · Pineapple",
      short_name: "备忘录",
      start_url: "/",
      display: "standalone",
      background_color: "#F2F2F7",
      theme_color: "#F2F2F7",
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
  <meta name="apple-mobile-web-app-title" content="备忘录" />
  <meta name="theme-color" media="(prefers-color-scheme: light)" content="#F2F2F7" />
  <meta name="theme-color" media="(prefers-color-scheme: dark)" content="#1C1C1E" />
  <title>备忘录 · Pineapple</title>
  <link rel="manifest" href="/manifest.webmanifest" />
  <link rel="icon" href="/icon.svg" type="image/svg+xml" />
  <link rel="apple-touch-icon" href="/icon.svg" />
  <style>
    :root {
      --font-sans: -apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", "Helvetica Neue", sans-serif;
      --font-mono: ui-monospace, "SF Mono", Menlo, Consolas, monospace;
      --fs-sm: 13px;
      --fs-base: 15px;
      --fs-lg: 18px;
      --bg: #F2F2F7;
      --sidebar-bg: #F2F2F7;
      --list-bg: #FFFFFF;
      --editor-bg: #FFFFFF;
      --card-bg: #FFFFFF;
      --input-bg: rgba(118, 118, 128, 0.12);
      --text: #1D1D1F;
      --muted: #636366;
      --accent: #9E6F00;
      --accent-icon: #C98F00;
      --accent-solid: #C48A00;
      --accent-on-solid: #FFFFFF;
      --selection: #FCE89C;
      --selection-text: #1D1D1F;
      --sep: rgba(60, 60, 67, 0.14);
      --hover: rgba(118, 118, 128, 0.09);
      --danger: #D92D20;
      --danger-soft: rgba(217, 45, 32, 0.10);
      --glass-sidebar: rgba(242, 242, 247, 0.85);
      --glass-surface: rgba(255, 255, 255, 0.86);
      --seg-bg: rgba(118, 118, 128, 0.12);
      --seg-active: #FFFFFF;
      --shadow-modal: 0 24px 60px rgba(0, 0, 0, 0.18);
      --ease: cubic-bezier(0.22, 1, 0.36, 1);
    }

    @media (prefers-color-scheme: dark) {
      :root {
        --bg: #000000;
        --sidebar-bg: #1C1C1E;
        --list-bg: #1E1E1E;
        --editor-bg: #1E1E1E;
        --card-bg: #1C1C1E;
        --input-bg: rgba(118, 118, 128, 0.24);
        --text: #F5F5F7;
        --muted: #A1A1A6;
        --accent: #FFD60A;
        --accent-icon: #FFD60A;
        --accent-solid: #FFD60A;
        --accent-on-solid: #1D1D1F;
        --selection: #4B3E13;
        --selection-text: #FFFFFF;
        --sep: rgba(255, 255, 255, 0.13);
        --hover: rgba(255, 255, 255, 0.08);
        --danger: #FF453A;
        --danger-soft: rgba(255, 69, 58, 0.16);
        --glass-sidebar: rgba(28, 28, 30, 0.84);
        --glass-surface: rgba(30, 30, 30, 0.86);
        --seg-bg: rgba(118, 118, 128, 0.28);
        --seg-active: #3A3A3C;
        --shadow-modal: 0 24px 60px rgba(0, 0, 0, 0.55);
      }
    }

    * { box-sizing: border-box; }
    html, body {
      margin: 0;
      height: 100%;
      background: var(--bg);
      color: var(--text);
      font-family: var(--font-sans);
      font-size: var(--fs-base);
      line-height: 1.5;
      -webkit-font-smoothing: antialiased;
      -moz-osx-font-smoothing: grayscale;
    }

    button, input, select, textarea {
      font: inherit;
      color: inherit;
    }

    button {
      cursor: pointer;
      border: none;
      background: transparent;
      padding: 0;
      transition: background-color 160ms var(--ease), color 160ms var(--ease), opacity 160ms var(--ease), transform 140ms var(--ease);
    }
    button:active:not(:disabled) { transform: scale(0.97); }
    button:disabled { opacity: 0.4; cursor: not-allowed; }
    button:focus-visible, input:focus-visible, select:focus-visible, textarea:focus-visible {
      outline: 2px solid var(--accent-icon);
      outline-offset: 2px;
    }

    .hidden { display: none !important; }
    .num { font-variant-numeric: tabular-nums; }
    svg.ic {
      width: 18px;
      height: 18px;
      flex-shrink: 0;
      display: block;
    }
    svg.ic-sm { width: 16px; height: 16px; }

    .icon-btn {
      width: 32px;
      height: 32px;
      border-radius: 8px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      color: var(--muted);
    }
    .icon-btn:hover:not(:disabled) {
      background: var(--hover);
      color: var(--text);
    }
    .icon-btn.accent { color: var(--accent-icon); }
    .icon-btn.accent:hover:not(:disabled) { background: var(--hover); color: var(--accent); }
    .icon-btn.is-active {
      color: var(--accent);
      background: rgba(201, 143, 0, 0.14);
    }
    .icon-btn.danger:hover:not(:disabled) {
      background: var(--danger-soft);
      color: var(--danger);
    }

    .pill-btn {
      padding: 6px 14px;
      border-radius: 9px;
      font-size: var(--fs-sm);
      font-weight: 600;
      background: var(--hover);
      color: var(--text);
    }
    .pill-btn:hover { opacity: 0.9; }
    .pill-btn.primary {
      background: var(--accent-solid);
      color: var(--accent-on-solid);
    }
    .pill-btn.danger {
      background: var(--danger-soft);
      color: var(--danger);
    }

    /* Login */
    #login-screen {
      min-height: 100dvh;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: max(20px, env(safe-area-inset-top)) 20px max(24px, env(safe-area-inset-bottom));
      background: var(--bg);
    }
    .login-card {
      width: 100%;
      max-width: 360px;
      background: var(--card-bg);
      border-radius: 20px;
      padding: 30px 26px 26px;
      box-shadow: 0 18px 46px rgba(0, 0, 0, 0.08);
    }
    .login-head {
      display: flex;
      flex-direction: column;
      align-items: center;
      text-align: center;
      margin-bottom: 22px;
    }
    .login-logo {
      width: 56px;
      height: 56px;
      border-radius: 14px;
      margin-bottom: 12px;
      box-shadow: 0 6px 18px rgba(0, 0, 0, 0.08);
    }
    .login-head h1 {
      margin: 0 0 6px;
      font-size: 24px;
      font-weight: 700;
      letter-spacing: -0.02em;
    }
    .login-head p {
      margin: 0;
      color: var(--muted);
      font-size: var(--fs-sm);
    }
    .login-group {
      border-radius: 12px;
      background: var(--input-bg);
      overflow: hidden;
      margin-bottom: 10px;
    }
    .login-field {
      display: flex;
      align-items: center;
      padding: 0 14px;
      border-bottom: 1px solid var(--sep);
    }
    .login-field:last-child { border-bottom: none; }
    .login-field label {
      width: 60px;
      flex-shrink: 0;
      font-size: var(--fs-sm);
      color: var(--muted);
    }
    .login-field input {
      flex: 1;
      border: none;
      background: transparent;
      padding: 12px 4px;
      font-size: 16px;
      outline: none;
    }
    .err-msg {
      color: var(--danger);
      font-size: var(--fs-sm);
      min-height: 20px;
      margin-bottom: 10px;
      text-align: center;
    }
    .login-submit {
      width: 100%;
      padding: 12px 16px;
      border-radius: 12px;
      font-size: var(--fs-base);
      font-weight: 600;
      background: var(--accent-solid);
      color: var(--accent-on-solid);
    }

    /* Desktop Three-Column Layout */
    #app {
      display: grid;
      grid-template-columns: 232px 304px 1fr;
      height: 100dvh;
      overflow: hidden;
      background: var(--editor-bg);
    }

    /* Column 1: Sidebar */
    .sidebar {
      background: var(--sidebar-bg);
      border-right: 1px solid var(--sep);
      display: flex;
      flex-direction: column;
      min-width: 0;
      height: 100%;
      overflow: hidden;
    }
    .sidebar-header {
      padding: 14px 14px 10px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      flex-shrink: 0;
    }
    .brand-mark {
      display: flex;
      align-items: center;
      gap: 9px;
      min-width: 0;
    }
    .brand-icon {
      width: 24px;
      height: 24px;
      border-radius: 6px;
      flex-shrink: 0;
    }
    .brand-title {
      font-size: var(--fs-lg);
      font-weight: 700;
      letter-spacing: -0.02em;
      white-space: nowrap;
    }
    .sidebar-scroll {
      flex: 1;
      overflow-y: auto;
      padding: 4px 10px 12px;
    }
    .sidebar-section-label {
      font-size: var(--fs-sm);
      font-weight: 600;
      color: var(--muted);
      padding: 10px 10px 4px;
    }
    .nav-group {
      display: flex;
      flex-direction: column;
      gap: 2px;
    }
    .nav-item {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      width: 100%;
      padding: 8px 10px;
      border-radius: 8px;
      font-size: var(--fs-base);
      text-align: left;
      color: var(--text);
    }
    .nav-item:hover { background: var(--hover); }
    .nav-item.active {
      background: var(--selection);
      color: var(--selection-text);
      font-weight: 600;
    }
    .nav-item-left {
      display: flex;
      align-items: center;
      gap: 9px;
      min-width: 0;
      flex: 1;
    }
    .nav-item-left svg { color: var(--accent-icon); }
    .nav-item.trash-row .nav-item-left svg { color: var(--muted); }
    .nav-item.active .nav-item-left svg { color: var(--selection-text); }
    .nav-name {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .nav-right {
      display: flex;
      align-items: center;
      gap: 6px;
      flex-shrink: 0;
    }
    .nav-count {
      font-size: var(--fs-sm);
      color: var(--muted);
      font-variant-numeric: tabular-nums;
    }
    .nav-item.active .nav-count {
      color: var(--selection-text);
      opacity: 0.78;
    }
    .nav-del {
      opacity: 0;
      width: 20px;
      height: 20px;
      border-radius: 5px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      font-size: 14px;
      color: var(--muted);
    }
    .nav-item:hover .nav-del,
    .nav-item.active .nav-del { opacity: 0.75; }
    .nav-del:hover {
      opacity: 1 !important;
      background: var(--danger-soft);
      color: var(--danger);
    }
    .chevron-mobile { display: none; color: var(--muted); opacity: 0.6; }
    .sidebar-divider {
      height: 1px;
      background: var(--sep);
      margin: 10px;
    }
    .sidebar-footer {
      padding: 10px 12px;
      border-top: 1px solid var(--sep);
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      flex-shrink: 0;
    }
    .text-action {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 6px 8px;
      border-radius: 8px;
      font-size: var(--fs-sm);
      font-weight: 500;
      color: var(--accent);
    }
    .text-action:hover { background: var(--hover); }
    .footer-icons {
      display: flex;
      align-items: center;
      gap: 2px;
    }

    /* Column 2: Note List */
    .note-list-pane {
      background: var(--list-bg);
      border-right: 1px solid var(--sep);
      display: flex;
      flex-direction: column;
      min-width: 0;
      height: 100%;
      overflow: hidden;
    }
    .list-top {
      padding: 12px 14px 10px;
      border-bottom: 1px solid var(--sep);
      display: flex;
      flex-direction: column;
      gap: 10px;
      flex-shrink: 0;
      background: var(--list-bg);
    }
    .list-title-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }
    .list-heading {
      margin: 0;
      font-size: var(--fs-lg);
      font-weight: 700;
      letter-spacing: -0.02em;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .search-wrap {
      position: relative;
      display: flex;
      align-items: center;
    }
    .search-icon {
      position: absolute;
      left: 10px;
      color: var(--muted);
      pointer-events: none;
    }
    #search-input {
      width: 100%;
      border: none;
      border-radius: 10px;
      background: var(--input-bg);
      padding: 7px 12px 7px 32px;
      font-size: var(--fs-sm);
      outline: none;
    }
    .note-list {
      flex: 1;
      overflow-y: auto;
      padding: 6px 10px 14px;
    }
    .note-group-title {
      font-size: var(--fs-sm);
      font-weight: 600;
      color: var(--muted);
      padding: 12px 10px 6px;
    }
    .note-group-box {
      display: flex;
      flex-direction: column;
    }
    .note-card {
      position: relative;
      width: 100%;
      padding: 10px 14px;
      border-radius: 10px;
      text-align: left;
      background: transparent;
    }
    .note-card + .note-card::before {
      content: "";
      position: absolute;
      top: 0;
      left: 14px;
      right: 14px;
      height: 1px;
      background: var(--sep);
    }
    .note-card:hover { background: var(--hover); }
    .note-card.active {
      background: var(--selection);
      color: var(--selection-text);
    }
    .note-card.active::before,
    .note-card.active + .note-card::before { opacity: 0; }
    .note-card-title {
      font-size: var(--fs-base);
      font-weight: 600;
      line-height: 1.35;
      margin-bottom: 3px;
      display: flex;
      align-items: center;
      gap: 6px;
    }
    .note-card-title-text {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      flex: 1;
    }
    .pin-mark {
      color: var(--accent-icon);
      flex-shrink: 0;
    }
    .note-card.active .pin-mark { color: var(--selection-text); }
    .note-card-meta {
      font-size: var(--fs-sm);
      color: var(--muted);
      display: flex;
      align-items: center;
      gap: 6px;
      white-space: nowrap;
      overflow: hidden;
    }
    .note-card.active .note-card-meta {
      color: var(--selection-text);
      opacity: 0.78;
    }
    .note-date { flex-shrink: 0; font-variant-numeric: tabular-nums; }
    .note-snippet {
      overflow: hidden;
      text-overflow: ellipsis;
      flex: 1;
    }
    .list-footer {
      padding: 9px 14px;
      border-top: 1px solid var(--sep);
      text-align: center;
      font-size: var(--fs-sm);
      color: var(--muted);
      font-variant-numeric: tabular-nums;
      flex-shrink: 0;
      display: flex;
      align-items: center;
      justify-content: center;
    }

    /* Column 3: Editor */
    .editor-pane {
      background: var(--editor-bg);
      display: flex;
      flex-direction: column;
      min-width: 0;
      height: 100%;
      position: relative;
      overflow: hidden;
    }
    .editor-toolbar {
      min-height: 50px;
      padding: 8px 18px;
      border-bottom: 1px solid var(--sep);
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      flex-shrink: 0;
      background: var(--glass-surface);
      backdrop-filter: saturate(180%) blur(18px);
    }
    .toolbar-main, .toolbar-main-right, .toolbar-tools {
      display: flex;
      align-items: center;
      gap: 6px;
      min-width: 0;
    }
    .toolbar-main-right, .toolbar-tools { flex-shrink: 0; }
    .folder-picker {
      border: none;
      background: var(--hover);
      border-radius: 8px;
      padding: 5px 10px;
      font-size: var(--fs-sm);
      font-weight: 500;
      max-width: 150px;
      cursor: pointer;
    }
    .segmented {
      display: inline-flex;
      flex-shrink: 0;
      padding: 2px;
      border-radius: 8px;
      background: var(--seg-bg);
      gap: 2px;
    }
    .seg-btn {
      padding: 4px 11px;
      border-radius: 6px;
      font-size: var(--fs-sm);
      font-weight: 500;
      color: var(--muted);
      white-space: nowrap;
      flex-shrink: 0;
    }
    .seg-btn.active {
      background: var(--seg-active);
      color: var(--text);
      font-weight: 600;
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.10);
    }
    .sync-status {
      font-size: var(--fs-sm);
      color: var(--muted);
      white-space: nowrap;
      padding: 0 4px;
    }

    .conflict-banner {
      background: var(--danger-soft);
      color: var(--danger);
      padding: 10px 18px;
      font-size: var(--fs-sm);
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      border-bottom: 1px solid var(--sep);
      flex-shrink: 0;
    }

    .empty-state {
      flex: 1;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 10px;
      color: var(--muted);
      font-size: var(--fs-base);
      padding: 32px 16px;
      text-align: center;
    }

    #editor-container {
      flex: 1;
      display: flex;
      flex-direction: column;
      overflow-y: auto;
      min-height: 0;
    }
    .editor-sheet {
      width: 100%;
      max-width: 720px;
      margin: 0 auto;
      padding: 16px 28px 40px;
      display: flex;
      flex-direction: column;
      flex: 1;
    }
    .editor-timestamp {
      text-align: center;
      font-size: var(--fs-sm);
      color: var(--muted);
      font-variant-numeric: tabular-nums;
      margin-bottom: 14px;
      user-select: none;
    }
    .title-input {
      border: none;
      outline: none;
      background: transparent;
      width: 100%;
      font-size: 26px;
      font-weight: 700;
      letter-spacing: -0.02em;
      line-height: 1.25;
      padding: 2px 0 10px;
      color: var(--text);
    }
    .editor-body {
      flex: 1;
      display: flex;
      flex-direction: column;
      min-height: 280px;
    }
    #note-content {
      width: 100%;
      flex: 1;
      min-height: 360px;
      border: none;
      outline: none;
      resize: none;
      background: transparent;
      padding: 4px 0 24px;
      font-family: var(--font-sans);
      font-size: var(--fs-base);
      line-height: 1.72;
      color: var(--text);
    }
    #note-preview {
      width: 100%;
      padding: 4px 0 32px;
      font-size: var(--fs-base);
      line-height: 1.72;
      color: var(--text);
    }
    #note-preview h1 { font-size: 22px; font-weight: 700; margin: 18px 0 8px; letter-spacing: -0.02em; }
    #note-preview h2 { font-size: var(--fs-lg); font-weight: 700; margin: 16px 0 6px; }
    #note-preview h3 { font-size: var(--fs-base); font-weight: 700; margin: 12px 0 4px; }
    #note-preview p, #note-preview .md-line { margin: 2px 0; min-height: 1.2em; }
    #note-preview a { color: var(--accent); text-decoration: underline; text-underline-offset: 3px; }
    #note-preview blockquote {
      margin: 10px 0;
      padding: 6px 14px;
      border-left: 3px solid var(--accent-icon);
      color: var(--muted);
      background: var(--hover);
      border-radius: 0 8px 8px 0;
    }
    #note-preview pre {
      background: var(--input-bg);
      padding: 12px 14px;
      border-radius: 10px;
      overflow-x: auto;
      font-family: var(--font-mono);
      font-size: var(--fs-sm);
      line-height: 1.55;
    }
    #note-preview code {
      background: var(--input-bg);
      padding: 2px 5px;
      border-radius: 5px;
      font-family: var(--font-mono);
      font-size: 0.9em;
    }
    #note-preview pre code { background: transparent; padding: 0; }
    #note-preview .md-bullet {
      display: flex;
      align-items: baseline;
      gap: 8px;
      margin: 3px 0;
    }
    #note-preview .md-dot {
      color: var(--muted);
      user-select: none;
    }

    /* Apple Notes Circular Gold Checklist */
    #note-preview label.todo {
      display: flex;
      align-items: flex-start;
      gap: 10px;
      margin: 6px 0;
      cursor: pointer;
    }
    #note-preview label.todo input[type="checkbox"] {
      appearance: none;
      -webkit-appearance: none;
      width: 20px;
      height: 20px;
      margin-top: 3px;
      flex-shrink: 0;
      border-radius: 50%;
      border: 1.75px solid var(--muted);
      background: transparent;
      position: relative;
      cursor: pointer;
      transition: background-color 160ms var(--ease), border-color 160ms var(--ease);
    }
    #note-preview label.todo input[type="checkbox"]:checked {
      border-color: var(--accent-icon);
      background: var(--accent-icon);
    }
    #note-preview label.todo input[type="checkbox"]:checked::after {
      content: "";
      position: absolute;
      left: 6px;
      top: 3px;
      width: 5px;
      height: 9px;
      border: solid #FFFFFF;
      border-width: 0 2px 2px 0;
      transform: rotate(42deg);
    }
    #note-preview label.todo.done span {
      color: var(--muted);
      text-decoration: line-through;
    }

    /* Revisions Drawer */
    .drawer {
      position: absolute;
      top: 50px;
      right: 0;
      bottom: 0;
      width: 320px;
      max-width: 100%;
      background: var(--glass-sidebar);
      backdrop-filter: saturate(180%) blur(20px);
      border-left: 1px solid var(--sep);
      box-shadow: -12px 0 32px rgba(0, 0, 0, 0.12);
      display: flex;
      flex-direction: column;
      z-index: 20;
    }
    .drawer-header {
      padding: 12px 16px;
      border-bottom: 1px solid var(--sep);
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: var(--fs-base);
      font-weight: 600;
    }
    .drawer-body {
      flex: 1;
      overflow-y: auto;
      padding: 10px 12px;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .rev-item {
      padding: 12px;
      border-radius: 12px;
      background: var(--card-bg);
      font-size: var(--fs-sm);
    }
    .rev-item pre {
      white-space: pre-wrap;
      margin: 6px 0 10px;
      color: var(--muted);
      font-family: var(--font-sans);
      max-height: 68px;
      overflow: hidden;
    }

    /* Modals */
    .modal-backdrop {
      position: fixed;
      inset: 0;
      background: rgba(0, 0, 0, 0.36);
      backdrop-filter: blur(6px);
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 16px;
      z-index: 60;
    }
    .modal-card {
      width: 100%;
      max-width: 560px;
      max-height: 86dvh;
      overflow-y: auto;
      background: var(--card-bg);
      border-radius: 18px;
      padding: 22px 24px;
      box-shadow: var(--shadow-modal);
    }
    .modal-card.compact { max-width: 380px; }
    .modal-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      margin-bottom: 14px;
    }
    .modal-head h2 {
      margin: 0;
      font-size: var(--fs-lg);
      font-weight: 700;
      letter-spacing: -0.01em;
    }
    .modal-section {
      padding: 12px 0;
      border-bottom: 1px solid var(--sep);
    }
    .modal-section:last-of-type { border-bottom: none; }
    .modal-label {
      font-size: var(--fs-base);
      font-weight: 600;
      margin-bottom: 6px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }
    .modal-hint {
      font-size: var(--fs-sm);
      color: var(--muted);
      margin-top: 6px;
      line-height: 1.5;
    }
    .code-box {
      background: var(--input-bg);
      padding: 10px 12px;
      border-radius: 10px;
      font-family: var(--font-mono);
      font-size: var(--fs-sm);
      overflow-x: auto;
      white-space: pre-wrap;
      word-break: break-all;
    }
    .copy-btn {
      font-size: var(--fs-sm);
      font-weight: 600;
      color: var(--accent);
      padding: 3px 8px;
      border-radius: 6px;
    }
    .copy-btn:hover { background: var(--hover); }
    .cal-list {
      display: flex;
      flex-direction: column;
      border-radius: 12px;
      background: var(--input-bg);
      overflow: hidden;
      margin-bottom: 10px;
    }
    .cal-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding: 9px 12px;
      font-size: var(--fs-sm);
      border-bottom: 1px solid var(--sep);
    }
    .cal-row:last-child { border-bottom: none; }
    .modal-form-row {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
    }
    .modal-input {
      flex: 1;
      min-width: 140px;
      border: none;
      border-radius: 10px;
      background: var(--input-bg);
      padding: 9px 12px;
      font-size: 16px;
      outline: none;
    }
    .modal-select {
      border: none;
      border-radius: 10px;
      background: var(--input-bg);
      padding: 9px 10px;
      font-size: var(--fs-sm);
    }
    .modal-actions {
      display: flex;
      justify-content: flex-end;
      gap: 8px;
      margin-top: 16px;
    }

    .mobile-only { display: none; }
    .back-btn {
      display: none;
      align-items: center;
      gap: 3px;
      color: var(--accent);
      font-size: var(--fs-base);
      font-weight: 500;
      padding: 4px 6px 4px 2px;
      border-radius: 8px;
      white-space: nowrap;
      flex-shrink: 0;
    }
    .back-btn:hover { background: var(--hover); }

    @media (max-width: 860px) {
      #app { grid-template-columns: 1fr; }
      .sidebar, .note-list-pane, .editor-pane {
        display: none;
        height: 100dvh;
        border-right: none;
      }
      body[data-view="folders"] .sidebar { display: flex; }
      body[data-view="list"] .note-list-pane { display: flex; background: var(--bg); }
      body[data-view="editor"] .editor-pane { display: flex; }
      .mobile-only { display: inline-flex; }
      .back-btn { display: inline-flex; }

      .sidebar-header {
        padding: calc(10px + env(safe-area-inset-top)) 16px 8px;
        background: var(--glass-sidebar);
        backdrop-filter: saturate(180%) blur(20px);
      }
      .brand-title { font-size: 28px; }
      .sidebar-scroll { padding: 8px 16px 16px; }
      .nav-group {
        background: var(--card-bg);
        border-radius: 12px;
        overflow: hidden;
        gap: 0;
      }
      .nav-item {
        border-radius: 0;
        padding: 12px 14px;
        position: relative;
      }
      .nav-item + .nav-item::before {
        content: "";
        position: absolute;
        top: 0;
        left: 40px;
        right: 0;
        height: 1px;
        background: var(--sep);
      }
      .nav-item.active {
        background: var(--card-bg);
        color: var(--text);
      }
      .nav-item.active .nav-item-left svg { color: var(--accent-icon); }
      .nav-del { opacity: 0.65; }
      .chevron-mobile { display: block; }
      .sidebar-divider { height: 14px; background: transparent; margin: 0; }
      .sidebar-footer {
        padding: 10px 16px calc(12px + env(safe-area-inset-bottom));
        background: var(--glass-sidebar);
        backdrop-filter: saturate(180%) blur(20px);
      }

      .list-top {
        padding: calc(10px + env(safe-area-inset-top)) 16px 12px;
        background: var(--glass-sidebar);
        backdrop-filter: saturate(180%) blur(20px);
        border-bottom: none;
      }
      .list-heading { font-size: 28px; padding-left: 2px; }
      #search-input { font-size: 16px; padding: 9px 12px 9px 34px; }
      .note-list { padding: 4px 16px 16px; }
      .note-group-title { padding: 12px 4px 6px; }
      .note-group-box {
        background: var(--card-bg);
        border-radius: 12px;
        overflow: hidden;
      }
      .note-card {
        border-radius: 0;
        padding: 12px 16px;
        background: var(--card-bg);
      }
      .note-card + .note-card::before { left: 16px; right: 0; }
      .note-card.active {
        background: var(--card-bg);
        color: var(--text);
      }
      .note-card.active .note-card-meta { color: var(--muted); opacity: 1; }
      .note-card.active .pin-mark { color: var(--accent-icon); }
      .list-footer {
        background: var(--glass-sidebar);
        backdrop-filter: saturate(180%) blur(20px);
        padding: 10px 16px calc(12px + env(safe-area-inset-bottom));
        justify-content: space-between;
      }
      .list-footer-spacer { width: 32px; }

      .editor-toolbar { display: contents; }
      .toolbar-main {
        order: 1;
        padding: calc(8px + env(safe-area-inset-top)) 14px 8px;
        border-bottom: 1px solid var(--sep);
        justify-content: space-between;
        gap: 8px;
        background: var(--glass-surface);
        backdrop-filter: saturate(180%) blur(20px);
        flex-shrink: 0;
      }
      .conflict-banner { order: 2; }
      #empty-editor, #editor-container { order: 3; flex: 1; min-height: 0; }
      .toolbar-tools {
        order: 4;
        padding: 8px 20px calc(10px + env(safe-area-inset-bottom));
        border-top: 1px solid var(--sep);
        justify-content: space-between;
        background: var(--glass-surface);
        backdrop-filter: saturate(180%) blur(20px);
        flex-shrink: 0;
      }
      .drawer { top: 0; bottom: 0; z-index: 30; padding-top: env(safe-area-inset-top); }
      .folder-picker { font-size: 16px; max-width: 104px; }
      .sync-status { display: none; }
      .editor-sheet {
        padding: 14px 18px 28px;
      }
      .title-input { font-size: 24px; }
      #note-content { font-size: 16px; }
    }

    @media (prefers-reduced-motion: reduce) {
      *, *::before, *::after {
        transition-duration: 0.01ms !important;
        animation-duration: 0.01ms !important;
      }
    }
  </style>
</head>
<body data-view="folders">
  <section id="login-screen" class="hidden">
    <form id="login-form" class="login-card">
      <div class="login-head">
        <img class="login-logo" src="/icon.svg" alt="" />
        <h1>备忘录</h1>
        <p>使用 CalDAV / WebDAV 账号登录 Pineapple CF</p>
      </div>
      <div class="login-group">
        <div class="login-field">
          <label for="auth-user">用户名</label>
          <input id="auth-user" autocomplete="username" required />
        </div>
        <div class="login-field">
          <label for="auth-pass">密码</label>
          <input id="auth-pass" type="password" autocomplete="current-password" required />
        </div>
      </div>
      <div id="login-error" class="err-msg"></div>
      <button type="submit" class="login-submit">继续</button>
    </form>
  </section>

  <main id="app" class="hidden">
    <!-- Column 1: Folders -->
    <aside class="sidebar">
      <div class="sidebar-header">
        <div class="brand-mark">
          <img class="brand-icon" src="/icon.svg" alt="" />
          <span class="brand-title">文件夹</span>
        </div>
        <div class="footer-icons">
          <button class="icon-btn accent" title="同步与日历设置" aria-label="同步与日历设置" onclick="openGuideModal()">
            <svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>
          </button>
          <button class="icon-btn accent mobile-only" title="新建备忘录" aria-label="新建备忘录" onclick="createNewNote()">
            <svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>
          </button>
        </div>
      </div>

      <div class="sidebar-scroll">
        <div class="nav-group" id="all-notes-group">
          <button class="nav-item" id="btn-all-notes" onclick="selectFolder('__ALL__')">
            <span class="nav-item-left">
              <svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M4 6h16M4 12h16M4 18h10"/></svg>
              <span class="nav-name">全部备忘录</span>
            </span>
            <span class="nav-right">
              <span class="nav-count" id="all-count">0</span>
              <svg class="ic ic-sm chevron-mobile" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>
            </span>
          </button>
        </div>

        <div class="sidebar-section-label">我的备忘录</div>
        <div class="nav-group" id="folder-list"></div>

        <div class="sidebar-divider"></div>
        <div class="nav-group">
          <button class="nav-item trash-row" id="btn-trash" onclick="selectTrash()">
            <span class="nav-item-left">
              <svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
              <span class="nav-name">最近删除</span>
            </span>
            <span class="nav-right">
              <span class="nav-count" id="trash-count">0</span>
              <svg class="ic ic-sm chevron-mobile" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>
            </span>
          </button>
        </div>
      </div>

      <div class="sidebar-footer">
        <button class="text-action" onclick="openFolderModal()">
          <svg class="ic ic-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/><line x1="12" y1="11" x2="12" y2="17"/><line x1="9" y1="14" x2="15" y2="14"/></svg>
          <span>新建文件夹</span>
        </button>
        <div class="footer-icons">
          <button class="icon-btn" title="导出全部 JSON" aria-label="导出全部 JSON" onclick="exportAllNotes()">
            <svg class="ic ic-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
          </button>
          <button class="icon-btn danger" title="退出登录" aria-label="退出登录" onclick="logout()">
            <svg class="ic ic-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>
          </button>
        </div>
      </div>
    </aside>

    <!-- Column 2: Notes List -->
    <section class="note-list-pane">
      <div class="list-top">
        <div class="list-title-row">
          <button class="back-btn" onclick="setMobileView('folders')">
            <svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg>
            <span>文件夹</span>
          </button>
          <h2 class="list-heading" id="list-heading">全部备忘录</h2>
          <button class="icon-btn accent" title="新建备忘录" aria-label="新建备忘录" onclick="createNewNote()">
            <svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>
          </button>
        </div>
        <div class="search-wrap">
          <svg class="ic ic-sm search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
          <input id="search-input" type="search" placeholder="搜索" oninput="onSearchInput()" />
        </div>
      </div>

      <div id="note-list" class="note-list"></div>

      <div class="list-footer">
        <span class="mobile-only list-footer-spacer"></span>
        <span id="list-total">0 个备忘录</span>
        <button class="icon-btn accent mobile-only" title="新建备忘录" aria-label="新建备忘录" onclick="createNewNote()">
          <svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>
        </button>
      </div>
    </section>

    <!-- Column 3: Editor -->
    <section class="editor-pane">
      <div class="editor-toolbar">
        <div class="toolbar-main">
          <button class="back-btn" id="mobile-editor-back" onclick="setMobileView('list')">
            <svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg>
            <span id="mobile-back-label">返回</span>
          </button>
          <div class="toolbar-main-right">
            <select id="folder-select" class="folder-picker" onchange="onFolderChange()" aria-label="所属文件夹"></select>
            <div class="segmented" role="group" aria-label="视图模式">
              <button id="seg-edit" class="seg-btn active" onclick="setPreviewMode(false)">编辑</button>
              <button id="seg-preview" class="seg-btn" onclick="setPreviewMode(true)">预览</button>
            </div>
          </div>
        </div>

        <div class="toolbar-tools">
          <span id="save-status" class="sync-status">已同步</span>
          <button id="btn-todo" class="icon-btn" title="插入待办事项" aria-label="插入待办事项" onclick="insertTodoItem()">
            <svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M9 12l2 2 4-4"/></svg>
          </button>
          <button id="btn-pin" class="icon-btn" title="置顶备忘录" aria-label="置顶备忘录" onclick="togglePin()">
            <svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 17v5"/><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16h14v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V6a1 1 0 0 1 1-1h1V3H7v2h1a1 1 0 0 1 1 1z"/></svg>
          </button>
          <button id="btn-revisions" class="icon-btn" title="历史版本" aria-label="历史版本" onclick="toggleRevisions()">
            <svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15 14"/></svg>
          </button>
          <button id="btn-restore" class="pill-btn primary hidden" onclick="restoreCurrentNote()">恢复</button>
          <button id="btn-delete" class="icon-btn danger" title="删除备忘录" aria-label="删除备忘录" onclick="deleteCurrentNote()">
            <svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
          </button>
        </div>
      </div>

      <div id="conflict-banner" class="conflict-banner hidden">
        <span>检测到云端存在更新版本，本次保存未覆盖。</span>
        <div style="display:flex;gap:8px">
          <button class="pill-btn" onclick="reloadFromServer()">拉取云端</button>
          <button class="pill-btn danger" onclick="forceOverwrite()">强制覆盖</button>
        </div>
      </div>

      <div id="empty-editor" class="empty-state">
        <svg class="ic" style="width:40px;height:40px;opacity:0.35" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="8" y1="13" x2="16" y2="13"/><line x1="8" y1="17" x2="13" y2="17"/></svg>
        <div>选择或新建一条备忘录</div>
      </div>

      <div id="editor-container" class="hidden">
        <div class="editor-sheet">
          <div id="editor-time" class="editor-timestamp"></div>
          <input id="note-title" class="title-input" placeholder="标题" oninput="scheduleSave()" />
          <div class="editor-body">
            <textarea id="note-content" placeholder="正文内容，支持 Markdown 与 - [ ] 待办清单" oninput="scheduleSave()"></textarea>
            <div id="note-preview" class="hidden"></div>
          </div>
        </div>
      </div>

      <div id="revisions-drawer" class="drawer hidden">
        <div class="drawer-header">
          <span>历史版本</span>
          <button class="icon-btn" title="关闭" aria-label="关闭" onclick="toggleRevisions(false)">
            <svg class="ic ic-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
          </button>
        </div>
        <div id="revisions-list" class="drawer-body"></div>
      </div>
    </section>
  </main>

  <!-- New Folder Modal -->
  <div id="folder-modal" class="modal-backdrop hidden" onclick="if(event.target===this) closeFolderModal()">
    <form class="modal-card compact" onsubmit="submitCreateFolder(event)">
      <div class="modal-head">
        <h2>新建文件夹</h2>
        <button type="button" class="icon-btn" onclick="closeFolderModal()" aria-label="关闭">
          <svg class="ic ic-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
        </button>
      </div>
      <input id="new-folder-name" class="modal-input" style="width:100%" placeholder="输入文件夹名称" maxlength="80" required />
      <div class="modal-hint">名称不能包含斜杠 /</div>
      <div class="modal-actions">
        <button type="button" class="pill-btn" onclick="closeFolderModal()">取消</button>
        <button type="submit" class="pill-btn primary">存储</button>
      </div>
    </form>
  </div>

  <!-- Sync & Calendar Guide Modal -->
  <div id="guide-modal" class="modal-backdrop hidden" onclick="if(event.target===this) closeGuideModal()">
    <div class="modal-card">
      <div class="modal-head">
        <h2>同步设置与日历管理</h2>
        <button class="icon-btn" onclick="closeGuideModal()" aria-label="关闭">
          <svg class="ic ic-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
        </button>
      </div>

      <div class="modal-section">
        <div class="modal-label">
          <span>Apple 日历与提醒事项 (CalDAV)</span>
          <button class="copy-btn" onclick="copyText('guide-caldav', this)">复制</button>
        </div>
        <div class="code-box" id="guide-caldav"></div>
        <div class="modal-hint">iPhone：设置 → App → 日历 → 日历账户 → 添加账户 → 其他 → 添加 CalDAV 账户。<br/>macOS：系统设置 → 互联网账户 → 添加其他账户 → CalDAV 账户（手动）。</div>
      </div>

      <div class="modal-section">
        <div class="modal-label">
          <span>WebDAV 笔记地址</span>
          <button class="copy-btn" onclick="copyText('guide-webdav', this)">复制</button>
        </div>
        <div class="code-box" id="guide-webdav"></div>
        <div class="modal-hint">仅支持一级文件夹与 .md / .txt 文本笔记（如 /notes/Inbox/note.md）。</div>
      </div>

      <div class="modal-section">
        <div class="modal-label">
          <span>iOS 快捷指令速记 (POST /api/quick)</span>
          <button class="copy-btn" onclick="copyText('guide-quick', this)">复制</button>
        </div>
        <div class="code-box" id="guide-quick"></div>
      </div>

      <div class="modal-section">
        <div class="modal-label">
          <span>日历与提醒清单</span>
        </div>
        <div id="cal-list" class="cal-list"></div>
        <div class="modal-form-row">
          <input id="new-cal-name" class="modal-input" placeholder="新日历或清单名称" />
          <select id="new-cal-type" class="modal-select">
            <option value="VEVENT">日历 (VEVENT)</option>
            <option value="VTODO">提醒清单 (VTODO)</option>
          </select>
          <button class="pill-btn primary" onclick="createCalendar()">新增</button>
        </div>
      </div>

      <div class="modal-actions">
        <button class="pill-btn" onclick="closeGuideModal()">完成</button>
      </div>
    </div>
  </div>

  <script>
    const AUTH_KEY = "pineapple_cf_basic";
    const ALL_FOLDER = "__ALL__";
    let authHeader = localStorage.getItem(AUTH_KEY) || "";
    let folders = [];
    let trashCount = 0;
    let notes = [];
    let currentFolder = ALL_FOLDER;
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
      await Promise.all([loadFolders(), loadTrashCount()]);
      await loadNotes();
    }

    async function loadFolders() {
      const res = await apiFetch("/api/folders");
      const data = await res.json();
      folders = data.folders || [];
      renderFolders();
      renderFolderSelect();
    }

    async function loadTrashCount() {
      const res = await apiFetch("/api/notes?trash=1");
      if (!res.ok) return;
      const data = await res.json();
      trashCount = (data.notes || []).length;
      document.getElementById("trash-count").textContent = String(trashCount);
    }

    function updateHeadings() {
      let label = currentFolder === ALL_FOLDER ? "全部备忘录" : currentFolder;
      if (isTrash) label = "最近删除";
      document.getElementById("list-heading").textContent = label;
    }

    function renderFolders() {
      const allTotal = folders.reduce((sum, f) => sum + (f.count || 0), 0);
      document.getElementById("all-count").textContent = String(allTotal);
      document.getElementById("btn-all-notes").classList.toggle("active", !isTrash && currentFolder === ALL_FOLDER);

      const el = document.getElementById("folder-list");
      const folderIcon = '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>';
      const chevron = '<svg class="ic ic-sm chevron-mobile" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>';

      el.innerHTML = folders.map((f) => {
        const active = !isTrash && currentFolder === f.name ? "active" : "";
        const delBtn = f.name !== "Inbox"
          ? '<span class="nav-del" title="删除文件夹" role="button" tabindex="0" data-del-folder="' + escapeHtml(f.name) + '" onclick="event.stopPropagation();deleteFolder(this.dataset.delFolder)">×</span>'
          : "";
        return '<button class="nav-item ' + active + '" data-folder="' + escapeHtml(f.name) + '" onclick="selectFolder(this.dataset.folder)">' +
          '<span class="nav-item-left">' + folderIcon + '<span class="nav-name">' + escapeHtml(f.name) + '</span></span>' +
          '<span class="nav-right">' + delBtn + '<span class="nav-count">' + (f.count || 0) + '</span>' + chevron + '</span>' +
        '</button>';
      }).join("");

      document.getElementById("btn-trash").classList.toggle("active", isTrash);
      updateHeadings();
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

    function openFolderModal() {
      const input = document.getElementById("new-folder-name");
      input.value = "";
      document.getElementById("folder-modal").classList.remove("hidden");
      setTimeout(() => input.focus(), 20);
    }

    function closeFolderModal() {
      document.getElementById("folder-modal").classList.add("hidden");
    }

    async function submitCreateFolder(e) {
      e.preventDefault();
      const input = document.getElementById("new-folder-name");
      const name = input.value.trim();
      if (!name || name.includes("/") || name.includes("\\\\")) return;
      const res = await apiFetch("/api/folders", { method: "POST", body: JSON.stringify({ name }) });
      if (res.ok) {
        closeFolderModal();
        currentFolder = name;
        isTrash = false;
        await refreshAll();
        setMobileView("list");
      }
    }

    async function deleteFolder(name) {
      if (!confirm("删除文件夹「" + name + "」？其中备忘录将移入 Inbox。")) return;
      const res = await apiFetch("/api/folders/" + encodeURIComponent(name), { method: "DELETE" });
      if (res.ok) {
        if (currentFolder === name) currentFolder = ALL_FOLDER;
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
      else if (currentFolder && currentFolder !== ALL_FOLDER) qs.set("folder", currentFolder);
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

    function formatShortTime(unixSec) {
      const d = new Date(unixSec * 1000);
      const now = new Date();
      const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
      const yesterdayStart = todayStart - 86400000;
      const t = d.getTime();
      if (t >= todayStart) {
        return d.toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit", hour12: false });
      }
      if (t >= yesterdayStart) return "昨天";
      return (d.getMonth() + 1) + "/" + d.getDate();
    }

    function formatFullTime(unixSec) {
      const d = new Date(unixSec * 1000);
      return d.getFullYear() + "年" + (d.getMonth() + 1) + "月" + d.getDate() + "日 " +
        d.toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit", hour12: false });
    }

    function getDateGroupLabel(unixSec) {
      const now = new Date();
      const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
      const t = unixSec * 1000;
      if (t >= todayStart) return "今天";
      if (t >= todayStart - 86400000) return "昨天";
      if (t >= todayStart - 7 * 86400000) return "过去 7 天";
      if (t >= todayStart - 30 * 86400000) return "过去 30 天";
      return "更早";
    }

    function renderNoteCard(n, showFolder) {
      const active = activeNote && activeNote.id === n.id ? "active" : "";
      const pinSvg = n.pinned
        ? '<svg class="ic ic-sm pin-mark" viewBox="0 0 24 24" fill="currentColor"><path d="M16 3H8v2h1v5.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16h6v6h2v-6h6v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V5h1V3z"/></svg>'
        : "";
      const timeStr = formatShortTime(n.updated_at);
      const cleanSnippet = (n.content || "").replace(/\\s+/g, " ").trim().slice(0, 64) || "无附加文本";
      const metaTail = showFolder ? (cleanSnippet + " · " + n.folder) : cleanSnippet;

      return '<button class="note-card ' + active + '" data-id="' + escapeHtml(n.id) + '" onclick="openNote(this.dataset.id)">' +
        '<div class="note-card-title">' + pinSvg + '<span class="note-card-title-text">' + escapeHtml(n.title || "新建备忘录") + '</span></div>' +
        '<div class="note-card-meta"><span class="note-date">' + escapeHtml(timeStr) + '</span><span class="note-snippet">' + escapeHtml(metaTail) + '</span></div>' +
      '</button>';
    }

    function renderNotes() {
      const el = document.getElementById("note-list");
      document.getElementById("list-total").textContent = notes.length + " 个备忘录";
      if (!notes.length) {
        el.innerHTML = '<div class="empty-state">暂无备忘录</div>';
        return;
      }

      const showFolder = isTrash || currentFolder === ALL_FOLDER || Boolean(searchQuery);
      const pinned = notes.filter((n) => n.pinned);
      const others = notes.filter((n) => !n.pinned);

      const groups = [];
      if (pinned.length) groups.push({ label: "已置顶", items: pinned });

      const map = new Map();
      for (const n of others) {
        const label = getDateGroupLabel(n.updated_at);
        if (!map.has(label)) map.set(label, []);
        map.get(label).push(n);
      }
      for (const [label, items] of map.entries()) {
        groups.push({ label, items });
      }

      el.innerHTML = groups.map((g) =>
        '<div class="note-group-title">' + escapeHtml(g.label) + '</div>' +
        '<div class="note-group-box">' + g.items.map((n) => renderNoteCard(n, showFolder)).join("") + '</div>'
      ).join("");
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
        document.getElementById("btn-restore").classList.add("hidden");
        return;
      }
      empty.classList.add("hidden");
      box.classList.remove("hidden");

      const isDeleted = Boolean(activeNote.deleted_at);
      document.getElementById("editor-time").textContent = formatFullTime(activeNote.updated_at);
      document.getElementById("note-title").value = activeNote.title || "";
      document.getElementById("note-content").value = activeNote.content || "";
      document.getElementById("folder-select").value = activeNote.folder;
      document.getElementById("folder-select").disabled = isDeleted;
      document.getElementById("btn-todo").disabled = isDeleted;
      document.getElementById("btn-pin").disabled = isDeleted;
      document.getElementById("btn-pin").classList.toggle("is-active", Boolean(activeNote.pinned));
      document.getElementById("btn-pin").title = activeNote.pinned ? "取消置顶" : "置顶备忘录";
      document.getElementById("btn-restore").classList.toggle("hidden", !isDeleted);
      document.getElementById("btn-delete").title = isDeleted ? "彻底删除" : "移到最近删除";
      document.getElementById("note-title").disabled = isDeleted;
      document.getElementById("note-content").disabled = isDeleted;
      document.getElementById("save-status").textContent = isDeleted ? "最近删除只读" : "已同步";
      applyPreviewState();
    }

    function setPreviewMode(next) {
      previewMode = Boolean(next);
      applyPreviewState();
    }

    function applyPreviewState() {
      const textarea = document.getElementById("note-content");
      const preview = document.getElementById("note-preview");
      document.getElementById("seg-edit").classList.toggle("active", !previewMode);
      document.getElementById("seg-preview").classList.toggle("active", previewMode);
      if (previewMode && activeNote) {
        textarea.classList.add("hidden");
        preview.classList.remove("hidden");
        preview.innerHTML = renderMarkdown(textarea.value);
      } else {
        textarea.classList.remove("hidden");
        preview.classList.add("hidden");
      }
    }

    function insertTodoItem() {
      if (!activeNote || activeNote.deleted_at) return;
      if (previewMode) setPreviewMode(false);
      const textarea = document.getElementById("note-content");
      const start = textarea.selectionStart ?? textarea.value.length;
      const end = textarea.selectionEnd ?? start;
      const before = textarea.value.slice(0, start);
      const after = textarea.value.slice(end);
      const prefix = before && !before.endsWith("\\n") ? "\\n- [ ] " : "- [ ] ";
      textarea.value = before + prefix + after;
      const pos = before.length + prefix.length;
      textarea.focus();
      textarea.setSelectionRange(pos, pos);
      scheduleSave();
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
        else if (/^[-*]\\s+/.test(esc)) out.push('<div class="md-bullet"><span class="md-dot">•</span><span>' + renderInline(esc.replace(/^[-*]\\s+/, "")) + "</span></div>");
        else if (!esc.trim()) out.push('<div style="height:10px"></div>');
        else out.push('<div class="md-line">' + renderInline(esc) + "</div>");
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
      const targetFolder = isTrash || currentFolder === ALL_FOLDER ? "Inbox" : currentFolder;
      const res = await apiFetch("/api/notes", {
        method: "POST",
        body: JSON.stringify({ title: "新建备忘录", content: "", folder: targetFolder }),
      });
      if (!res.ok) return;
      const data = await res.json();
      isTrash = false;
      if (currentFolder !== ALL_FOLDER) currentFolder = targetFolder;
      activeNote = data.note;
      previewMode = false;
      await refreshAll();
      renderEditor();
      setMobileView("editor");
      const titleEl = document.getElementById("note-title");
      titleEl.focus();
      titleEl.select();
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
      document.getElementById("editor-time").textContent = formatFullTime(activeNote.updated_at);
      document.getElementById("save-status").textContent = "已同步";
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
      if (currentFolder !== ALL_FOLDER) currentFolder = activeNote.folder;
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
          '<div class="num" style="color:var(--muted)">' + escapeHtml(dt) + '</div>' +
          '<pre>' + escapeHtml(r.preview || "") + '</pre>' +
          '<button class="pill-btn" data-rev-id="' + escapeHtml(r.id) + '" onclick="restoreRevision(this.dataset.revId)">恢复此版本</button>' +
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

    async function copyText(elementId, btn) {
      const text = document.getElementById(elementId).textContent || "";
      try {
        await navigator.clipboard.writeText(text);
        const old = btn.textContent;
        btn.textContent = "已复制";
        setTimeout(() => { btn.textContent = old; }, 1400);
      } catch {}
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
          ? '<span style="color:var(--muted)">默认</span>'
          : '<button class="pill-btn danger" style="padding:3px 10px" data-cal-slug="' + escapeHtml(c.slug) + '" onclick="deleteCalendar(this.dataset.calSlug)">删除</button>';
        return '<div class="cal-row">' +
          '<span><strong>' + escapeHtml(c.display_name) + '</strong> <span style="color:var(--muted)">(' + label + ' · ' + escapeHtml(c.slug) + ')</span></span>' +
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
      if (!confirm("确定删除集合「" + slug + "」及其全部日程或提醒事项？")) return;
      const res = await apiFetch("/api/calendars/" + encodeURIComponent(slug), { method: "DELETE" });
      if (res.ok) await loadCalendars();
    }

    function closeGuideModal() {
      document.getElementById("guide-modal").classList.add("hidden");
    }

    document.addEventListener("keydown", (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
        if (!activeNote || activeNote.deleted_at) return;
        e.preventDefault();
        clearTimeout(saveTimer);
        saveCurrentNote();
      }
    });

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
