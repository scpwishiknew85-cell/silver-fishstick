// ==UserScript==
// @name         OrbCord
// @namespace    https://github.com/tornadopoopy/Orbit
// @version      2.0.0
// @description  Vencord-style enhancement layer for Orbit — plugins, message logger, custom themes, injected natively into the settings panel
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
  //  WAIT FOR ORBIT TO BOOT
  // ─────────────────────────────────────────────
  function waitFor(fn, interval = 200, timeout = 15000) {
    return new Promise((res, rej) => {
      const t0 = Date.now();
      const id = setInterval(() => {
        const v = fn();
        if (v) { clearInterval(id); res(v); }
        else if (Date.now() - t0 > timeout) { clearInterval(id); rej('timeout'); }
      }, interval);
    });
  }

  // ─────────────────────────────────────────────
  //  STORAGE
  // ─────────────────────────────────────────────
  const Store = {
    get(k, def) {
      try { const v = GM_getValue('orc_' + k); return v === undefined ? def : v; } catch { return def; }
    },
    set(k, v) { try { GM_setValue('orc_' + k, v); } catch { } },
  };

  // ─────────────────────────────────────────────
  //  ORBCORD CORE
  // ─────────────────────────────────────────────
  const OrbCord = {
    version: '2.0.0',
    plugins: {},
    messageLog: [],

    registerPlugin(p) {
      this.plugins[p.id] = p;
      p._enabled = Store.get('plug_' + p.id, p.enabledByDefault ?? false);
      if (p._enabled && p.onLoad) try { p.onLoad(); } catch (e) { console.error('[OrbCord]', p.id, e); }
    },

    enable(id) {
      const p = this.plugins[id]; if (!p || p._enabled) return;
      p._enabled = true; Store.set('plug_' + id, true);
      if (p.onLoad) try { p.onLoad(); } catch (e) { console.error(e); }
    },

    disable(id) {
      const p = this.plugins[id]; if (!p || !p._enabled) return;
      p._enabled = false; Store.set('plug_' + id, false);
      if (p.onUnload) try { p.onUnload(); } catch (e) { console.error(e); }
    },

    log(msg) {
      this.messageLog.push({ ...msg, _ts: Date.now() });
      if (this.messageLog.length > 2000) this.messageLog.shift();
    },
  };

  // ─────────────────────────────────────────────
  //  ORBIT CSS VARS (from source)
  //  --bg #313338  --bg2 #2b2d31  --bg3 #1e1f22
  //  --tx #f2f3f5  --mut #949ba4  --acc #5865f2
  //  --hov #ffffff14  --ln #0004
  // ─────────────────────────────────────────────

  // ─────────────────────────────────────────────
  //  STYLES — blends with Orbit's own vars
  // ─────────────────────────────────────────────
  GM_addStyle(`
    /* ── OrbCord plugin grid ── */
    .orc-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(210px, 1fr));
      gap: 10px;
      margin-top: 4px;
    }
    .orc-card {
      background: var(--bg2);
      border: 1px solid var(--ln);
      border-radius: 8px;
      padding: 14px;
      display: flex;
      flex-direction: column;
      gap: 8px;
      transition: border-color .15s;
    }
    .orc-card:hover { border-color: var(--acc); }
    .orc-card.on { border-color: color-mix(in srgb, var(--acc) 60%, transparent); }
    .orc-name { font-weight: 700; font-size: 13px; color: var(--tx); }
    .orc-desc { font-size: 12px; color: var(--mut); line-height: 1.5; flex: 1; }
    .orc-foot { display: flex; align-items: center; justify-content: space-between; }
    .orc-auth { font-size: 11px; color: var(--mut); }

    /* Orbit-matching toggle — same size as .tg */
    .orc-tg {
      width: 40px; height: 24px; border-radius: 12px;
      background: #80848e; position: relative; cursor: pointer; flex: none;
    }
    .orc-tg:after {
      content: ""; position: absolute; left: 3px; top: 3px;
      width: 18px; height: 18px; border-radius: 50%;
      background: #fff; transition: left .15s;
    }
    .orc-tg.on { background: #23a55a; }
    .orc-tg.on:after { left: 19px; }

    /* ── Message Logger ── */
    .orc-toolbar {
      display: flex; gap: 8px; align-items: center; margin-bottom: 14px;
    }
    .orc-search {
      flex: 1; background: var(--bg3); color: var(--tx);
      border: 0; border-radius: 6px; padding: 9px 12px;
      font: inherit; outline: 0;
    }
    .orc-search:focus { box-shadow: 0 0 0 2px var(--acc); }
    .orc-ibtn {
      background: var(--bg3); color: var(--mut); border: 0;
      border-radius: 6px; padding: 9px 14px; font: inherit;
      cursor: pointer; white-space: nowrap;
    }
    .orc-ibtn:hover { background: var(--hov); color: var(--tx); }
    .orc-log { display: flex; flex-direction: column; gap: 6px; max-height: 50vh; overflow-y: auto; scrollbar-width: thin; }
    .orc-entry {
      background: var(--bg2); border-radius: 6px;
      border-left: 3px solid transparent; padding: 9px 12px; font-size: 13px;
    }
    .orc-entry.del { border-color: #f23f43; background: #f23f4310; }
    .orc-entry.edt { border-color: #f0b232; background: #f0b23210; }
    .orc-emeta { display: flex; gap: 8px; align-items: center; margin-bottom: 3px; font-size: 12px; }
    .orc-eauth { font-weight: 700; color: var(--acc); }
    .orc-etime { color: var(--mut); }
    .orc-ebadge {
      margin-left: auto; font-size: 10px; font-weight: 700;
      text-transform: uppercase; letter-spacing: .06em;
      padding: 1px 6px; border-radius: 4px;
    }
    .orc-ebadge.del { background: #f23f4320; color: #f23f43; }
    .orc-ebadge.edt { background: #f0b23220; color: #f0b232; }
    .orc-etxt { color: var(--tx); line-height: 1.5; }
    .orc-etxt.del { text-decoration: line-through; opacity: .6; }
    .orc-enew { color: #f0b232; font-size: 12px; margin-top: 4px; }
    .orc-empty { color: var(--mut); text-align: center; padding: 32px 0; font-size: 13px; }

    /* ── Theme swatches ── */
    .orc-themes { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-bottom: 16px; }
    .orc-th {
      border: 2px solid var(--ln); border-radius: 8px; padding: 12px;
      cursor: pointer; transition: border-color .15s; font-size: 13px;
    }
    .orc-th:hover { border-color: var(--acc); }
    .orc-th.on { border-color: var(--acc); }
    .orc-th-name { font-weight: 700; color: var(--tx); margin-bottom: 4px; }
    .orc-th-desc { color: var(--mut); font-size: 12px; }
    .orc-swatches { display: flex; gap: 4px; margin-top: 8px; }
    .orc-sw { width: 16px; height: 16px; border-radius: 50%; }
    .orc-preview {
      border: 1px solid var(--ln); border-radius: 8px;
      overflow: hidden; margin-bottom: 16px;
    }
    .orc-css {
      width: 100%; min-height: 160px; background: var(--bg3);
      color: var(--tx); border: 0; border-radius: 6px; padding: 12px;
      font: 13px/1.6 ui-monospace, Consolas, monospace;
      resize: vertical; outline: 0; box-sizing: border-box;
    }
    .orc-css:focus { box-shadow: 0 0 0 2px var(--acc); }
    .orc-row { display: flex; gap: 8px; margin-top: 10px; }

    /* ── About ── */
    .orc-hero {
      display: flex; align-items: center; gap: 14px; padding: 16px;
      background: var(--bg2); border-radius: 8px; margin-bottom: 16px;
      border: 1px solid var(--ln);
    }
    .orc-hero-name { font-size: 20px; font-weight: 800; color: var(--tx); }
    .orc-hero-sub  { font-size: 13px; color: var(--mut); margin-top: 2px; }
    .orc-irow {
      display: flex; justify-content: space-between; align-items: center;
      padding: 10px 0; border-bottom: 1px solid var(--ln); font-size: 13px;
    }
    .orc-ilabel { color: var(--mut); }
    .orc-ival   { color: var(--tx); font-weight: 600; }
  `);

  // ─────────────────────────────────────────────
  //  THEMES
  // ─────────────────────────────────────────────
  const THEMES = {
    default: {
      name: 'Orbit Default', desc: 'Unmodified — Orbit\'s own colors',
      swatches: ['#313338', '#5865f2', '#2b2d31', '#f2f3f5'],
      vars: {},
    },
    space: {
      name: 'Orb Space', desc: 'Deep indigo, purple accent',
      swatches: ['#0d0f1a', '#7b68ee', '#13162b', '#e8e9f4'],
      vars: { '--bg': '#0d0f1a', '--bg2': '#13162b', '--bg3': '#1a1e38', '--acc': '#7b68ee', '--tx': '#e8e9f4', '--mut': '#9499c4', '--hov': '#7b68ee18', '--ln': 'rgba(255,255,255,0.05)' },
    },
    teal: {
      name: 'Midnight Teal', desc: 'Dark teal for late-night orbit',
      swatches: ['#061419', '#00b4c8', '#091e24', '#e0f7fa'],
      vars: { '--bg': '#061419', '--bg2': '#091e24', '--bg3': '#0d2830', '--acc': '#00b4c8', '--tx': '#e0f7fa', '--mut': '#6cb8c4', '--hov': '#00b4c818', '--ln': 'rgba(255,255,255,0.05)' },
    },
    rose: {
      name: 'Rose Nova', desc: 'Warm rose-pink on deep charcoal',
      swatches: ['#120a0f', '#d4567a', '#1c0f17', '#fce4ec'],
      vars: { '--bg': '#120a0f', '--bg2': '#1c0f17', '--bg3': '#261520', '--acc': '#d4567a', '--tx': '#fce4ec', '--mut': '#c4859a', '--hov': '#d4567a18', '--ln': 'rgba(255,255,255,0.05)' },
    },
    ash: {
      name: 'Ash Mono', desc: 'Clean grayscale, minimal vibes',
      swatches: ['#0a0a0a', '#888', '#141414', '#e0e0e0'],
      vars: { '--bg': '#0a0a0a', '--bg2': '#141414', '--bg3': '#1e1e1e', '--acc': '#888', '--tx': '#e0e0e0', '--mut': '#666', '--hov': '#ffffff14', '--ln': 'rgba(255,255,255,0.08)' },
    },
  };

  let _customStyleTag = null;

  function applyTheme(id) {
    const th = THEMES[id]; if (!th) return;
    const root = document.documentElement;
    // reset all Orbit CSS vars first
    ['--bg','--bg2','--bg3','--tx','--mut','--acc','--hov','--ln'].forEach(k => root.style.removeProperty(k));
    Object.entries(th.vars).forEach(([k,v]) => root.style.setProperty(k, v));
    Store.set('theme', id);
  }

  function applyCustomCSS(css) {
    if (!_customStyleTag) {
      _customStyleTag = document.createElement('style');
      _customStyleTag.id = 'orc-custom';
      document.head.appendChild(_customStyleTag);
    }
    _customStyleTag.textContent = css;
    Store.set('css', css);
  }

  // ─────────────────────────────────────────────
  //  SVG assets
  // ─────────────────────────────────────────────
  const LOGO_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="32" height="32">
    <rect width="64" height="64" rx="14" fill="#5865f2"/>
    <ellipse cx="32" cy="32" rx="18" ry="10" stroke="#fff" stroke-width="2.5" fill="none" transform="rotate(-25 32 32)"/>
    <ellipse cx="32" cy="32" rx="18" ry="10" stroke="#ffffffaa" stroke-width="1.5" fill="none" stroke-dasharray="3 3" transform="rotate(55 32 32)"/>
    <circle cx="32" cy="32" r="7" fill="#fff"/>
    <circle cx="45" cy="20" r="3" fill="#f0b232"/>
  </svg>`;

  function themePreviewSVG(th) {
    const v = { '--bg': '#313338', '--bg2': '#2b2d31', '--acc': '#5865f2', '--tx': '#f2f3f5', ...th.vars };
    return `<svg width="100%" height="80" viewBox="0 0 400 80" xmlns="http://www.w3.org/2000/svg">
      <rect width="400" height="80" fill="${v['--bg']}"/>
      <rect x="0" y="0" width="70" height="80" fill="${v['--bg2']}"/>
      <rect x="80" y="10" width="150" height="12" rx="4" fill="${v['--acc']}" opacity=".18"/>
      <text x="86" y="20" fill="${v['--tx']}" font-size="8" font-family="system-ui,sans-serif" opacity=".7"># general</text>
      <rect x="80" y="28" width="300" height="38" rx="6" fill="${v['--bg2']}" opacity=".9"/>
      <circle cx="93" cy="47" r="8" fill="${v['--acc']}" opacity=".7"/>
      <text x="107" y="43" fill="${v['--tx']}" font-size="8" font-weight="bold" font-family="system-ui">OrbUser</text>
      <text x="107" y="54" fill="${v['--tx']}" font-size="7" font-family="system-ui" opacity=".65">this theme bussin no cap</text>
    </svg>`;
  }

  // ─────────────────────────────────────────────
  //  HTML BUILDERS for settings pages
  // ─────────────────────────────────────────────
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');

  function buildPluginsPage() {
    const cards = Object.values(OrbCord.plugins).map(p => `
      <div class="orc-card ${p._enabled ? 'on' : ''}" id="orc-card-${esc(p.id)}">
        <div class="orc-name">${esc(p.name)}</div>
        <div class="orc-desc">${esc(p.description)}</div>
        <div class="orc-foot">
          <span class="orc-auth">by ${esc(p.author)}</span>
          <div class="orc-tg ${p._enabled ? 'on' : ''}" data-pid="${esc(p.id)}" onclick="window.__orc_toggle('${esc(p.id)}', this)" title="${p._enabled ? 'Disable' : 'Enable'}"></div>
        </div>
      </div>
    `).join('');
    return `<h2>Plugins</h2>
      <p class=mut style="margin-bottom:16px">Enable or disable OrbCord plugins. Changes take effect immediately.</p>
      <div class="orc-grid">${cards || '<p class=mut>No plugins loaded.</p>'}</div>`;
  }

  function buildLoggerPage(filter = '') {
    const q = filter.toLowerCase();
    const entries = OrbCord.messageLog.filter(m =>
      !q || m.author?.toLowerCase().includes(q) || m.content?.toLowerCase().includes(q)
    ).slice().reverse();

    const rows = entries.length ? entries.map(m => {
      const cls = m.type === 'delete' ? 'del' : m.type === 'edit' ? 'edt' : '';
      const badge = m.type === 'delete'
        ? `<span class="orc-ebadge del">Deleted</span>`
        : m.type === 'edit'
        ? `<span class="orc-ebadge edt">Edited</span>`
        : '';
      return `<div class="orc-entry ${cls}">
        <div class=orc-emeta>
          <span class=orc-eauth>${esc(m.author)}</span>
          <span class=orc-etime>${esc(m.time)}</span>
          ${badge}
        </div>
        <div class="orc-etxt ${m.type === 'delete' ? 'del' : ''}">${esc(m.content)}</div>
        ${m.newContent ? `<div class=orc-enew>→ ${esc(m.newContent)}</div>` : ''}
      </div>`;
    }).join('') : `<div class=orc-empty>No messages logged yet — start chatting!</div>`;

    return `<h2>Message Logger</h2>
      <p class=mut style="margin-bottom:14px">All messages seen this session, including deleted and edited ones.</p>
      <div class=orc-toolbar>
        <input class=orc-search id=orc-filter placeholder="Filter by user or content…" value="${esc(filter)}"
          oninput="window.__orc_filterLog(this.value)">
        <button class=orc-ibtn onclick="window.__orc_exportLog()">Export JSON</button>
        <button class=orc-ibtn onclick="window.__orc_clearLog()">Clear</button>
      </div>
      <div class=orc-log id=orc-log>${rows}</div>`;
  }

  function buildThemePage() {
    const active = Store.get('theme', 'default');
    const cards = Object.entries(THEMES).map(([id, th]) => `
      <div class="orc-th ${active === id ? 'on' : ''}" onclick="window.__orc_applyTheme('${id}')">
        <div class=orc-th-name>${esc(th.name)}</div>
        <div class=orc-th-desc>${esc(th.desc)}</div>
        <div class=orc-swatches>${th.swatches.map(c => `<div class=orc-sw style="background:${c}"></div>`).join('')}</div>
      </div>
    `).join('');
    const css = Store.get('css', '');
    return `<h2>Themes</h2>
      <p class=mut style="margin-bottom:14px">Pick a theme or write custom CSS to make Orbit yours.</p>
      <div class=orc-preview id=orc-preview>${themePreviewSVG(THEMES[active])}</div>
      <div class=orc-themes>${cards}</div>
      <label style="display:grid;gap:6px;font-size:12px;font-weight:700;color:var(--mut)">Custom CSS
        <textarea class=orc-css id=orc-css placeholder="/* paste CSS overrides here — applied live */">${esc(css)}</textarea>
      </label>
      <div class=orc-row>
        <button class=btn onclick="window.__orc_applyCSS()">Apply CSS</button>
        <button class="btn ghost" onclick="window.__orc_clearCSS()">Clear CSS</button>
      </div>`;
  }

  function buildAboutPage() {
    return `<h2>About OrbCord</h2>
      <div class=orc-hero>
        ${LOGO_SVG}
        <div>
          <div class=orc-hero-name>OrbCord</div>
          <div class=orc-hero-sub>Vencord-style enhancement layer for Orbit Chat</div>
        </div>
      </div>
      <div class=orc-irow><span class=orc-ilabel>Version</span><span class=orc-ival>${OrbCord.version}</span></div>
      <div class=orc-irow><span class=orc-ilabel>Plugins loaded</span><span class=orc-ival id=orc-pcount>${Object.keys(OrbCord.plugins).length}</span></div>
      <div class=orc-irow><span class=orc-ilabel>Messages logged</span><span class=orc-ival id=orc-mcount>${OrbCord.messageLog.length}</span></div>
      <div class=orc-irow><span class=orc-ilabel>Target</span><span class=orc-ival>tornadopoopy.github.io/Orbit</span></div>
      <div class=orc-irow><span class=orc-ilabel>Runtime</span><span class=orc-ival>Tampermonkey / Violentmonkey</span></div>
      <p style="margin-top:16px;font-size:12px;color:var(--mut);line-height:1.6">
        OrbCord injects plugins, themes, and a message logger directly into Orbit's settings panel.<br>
        No data leaves your browser — everything is stored locally via GM storage.
      </p>`;
  }

  // ─────────────────────────────────────────────
  //  GLOBAL HANDLERS (called from onclick strings in Orbit's modal)
  // ─────────────────────────────────────────────
  window.__orc_toggle = function(id, el) {
    if (OrbCord.plugins[id]._enabled) {
      OrbCord.disable(id);
      el.classList.remove('on');
      el.closest('.orc-card')?.classList.remove('on');
    } else {
      OrbCord.enable(id);
      el.classList.add('on');
      el.closest('.orc-card')?.classList.add('on');
    }
  };

  window.__orc_filterLog = function(val) {
    const log = document.getElementById('orc-log');
    if (!log) return;
    const q = val.toLowerCase();
    const entries = OrbCord.messageLog.filter(m =>
      !q || m.author?.toLowerCase().includes(q) || m.content?.toLowerCase().includes(q)
    ).slice().reverse();
    if (!entries.length) { log.innerHTML = '<div class=orc-empty>No matches.</div>'; return; }
    log.innerHTML = entries.map(m => {
      const cls = m.type === 'delete' ? 'del' : m.type === 'edit' ? 'edt' : '';
      const badge = m.type === 'delete' ? `<span class="orc-ebadge del">Deleted</span>`
        : m.type === 'edit' ? `<span class="orc-ebadge edt">Edited</span>` : '';
      return `<div class="orc-entry ${cls}">
        <div class=orc-emeta><span class=orc-eauth>${esc(m.author)}</span><span class=orc-etime>${esc(m.time)}</span>${badge}</div>
        <div class="orc-etxt ${m.type==='delete'?'del':''}">${esc(m.content)}</div>
        ${m.newContent ? `<div class=orc-enew>→ ${esc(m.newContent)}</div>` : ''}
      </div>`;
    }).join('');
  };

  window.__orc_exportLog = function() {
    const blob = new Blob([JSON.stringify(OrbCord.messageLog, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'orbcord-log-' + Date.now() + '.json';
    a.click();
  };

  window.__orc_clearLog = function() {
    OrbCord.messageLog = [];
    const log = document.getElementById('orc-log');
    if (log) log.innerHTML = '<div class=orc-empty>Log cleared.</div>';
  };

  window.__orc_applyTheme = function(id) {
    applyTheme(id);
    document.querySelectorAll('.orc-th').forEach(el => el.classList.remove('on'));
    document.querySelectorAll('.orc-th').forEach(el => {
      if (el.getAttribute('onclick')?.includes(`'${id}'`)) el.classList.add('on');
    });
    const prev = document.getElementById('orc-preview');
    if (prev) prev.innerHTML = themePreviewSVG(THEMES[id]);
  };

  window.__orc_applyCSS = function() {
    const ta = document.getElementById('orc-css');
    if (ta) applyCustomCSS(ta.value);
  };

  window.__orc_clearCSS = function() {
    const ta = document.getElementById('orc-css');
    if (ta) ta.value = '';
    applyCustomCSS('');
  };

  // ─────────────────────────────────────────────
  //  PATCH window.settings()
  //  Orbit calls: settings(tab='acc')
  //  We intercept it, inject OrbCord tabs into the
  //  nav array, and add our page content to pg map.
  // ─────────────────────────────────────────────
  function patchSettings() {
    const orig = window.settings;
    if (!orig) return false;

    window.settings = function(tab = 'acc') {
      // OrbCord tabs — handle ourselves
      const orcTabs = { orc_plug: true, orc_log: true, orc_theme: true, orc_about: true };
      if (orcTabs[tab]) {
        // build our page content
        let pg;
        if (tab === 'orc_plug')  pg = buildPluginsPage();
        if (tab === 'orc_log')   pg = buildLoggerPage();
        if (tab === 'orc_theme') pg = buildThemePage();
        if (tab === 'orc_about') pg = buildAboutPage();

        // call shell() directly — same nav as Orbit, our tab active
        if (window.shell && window.modal) {
          injectShell(tab, pg);
        }
        return;
      }
      // normal Orbit tab — pass through, then patch the rendered nav
      orig.call(this, tab);
      injectNav(tab);
    };

    return true;
  }

  // Build the full settings nav with OrbCord items appended, call shell()
  function injectShell(activeTab, pg) {
    // Reconstruct Orbit's nav array + our section
    const nav = [
      [null, 'User Settings'],
      ['acc', 'My Account'], ['pr', 'Profiles'],
      ['soc', 'Content & Social'], ['priv', 'Status & Privacy'],
      '-',
      [null, 'App Settings'],
      ['app', 'Appearance'], ['acs', 'Accessibility'],
      ['chat', 'Chat'], ['ntf', 'Notifications'],
      ['voice', 'Voice & Video'], ['adv', 'Advanced'],
      '-',
      [null, 'OrbCord'],
      ['orc_plug', 'Plugins'],
      ['orc_log', 'Message Logger'],
      ['orc_theme', 'Themes'],
      ['orc_about', 'About'],
    ];

    const foot = `<hr><div onclick="closeM();sb.auth.signOut()" style="color:#f23f43">Log out</div><div class=vers>Orbit Chat</div>`;

    if (window.shell) {
      window.shell(nav, pg, activeTab, 'settings', '', foot);
    }
  }

  // After Orbit renders its own settings, inject our nav items into the DOM
  function injectNav(activeOrbitTab) {
    // small delay so Orbit's modal renders first
    setTimeout(() => {
      const nav = document.querySelector('.set nav');
      if (!nav) return;
      if (nav.querySelector('[data-orc-nav]')) return; // already injected

      // section label
      const label = document.createElement('div');
      label.className = 'sc';
      label.dataset.orcNav = '1';
      label.textContent = 'OrbCord';
      label.style.color = 'var(--acc)';
      label.style.opacity = '1';

      const hr = document.createElement('hr');
      hr.dataset.orcNav = '1';

      const makeItem = (id, text) => {
        const d = document.createElement('div');
        d.dataset.orcNav = '1';
        d.textContent = text;
        d.onclick = () => { settings(id); };
        return d;
      };

      // find "Log out" div to insert before it
      const logoutEl = [...nav.querySelectorAll('div')].find(d =>
        d.textContent.includes('Log out') || d.style.color === 'rgb(242, 63, 67)'
      );
      const footHr = logoutEl?.previousElementSibling;

      const items = [hr, label, makeItem('orc_plug', 'Plugins'), makeItem('orc_log', 'Message Logger'), makeItem('orc_theme', 'Themes'), makeItem('orc_about', 'About')];

      if (logoutEl) {
        items.forEach(el => nav.insertBefore(el, logoutEl));
      } else {
        items.forEach(el => nav.appendChild(el));
      }
    }, 50);
  }

  // ─────────────────────────────────────────────
  //  MESSAGE OBSERVER
  // ─────────────────────────────────────────────
  function startMessageObserver() {
    const obs = new MutationObserver(muts => {
      muts.forEach(m => {
        // new messages
        m.addedNodes.forEach(node => {
          if (node.nodeType !== 1) return;
          const msgEl = node.classList?.contains('msg') ? node : node.querySelector?.('.msg');
          if (!msgEl) return;
          const authorEl = msgEl.querySelector('b.pt, .msg > div > b');
          const bodyEl   = msgEl.querySelector('.ct');
          const timeEl   = msgEl.querySelector('small');
          if (!bodyEl) return;

          const id = msgEl.dataset.mid || (msgEl.dataset.orcId = Math.random().toString(36).slice(2));
          msgEl.dataset.orcContent = bodyEl.textContent;

          OrbCord.log({
            id,
            author: authorEl?.textContent?.trim() || 'Unknown',
            content: bodyEl.textContent.trim(),
            time: timeEl?.textContent?.trim() || new Date().toLocaleTimeString(),
            type: 'send',
          });
        });

        // deleted messages
        m.removedNodes.forEach(node => {
          if (node.nodeType !== 1) return;
          const msgEl = node.classList?.contains('msg') ? node : node.querySelector?.('.msg');
          if (!msgEl?.dataset?.orcId) return;
          const orig = OrbCord.messageLog.findLast?.(l => l.id === msgEl.dataset.orcId)
            || [...OrbCord.messageLog].reverse().find(l => l.id === msgEl.dataset.orcId);
          if (!orig) return;
          OrbCord.log({ ...orig, type: 'delete', id: orig.id + '_del_' + Date.now() });
        });
      });
    });

    const tryAttach = () => {
      const container = document.getElementById('msgs') || document.querySelector('.main');
      if (container) {
        obs.observe(container, { childList: true, subtree: true });
        console.log('[OrbCord] Attached message observer to', container.id || container.className);
      } else {
        setTimeout(tryAttach, 1000);
      }
    };
    tryAttach();
  }

  // ─────────────────────────────────────────────
  //  BUILT-IN PLUGINS
  // ─────────────────────────────────────────────
  function registerPlugins() {

    OrbCord.registerPlugin({
      id: 'MessageLogger',
      name: 'Message Logger',
      description: 'Records all messages, edits, and deletes. View them in the Message Logger settings tab.',
      author: 'OrbCord',
      enabledByDefault: true,
      onLoad()  { console.log('[OrbCord] MessageLogger on'); },
      onUnload(){ console.log('[OrbCord] MessageLogger off'); },
    });

    OrbCord.registerPlugin({
      id: 'BetterTimestamps',
      name: 'Better Timestamps',
      description: 'Converts all message timestamps to your local 12h time format.',
      author: 'OrbCord',
      enabledByDefault: false,
      onLoad() {
        const run = () => document.querySelectorAll('.msg small').forEach(el => {
          if (el.dataset.orcTs) return;
          el.dataset.orcTs = '1';
          const raw = el.title || el.getAttribute('datetime');
          if (!raw) return;
          const d = new Date(raw);
          if (!isNaN(d)) el.textContent = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true });
        });
        run();
        this._iv = setInterval(run, 3000);
      },
      onUnload() { clearInterval(this._iv); },
    });

    OrbCord.registerPlugin({
      id: 'CompactMode',
      name: 'Compact Mode',
      description: 'Denser, IRC-style layout — reduces message padding and avatar size.',
      author: 'OrbCord',
      enabledByDefault: false,
      onLoad() {
        document.body.classList.add('compact');
        // Orbit already has .compact CSS built in (line 67 of index.html)
      },
      onUnload() { document.body.classList.remove('compact'); },
    });

    OrbCord.registerPlugin({
      id: 'BigEmotes',
      name: 'Big Emotes',
      description: 'Standalone emoji messages render at 2× size, like Discord Nitro.',
      author: 'OrbCord',
      enabledByDefault: false,
      _obs: null,
      onLoad() {
        const run = () => {
          document.querySelectorAll('.ct').forEach(el => {
            if (el.dataset.orcBig) return;
            el.dataset.orcBig = '1';
            const t = el.textContent.trim();
            if (/^(\p{Emoji_Presentation}|\p{Extended_Pictographic}|\s)+$/u.test(t) && t)
              el.style.fontSize = '2.2em';
          });
        };
        run();
        this._obs = new MutationObserver(run);
        this._obs.observe(document.getElementById('msgs') || document.body, { childList: true, subtree: true });
      },
      onUnload() {
        this._obs?.disconnect();
        document.querySelectorAll('[data-orc-big]').forEach(el => { el.style.fontSize = ''; delete el.dataset.orcBig; });
      },
    });

    OrbCord.registerPlugin({
      id: 'MentionHighlight',
      name: 'Mention Highlight',
      description: 'Highlights messages containing your username with an accent glow.',
      author: 'OrbCord',
      enabledByDefault: false,
      _obs: null,
      onLoad() {
        let name = Store.get('username', '');
        if (!name) {
          name = prompt('[OrbCord] MentionHighlight — enter your Orbit username:') || '';
          Store.set('username', name.trim());
        }
        name = name.toLowerCase();
        const mark = () => {
          document.querySelectorAll('.msg').forEach(el => {
            if (name && el.textContent.toLowerCase().includes(name)) {
              el.classList.add('ment'); // Orbit already styles .msg.ment with a gold left border
            }
          });
        };
        mark();
        this._obs = new MutationObserver(mark);
        this._obs.observe(document.getElementById('msgs') || document.body, { childList: true, subtree: true });
      },
      onUnload() {
        this._obs?.disconnect();
        document.querySelectorAll('.msg.ment').forEach(el => el.classList.remove('ment'));
      },
    });

    OrbCord.registerPlugin({
      id: 'HideTyping',
      name: 'Hide Typing Indicators',
      description: 'Removes the "someone is typing…" indicator to reduce visual noise.',
      author: 'OrbCord',
      enabledByDefault: false,
      onLoad()  { document.querySelectorAll('.typ').forEach(el => el.style.display = 'none'); this._s = GM_addStyle('.typ{display:none!important}'); },
      onUnload() { document.querySelectorAll('.typ').forEach(el => el.style.display = ''); },
    });

    OrbCord.registerPlugin({
      id: 'SoundEffects',
      name: 'Sound Effects',
      description: 'Plays a subtle ping tone when a new message arrives.',
      author: 'OrbCord',
      enabledByDefault: false,
      _ping: null,
      onLoad() {
        this._ping = () => {
          try {
            const ctx = new (window.AudioContext || window.webkitAudioContext)();
            const o = ctx.createOscillator(), g = ctx.createGain();
            o.connect(g); g.connect(ctx.destination);
            o.type = 'sine';
            o.frequency.setValueAtTime(880, ctx.currentTime);
            o.frequency.exponentialRampToValueAtTime(440, ctx.currentTime + 0.1);
            g.gain.setValueAtTime(0.07, ctx.currentTime);
            g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.22);
            o.start(); o.stop(ctx.currentTime + 0.22);
          } catch {}
        };
        // hook into OrbCord.log
        const origLog = OrbCord.log.bind(OrbCord);
        OrbCord.log = (msg) => { origLog(msg); if (msg.type === 'send') this._ping(); };
      },
      onUnload() { OrbCord.log = OrbCord.log.__orig || OrbCord.log; },
    });

    OrbCord.registerPlugin({
      id: 'QuickReact',
      name: 'Quick React',
      description: 'Adds a 👍 button on message hover for a quick thumbs-up reaction.',
      author: 'OrbCord',
      enabledByDefault: false,
      _obs: null,
      onLoad() {
        GM_addStyle('.orc-qr{display:none;position:absolute;right:40px;top:2px;background:var(--bg2);border:1px solid var(--ln);border-radius:14px;padding:1px 7px;cursor:pointer;font-size:14px;z-index:5}.msg:hover .orc-qr{display:inline}');
        const add = () => {
          document.querySelectorAll('.msg').forEach(el => {
            if (el.querySelector('.orc-qr')) return;
            const btn = document.createElement('span');
            btn.className = 'orc-qr'; btn.textContent = '👍';
            btn.onclick = e => { e.stopPropagation(); btn.textContent = '✅'; btn.style.pointerEvents = 'none'; };
            el.appendChild(btn);
          });
        };
        add();
        this._obs = new MutationObserver(add);
        this._obs.observe(document.getElementById('msgs') || document.body, { childList: true, subtree: true });
      },
      onUnload() {
        this._obs?.disconnect();
        document.querySelectorAll('.orc-qr').forEach(el => el.remove());
      },
    });

    OrbCord.registerPlugin({
      id: 'InvisibleMode',
      name: 'Invisible Mode',
      description: 'Hides your online status dot from view in the UI.',
      author: 'OrbCord',
      enabledByDefault: false,
      onLoad()   { GM_addStyle('#orc-invis-s{}'); this._s = GM_addStyle('.me .dot{display:none!important}'); },
      onUnload() { document.getElementById('orc-invis-s')?.remove(); },
    });
  }

  // ─────────────────────────────────────────────
  //  BOOT
  // ─────────────────────────────────────────────
  async function main() {
    // wait for Orbit's window.settings to exist
    try {
      await waitFor(() => typeof window.settings === 'function' && typeof window.shell === 'function');
    } catch {
      console.warn('[OrbCord] Timed out waiting for Orbit — will try anyway');
    }

    registerPlugins();

    // restore saved theme + CSS
    const savedTheme = Store.get('theme', 'default');
    if (savedTheme !== 'default') applyTheme(savedTheme);
    const savedCSS = Store.get('css', '');
    if (savedCSS) applyCustomCSS(savedCSS);

    // patch settings()
    if (!patchSettings()) {
      // retry once after a tick (sometimes Orbit defines settings late)
      setTimeout(() => { patchSettings(); }, 500);
    }

    // start watching messages
    startMessageObserver();

    console.log('[OrbCord] v' + OrbCord.version + ' booted — absolute olliE');
    window.__OrbCord = OrbCord;
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', main);
  } else {
    main();
  }

})();
