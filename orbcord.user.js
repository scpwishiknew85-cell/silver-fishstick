// ==UserScript==
// @name         OrbCord
// @namespace    https://github.com/tornadopoopy/Orbit
// @version      1.1.0
// @description  Vencord-style enhancement layer for Orbit — plugins, themes, message logger, custom UI
// @author       OrbCord
// @match        https://tornadopoopy.github.io/Orbit/*
// @match        http://localhost:*/*
// @grant        GM_setValue
// @grant        GM_getValue
// @grant        GM_addStyle
// @run-at       document-idle
// ==/UserScript==

(function () {
  'use strict';

  // ─────────────────────────────────────────────
  //  ORBCORD CORE
  // ─────────────────────────────────────────────

  const OrbCord = {
    version: '1.0.0',
    plugins: {},
    settings: {},
    messageLog: [],

    getSetting(key, def) {
      try {
        const v = GM_getValue('orbcord_' + key, undefined);
        return v === undefined ? def : v;
      } catch { return def; }
    },
    setSetting(key, val) {
      try { GM_setValue('orbcord_' + key, val); } catch { }
      this.settings[key] = val;
    },

    registerPlugin(plugin) {
      this.plugins[plugin.id] = plugin;
      const enabled = this.getSetting('plugin_' + plugin.id, plugin.enabledByDefault ?? false);
      plugin._enabled = enabled;
      if (enabled && plugin.onLoad) {
        try { plugin.onLoad(); } catch (e) { console.error('[OrbCord] Plugin load error:', plugin.id, e); }
      }
    },

    enablePlugin(id) {
      const p = this.plugins[id];
      if (!p || p._enabled) return;
      p._enabled = true;
      this.setSetting('plugin_' + id, true);
      if (p.onLoad) try { p.onLoad(); } catch (e) { console.error(e); }
      UI.refreshPluginList?.();
    },

    disablePlugin(id) {
      const p = this.plugins[id];
      if (!p || !p._enabled) return;
      p._enabled = false;
      this.setSetting('plugin_' + id, false);
      if (p.onUnload) try { p.onUnload(); } catch (e) { console.error(e); }
      UI.refreshPluginList?.();
    },

    logMessage(msg) {
      this.messageLog.push({ ...msg, _ts: Date.now() });
      if (this.messageLog.length > 2000) this.messageLog.shift();
      this.plugins.MessageLogger?._onLog?.(msg);
    },

    init() {
      injectStyles();
      patchMessageObserver();
      registerAllPlugins();
      UI.mount();
      console.log('[OrbCord] v' + this.version + ' loaded — absolute olliE');
    }
  };

  // ─────────────────────────────────────────────
  //  STYLES
  // ─────────────────────────────────────────────

  function injectStyles() {
    GM_addStyle(`
      /* ── OrbCord Base ── */
      :root {
        --orb-bg:          #0d0f1a;
        --orb-bg2:         #13162b;
        --orb-bg3:         #1a1e38;
        --orb-surface:     #1f2440;
        --orb-border:      #2e345a;
        --orb-accent:      #7b68ee;
        --orb-accent2:     #9b8ff8;
        --orb-accent-glow: rgba(123,104,238,0.35);
        --orb-text:        #e8e9f4;
        --orb-text2:       #9499c4;
        --orb-danger:      #e05c6a;
        --orb-success:     #57c78b;
        --orb-warn:        #f0a04a;
        --orb-radius:      10px;
        --orb-radius-sm:   6px;
        --orb-font:        'Inter', 'Segoe UI', sans-serif;
      }

      /* ── Settings Panel ── */
      #orbcord-panel {
        position: fixed;
        inset: 0;
        z-index: 99999;
        display: flex;
        align-items: center;
        justify-content: center;
        background: rgba(0,0,0,0.65);
        backdrop-filter: blur(6px);
        font-family: var(--orb-font);
        opacity: 0;
        pointer-events: none;
        transition: opacity 0.18s ease;
      }
      #orbcord-panel.open {
        opacity: 1;
        pointer-events: all;
      }
      #orbcord-window {
        width: min(820px, 96vw);
        height: min(600px, 90vh);
        background: var(--orb-bg);
        border: 1px solid var(--orb-border);
        border-radius: 14px;
        display: flex;
        overflow: hidden;
        box-shadow: 0 24px 80px rgba(0,0,0,0.6), 0 0 0 1px rgba(123,104,238,0.08);
      }
      #orbcord-sidebar {
        width: 190px;
        flex-shrink: 0;
        background: var(--orb-bg2);
        border-right: 1px solid var(--orb-border);
        display: flex;
        flex-direction: column;
        padding: 12px 0;
      }
      .orb-logo {
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 10px 16px 16px;
        border-bottom: 1px solid var(--orb-border);
        margin-bottom: 8px;
      }
      .orb-logo svg { flex-shrink: 0; }
      .orb-logo-text {
        font-size: 15px;
        font-weight: 700;
        color: var(--orb-accent2);
        letter-spacing: 0.03em;
      }
      .orb-logo-ver {
        font-size: 10px;
        color: var(--orb-text2);
        margin-top: 1px;
      }
      .orb-nav-label {
        font-size: 10px;
        font-weight: 700;
        letter-spacing: 0.08em;
        text-transform: uppercase;
        color: var(--orb-text2);
        padding: 8px 16px 4px;
      }
      .orb-nav-btn {
        display: flex;
        align-items: center;
        gap: 9px;
        padding: 8px 16px;
        cursor: pointer;
        color: var(--orb-text2);
        font-size: 13.5px;
        font-weight: 500;
        border-radius: 0;
        transition: background 0.12s, color 0.12s;
        user-select: none;
        border-left: 2px solid transparent;
      }
      .orb-nav-btn:hover { background: var(--orb-bg3); color: var(--orb-text); }
      .orb-nav-btn.active {
        background: var(--orb-bg3);
        color: var(--orb-accent2);
        border-left-color: var(--orb-accent);
      }
      .orb-nav-icon { width: 16px; height: 16px; opacity: 0.75; flex-shrink: 0; }
      .orb-nav-btn.active .orb-nav-icon { opacity: 1; }

      #orbcord-content {
        flex: 1;
        overflow-y: auto;
        background: var(--orb-bg);
        scrollbar-width: thin;
        scrollbar-color: var(--orb-border) transparent;
      }
      #orbcord-content::-webkit-scrollbar { width: 5px; }
      #orbcord-content::-webkit-scrollbar-track { background: transparent; }
      #orbcord-content::-webkit-scrollbar-thumb { background: var(--orb-border); border-radius: 3px; }

      .orb-tab { display: none; padding: 24px; }
      .orb-tab.active { display: block; }

      .orb-tab-header {
        font-size: 20px;
        font-weight: 700;
        color: var(--orb-text);
        margin-bottom: 4px;
      }
      .orb-tab-desc {
        font-size: 12.5px;
        color: var(--orb-text2);
        margin-bottom: 20px;
      }

      /* ── Plugin Cards ── */
      .orb-plugin-grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
        gap: 10px;
      }
      .orb-plugin-card {
        background: var(--orb-bg2);
        border: 1px solid var(--orb-border);
        border-radius: var(--orb-radius);
        padding: 14px;
        display: flex;
        flex-direction: column;
        gap: 8px;
        transition: border-color 0.15s, box-shadow 0.15s;
      }
      .orb-plugin-card:hover {
        border-color: var(--orb-accent);
        box-shadow: 0 0 0 1px var(--orb-accent-glow);
      }
      .orb-plugin-card.enabled { border-color: rgba(123,104,238,0.5); }
      .orb-plugin-name {
        font-size: 13px;
        font-weight: 700;
        color: var(--orb-text);
      }
      .orb-plugin-desc {
        font-size: 11.5px;
        color: var(--orb-text2);
        line-height: 1.5;
        flex: 1;
      }
      .orb-plugin-footer {
        display: flex;
        align-items: center;
        justify-content: space-between;
      }
      .orb-plugin-author {
        font-size: 10.5px;
        color: var(--orb-text2);
      }

      /* Toggle switch */
      .orb-toggle {
        position: relative;
        width: 36px;
        height: 20px;
        flex-shrink: 0;
      }
      .orb-toggle input { opacity: 0; width: 0; height: 0; }
      .orb-toggle-slider {
        position: absolute;
        inset: 0;
        background: var(--orb-border);
        border-radius: 20px;
        cursor: pointer;
        transition: background 0.2s;
      }
      .orb-toggle-slider::before {
        content: '';
        position: absolute;
        width: 14px; height: 14px;
        left: 3px; top: 3px;
        background: white;
        border-radius: 50%;
        transition: transform 0.2s;
      }
      .orb-toggle input:checked + .orb-toggle-slider { background: var(--orb-accent); }
      .orb-toggle input:checked + .orb-toggle-slider::before { transform: translateX(16px); }

      /* ── Message Logger ── */
      .orb-log-toolbar {
        display: flex;
        gap: 8px;
        margin-bottom: 14px;
        align-items: center;
      }
      .orb-log-search {
        flex: 1;
        background: var(--orb-bg2);
        border: 1px solid var(--orb-border);
        border-radius: var(--orb-radius-sm);
        color: var(--orb-text);
        padding: 7px 12px;
        font-size: 13px;
        outline: none;
        font-family: var(--orb-font);
      }
      .orb-log-search:focus { border-color: var(--orb-accent); }
      .orb-btn {
        background: var(--orb-surface);
        border: 1px solid var(--orb-border);
        border-radius: var(--orb-radius-sm);
        color: var(--orb-text2);
        padding: 7px 14px;
        font-size: 12px;
        cursor: pointer;
        font-family: var(--orb-font);
        transition: background 0.12s, color 0.12s, border-color 0.12s;
      }
      .orb-btn:hover { background: var(--orb-bg3); color: var(--orb-text); border-color: var(--orb-accent); }
      .orb-btn.danger { color: var(--orb-danger); }
      .orb-btn.danger:hover { border-color: var(--orb-danger); }

      .orb-log-list {
        display: flex;
        flex-direction: column;
        gap: 6px;
        max-height: 420px;
        overflow-y: auto;
        scrollbar-width: thin;
        scrollbar-color: var(--orb-border) transparent;
      }
      .orb-log-entry {
        background: var(--orb-bg2);
        border: 1px solid var(--orb-border);
        border-radius: var(--orb-radius-sm);
        padding: 10px 12px;
        font-size: 12.5px;
      }
      .orb-log-entry.deleted { border-color: rgba(224,92,106,0.4); background: rgba(224,92,106,0.06); }
      .orb-log-entry.edited  { border-color: rgba(240,160,74,0.4);  background: rgba(240,160,74,0.06);  }
      .orb-log-meta {
        display: flex;
        gap: 10px;
        align-items: center;
        margin-bottom: 4px;
      }
      .orb-log-author { font-weight: 700; color: var(--orb-accent2); font-size: 12px; }
      .orb-log-time   { color: var(--orb-text2); font-size: 10.5px; }
      .orb-log-badge  {
        font-size: 9.5px;
        font-weight: 700;
        letter-spacing: 0.06em;
        text-transform: uppercase;
        padding: 2px 6px;
        border-radius: 4px;
        margin-left: auto;
      }
      .orb-log-badge.deleted { background: rgba(224,92,106,0.2); color: var(--orb-danger); }
      .orb-log-badge.edited  { background: rgba(240,160,74,0.2);  color: var(--orb-warn);   }
      .orb-log-text { color: var(--orb-text); line-height: 1.5; }
      .orb-log-text.strike { text-decoration: line-through; opacity: 0.6; }
      .orb-log-edit-new { color: var(--orb-warn); margin-top: 4px; font-size: 12px; }
      .orb-empty { color: var(--orb-text2); font-size: 13px; text-align: center; padding: 40px 0; }

      /* ── Theme Tab ── */
      .orb-theme-preview {
        border-radius: var(--orb-radius);
        overflow: hidden;
        border: 1px solid var(--orb-border);
        margin-bottom: 20px;
      }
      .orb-theme-cards {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 10px;
        margin-bottom: 16px;
      }
      .orb-theme-card {
        background: var(--orb-bg2);
        border: 2px solid var(--orb-border);
        border-radius: var(--orb-radius);
        padding: 14px;
        cursor: pointer;
        transition: border-color 0.15s;
        font-size: 13px;
        color: var(--orb-text2);
      }
      .orb-theme-card:hover { border-color: var(--orb-accent); }
      .orb-theme-card.selected { border-color: var(--orb-accent); color: var(--orb-text); }
      .orb-theme-card-name { font-weight: 700; color: var(--orb-text); margin-bottom: 4px; font-size: 13.5px; }
      .orb-theme-swatch {
        display: flex;
        gap: 4px;
        margin-top: 8px;
      }
      .orb-swatch { width: 18px; height: 18px; border-radius: 50%; }

      .orb-css-editor {
        width: 100%;
        min-height: 180px;
        background: var(--orb-bg2);
        border: 1px solid var(--orb-border);
        border-radius: var(--orb-radius-sm);
        color: var(--orb-text);
        font-family: 'JetBrains Mono', 'Fira Code', monospace;
        font-size: 12px;
        padding: 12px;
        resize: vertical;
        outline: none;
        line-height: 1.6;
        box-sizing: border-box;
      }
      .orb-css-editor:focus { border-color: var(--orb-accent); }

      /* ── Floating Button ── */
      #orbcord-fab {
        position: fixed;
        bottom: 22px;
        right: 22px;
        width: 42px;
        height: 42px;
        border-radius: 50%;
        background: var(--orb-accent);
        border: none;
        cursor: pointer;
        z-index: 99998;
        box-shadow: 0 4px 20px rgba(123,104,238,0.5);
        display: flex;
        align-items: center;
        justify-content: center;
        transition: transform 0.15s, box-shadow 0.15s;
      }
      #orbcord-fab:hover {
        transform: scale(1.08);
        box-shadow: 0 6px 28px rgba(123,104,238,0.65);
      }

      /* ── Close btn ── */
      #orbcord-close {
        position: absolute;
        top: 14px;
        right: 14px;
        background: none;
        border: none;
        color: var(--orb-text2);
        font-size: 20px;
        cursor: pointer;
        line-height: 1;
        padding: 4px;
      }
      #orbcord-close:hover { color: var(--orb-text); }

      /* ── About Tab ── */
      .orb-about-hero {
        display: flex;
        align-items: center;
        gap: 16px;
        margin-bottom: 20px;
        padding: 20px;
        background: var(--orb-bg2);
        border: 1px solid var(--orb-border);
        border-radius: var(--orb-radius);
      }
      .orb-about-name { font-size: 22px; font-weight: 800; color: var(--orb-accent2); }
      .orb-about-sub  { font-size: 13px; color: var(--orb-text2); margin-top: 2px; }
      .orb-info-row {
        display: flex;
        justify-content: space-between;
        align-items: center;
        padding: 10px 0;
        border-bottom: 1px solid var(--orb-border);
        font-size: 13px;
      }
      .orb-info-label { color: var(--orb-text2); }
      .orb-info-value { color: var(--orb-text); font-weight: 600; }

      /* scrollbar polish on log list */
      .orb-log-list::-webkit-scrollbar { width: 4px; }
      .orb-log-list::-webkit-scrollbar-thumb { background: var(--orb-border); border-radius: 2px; }

      /* ── injected theme style tag ── */
      #orbcord-custom-css { }
    `);
  }

  // ─────────────────────────────────────────────
  //  SVG ASSETS
  // ─────────────────────────────────────────────

  const SVG = {
    logo: `<svg width="28" height="28" viewBox="0 0 28 28" fill="none" xmlns="http://www.w3.org/2000/svg">
      <circle cx="14" cy="14" r="13" fill="#13162b" stroke="#7b68ee" stroke-width="1.5"/>
      <ellipse cx="14" cy="14" rx="8" ry="4.5" stroke="#9b8ff8" stroke-width="1.2" fill="none" transform="rotate(-30 14 14)"/>
      <ellipse cx="14" cy="14" rx="8" ry="4.5" stroke="#7b68ee" stroke-width="1" fill="none" stroke-dasharray="2 2" transform="rotate(60 14 14)"/>
      <circle cx="14" cy="14" r="3.5" fill="#9b8ff8"/>
      <circle cx="20.5" cy="10" r="1.4" fill="#f0a04a"/>
    </svg>`,

    themePreview: (bg1, bg2, accent, text) => `<svg width="100%" height="100" viewBox="0 0 400 100" xmlns="http://www.w3.org/2000/svg">
      <rect width="400" height="100" fill="${bg1}"/>
      <rect x="0" y="0" width="80" height="100" fill="${bg2}"/>
      <rect x="90" y="12" width="200" height="14" rx="4" fill="${accent}" opacity="0.15"/>
      <rect x="90" y="12" width="200" height="14" rx="4" fill="none" stroke="${accent}" stroke-width="0.8" opacity="0.4"/>
      <text x="96" y="23.5" fill="${text}" font-size="8" font-family="Inter,sans-serif" opacity="0.7"># general</text>
      <rect x="90" y="34" width="260" height="40" rx="6" fill="${bg2}" opacity="0.8"/>
      <circle cx="104" cy="54" r="8" fill="${accent}" opacity="0.6"/>
      <text x="104" y="57.5" fill="white" font-size="8" font-family="Inter,sans-serif" text-anchor="middle">O</text>
      <text x="118" y="50" fill="${text}" font-size="7.5" font-family="Inter,sans-serif" font-weight="bold" opacity="0.9">OrbUser</text>
      <text x="118" y="61" fill="${text}" font-size="7" font-family="Inter,sans-serif" opacity="0.6">hey this theme is bussin fr</text>
      <rect x="90" y="80" width="260" height="14" rx="4" fill="${bg2}" opacity="0.5"/>
      <text x="96" y="90" fill="${text}" font-size="6.5" font-family="Inter,sans-serif" opacity="0.4">Message Orbit…</text>
      <circle cx="2" cy="20" r="3" fill="${accent}" opacity="0.5"/>
      <circle cx="2" cy="40" r="3" fill="${accent}" opacity="0.3"/>
      <circle cx="2" cy="60" r="3" fill="#57c78b" opacity="0.5"/>
    </svg>`,

    iconPlugins: `<svg class="orb-nav-icon" viewBox="0 0 16 16" fill="currentColor"><path d="M6 1a1 1 0 0 0-1 1v1H3a1 1 0 0 0-1 1v9a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1V4a1 1 0 0 0-1-1h-2V2a1 1 0 0 0-1-1H6zm0 1h4v1H6V2zM3 4h10v9H3V4zm4 2v2H5v1h2v2h1v-2h2V8H8V6H7z"/></svg>`,
    iconLogger: `<svg class="orb-nav-icon" viewBox="0 0 16 16" fill="currentColor"><path d="M2 2h12v1H2V2zm0 3h12v1H2V5zm0 3h8v1H2V8zm0 3h10v1H2v-1z"/></svg>`,
    iconTheme:  `<svg class="orb-nav-icon" viewBox="0 0 16 16" fill="currentColor"><path d="M8 1a7 7 0 1 0 0 14A7 7 0 0 0 8 1zM3.5 8A4.5 4.5 0 0 1 8 3.5v9A4.5 4.5 0 0 1 3.5 8z"/></svg>`,
    iconAbout:  `<svg class="orb-nav-icon" viewBox="0 0 16 16" fill="currentColor"><path d="M8 1a7 7 0 1 0 0 14A7 7 0 0 0 8 1zm0 3a1 1 0 1 1 0 2 1 1 0 0 1 0-2zm-1 4h2v4H7V8z"/></svg>`,
  };

  // ─────────────────────────────────────────────
  //  THEMES
  // ─────────────────────────────────────────────

  const THEMES = {
    'orb-space': {
      name: 'Orb Space',
      desc: 'Deep space purple — the default',
      swatches: ['#0d0f1a', '#7b68ee', '#9b8ff8', '#f0a04a'],
      vars: {
        '--orb-bg': '#0d0f1a', '--orb-bg2': '#13162b', '--orb-bg3': '#1a1e38',
        '--orb-surface': '#1f2440', '--orb-border': '#2e345a',
        '--orb-accent': '#7b68ee', '--orb-accent2': '#9b8ff8',
        '--orb-accent-glow': 'rgba(123,104,238,0.35)',
      },
      preview: ['#0d0f1a', '#13162b', '#7b68ee', '#e8e9f4'],
    },
    'orb-midnight': {
      name: 'Midnight Teal',
      desc: 'Dark teal for late-night orbit sessions',
      swatches: ['#061419', '#00b4c8', '#00d4e8', '#57c78b'],
      vars: {
        '--orb-bg': '#061419', '--orb-bg2': '#091e24', '--orb-bg3': '#0d2830',
        '--orb-surface': '#102f38', '--orb-border': '#1a4452',
        '--orb-accent': '#00b4c8', '--orb-accent2': '#00d4e8',
        '--orb-accent-glow': 'rgba(0,180,200,0.3)',
      },
      preview: ['#061419', '#091e24', '#00b4c8', '#e0f7fa'],
    },
    'orb-rose': {
      name: 'Rose Nova',
      desc: 'Warm rose-pink accent on deep charcoal',
      swatches: ['#120a0f', '#d4567a', '#e87fa3', '#f0a04a'],
      vars: {
        '--orb-bg': '#120a0f', '--orb-bg2': '#1c0f17', '--orb-bg3': '#261520',
        '--orb-surface': '#2e1927', '--orb-border': '#4a2238',
        '--orb-accent': '#d4567a', '--orb-accent2': '#e87fa3',
        '--orb-accent-glow': 'rgba(212,86,122,0.3)',
      },
      preview: ['#120a0f', '#1c0f17', '#d4567a', '#fce4ec'],
    },
    'orb-ash': {
      name: 'Ash Monochrome',
      desc: 'Clean grayscale for minimal vibes',
      swatches: ['#0a0a0a', '#3c3c3c', '#888', '#ccc'],
      vars: {
        '--orb-bg': '#0a0a0a', '--orb-bg2': '#141414', '--orb-bg3': '#1e1e1e',
        '--orb-surface': '#242424', '--orb-border': '#333',
        '--orb-accent': '#777', '--orb-accent2': '#aaa',
        '--orb-accent-glow': 'rgba(150,150,150,0.2)',
      },
      preview: ['#0a0a0a', '#141414', '#888', '#e0e0e0'],
    },
  };

  function applyTheme(id) {
    const theme = THEMES[id];
    if (!theme) return;
    const root = document.documentElement;
    Object.entries(theme.vars).forEach(([k, v]) => root.style.setProperty(k, v));
    OrbCord.setSetting('activeTheme', id);
  }

  function applyCustomCSS(css) {
    let tag = document.getElementById('orbcord-custom-css');
    if (!tag) {
      tag = document.createElement('style');
      tag.id = 'orbcord-custom-css';
      document.head.appendChild(tag);
    }
    tag.textContent = css;
    OrbCord.setSetting('customCSS', css);
  }

  // ─────────────────────────────────────────────
  //  MESSAGE OBSERVER — patches mutation observer
  //  to intercept Orbit's DOM message renders
  // ─────────────────────────────────────────────

  function patchMessageObserver() {
    // watch for new messages added to the DOM
    const obs = new MutationObserver((mutations) => {
      mutations.forEach(m => {
        m.addedNodes.forEach(node => {
          if (node.nodeType !== 1) return;
          const msgEl = node.matches?.('[class*="message"]') ? node
            : node.querySelector?.('[class*="message"]');
          if (!msgEl) return;

          const authorEl = msgEl.querySelector('[class*="author"], [class*="user"], [class*="username"]');
          const bodyEl   = msgEl.querySelector('[class*="content"], [class*="body"], [class*="text"], p');
          const timeEl   = msgEl.querySelector('time, [class*="time"], [class*="stamp"]');

          if (!bodyEl) return;

          const msg = {
            id: msgEl.dataset.msgId || msgEl.id || Math.random().toString(36).slice(2),
            author: authorEl?.textContent?.trim() || 'Unknown',
            content: bodyEl?.textContent?.trim() || '',
            time: timeEl?.textContent?.trim() || new Date().toLocaleTimeString(),
            type: 'send',
          };

          // tag DOM so we can track deletes/edits
          if (!msgEl.dataset.orbId) {
            msgEl.dataset.orbId = msg.id;
            msgEl.dataset.orbContent = msg.content;
          }

          OrbCord.logMessage(msg);
        });

        // detect removed nodes (deletes)
        m.removedNodes.forEach(node => {
          if (node.nodeType !== 1) return;
          const orbId = node.dataset?.orbId;
          if (!orbId) return;
          const original = OrbCord.messageLog.find(l => l.id === orbId);
          if (!original) return;
          OrbCord.logMessage({
            ...original,
            type: 'delete',
            id: orbId + '_del_' + Date.now(),
          });
        });
      });
    });

    const tryAttach = () => {
      const container = document.querySelector(
        '[class*="messages"], [class*="chat"], [class*="channel"], main, #app'
      );
      if (container) {
        obs.observe(container, { childList: true, subtree: true, characterData: true });
        console.log('[OrbCord] Message observer attached to', container.tagName);
      } else {
        setTimeout(tryAttach, 1000);
      }
    };
    tryAttach();
  }

  // ─────────────────────────────────────────────
  //  UI
  // ─────────────────────────────────────────────

  const UI = {
    panel: null,
    activeTab: 'plugins',
    logFilter: '',

    mount() {
      // FAB
      const fab = document.createElement('button');
      fab.id = 'orbcord-fab';
      fab.title = 'OrbCord Settings';
      fab.innerHTML = SVG.logo;
      fab.addEventListener('click', () => UI.open());
      document.body.appendChild(fab);

      // Panel
      const panel = document.createElement('div');
      panel.id = 'orbcord-panel';
      panel.innerHTML = this._buildPanelHTML();
      document.body.appendChild(panel);
      this.panel = panel;

      panel.addEventListener('click', e => {
        if (e.target === panel) this.close();
      });
      panel.querySelector('#orbcord-close').addEventListener('click', () => this.close());

      this._wireNav();
      this._populatePlugins();
      this._populateLogger();
      this._populateTheme();
      this._populateAbout();

      // restore theme
      const savedTheme = OrbCord.getSetting('activeTheme', 'orb-space');
      applyTheme(savedTheme);

      const savedCSS = OrbCord.getSetting('customCSS', '');
      if (savedCSS) applyCustomCSS(savedCSS);
    },

    open() {
      this.panel.classList.add('open');
      this.switchTab(this.activeTab);
    },
    close() { this.panel.classList.remove('open'); },

    _buildPanelHTML() {
      return `
        <div id="orbcord-window">
          <div id="orbcord-sidebar">
            <div class="orb-logo">
              ${SVG.logo}
              <div>
                <div class="orb-logo-text">OrbCord</div>
                <div class="orb-logo-ver">v${OrbCord.version}</div>
              </div>
            </div>
            <div class="orb-nav-label">Settings</div>
            <div class="orb-nav-btn active" data-tab="plugins">${SVG.iconPlugins} Plugins</div>
            <div class="orb-nav-btn" data-tab="logger">${SVG.iconLogger} Message Logger</div>
            <div class="orb-nav-btn" data-tab="theme">${SVG.iconTheme} Themes</div>
            <div class="orb-nav-btn" data-tab="about">${SVG.iconAbout} About</div>
          </div>
          <div id="orbcord-content" style="position:relative;">
            <button id="orbcord-close">✕</button>
            <div class="orb-tab active" id="orb-tab-plugins"></div>
            <div class="orb-tab" id="orb-tab-logger"></div>
            <div class="orb-tab" id="orb-tab-theme"></div>
            <div class="orb-tab" id="orb-tab-about"></div>
          </div>
        </div>
      `;
    },

    _wireNav() {
      this.panel.querySelectorAll('.orb-nav-btn').forEach(btn => {
        btn.addEventListener('click', () => this.switchTab(btn.dataset.tab));
      });
    },

    switchTab(tab) {
      this.activeTab = tab;
      this.panel.querySelectorAll('.orb-nav-btn').forEach(b =>
        b.classList.toggle('active', b.dataset.tab === tab));
      this.panel.querySelectorAll('.orb-tab').forEach(t =>
        t.classList.toggle('active', t.id === 'orb-tab-' + tab));
      if (tab === 'logger') this._populateLogger();
    },

    // ── Plugins Tab ──

    _populatePlugins() {
      const tab = document.getElementById('orb-tab-plugins');
      tab.innerHTML = `
        <div class="orb-tab-header">Plugins</div>
        <div class="orb-tab-desc">Enable or disable OrbCord plugins. Changes take effect immediately.</div>
        <div class="orb-plugin-grid" id="orb-plugin-grid"></div>
      `;
      this.refreshPluginList = () => this._renderPluginCards();
      this._renderPluginCards();
    },

    _renderPluginCards() {
      const grid = document.getElementById('orb-plugin-grid');
      if (!grid) return;
      grid.innerHTML = '';
      Object.values(OrbCord.plugins).forEach(p => {
        const card = document.createElement('div');
        card.className = 'orb-plugin-card' + (p._enabled ? ' enabled' : '');
        card.dataset.pid = p.id;
        card.innerHTML = `
          <div class="orb-plugin-name">${p.name}</div>
          <div class="orb-plugin-desc">${p.description}</div>
          <div class="orb-plugin-footer">
            <span class="orb-plugin-author">by ${p.author}</span>
            <label class="orb-toggle" title="${p._enabled ? 'Disable' : 'Enable'}">
              <input type="checkbox" ${p._enabled ? 'checked' : ''} data-pid="${p.id}"/>
              <span class="orb-toggle-slider"></span>
            </label>
          </div>
        `;
        card.querySelector('input').addEventListener('change', e => {
          if (e.target.checked) OrbCord.enablePlugin(p.id);
          else OrbCord.disablePlugin(p.id);
          card.classList.toggle('enabled', e.target.checked);
        });
        grid.appendChild(card);
      });
    },

    // ── Logger Tab ──

    _populateLogger() {
      const tab = document.getElementById('orb-tab-logger');
      tab.innerHTML = `
        <div class="orb-tab-header">Message Logger</div>
        <div class="orb-tab-desc">All messages seen this session, including deleted and edited.</div>
        <div class="orb-log-toolbar">
          <input class="orb-log-search" id="orb-log-search" placeholder="Filter by user or content…" value="${this.logFilter}"/>
          <button class="orb-btn" id="orb-log-export">Export JSON</button>
          <button class="orb-btn danger" id="orb-log-clear">Clear</button>
        </div>
        <div class="orb-log-list" id="orb-log-list"></div>
      `;
      tab.querySelector('#orb-log-search').addEventListener('input', e => {
        this.logFilter = e.target.value;
        this._renderLog();
      });
      tab.querySelector('#orb-log-clear').addEventListener('click', () => {
        OrbCord.messageLog = [];
        this._renderLog();
      });
      tab.querySelector('#orb-log-export').addEventListener('click', () => {
        const blob = new Blob([JSON.stringify(OrbCord.messageLog, null, 2)], { type: 'application/json' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = 'orbcord-log-' + Date.now() + '.json';
        a.click();
      });
      this._renderLog();
    },

    _renderLog() {
      const list = document.getElementById('orb-log-list');
      if (!list) return;
      const q = this.logFilter.toLowerCase();
      const filtered = OrbCord.messageLog.filter(m =>
        !q || m.author.toLowerCase().includes(q) || m.content.toLowerCase().includes(q)
      ).slice().reverse();

      if (!filtered.length) {
        list.innerHTML = '<div class="orb-empty">No messages logged yet — chat something!</div>';
        return;
      }

      list.innerHTML = '';
      filtered.forEach(m => {
        const el = document.createElement('div');
        const cls = m.type === 'delete' ? 'deleted' : m.type === 'edit' ? 'edited' : '';
        el.className = 'orb-log-entry ' + cls;
        const badge = m.type === 'delete'
          ? '<span class="orb-log-badge deleted">Deleted</span>'
          : m.type === 'edit'
          ? '<span class="orb-log-badge edited">Edited</span>'
          : '';
        el.innerHTML = `
          <div class="orb-log-meta">
            <span class="orb-log-author">${_esc(m.author)}</span>
            <span class="orb-log-time">${_esc(m.time)}</span>
            ${badge}
          </div>
          <div class="orb-log-text ${m.type === 'delete' ? 'strike' : ''}">${_esc(m.content)}</div>
          ${m.newContent ? `<div class="orb-log-edit-new">→ ${_esc(m.newContent)}</div>` : ''}
        `;
        list.appendChild(el);
      });
    },

    // ── Theme Tab ──

    _populateTheme() {
      const tab = document.getElementById('orb-tab-theme');
      const active = OrbCord.getSetting('activeTheme', 'orb-space');
      const cards = Object.entries(THEMES).map(([id, t]) => `
        <div class="orb-theme-card ${id === active ? 'selected' : ''}" data-theme-id="${id}">
          <div class="orb-theme-card-name">${t.name}</div>
          <div>${t.desc}</div>
          <div class="orb-theme-swatch">
            ${t.swatches.map(c => `<div class="orb-swatch" style="background:${c}"></div>`).join('')}
          </div>
        </div>
      `).join('');

      const preview = THEMES[active].preview;

      tab.innerHTML = `
        <div class="orb-tab-header">Themes</div>
        <div class="orb-tab-desc">Pick a theme or write custom CSS to make Orbit yours.</div>
        <div class="orb-theme-preview" id="orb-theme-preview">
          ${SVG.themePreview(...preview)}
        </div>
        <div class="orb-theme-cards" id="orb-theme-cards">${cards}</div>
        <div style="margin-bottom:8px;font-size:12.5px;color:var(--orb-text2);font-weight:600;">Custom CSS</div>
        <textarea class="orb-css-editor" id="orb-css-editor" placeholder="/* paste your CSS overrides here — applied live */">${OrbCord.getSetting('customCSS', '')}</textarea>
        <div style="display:flex;gap:8px;margin-top:10px;">
          <button class="orb-btn" id="orb-css-apply">Apply CSS</button>
          <button class="orb-btn danger" id="orb-css-clear">Clear CSS</button>
        </div>
      `;

      tab.querySelectorAll('.orb-theme-card').forEach(card => {
        card.addEventListener('click', () => {
          tab.querySelectorAll('.orb-theme-card').forEach(c => c.classList.remove('selected'));
          card.classList.add('selected');
          const tid = card.dataset.themeId;
          applyTheme(tid);
          const p = THEMES[tid].preview;
          tab.querySelector('#orb-theme-preview').innerHTML = SVG.themePreview(...p);
        });
      });

      tab.querySelector('#orb-css-apply').addEventListener('click', () => {
        const css = tab.querySelector('#orb-css-editor').value;
        applyCustomCSS(css);
      });
      tab.querySelector('#orb-css-clear').addEventListener('click', () => {
        tab.querySelector('#orb-css-editor').value = '';
        applyCustomCSS('');
      });
    },

    // ── About Tab ──

    _populateAbout() {
      const tab = document.getElementById('orb-tab-about');
      tab.innerHTML = `
        <div class="orb-about-hero">
          ${SVG.logo.replace('width="28"', 'width="48"').replace('height="28"', 'height="48"')}
          <div>
            <div class="orb-about-name">OrbCord</div>
            <div class="orb-about-sub">Vencord-style enhancement layer for Orbit chat</div>
          </div>
        </div>
        <div class="orb-info-row"><span class="orb-info-label">Version</span><span class="orb-info-value">${OrbCord.version}</span></div>
        <div class="orb-info-row"><span class="orb-info-label">Target</span><span class="orb-info-value">Orbit Chat (tornadopoopy.github.io/Orbit)</span></div>
        <div class="orb-info-row"><span class="orb-info-label">Runtime</span><span class="orb-info-value">Tampermonkey / Violentmonkey / Greasemonkey</span></div>
        <div class="orb-info-row"><span class="orb-info-label">Plugins loaded</span><span class="orb-info-value" id="orb-about-pcount">—</span></div>
        <div class="orb-info-row"><span class="orb-info-label">Messages logged</span><span class="orb-info-value" id="orb-about-mcount">—</span></div>
        <div style="margin-top:16px;font-size:12px;color:var(--orb-text2);line-height:1.6;">
          OrbCord injects plugins, themes, and a message logger into Orbit.<br>
          No data leaves your browser. Everything is stored locally via GM_setValue.
        </div>
      `;
      setInterval(() => {
        const pc = document.getElementById('orb-about-pcount');
        const mc = document.getElementById('orb-about-mcount');
        if (pc) pc.textContent = Object.keys(OrbCord.plugins).length;
        if (mc) mc.textContent = OrbCord.messageLog.length;
      }, 500);
    },
  };

  // ─────────────────────────────────────────────
  //  HELPERS
  // ─────────────────────────────────────────────

  function _esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  // ─────────────────────────────────────────────
  //  BUILT-IN PLUGINS
  // ─────────────────────────────────────────────

  function registerAllPlugins() {

    // ── MessageLogger ──
    OrbCord.registerPlugin({
      id: 'MessageLogger',
      name: 'Message Logger',
      description: 'Logs all messages, edits, and deletes in the Message Logger tab. The backbone of OrbCord.',
      author: 'OrbCord',
      enabledByDefault: true,
      _onLog(msg) {
        // refresh logger panel if it's open
        if (OrbCord.getSetting('activeTab', '') === 'logger') {
          UI._renderLog?.();
        }
      },
      onLoad() { console.log('[OrbCord] MessageLogger on'); },
      onUnload() { console.log('[OrbCord] MessageLogger off'); },
    });

    // ── BetterTimestamps ──
    OrbCord.registerPlugin({
      id: 'BetterTimestamps',
      name: 'Better Timestamps',
      description: 'Converts all message timestamps to your local time zone with a readable 12h format.',
      author: 'OrbCord',
      enabledByDefault: false,
      _style: null,
      onLoad() {
        const updateTimestamps = () => {
          document.querySelectorAll('time[datetime], [class*="time"][datetime]').forEach(el => {
            const dt = new Date(el.getAttribute('datetime'));
            if (!isNaN(dt)) {
              el.textContent = dt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true });
            }
          });
        };
        updateTimestamps();
        this._interval = setInterval(updateTimestamps, 3000);
      },
      onUnload() { clearInterval(this._interval); },
    });

    // ── CompactMode ──
    OrbCord.registerPlugin({
      id: 'CompactMode',
      name: 'Compact Mode',
      description: 'Reduces message padding and avatar size for a denser, IRC-style chat layout.',
      author: 'OrbCord',
      enabledByDefault: false,
      onLoad() {
        GM_addStyle(`
          [class*="message"] { padding: 2px 8px !important; }
          [class*="avatar"]  { width: 24px !important; height: 24px !important; }
          [class*="message-group"] { margin: 1px 0 !important; }
        `);
      },
      onUnload() { location.reload(); },
    });

    // ── Nitro Emotes ──
    OrbCord.registerPlugin({
      id: 'BigEmotes',
      name: 'Big Emotes',
      description: 'Makes standalone emoji in messages display at 2× size, like Discord Nitro.',
      author: 'OrbCord',
      enabledByDefault: false,
      _obs: null,
      onLoad() {
        const bigify = () => {
          document.querySelectorAll('[class*="content"], [class*="body"], [class*="message"] p').forEach(el => {
            if (el.dataset.orbBig) return;
            el.dataset.orbBig = '1';
            const text = el.textContent.trim();
            const emojiOnly = /^(\p{Emoji_Presentation}|\p{Extended_Pictographic}|\s)+$/u.test(text);
            if (emojiOnly && text.trim()) el.style.fontSize = '2em';
          });
        };
        bigify();
        this._obs = new MutationObserver(bigify);
        this._obs.observe(document.body, { childList: true, subtree: true });
      },
      onUnload() {
        this._obs?.disconnect();
        document.querySelectorAll('[data-orb-big]').forEach(el => {
          el.style.fontSize = '';
          delete el.dataset.orbBig;
        });
      },
    });

    // ── MentionHighlight ──
    OrbCord.registerPlugin({
      id: 'MentionHighlight',
      name: 'Mention Highlight',
      description: 'Highlights messages that contain your username in a soft accent glow.',
      author: 'OrbCord',
      enabledByDefault: false,
      _obs: null,
      onLoad() {
        const username = OrbCord.getSetting('username', '');
        if (!username) {
          const u = prompt('[OrbCord] MentionHighlight — enter your Orbit username:');
          if (u) OrbCord.setSetting('username', u.trim());
        }
        const name = OrbCord.getSetting('username', '').toLowerCase();
        const mark = () => {
          document.querySelectorAll('[class*="message"], [class*="content"]').forEach(el => {
            if (name && el.textContent.toLowerCase().includes(name)) {
              el.style.background = 'rgba(123,104,238,0.08)';
              el.style.borderLeft = '2px solid var(--orb-accent)';
            }
          });
        };
        mark();
        this._obs = new MutationObserver(mark);
        this._obs.observe(document.body, { childList: true, subtree: true });
      },
      onUnload() {
        this._obs?.disconnect();
        document.querySelectorAll('[class*="message"]').forEach(el => {
          el.style.background = '';
          el.style.borderLeft = '';
        });
      },
    });

    // ── SoundEffects ──
    OrbCord.registerPlugin({
      id: 'SoundEffects',
      name: 'Sound Effects',
      description: 'Plays a subtle ping when a new message arrives in chat.',
      author: 'OrbCord',
      enabledByDefault: false,
      _handler: null,
      onLoad() {
        this._handler = () => {
          try {
            const ctx = new (window.AudioContext || window.webkitAudioContext)();
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.type = 'sine';
            osc.frequency.setValueAtTime(880, ctx.currentTime);
            osc.frequency.exponentialRampToValueAtTime(440, ctx.currentTime + 0.12);
            gain.gain.setValueAtTime(0.08, ctx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.25);
            osc.start();
            osc.stop(ctx.currentTime + 0.25);
          } catch {}
        };
        // hook into OrbCord message log
        const orig = OrbCord.logMessage.bind(OrbCord);
        OrbCord.logMessage = (msg) => {
          orig(msg);
          if (msg.type === 'send') this._handler();
        };
      },
      onUnload() {
        // restore original
        OrbCord.logMessage = OrbCord._origLogMessage || OrbCord.logMessage;
      },
    });
    OrbCord._origLogMessage = OrbCord.logMessage.bind(OrbCord);

    // ── HideTyping ──
    OrbCord.registerPlugin({
      id: 'HideTyping',
      name: 'Hide Typing Indicators',
      description: 'Removes the "someone is typing…" indicator to reduce visual noise.',
      author: 'OrbCord',
      enabledByDefault: false,
      _style: null,
      onLoad() {
        const style = document.createElement('style');
        style.id = 'orbcord-hidetyping';
        style.textContent = '[class*="typing"], [class*="isTyping"], [class*="typing-indicator"] { display: none !important; }';
        document.head.appendChild(style);
      },
      onUnload() {
        document.getElementById('orbcord-hidetyping')?.remove();
      },
    });

    // ── InvisibleMode ──
    OrbCord.registerPlugin({
      id: 'InvisibleMode',
      name: 'Invisible Mode',
      description: 'Hides your online presence indicator dot from view.',
      author: 'OrbCord',
      enabledByDefault: false,
      onLoad() {
        const style = document.createElement('style');
        style.id = 'orbcord-invis';
        style.textContent = '[class*="status"], [class*="presence"], [class*="online"] { display: none !important; }';
        document.head.appendChild(style);
      },
      onUnload() { document.getElementById('orbcord-invis')?.remove(); },
    });

    // ── MessageActions ──
    OrbCord.registerPlugin({
      id: 'QuickReact',
      name: 'Quick React',
      description: 'Adds a 👍 button on message hover for quick reaction — cosmetic UI demo.',
      author: 'OrbCord',
      enabledByDefault: false,
      _obs: null,
      onLoad() {
        const style = document.createElement('style');
        style.id = 'orbcord-qr-style';
        style.textContent = `
          [data-orb-qr-host] { position: relative; }
          .orb-quick-react {
            display: none;
            position: absolute;
            right: 8px; top: 50%; transform: translateY(-50%);
            background: var(--orb-bg2);
            border: 1px solid var(--orb-border);
            border-radius: 20px;
            padding: 2px 8px;
            cursor: pointer;
            font-size: 14px;
            z-index: 10;
          }
          [data-orb-qr-host]:hover .orb-quick-react { display: block; }
        `;
        document.head.appendChild(style);

        const addBtn = () => {
          document.querySelectorAll('[class*="message"]').forEach(el => {
            if (el.dataset.orbQrHost) return;
            el.dataset.orbQrHost = '1';
            const btn = document.createElement('span');
            btn.className = 'orb-quick-react';
            btn.textContent = '👍';
            btn.title = 'Quick React';
            btn.addEventListener('click', () => { btn.textContent = '✅'; btn.style.cursor = 'default'; });
            el.appendChild(btn);
          });
        };
        addBtn();
        this._obs = new MutationObserver(addBtn);
        this._obs.observe(document.body, { childList: true, subtree: true });
      },
      onUnload() {
        this._obs?.disconnect();
        document.querySelectorAll('.orb-quick-react').forEach(el => el.remove());
        document.querySelectorAll('[data-orb-qr-host]').forEach(el => delete el.dataset.orbQrHost);
        document.getElementById('orbcord-qr-style')?.remove();
      },
    });
  }

  // ─────────────────────────────────────────────
  //  ORBIT SETTINGS SIDEBAR INJECTION
  //  Watches for Orbit's native settings panel
  //  and injects "Plugins" under the ORBIT section
  // ─────────────────────────────────────────────

  const SidebarInjector = {
    _injected: false,
    _panelOpen: false,

    init() {
      // watch for Orbit's settings modal/sidebar to appear
      const obs = new MutationObserver(() => this._tryInject());
      obs.observe(document.body, { childList: true, subtree: true });
      this._tryInject();
    },

    _tryInject() {
      if (this._injected) return;

      // find the sidebar — Orbit uses a nav list in its settings panel
      // targets: items containing "Advanced", "Orbit Bots", "Favorited Messages"
      const allLinks = [...document.querySelectorAll(
        'nav a, nav li, [class*="sidebar"] a, [class*="sidebar"] li, ' +
        '[class*="settings"] a, [class*="settings"] li, ' +
        '[class*="nav"] a, [class*="nav"] li'
      )];

      // find "Advanced" to anchor after APP SETTINGS block
      const advancedEl = allLinks.find(el =>
        el.textContent.trim() === 'Advanced'
      );
      // find "Orbit Bots" to anchor within ORBIT section
      const orbitBotsEl = allLinks.find(el =>
        el.textContent.trim() === 'Orbit Bots'
      );
      // fallback: "Favorited Messages"
      const favMsgEl = allLinks.find(el =>
        el.textContent.trim() === 'Favorited Messages'
      );

      const anchor = orbitBotsEl || favMsgEl || advancedEl;
      if (!anchor) return;

      // already injected?
      if (document.querySelector('[data-orbcord-nav]')) {
        this._injected = true;
        return;
      }

      // --- build the nav items to inject ---
      const parent = anchor.parentElement;
      const isListItem = anchor.tagName === 'LI' || anchor.parentElement?.tagName === 'LI';

      // clone Orbit's style from an existing item
      const refItem = anchor.cloneNode(true);

      // create section label "ORBCORD" if it doesn't exist
      const label = this._buildLabel(anchor, 'ORBCORD');
      const pluginsItem  = this._buildNavItem(anchor, 'Plugins',        () => OrbCordUI.openTab('plugins'));
      const loggerItem   = this._buildNavItem(anchor, 'Message Logger', () => OrbCordUI.openTab('logger'));
      const themeItem    = this._buildNavItem(anchor, 'Themes',         () => OrbCordUI.openTab('theme'));

      // inject before anchor (Orbit Bots or Favorited Messages), or after Advanced
      const insertBefore = orbitBotsEl || favMsgEl;
      if (insertBefore) {
        parent.insertBefore(label,       insertBefore);
        parent.insertBefore(pluginsItem, insertBefore);
        parent.insertBefore(loggerItem,  insertBefore);
        parent.insertBefore(themeItem,   insertBefore);
      } else {
        // insert after Advanced
        const after = advancedEl.nextSibling;
        parent.insertBefore(themeItem,   after);
        parent.insertBefore(loggerItem,  after);
        parent.insertBefore(pluginsItem, after);
        parent.insertBefore(label,       after);
      }

      this._injected = true;
      console.log('[OrbCord] Injected into Orbit settings sidebar');

      // re-inject if nav re-renders (SPA navigation)
      setTimeout(() => { this._injected = false; }, 2000);
    },

    _buildLabel(ref, text) {
      // find existing section label (e.g. "ORBIT", "APP SETTINGS") to clone its style
      const existingLabel = document.querySelector(
        '[class*="section"], [class*="category"], [class*="label"], ' +
        '[class*="header"][class*="nav"], [class*="group-label"]'
      );
      const el = existingLabel ? existingLabel.cloneNode(true) : document.createElement('div');
      el.textContent = text;
      el.dataset.orbcordNav = 'label';
      el.style.cssText += `
        font-size: 10px !important;
        font-weight: 700 !important;
        letter-spacing: 0.08em !important;
        text-transform: uppercase !important;
        color: var(--orb-accent2, #9b8ff8) !important;
        padding: 16px 10px 4px !important;
        pointer-events: none !important;
      `;
      return el;
    },

    _buildNavItem(ref, text, onClick) {
      const el = ref.cloneNode(true);
      el.textContent = text;
      el.dataset.orbcordNav = text.replace(/\s+/g, '-').toLowerCase();
      el.removeAttribute('href');
      el.style.cssText += `cursor: pointer !important;`;

      // strip any active class from the clone
      el.classList.remove(...[...el.classList].filter(c =>
        c.includes('active') || c.includes('selected') || c.includes('current')
      ));

      el.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        // highlight active
        document.querySelectorAll('[data-orbcord-nav]').forEach(n => {
          n.style.color = '';
          n.style.background = '';
        });
        el.style.color = 'var(--orb-accent2, #9b8ff8)';
        el.style.background = 'rgba(123,104,238,0.1)';
        onClick();
      });

      return el;
    },
  };

  // ─────────────────────────────────────────────
  //  ORBCORD UI — floating panel (opens on nav click)
  // ─────────────────────────────────────────────

  const OrbCordUI = {
    _mounted: false,
    _activeTab: 'plugins',

    openTab(tab) {
      if (!this._mounted) this._mount();
      this._activeTab = tab;
      UI.activeTab = tab;
      UI.open();
      UI.switchTab(tab);
    },

    _mount() {
      UI.mount();
      this._mounted = true;
      // hide FAB since we're native in the sidebar now
      const fab = document.getElementById('orbcord-fab');
      if (fab) fab.style.display = 'none';
    },
  };

  // keep FAB as backup if sidebar never injects
  const _origMount = UI.mount.bind(UI);
  UI.mount = function () {
    _origMount();
    // FAB stays visible until sidebar injects
  };

  // ─────────────────────────────────────────────
  //  BOOT
  // ─────────────────────────────────────────────

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => OrbCord.init());
  } else {
    OrbCord.init();
  }

  window.__OrbCord = OrbCord;

  // boot sidebar injector separately — it watches for settings to open
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => SidebarInjector.init());
  } else {
    SidebarInjector.init();
  }

})();
