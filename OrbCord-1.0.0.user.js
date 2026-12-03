// ==UserScript==
// @name         OrbCord
// @namespace    https://github.com/tornadopoopy/Orbit
// @version      1.0.0
// @description  Client-side Orbit enhancements
// @author       OrbCord
// @match        https://tornadopoopy.github.io/*
// @match        https://tornadopoopy.github.io/Orbit/*
// @match        http://localhost:*/*
// @grant        GM_setValue
// @grant        GM_getValue
// @grant        GM_addStyle
// @run-at       document-idle
// ==/UserScript==

(() => {
  'use strict';

  const VERSION = '1.0.0';
  const PREFIX = 'orbcord_';
  const get = (key, fallback) => {
    try {
      const value = GM_getValue(PREFIX + key);
      return value === undefined ? fallback : value;
    } catch {
      return fallback;
    }
  };
  const set = (key, value) => {
    try { GM_setValue(PREFIX + key, value); } catch (error) {
      console.warn('[OrbCord] Storage unavailable:', error);
    }
  };
  const esc = value => String(value ?? '').replace(/[&<>"']/g, char =>
    `&#${char.charCodeAt(0)};`
  );
  const waitFor = (test, timeout = 20000) => new Promise((resolve, reject) => {
    const start = Date.now();
    const timer = setInterval(() => {
      let value;
      try { value = test(); } catch {}
      if (value) {
        clearInterval(timer);
        resolve(value);
      } else if (Date.now() - start > timeout) {
        clearInterval(timer);
        reject(new Error('Orbit did not finish loading'));
      }
    }, 150);
  });

  const OrbCord = {
    version: VERSION,
    plugins: new Map(),
    log: get('messageLog', []),
    observer: null,
    addLog(entry) {
      this.log.push({ ...entry, timestamp: Date.now() });
      if (this.log.length > 3000) this.log.splice(0, this.log.length - 3000);
      set('messageLog', this.log);
      window.dispatchEvent(new CustomEvent('orbcord:message', { detail: entry }));
      updateCounts();
    },
    register(plugin) {
      plugin.enabled = !!get('plugin_' + plugin.id, plugin.defaultEnabled ?? false);
      this.plugins.set(plugin.id, plugin);
      if (plugin.enabled) this.safeCall(plugin, 'enable');
    },
    safeCall(plugin, method) {
      try { plugin[method]?.call(plugin); }
      catch (error) { console.error('[OrbCord]', plugin.id, method, error); }
    },
    enable(id) {
      const plugin = this.plugins.get(id);
      if (!plugin || plugin.enabled) return;
      plugin.enabled = true;
      set('plugin_' + id, true);
      this.safeCall(plugin, 'enable');
      renderPage('plugins');
    },
    disable(id) {
      const plugin = this.plugins.get(id);
      if (!plugin || !plugin.enabled) return;
      this.safeCall(plugin, 'disable');
      plugin.enabled = false;
      set('plugin_' + id, false);
      renderPage('plugins');
    }
  };
  window.__OrbCord = OrbCord;

  GM_addStyle(`
    .orc-settings-tab{display:block;width:100%;text-align:left;padding:8px 12px;margin:2px 0;border:0;border-radius:5px;background:transparent;color:inherit;font:inherit;cursor:pointer}
    .orc-settings-tab:hover,.orc-settings-tab.on{background:var(--hov,rgba(128,128,128,.18));color:var(--tx,inherit)}
    .orc-settings-content{display:block;min-width:0}
    .orc-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:10px}
    .orc-card{background:var(--bg2);border:1px solid var(--ln);border-radius:8px;padding:13px;display:flex;align-items:center;justify-content:space-between;gap:12px}
    .orc-card.on{border-color:var(--acc)}
    .orc-name{font-weight:700;font-size:14px;color:var(--tx)}
    .orc-toggle{width:40px;height:24px;border-radius:12px;background:#80848e;position:relative;cursor:pointer;flex:none}
    .orc-toggle:after{content:"";position:absolute;left:3px;top:3px;width:18px;height:18px;border-radius:50%;background:white;transition:left .15s}
    .orc-toggle.on{background:#23a55a}.orc-toggle.on:after{left:19px}
    .orc-toolbar{display:flex;gap:8px;margin:12px 0;flex-wrap:wrap}
    .orc-search{flex:1;min-width:150px;background:var(--bg3);color:var(--tx);border:0;border-radius:6px;padding:9px 12px;font:inherit}
    .orc-button{background:var(--bg3);color:var(--tx);border:0;border-radius:6px;padding:9px 12px;cursor:pointer;font:inherit}
    .orc-button:hover{background:var(--hov)}
    .orc-log{display:flex;flex-direction:column;gap:6px;max-height:58vh;overflow:auto}
    .orc-entry{background:var(--bg2);border-left:3px solid transparent;border-radius:6px;padding:9px 12px;font-size:13px}
    .orc-entry.delete{border-color:#f23f43}.orc-entry.edit{border-color:#f0b232}
    .orc-meta{display:flex;gap:8px;align-items:center;color:var(--mut);font-size:12px;margin-bottom:3px}
    .orc-author{font-weight:700;color:var(--acc)}
    .orc-kind{margin-left:auto;text-transform:uppercase;font-size:10px;font-weight:700}
    .orc-content{white-space:pre-wrap;overflow-wrap:anywhere;color:var(--tx)}
    .orc-old{text-decoration:line-through;opacity:.65}
    .orc-new{color:#f0b232;margin-top:4px;white-space:pre-wrap;overflow-wrap:anywhere}
    .orc-empty{padding:28px;text-align:center;color:var(--mut)}
    .orc-themes{display:grid;grid-template-columns:repeat(auto-fill,minmax(145px,1fr));gap:8px;margin:12px 0}
    .orc-theme{padding:12px;border:2px solid var(--ln);border-radius:8px;cursor:pointer;background:var(--bg2);color:var(--tx)}
    .orc-theme.on{border-color:var(--acc)}
    .orc-swatches{display:flex;gap:5px;margin-top:8px}
    .orc-swatch{width:17px;height:17px;border-radius:50%}
    .orc-css{width:100%;min-height:170px;background:var(--bg3);color:var(--tx);border:0;border-radius:6px;padding:12px;font:13px/1.5 ui-monospace,monospace;box-sizing:border-box}
    .orc-row{display:flex;gap:8px;margin-top:10px;flex-wrap:wrap}
    .orc-about-row{display:flex;justify-content:space-between;padding:11px 0;border-bottom:1px solid var(--ln)}
    .orc-about-row span:first-child{color:var(--mut)}
    .orc-note{color:var(--mut);font-size:12px;margin:0 0 14px}
    .orc-quick{display:none;position:absolute;right:42px;top:2px;z-index:5;background:var(--bg2);border:1px solid var(--ln);border-radius:14px;padding:2px 8px;cursor:pointer}
    .msg:hover .orc-quick{display:block}
    .orc-compact .msg{padding-top:1px!important;padding-bottom:1px!important}
    .orc-big-emoji{font-size:2.2em!important;line-height:1.3}
    .msg.orc-mention{background:#faa61a18;box-shadow:inset 2px 0 #faa61a}
  `);

  const themes = {
    default: { name:'Orbit Default', colors:['#313338','#2b2d31','#1e1f22','#5865f2'], vars:{} },
    space: { name:'Orb Space', colors:['#0d0f1a','#13162b','#1a1e38','#7b68ee'], vars:{'--bg':'#0d0f1a','--bg2':'#13162b','--bg3':'#1a1e38','--acc':'#7b68ee','--tx':'#e8e9f4','--mut':'#9499c4','--hov':'#7b68ee18','--ln':'#ffffff0d'} },
    teal: { name:'Midnight Teal', colors:['#061419','#091e24','#0d2830','#00b4c8'], vars:{'--bg':'#061419','--bg2':'#091e24','--bg3':'#0d2830','--acc':'#00b4c8','--tx':'#e0f7fa','--mut':'#6cb8c4','--hov':'#00b4c818','--ln':'#ffffff0d'} },
    rose: { name:'Rose Nova', colors:['#120a0f','#1c0f17','#261520','#d4567a'], vars:{'--bg':'#120a0f','--bg2':'#1c0f17','--bg3':'#261520','--acc':'#d4567a','--tx':'#fce4ec','--mut':'#c4859a','--hov':'#d4567a18','--ln':'#ffffff0d'} },
    ash: { name:'Ash Mono', colors:['#0a0a0a','#141414','#1e1e1e','#888888'], vars:{'--bg':'#0a0a0a','--bg2':'#141414','--bg3':'#1e1e1e','--acc':'#888888','--tx':'#e0e0e0','--mut':'#888888','--hov':'#ffffff14','--ln':'#ffffff14'} }
  };
  let customStyle;

  function applyTheme(id) {
    const theme = themes[id] || themes.default;
    const root = document.documentElement;
    ['--bg','--bg2','--bg3','--tx','--mut','--acc','--hov','--ln'].forEach(key => root.style.removeProperty(key));
    Object.entries(theme.vars).forEach(([key,value]) => root.style.setProperty(key,value));
    set('theme', id);
    document.querySelectorAll('.orc-theme').forEach(el => el.classList.toggle('on',el.dataset.theme===id));
  }
  function applyCSS(css) {
    if (!customStyle) {
      customStyle = document.createElement('style');
      customStyle.id = 'orbcord-custom-css';
      document.head.appendChild(customStyle);
    }
    customStyle.textContent = css;
    set('customCSS', css);
  }

  function messageElement(node) {
    if (!(node instanceof Element)) return null;
    if (node.matches('.msg')) return node;
    return node.querySelector('.msg');
  }
  function messageSnapshot(el) {
    const body = el.querySelector('.ct');
    if (!body) return null;
    const id = el.id?.startsWith('m') ? el.id.slice(1) : (el.dataset.orcId ||= crypto.randomUUID());
    const author = el.querySelector('b.pt, b[data-u], b');
    const time = el.querySelector('small');
    return {
      id: String(id),
      author: author?.textContent?.trim() || 'Unknown',
      content: body.innerText?.trim() || body.textContent?.trim() || '',
      time: time?.textContent?.trim() || new Date().toLocaleTimeString(),
      element: el
    };
  }
  function findLog(id) {
    for (let i=OrbCord.log.length-1;i>=0;i--) {
      if (String(OrbCord.log[i].id)===String(id) && OrbCord.log[i].type!=='delete') return OrbCord.log[i];
    }
    return null;
  }
  function captureMessage(el) {
    const data = messageSnapshot(el);
    if (!data) return;
    const previous = findLog(data.id);
    if (!previous) {
      el.dataset.orcLastContent = data.content;
      OrbCord.addLog({id:data.id,author:data.author,content:data.content,time:data.time,type:'send'});
    } else if (previous.content !== data.content) {
      el.dataset.orcLastContent = data.content;
      OrbCord.addLog({id:data.id,author:data.author,content:previous.content,newContent:data.content,time:data.time,type:'edit'});
    }
    if (OrbCord.plugins.get('MentionHighlight')?.enabled) markMention(el);
  }
  function startLogger() {
    if (OrbCord.observer) return;
    const root = document.querySelector('#msgs') || document.querySelector('.main');
    if (!root) return;
    root.querySelectorAll('.msg').forEach(captureMessage);
    OrbCord.observer = new MutationObserver(records => {
      for (const record of records) {
        record.addedNodes.forEach(node => {
          const el = messageElement(node);
          if (el) captureMessage(el);
        });
        record.removedNodes.forEach(node => {
          const el = messageElement(node);
          if (!el) return;
          const id = el.id?.startsWith('m') ? el.id.slice(1) : el.dataset.orcId;
          if (id && document.getElementById('m' + id)) return;
          const original = findLog(id);
          if (original) OrbCord.addLog({...original,id:String(id)+'-deleted-'+Date.now(),type:'delete'});
        });
        if (record.type==='characterData' || record.type==='childList') {
          const target = record.target instanceof Element ? record.target : record.target.parentElement;
          const el = target?.closest?.('.msg');
          if (el) captureMessage(el);
        }
      }
    });
    OrbCord.observer.observe(root,{childList:true,subtree:true,characterData:true});
  }

  function markMention(el) {
    const username = String(get('mentionUsername','')).trim().toLowerCase();
    if (username && el.textContent.toLowerCase().includes(username)) el.classList.add('orc-mention');
    else el.classList.remove('orc-mention');
  }
  function applyBigEmotes(root=document) {
    root.querySelectorAll?.('.ct').forEach(el => {
      const text = el.textContent.trim();
      if (text && /^(\p{Extended_Pictographic}|\p{Emoji_Presentation}|\s)+$/u.test(text)) el.classList.add('orc-big-emoji');
      else el.classList.remove('orc-big-emoji');
    });
  }
  function applyTypingHidden() {
    document.querySelectorAll('.typ').forEach(el => el.style.display = 'none');
  }

  OrbCord.register({id:'MessageLogger',name:'Message Logger',defaultEnabled:true,enable:startLogger,disable(){}});
  OrbCord.register({id:'BetterTimestamps',name:'Better Timestamps',enable(){
    const run=()=>document.querySelectorAll('.msg small').forEach(el=>{
      if(el.dataset.orcTimeDone) return;
      const raw=el.getAttribute('datetime')||el.title;
      if(!raw) return;
      const date=new Date(raw);
      if(Number.isNaN(date.getTime())) return;
      el.dataset.orcTimeDone='1';
      el.textContent=date.toLocaleTimeString([],{hour:'numeric',minute:'2-digit'});
    });
    run(); this.timer=setInterval(run,2000);
  },disable(){clearInterval(this.timer);document.querySelectorAll('.msg small[data-orc-time-done]').forEach(el=>delete el.dataset.orcTimeDone)}});
  OrbCord.register({id:'CompactMode',name:'Compact Mode',enable(){document.body.classList.add('orc-compact');},disable(){document.body.classList.remove('orc-compact')}});
  OrbCord.register({id:'BigEmotes',name:'Big Emotes',enable(){
    applyBigEmotes();
    this.observer=new MutationObserver(records=>records.forEach(r=>r.addedNodes.forEach(n=>{if(n instanceof Element)applyBigEmotes(n)})));
    this.observer.observe(document.querySelector('#msgs')||document.body,{childList:true,subtree:true});
  },disable(){this.observer?.disconnect();document.querySelectorAll('.orc-big-emoji').forEach(el=>el.classList.remove('orc-big-emoji'))}});
  OrbCord.register({id:'MentionHighlight',name:'Mention Highlight',enable(){
    let name=get('mentionUsername','');
    if(!name) name=prompt('Orbit username to highlight:')||'';
    set('mentionUsername',name.trim());
    const run=()=>document.querySelectorAll('.msg').forEach(markMention);
    run();this.observer=new MutationObserver(run);
    this.observer.observe(document.querySelector('#msgs')||document.body,{childList:true,subtree:true});
  },disable(){this.observer?.disconnect();document.querySelectorAll('.orc-mention').forEach(el=>el.classList.remove('orc-mention'))}});
  OrbCord.register({id:'HideTyping',name:'Hide Typing Indicators',enable(){
    this.style=document.createElement('style');this.style.textContent='.typ{display:none!important}';document.head.appendChild(this.style);
  },disable(){this.style?.remove();document.querySelectorAll('.typ').forEach(el=>el.style.removeProperty('display'))}});
  OrbCord.register({id:'SoundEffects',name:'Sound Effects',enable(){
    this.audio=()=>{try{const C=window.AudioContext||window.webkitAudioContext;if(!C)return;const ctx=new C(),osc=ctx.createOscillator(),gain=ctx.createGain();osc.type='sine';osc.frequency.setValueAtTime(880,ctx.currentTime);osc.frequency.exponentialRampToValueAtTime(440,ctx.currentTime+.12);gain.gain.setValueAtTime(.055,ctx.currentTime);gain.gain.exponentialRampToValueAtTime(.001,ctx.currentTime+.24);osc.connect(gain);gain.connect(ctx.destination);osc.start();osc.stop(ctx.currentTime+.24);osc.onended=()=>ctx.close();}catch{}};
    this.onMessage=e=>{if(e.detail?.type==='send')this.audio()};
    window.addEventListener('orbcord:message',this.onMessage);
  },disable(){window.removeEventListener('orbcord:message',this.onMessage)}});
  OrbCord.register({id:'QuickReact',name:'Quick React',enable(){
    const add=()=>document.querySelectorAll('.msg').forEach(el=>{
      if(el.querySelector('.orc-quick'))return;
      const id=el.id?.startsWith('m')?el.id.slice(1):'';
      if(!id)return;
      const button=document.createElement('button');button.className='orc-quick';button.type='button';button.textContent='👍';button.title='React 👍';
      button.addEventListener('click',event=>{
        event.stopPropagation();
        if(typeof window.rx==='function') window.rx(id,'👍');
        else button.title='Reaction action unavailable in this Orbit build';
      });
      el.appendChild(button);
    });
    add();this.observer=new MutationObserver(records=>records.forEach(r=>r.addedNodes.forEach(n=>{if(n instanceof Element)add()})));
    this.observer.observe(document.querySelector('#msgs')||document.body,{childList:true,subtree:true});
  },disable(){this.observer?.disconnect();document.querySelectorAll('.orc-quick').forEach(el=>el.remove())}});
  OrbCord.register({id:'InvisibleMode',name:'Invisible Mode',enable(){
    this.style=document.createElement('style');this.style.textContent='.me .dot{visibility:hidden!important}';document.head.appendChild(this.style);
  },disable(){this.style?.remove()}});

  const tabs=['plugins','logger','themes','about'];
  let activeTab='plugins';
  function pageHTML(tab) {
    if(tab==='plugins') return `<h2>Plugins</h2><div class="orc-grid">${[...OrbCord.plugins.values()].map(p=>`<div class="orc-card ${p.enabled?'on':''}"><span class="orc-name">${esc(p.name)}</span><button class="orc-toggle ${p.enabled?'on':''}" data-plugin="${esc(p.id)}" aria-label="Toggle ${esc(p.name)}"></button></div>`).join('')}</div>`;
    if(tab==='logger') return `<h2>Message Logger</h2><div class="orc-toolbar"><input class="orc-search" id="orc-filter" placeholder="Search messages"><button class="orc-button" id="orc-export">Export JSON</button><button class="orc-button" id="orc-clear">Clear</button></div><div class="orc-log" id="orc-log">${logHTML(OrbCord.log)}</div>`;
    if(tab==='themes') return `<h2>Themes</h2><div class="orc-themes">${Object.entries(themes).map(([id,t])=>`<button class="orc-theme ${get('theme','default')===id?'on':''}" data-theme="${id}">${esc(t.name)}<div class="orc-swatches">${t.colors.map(c=>`<i class="orc-swatch" style="background:${c}"></i>`).join('')}</div></button>`).join('')}</div><label>Custom CSS<textarea class="orc-css" id="orc-css" spellcheck="false">${esc(get('customCSS',''))}</textarea></label><div class="orc-row"><button class="btn" id="orc-apply-css">Apply CSS</button><button class="btn ghost" id="orc-clear-css">Clear CSS</button></div>`;
    return `<h2>OrbCord</h2><div class="orc-about-row"><span>Version</span><b>${VERSION}</b></div><div class="orc-about-row"><span>Plugins</span><b>${OrbCord.plugins.size}</b></div><div class="orc-about-row"><span>Logged messages</span><b id="orc-count">${OrbCord.log.length}</b></div>`;
  }
  function logHTML(entries) {
    if(!entries.length)return '<div class="orc-empty">No messages logged.</div>';
    return entries.slice().reverse().map(m=>`<article class="orc-entry ${esc(m.type)}"><div class="orc-meta"><span class="orc-author">${esc(m.author)}</span><span>${esc(m.time)}</span><span class="orc-kind">${esc(m.type)}</span></div><div class="orc-content ${m.type==='delete'?'orc-old':''}">${esc(m.content)}</div>${m.newContent!==undefined?`<div class="orc-new">→ ${esc(m.newContent)}</div>`:''}</article>`).join('');
  }
  function renderPage(tab=activeTab) {
    activeTab=tab;
    const host=document.querySelector('.set');
    if(!host)return;
    const sections=[...host.querySelectorAll('section')];
    const section=sections.find(x=>x.classList.contains('orc-settings-content')) || sections[0];
    if(!section)return;
    section.innerHTML=pageHTML(tab);
    section.querySelectorAll('[data-plugin]').forEach(button=>button.addEventListener('click',()=>{
      const id=button.dataset.plugin;
      OrbCord.plugins.get(id)?.enabled?OrbCord.disable(id):OrbCord.enable(id);
    }));
    section.querySelectorAll('[data-theme]').forEach(button=>button.addEventListener('click',()=>applyTheme(button.dataset.theme)));
    section.querySelector('#orc-apply-css')?.addEventListener('click',()=>applyCSS(section.querySelector('#orc-css').value));
    section.querySelector('#orc-clear-css')?.addEventListener('click',()=>{section.querySelector('#orc-css').value='';applyCSS('')});
    section.querySelector('#orc-filter')?.addEventListener('input',event=>{
      const q=event.target.value.toLowerCase();
      const filtered=OrbCord.log.filter(m=>m.author.toLowerCase().includes(q)||m.content.toLowerCase().includes(q));
      const log=section.querySelector('#orc-log');if(log)log.innerHTML=logHTML(filtered);
    });
    section.querySelector('#orc-export')?.addEventListener('click',()=>{
      const blob=new Blob([JSON.stringify(OrbCord.log,null,2)],{type:'application/json'});
      const url=URL.createObjectURL(blob),a=document.createElement('a');
      a.href=url;a.download=`orbcord-log-${Date.now()}.json`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
    });
    section.querySelector('#orc-clear')?.addEventListener('click',()=>{
      OrbCord.log=[];set('messageLog',[]);renderPage('logger');
    });
  }
  function updateCounts() {
    const count=document.querySelector('#orc-count');if(count)count.textContent=OrbCord.log.length;
    const count2=document.querySelector('#orc-mcount');if(count2)count2.textContent=OrbCord.log.length;
  }

  let originalSettings;
  let settingsObserver;
  let settingsHookInstalled = false;

  function ensureSettingsUI() {
    const host = document.querySelector('.set');
    if (!host) return false;

    let nav = host.querySelector('nav, [role="tablist"], .set-nav, .nav');
    if (!nav) {
      nav = document.createElement('nav');
      nav.className = 'orc-settings-nav';
      host.insertBefore(nav, host.firstChild);
    }

    let section = host.querySelector('section');
    if (!section) {
      section = document.createElement('section');
      section.className = 'orc-settings-content';
      host.appendChild(section);
    }

    let label = nav.querySelector('[data-orbcord-section]');
    if (!label) {
      label = document.createElement('div');
      label.className = 'sc';
      label.dataset.orbcordSection = '1';
      label.textContent = 'OrbCord';
      nav.appendChild(label);
    }

    for (const [id, name] of [['plugins','Plugins'],['logger','Message Logger'],['themes','Themes'],['about','About']]) {
      let item = nav.querySelector(`[data-orbcord-tab="${id}"]`);
      if (!item) {
        item = document.createElement('button');
        item.type = 'button';
        item.dataset.orbcordTab = id;
        item.textContent = name;
        item.className = 'orc-settings-tab';
        item.addEventListener('click', event => {
          event.preventDefault();
          event.stopPropagation();
          nav.querySelectorAll('[data-orbcord-tab]').forEach(x => x.classList.toggle('on', x === item));
          section.hidden = false;
          const nativeSections = [...host.querySelectorAll('section')].filter(x => x !== section);
          nativeSections.forEach(x => x.hidden = true);
          renderPage(id);
        });
        nav.appendChild(item);
      }
    }

    if (!host.dataset.orbcordNativeNavHook) {
      host.dataset.orbcordNativeNavHook = '1';
      nav.addEventListener('click', event => {
        if (event.target.closest('[data-orbcord-tab]')) return;
        section.hidden = true;
        host.querySelectorAll('section').forEach(x => { if (x !== section) x.hidden = false; });
        nav.querySelectorAll('[data-orbcord-tab]').forEach(x => x.classList.remove('on'));
      });
    }
    return true;
  }

  function installSettings() {
    if (typeof window.settings === 'function' && !window.settings.__orbcord && !settingsHookInstalled) {
      originalSettings = window.settings;
      function patchedSettings() {
        const result = originalSettings.apply(this, arguments);
        setTimeout(ensureSettingsUI, 0);
        setTimeout(ensureSettingsUI, 100);
        setTimeout(ensureSettingsUI, 400);
        return result;
      }
      patchedSettings.__orbcord = true;
      window.settings = patchedSettings;
      settingsHookInstalled = true;
    }
    return ensureSettingsUI();
  }

  async function boot() {
    try {
      await waitFor(()=>typeof window.settings==='function' && document.querySelector('#app'));
    } catch(error) {
      console.warn('[OrbCord]',error.message);
    }
    const theme=get('theme','default');
    if(theme!=='default')applyTheme(theme);
    const css=get('customCSS','');if(css)applyCSS(css);
    installSettings();
    if (!settingsObserver) {
      settingsObserver = new MutationObserver(() => installSettings());
      settingsObserver.observe(document.documentElement, {childList:true, subtree:true});
    }
    const retry=setInterval(()=>installSettings(),500);
    setTimeout(()=>clearInterval(retry),30000);
    startLogger();
    const attachRetry=setInterval(()=>{
      if(!OrbCord.observer)startLogger();
      if(OrbCord.observer)clearInterval(attachRetry);
    },500);
    console.info(`[OrbCord] ${VERSION} loaded`);
  }

  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});
  else boot();
})();