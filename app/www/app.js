'use strict';
/* Върколаци — клиент. Цялата истина е на сървъра; телефонът само показва
   своя изглед и праща действия. */

// ------------------------------------------------------------ данни
const ROLE = {
  werewolf: { name: 'Върколак', img: 'werewolf.jpg', cls: 'wolves', skill: 'Всяка нощ заедно с другите върколаци избирате жертва.' },
  villager: { name: 'Селянин', img: 'villager.jpg', cls: 'village', skill: 'Нямаш нощно умение. Открий върколаците с разговор и гласуване.' },
  seer: { name: 'Гадателка', img: 'seer.jpg', cls: 'special', skill: 'Всяка нощ виждаш тайно ролята на един играч.' },
  healer: { name: 'Лечител', img: 'healer.jpg', cls: 'special', skill: 'Всяка нощ пазиш един играч от върколаците. Не може същия две нощи подред.' },
  hunter: { name: 'Ловец', img: 'hunter.jpg', cls: 'special', skill: 'Ако те изядат върколаците, веднага застрелваш един играч по избор.' },
  witch: { name: 'Вещица', img: 'witch.jpg', cls: 'special', skill: 'Имаш еликсир, който спасява жертвата, и отрова. Всяко се ползва веднъж за играта.' },
  cupid: { name: 'Купидон', img: 'cupid.jpg', cls: 'special', skill: 'Първата нощ избираш двама влюбени (може и себе си). Ако единият отпадне, отпада и другият.' },
  rrh: { name: 'Червената шапчица', img: 'red-riding-hood.jpg', cls: 'special', skill: 'Върколаците не могат да те изядат, докато Ловецът е жив. Не те пази от отрова и гласуване.' },
  mayor: { name: 'Кмет', img: 'mayor.jpg', cls: 'special', skill: 'При равенство в гласуването твоят глас решава.' },
};
const ROLE_VALUE = { werewolf: -6, villager: 1, seer: 7, healer: 3, hunter: 3, witch: 5, cupid: -2, rrh: 3, mayor: 2 };
const SPECIALS = ['seer', 'healer', 'hunter', 'witch', 'cupid', 'rrh', 'mayor'];
const ORDER = ['werewolf', ...SPECIALS, 'villager'];
const roleName = (r) => (ROLE[r] ? ROLE[r].name : '');

const I = {
  menu: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 6h16M4 12h16M4 18h16"/></svg>',
  users: '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="9" cy="8" r="3.4"/><path d="M2.5 19c.6-3.6 3.2-5.6 6.5-5.6s5.9 2 6.5 5.6z"/><circle cx="17" cy="9" r="2.6" opacity=".8"/><path d="M15.8 13.6c2.9-.3 5.1 1.4 5.7 4.6h-4.6c-.2-1.8-.6-3.3-1.1-4.6z" opacity=".8"/></svg>',
  user: '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="8" r="4"/><path d="M4 21c.8-4.6 4-7 8-7s7.2 2.4 8 7z"/></svg>',
  crown: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 10H5z"/></svg>',
  copy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/></svg>',
  send: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M3 11.5L21 3l-6.5 18-3.2-7.3z"/></svg>',
  moon: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z"/></svg>',
  sun: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 17h16M7 17a5 5 0 0 1 10 0"/><path d="M12 6v2M5.6 9.6l1.4 1.4M18.4 9.6 17 11M3 14h2M19 14h2"/></svg>',
  eye: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="3" fill="currentColor"/></svg>',
  shield: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3l8 3v6c0 4.6-3.4 8-8 9-4.6-1-8-4.4-8-9V6z"/><path d="M12 8v8M8 12h8"/></svg>',
  gavel: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M13.2 2.6l6.2 6.2-2.1 2.1-1-1-3.6 3.6 1 1-2.1 2.1-6.2-6.2 2.1-2.1 1 1 3.6-3.6-1-1z"/><path d="M9.6 14.4l1.4 1.4-6.4 6.4-1.4-1.4z"/><rect x="11" y="19" width="10" height="2.4" rx="1"/></svg>',
  clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2M10 2h4"/></svg>',
  wolf: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M4 3l4 4h8l4-4-1 7 2 3-4 2-2 5h-6l-2-5-4-2 2-3z"/><circle cx="9.5" cy="11" r="1" fill="#0B121C"/><circle cx="14.5" cy="11" r="1" fill="#0B121C"/></svg>',
  skull: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2.5c-4.7 0-8 3.2-8 7.6 0 2.6 1.2 4.4 3 5.5V19h2.2v-2h1.6v2h2.4v-2h1.6v2H17v-3.4c1.8-1.1 3-2.9 3-5.5 0-4.4-3.3-7.6-8-7.6z"/><circle cx="9" cy="10.5" r="1.8" fill="#0B121C"/><circle cx="15" cy="10.5" r="1.8" fill="#0B121C"/></svg>',
  check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  card: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="6" y="3" width="12" height="18" rx="2"/><path d="M12 8l2 4-2 4-2-4z" fill="currentColor"/></svg>',
  heart: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 21s-7.5-4.6-9.3-9.2C1.5 8.6 3.6 5 7.2 5c2 0 3.5 1.1 4.8 2.8C13.3 6.1 14.8 5 16.8 5c3.6 0 5.7 3.6 4.5 6.8C19.5 16.4 12 21 12 21z"/></svg>',
  bow: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M5 3c8 3 11 8 11 16"/><path d="M5 3v16h11"/><path d="M3 21L20 4M20 4h-5M20 4v5"/></svg>',
  flask: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 3h6M10 3v6L4.5 18.5A1.7 1.7 0 0 0 6 21h12a1.7 1.7 0 0 0 1.5-2.5L14 9V3"/><path d="M7 15h10" /></svg>',
  star: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 3l2.4 6.2L21 10l-5 4.3L17.5 21 12 17.3 6.5 21 8 14.3 3 10l6.6-.8z"/></svg>',
};

// ------------------------------------------------------------ сцена
function scene(kind) {
  const P = {
    night: { sky1: '#1C2A40', sky2: '#0B121C', m1: '#1E2A3B', m2: '#141D2A', m3: '#0D141E', orb: '#F3E6C4', glow: 'rgba(243,230,196,.18)', orbY: 80, win: '#F2B35A' },
    dawn: { sky1: '#E09A62', sky2: '#3A2A3A', m1: '#6B4A4E', m2: '#3B2D38', m3: '#1A1C26', orb: '#FFD58A', glow: 'rgba(255,200,120,.35)', orbY: 92, win: '#F2B35A' },
    day: { sky1: '#6E8FB5', sky2: '#24364D', m1: '#506785', m2: '#2E4058', m3: '#18222F', orb: '#FFE9B0', glow: 'rgba(255,233,176,.3)', orbY: 80, win: '#3B4C5F' },
    dusk: { sky1: '#B8586A', sky2: '#2A2236', m1: '#5A3A52', m2: '#352A40', m3: '#171A26', orb: '#FFB37A', glow: 'rgba(255,170,120,.3)', orbY: 86, win: '#F2B35A' },
  }[kind] || {};
  const id = 'g' + kind;
  return `<svg viewBox="0 0 480 160" preserveAspectRatio="xMidYMid slice">
  <defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${P.sky1}"/><stop offset="1" stop-color="${P.sky2}"/></linearGradient>
  <linearGradient id="${id}f" x1="0" y1="0" x2="0" y2="1"><stop offset=".55" stop-color="#0B121C" stop-opacity="0"/><stop offset="1" stop-color="#0B121C"/></linearGradient></defs>
  <rect width="480" height="160" fill="url(#${id})"/>
  <circle cx="408" cy="${P.orbY}" r="38" fill="${P.glow}"/><circle cx="408" cy="${P.orbY}" r="15" fill="${P.orb}"/>
  ${kind === 'night' ? '<g fill="#F4E6D1" opacity=".7"><circle cx="40" cy="20" r="1"/><circle cx="120" cy="40" r="1.2"/><circle cx="210" cy="16" r="1"/><circle cx="300" cy="44" r=".9"/><circle cx="350" cy="12" r="1.1"/><circle cx="160" cy="8" r=".8"/><circle cx="80" cy="60" r=".8"/></g>' : ''}
  <path d="M0 96 L60 58 L96 76 L150 34 L200 72 L250 50 L300 80 L340 62 L384 100 L432 104 L480 72 V160 H0Z" fill="${P.m1}"/>
  <path d="M150 34 L162 44 L154 44 L148 50 L140 46Z M340 62 L350 71 L343 70 L337 75 L331 70Z" fill="#F4E6D1" opacity=".55"/>
  <path d="M0 116 L50 92 L110 108 L170 84 L230 104 L300 90 L370 108 L430 92 L480 104 V160 H0Z" fill="${P.m2}"/>
  <g fill="${P.m3}"><path d="M0 160 V128 L14 104 L28 128 L36 112 L48 132 L60 116 L74 136 H120 L128 124 L150 124 L158 136 H300 L310 120 L318 120 L318 112 L326 112 L326 120 L340 120 L352 134 L380 134 L386 122 L410 122 L418 134 L440 120 L452 106 L466 124 L480 116 V160Z"/></g>
  <g fill="${P.win}" opacity=".9"><rect x="136" y="128" width="4" height="4"/><rect x="322" y="125" width="3" height="4"/><rect x="394" y="127" width="4" height="4"/><rect x="404" y="127" width="4" height="4"/></g>
  <rect width="480" height="160" fill="url(#${id}f)"/></svg>`;
}

// ------------------------------------------------------------ състояние
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const LS = {
  get(k) { try { return localStorage.getItem('vk_' + k); } catch { return null; } },
  set(k, v) { try { if (v == null) localStorage.removeItem('vk_' + k); else localStorage.setItem('vk_' + k, v); } catch { /* ignore */ } },
};
function token() {
  let t = LS.get('token');
  if (!t) {
    t = (crypto.randomUUID ? crypto.randomUUID() : Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join(''));
    LS.set('token', t);
  }
  return t;
}

// Адрес на сървъра: празно = същият сайт; в мобилното приложение идва от config.js.
const BASE = (window.SERVER_URL || '').replace(/\/$/, '');
let S = null; // изгледът от сървъра
let es = null;
let offset = 0;
const ui = { sel: null, tab: 'log', phaseKey: '', total: 0, joinOpen: false, busy: false };

async function api(path, body) {
  const r = await fetch(BASE + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token: token(), ...body }) });
  let j = {};
  try { j = await r.json(); } catch { /* ignore */ }
  if (!r.ok) { const e = new Error(j.error || 'Няма връзка със сървъра.'); e.status = r.status; throw e; }
  return j;
}
async function act(type, extra = {}) {
  if (!S) return;
  try { await api('/api/action', { code: S.code, type, ...extra }); } catch (e) { toast(e.message); }
}

function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.hidden = false;
  clearTimeout(toast.h); toast.h = setTimeout(() => { t.hidden = true; }, 2600);
}

// ------------------------------------------------------------ връзка
function connect(code) {
  if (es) es.close();
  LS.set('code', code);
  es = new EventSource(`${BASE}/api/stream?code=${encodeURIComponent(code)}&token=${encodeURIComponent(token())}`);
  es.onopen = () => { $('#banner').hidden = true; };
  es.onmessage = (ev) => {
    const v = JSON.parse(ev.data);
    if (v.kicked) return leaveLocal();
    $('#banner').hidden = true;
    setState(v);
  };
  es.onerror = () => {
    if (S) $('#banner').hidden = false;
    if (es.readyState === 2) setTimeout(() => recheck(code), 2000);
  };
}
async function recheck(code) {
  try { await api('/api/join', { code, name: LS.get('name') || '' }); connect(code); }
  catch (e) {
    if (e.status === 400 || e.status === 404) { leaveLocal(); toast('Стаята вече не съществува.'); }
    else setTimeout(() => recheck(code), 3000);
  }
}
function leaveLocal() {
  if (es) es.close(); es = null; S = null;
  LS.set('code', null); $('#banner').hidden = true; closeSheet();
  history.replaceState(null, '', location.pathname);
  render();
}

function setState(v) {
  offset = v.serverNow - Date.now();
  const key = v.phase + ':' + v.round;
  if (key !== ui.phaseKey) {
    ui.phaseKey = key; ui.sel = null; ui.witch = null;
    ui.total = v.phaseEndsAt ? v.phaseEndsAt - v.serverNow : 0;
    if (v.phase === 'lobby' || v.phase === 'end') ui.tab = 'log';
  }
  S = v;
  render();
}

// ------------------------------------------------------------ рендер на блокове
const mounted = { main: { layout: '', cache: new Map() }, foot: { layout: '', cache: new Map() }, top: { layout: '', cache: new Map() } };
function mount(where, blocks) {
  const el = $('#' + where); const m = mounted[where];
  const layout = blocks.map((b) => b[0]).join('|');
  const nearBottom = where === 'main' && el.scrollHeight - el.scrollTop - el.clientHeight < 80;
  const keepScroll = {};
  el.querySelectorAll('.autoscroll').forEach((a) => { keepScroll[a.dataset.k] = a.scrollHeight - a.scrollTop - a.clientHeight < 60; });
  if (layout !== m.layout) {
    el.innerHTML = blocks.map(([k, h]) => `<div data-b="${k}">${h}</div>`).join('');
    m.layout = layout; m.cache = new Map(blocks);
    if (where === 'main') el.scrollTop = ui.autoMain ? el.scrollHeight : 0;
    el.querySelectorAll('.autoscroll').forEach((a) => { a.scrollTop = a.scrollHeight; });
  } else {
    for (const [k, h] of blocks) {
      if (m.cache.get(k) === h) continue;
      m.cache.set(k, h);
      const b = el.querySelector(`[data-b="${k}"]`);
      if (b) b.innerHTML = h;
    }
    el.querySelectorAll('.autoscroll').forEach((a) => { if (keepScroll[a.dataset.k] !== false) a.scrollTop = a.scrollHeight; });
    if (where === 'main' && ui.autoMain && nearBottom) el.scrollTop = el.scrollHeight;
  }
}

function header({ title, icon, timer = false, sky = 'night', home = false }) {
  document.body.className = 'sky-' + sky;
  if (home) return `<div class="scene" style="height:0"></div>`;
  return `<div class="scene">${scene(sky)}</div>
    <div class="topbar">
      <button class="iconbtn" data-act="menu" aria-label="Меню">${I.menu}</button>
      <div class="logo">Върколаци</div>
      <button class="iconbtn" data-act="players" aria-label="Играчи">${I.users}</button>
    </div>
    <div class="phasebar">
      <div class="plaque-wrap"><div class="plaque">${icon ? `<span class="pi">${I[icon]}</span>` : ''}${esc(title)}</div></div>
      ${timer ? `<div class="timer" id="tmr">${I.clock}<span>--:--</span></div><div class="progress"><i id="prog" style="width:100%"></i></div>` : ''}
    </div>`;
}

function render() {
  ui.autoMain = false;
  let view;
  if (!S) view = homeView();
  else if (S.phase === 'lobby') view = lobbyView();
  else if (S.phase === 'roles') view = rolesView();
  else if (S.phase === 'end') view = endView();
  else if (S.phase === 'morning') view = morningView();
  else if (S.phase === 'voteResult') view = voteResultView();
  else if (S.phase === 'shot') view = shotView();
  else if (S.phase === 'hunter') view = hunterView();
  else if (!S.me.alive) view = spectatorView();
  else if (S.phase === 'night' || S.phase === 'witch') view = nightView();
  else if (S.phase === 'day') view = dayView();
  else if (S.phase === 'vote') view = voteView();
  mount('top', [['h', view.top]]);
  mount('main', view.main);
  mount('foot', view.foot || []);
  tick();
}

// ------------------------------------------------------------ общи парчета
const others = () => S.players.filter((p) => p.id !== S.me.id);
const alivePlayers = () => S.players.filter((p) => p.alive);
const hhmm = (t) => new Date(t).toLocaleTimeString('bg-BG', { hour: '2-digit', minute: '2-digit' });

function cardHtml(role, extra = '') {
  let r = ROLE[role] || ROLE.villager;
  if (role === 'hunter' && S && S.settings.hunterRule === 'any') r = { ...r, skill: 'Когато отпаднеш по какъвто и да е начин, веднага застрелваш един играч.' };
  return `<div class="cardwrap">
    <div class="card" data-hold><img class="back" src="cards/card-back.jpg" alt="" draggable="false"><img class="face" src="cards/${r.img}" alt="" draggable="false"></div>
    <div class="hold-hint">Задръж, за да видиш ролята си</div>
    <div class="reveal-info"><b>${esc(r.name)}</b><div class="small">${esc(r.skill)}</div>${extra}</div>
  </div>`;
}
function wolfMatesText() {
  const love = S.lover ? `<div class="small" style="margin-top:6px;color:#F08A9A">❤ Влюбен си в ${esc(S.lover)}</div>` : '';
  const lovers = S.me.role === 'cupid' && S.lovers ? `<div class="small" style="margin-top:6px;color:#F08A9A">Влюбени: ${esc(S.lovers.join(' и '))}</div>` : '';
  if (S.me.role !== 'werewolf') return love + lovers;
  const m = S.players.filter((p) => p.role === 'werewolf' && p.id !== S.me.id).map((p) => p.name);
  return `<div class="small" style="margin-top:6px;color:var(--gold-hi)">${m.length ? 'Глутницата: ' + esc(m.join(', ')) : 'Ти си единственият върколак.'}</div>` + love;
}
function faceCard(role) {
  const r = ROLE[role] || ROLE.villager;
  return `<div class="cardwrap"><div class="card small"><img src="cards/${r.img}" alt="${esc(r.name)}"></div></div>`;
}
function chatList(msgs, k, cls = '') {
  const body = msgs && msgs.length
    ? msgs.map((m) => `<div class="msg ${m.from === S.me.id ? 'mine' : ''}"><span class="who">${esc(m.name)}</span><span class="tx">${esc(m.text)}</span><span class="tm">${hhmm(m.t)}</span></div>`).join('')
    : '<div class="chat-empty">Още няма съобщения.</div>';
  return `<div class="chat ${cls} ${cls ? 'autoscroll' : ''}" data-k="${k}">${body}</div>`;
}
const chatBar = (ch, ph) => `<form class="chatbar" data-chat="${ch}"><input class="input" name="t" maxlength="300" autocomplete="off" enterkeyhint="send" placeholder="${ph || 'Напиши съобщение…'}" id="in-${ch}"><button type="submit" aria-label="Изпрати">${I.send}</button></form>`;
const done = (t) => `<div class="done">${I.check}${esc(t)}</div>`;
const cardBtn = `<button class="iconbtn" data-act="mycard" aria-label="Моята карта">${I.card}</button>`;

function pickList(list, { mine = null, disabledIds = [], marks = {}, subs = {} } = {}) {
  const locked = !!mine;
  return `<div class="pick">${list.map((p) => {
    const sel = Array.isArray(ui.sel) ? ui.sel.includes(p.id) : (mine || ui.sel) === p.id;
    const dis = locked || disabledIds.includes(p.id);
    return `<button data-pick="${p.id}" class="${sel ? 'sel' : ''}" ${dis ? 'disabled' : ''}>
      <span class="av">${I.user}</span><span class="nm">${esc(p.name)}${p.id === S.me.id ? ' (ти)' : ''}
      ${subs[p.id] ? `<div class="sub">${esc(subs[p.id])}</div>` : ''}${marks[p.name] ? `<div class="marks">${I.wolf.replace('<svg', '<svg style="width:12px;height:12px;vertical-align:-1px"')} ${esc(marks[p.name].join(', '))}</div>` : ''}</span>
      <span class="radio"></span></button>`;
  }).join('')}</div>`;
}

// ------------------------------------------------------------ екрани
function homeView() {
  const pre = new URLSearchParams(location.search).get('c') || '';
  if (pre) ui.joinOpen = true;
  const name = LS.get('name') || '';
  return {
    top: header({ home: true, sky: 'night' }),
    main: [['home', `
      <div class="home-hero" style="background:linear-gradient(180deg, rgba(11,18,28,.55), rgba(11,18,28,0) 40%, rgba(11,18,28,.2) 75%, #0B121C), url(classic/assets/village.webp) center 60%/cover"><div class="logo big">Върколаци</div></div>
      <div class="orn"><span>❖</span></div>
      <div class="panel">
        <label class="field"><span>Твоето име</span><input class="input" id="nm" maxlength="18" value="${esc(name)}" placeholder="напр. Мария" autocomplete="nickname"></label>
        <div id="joinbox" ${ui.joinOpen ? '' : 'hidden'}>
          <label class="field"><span>Код на стаята</span><input class="input code" id="cd" maxlength="4" value="${esc(pre.toUpperCase())}" placeholder="K5DQ" autocapitalize="characters" autocomplete="off"></label>
        </div>
      </div>
      <div class="panel howto"><h3>Как се играе</h3><ol style="margin:0;padding-left:20px">
        <li>Един създава стая и праща кода на приятелите.</li>
        <li>Всеки получава тайна карта и я гледа само докато я задържа.</li>
        <li>Нощем върколаците избират жертва в свой таен чат.</li>
        <li>Денем всички обсъждат в чата и гласуват кого да изгонят.</li>
        <li>Селото печели, ако изгони всички върколаци. Върколаците печелят, ако се изравнят по брой с останалите.</li>
      </ol></div>`]],
    foot: [['f', ui.joinOpen
      ? `<button class="btn" data-act="join">Влез</button><button class="linkbtn" data-act="toggleJoin">Назад</button>`
      : `<button class="btn" data-act="create">Създай стая</button><button class="btn sec" data-act="toggleJoin">Влез с код</button><a class="linkbtn" href="classic/">Класическа игра с водещ (само карти)</a>`]],
  };
}

function lobbyView() {
  const host = S.me.isHost; const s = S.settings; const n = S.players.length;
  const dis = host ? '' : 'aria-disabled="true"';
  const chips = (key, vals, label) => vals.map((v) => `<button class="chip ${s[key] === v ? 'on' : ''}" data-set="${key}" data-val="${v}">${label(v)}</button>`).join('');
  const comp = ORDER.filter((r) => S.composition[r]).map((r) => `<span class="badge ${ROLE[r].cls}">${esc(ROLE[r].name)}${S.composition[r] > 1 ? ' ×' + S.composition[r] : ''}</span>`).join(' ');
  const b = S.balance;
  const bal = b <= -3 ? ['В полза на върколаците', 'wolves'] : b >= 5 ? ['В полза на селото', 'village'] : ['Балансирано', 'special'];
  const custom = s.mode === 'custom';
  const roleRows = custom ? `
    <div class="set" ${dis}><span>Върколаци</span><div class="chips">${Array.from({ length: Math.min(4, S.maxWolves) }, (_, i) => i + 1).map((v) => `<button class="chip ${s.wolves === v ? 'on' : ''}" data-set="wolves" data-val="${v}">${v}</button>`).join('')}</div></div>
    ${SPECIALS.map((r) => `<div class="set" ${dis}><span>${esc(ROLE[r].name)} <span class="small muted">(${ROLE_VALUE[r] > 0 ? '+' : ''}${ROLE_VALUE[r]})</span>${r === 'rrh' ? '<div class="small muted">само с Ловец</div>' : ''}</span><button class="toggle ${s.roles[r] ? 'on' : ''}" data-role="${r}" aria-label="${esc(ROLE[r].name)}"></button></div>`).join('')}
    <div class="foot-note">Останалите са Селяни. Ако картите са повече от играчите, последните отпадат.</div>` : '';
  return {
    top: header({ title: 'Лоби', sky: 'night' }),
    main: [
      ['code', `<div class="panel"><div class="center muted">Код на стаята</div><div class="codebox" style="margin-top:6px"><div class="code">${esc(S.code)}</div><button class="iconbtn" data-act="copy" aria-label="Копирай">${I.copy}</button></div>
        <button class="linkbtn" data-act="share">Изпрати връзка за влизане</button></div>`],
      ['players', `<div class="panel"><h3>Играчи (${n}/16)</h3><div class="rows">${S.players.map((p) => `
        <div class="row ${p.connected ? '' : 'off'}"><span class="av">${I.user}</span><span class="nm">${esc(p.name)}${p.id === S.me.id ? ' <span class="tag">(ти)</span>' : ''}</span>${p.isHost ? `<span class="crown">${I.crown}</span>` : ''}</div>`).join('')}</div></div>`],
      ['comp', `<div class="panel"><h3>Карти в играта${host ? '' : ' <span class="small muted">(избира домакинът)</span>'}</h3>
        <div class="set" ${dis}><span>Състав</span><div class="chips"><button class="chip ${custom ? '' : 'on'}" data-set="mode" data-val="auto">Авто</button><button class="chip ${custom ? 'on' : ''}" data-set="mode" data-val="custom">Ръчно</button></div></div>
        ${roleRows}
        <div class="tally" style="margin-top:10px">${comp}</div>
        <div class="center small" style="margin-top:8px">Баланс: <span class="badge ${bal[1]}">${b > 0 ? '+' : ''}${b} · ${bal[0]}</span></div>
        ${custom ? '' : '<div class="foot-note">Авто подбира картите според броя играчи. Промени се, когато влезе нов човек.</div>'}</div>`],
      ['settings', `<div class="panel"><h3>Време</h3>
        <div class="set" ${dis}><span>Ден</span><div class="chips">${chips('dayTime', [60, 120, 180, 300], (v) => `${v / 60} мин`)}</div></div>
        <div class="set" ${dis}><span>Нощ</span><div class="chips">${chips('nightTime', [30, 45, 60, 90], (v) => `${v} с`)}</div></div>
        <div class="set" ${dis}><span>Гласуване</span><div class="chips">${chips('voteTime', [30, 40, 60], (v) => `${v} с`)}</div></div>
      </div>`],
      ['house', S.composition.hunter ? `<div class="panel"><h3>Ловецът стреля</h3>
        <div class="set" ${dis}><span class="small">Кога има последен изстрел</span><div class="chips"><button class="chip ${s.hunterRule === 'wolves' ? 'on' : ''}" data-set="hunterRule" data-val="wolves">Само от върколаци</button><button class="chip ${s.hunterRule === 'any' ? 'on' : ''}" data-set="hunterRule" data-val="any">При всяка смърт</button></div></div>
        <div class="foot-note">${s.hunterRule === 'wolves' ? 'Стреля само ако го изядат върколаците. Не стреля при гласуване, отрова или смърт от мъка.' : 'Стреля винаги, когато отпадне (както е в книжката с правила).'}</div></div>` : ''],
    ],
    foot: [['f', host
      ? `<button class="btn" data-act="start" ${n < S.minPlayers ? 'disabled' : ''}>Старт</button>${n < S.minPlayers ? `<div class="foot-note">Нужни са поне ${S.minPlayers} играчи.</div>` : ''}`
      : `<div class="done">Чакаме домакина да започне…</div>`]],
  };
}

function rolesView() {
  const readyN = S.players.filter((p) => p.ready).length;
  return {
    top: header({ title: 'Твоята карта', timer: true, sky: 'night' }),
    main: [['card', cardHtml(S.me.role, wolfMatesText())]],
    foot: [['f', S.me.ready
      ? `${done(`Готов си · ${readyN}/${S.players.length}`)}<div class="foot-note">Нощта започва, когато всички са готови.</div>`
      : `<button class="btn" data-act="ready">Готов</button><div class="foot-note">Готови: ${readyN}/${S.players.length}</div>`]],
  };
}

function nightView() {
  const role = S.me.role;
  const witchStep = S.phase === 'witch';
  const top = header({ title: 'Нощ', icon: 'moon', timer: true, sky: 'night' });
  const confirmFoot = (label = 'Потвърди') => [['f', `<div class="foot-row">${cardBtn}${S.myPick ? done('Изборът ти е отчетен') : `<button class="btn" data-act="night" ${ui.sel ? '' : 'disabled'}>${label}</button>`}</div>`]];
  const q = (icon, text) => `<div class="big-q"><span style="display:inline-block;width:30px;color:var(--gold);vertical-align:-4px">${I[icon]}</span> ${text}</div>`;
  const sleep = (extra = '') => ({
    top,
    main: [['sleep', `<div class="bigicon moon"></div><div class="ribbon">Нощ е…</div><p class="lead">Селото спи. Изчакай да съмне.</p>${extra}<p class="center muted small">Не издавай с нищо, че си буден.</p>`]],
    foot: [['f', `<button class="btn sec slim" data-act="mycard">Моята карта</button>`]],
  });

  if (role === 'werewolf') {
    const mates = S.players.filter((p) => p.role === 'werewolf' && p.id !== S.me.id).map((p) => p.name);
    const targets = alivePlayers().filter((p) => p.role !== 'werewolf');
    const marks = {};
    for (const [w, t] of Object.entries(S.wolfVotes || {})) (marks[t] ||= []).push(w);
    return {
      top,
      main: [
        ['mates', `<div class="center small muted">${mates.length ? 'Глутницата: <b style="color:var(--gold-hi)">' + esc(mates.join(', ')) + '</b>' : 'Ти си единственият върколак тази нощ.'}${S.lover ? ` · <span style="color:#F08A9A">❤ ${esc(S.lover)}</span>` : ''}</div>`],
        ['wchat', `<div class="panel"><h3 class="left">${I.wolf.replace('<svg', '<svg style="width:20px;height:20px;vertical-align:-3px"')} Чат на върколаците</h3>${chatList(S.chat.wolves, 'w', 'wolfchat')}</div>`],
        ['wbar', mates.length ? chatBar('wolves', 'Пиши на глутницата…') : ''],
        ['pick', `<div class="panel"><h3>Кого ще нападнете?</h3>${pickList(targets, { mine: S.myPick || (witchStep ? 'none' : null), marks })}
          <div class="foot-note">${witchStep ? 'Изборът на глутницата е направен.' : 'Ако не сте единодушни, печели мнозинството.'}</div></div>`],
      ],
      foot: witchStep && !S.myPick ? [['f', `<div class="foot-row">${cardBtn}${done('Нощта продължава…')}</div>`]] : confirmFoot(),
    };
  }
  if (role === 'seer') {
    const res = (S.seerResults || []).slice().reverse();
    const last = S.myPick && res[0] && res[0].round === S.round ? res[0] : null;
    return {
      top,
      main: [
        ['q', q('eye', 'Кого ще провериш?')],
        ['res-now', last ? `<div class="panel center"><div class="lead"><b>${esc(last.name)}</b> е <span class="badge ${ROLE[last.role].cls}">${esc(roleName(last.role))}</span></div></div>` : ''],
        ['pick', pickList(alivePlayers().filter((p) => p.id !== S.me.id), { mine: S.myPick || (witchStep ? 'none' : null) })],
        ['res', res.length ? `<div class="panel"><h3>Твоите проверки</h3><div class="votes">${res.map((r) => `<div class="v"><span>Нощ ${r.round}: ${esc(r.name)}</span><span class="badge ${ROLE[r.role].cls}">${esc(roleName(r.role))}</span></div>`).join('')}</div></div>` : ''],
      ],
      foot: witchStep && !S.myPick ? [['f', `<div class="foot-row">${cardBtn}${done('Нощта продължава…')}</div>`]] : confirmFoot(),
    };
  }
  if (role === 'healer') {
    const subs = {}; if (S.lastHeal) subs[S.lastHeal] = 'пазен миналата нощ';
    return {
      top,
      main: [
        ['q', q('shield', 'Кого ще защитиш?')],
        ['pick', pickList(alivePlayers(), { mine: S.myPick || (witchStep ? 'none' : null), disabledIds: S.lastHeal ? [S.lastHeal] : [], subs })],
      ],
      foot: witchStep && !S.myPick ? [['f', `<div class="foot-row">${cardBtn}${done('Нощта продължава…')}</div>`]] : confirmFoot(),
    };
  }
  if (role === 'cupid' && S.cupidTurn) {
    if (S.myPick) {
      return { ...sleep(), main: [['c', `<div class="bigicon" style="color:#7A1C2A">${I.heart}</div><div class="ribbon">Стрелата полетя</div><p class="lead">Влюбени: <b>${esc((S.lovers || []).join(' и '))}</b></p><p class="center muted small">Те ще разберат един за друг. Ако единият отпадне, отпада и другият.</p>`]] };
    }
    const sel = Array.isArray(ui.sel) ? ui.sel : [];
    return {
      top,
      main: [
        ['q', q('heart', 'Кого ще влюбиш?')],
        ['hint', `<p class="center muted small">Избери двама. Може да избереш и себе си. (${sel.length}/2)</p>`],
        ['pick', pickList(alivePlayers())],
      ],
      foot: [['f', `<div class="foot-row">${cardBtn}<button class="btn" data-act="cupid" ${sel.length === 2 ? '' : 'disabled'}>Потвърди</button></div>`]],
    };
  }
  if (role === 'witch') {
    if (!witchStep) return sleep('<p class="center small" style="color:var(--gold-hi)">Ще се събудиш, след като върколаците изберат.</p>');
    const w = S.witch || {};
    if (w.done) return { ...sleep(), main: [['w', `<div class="bigicon moon"></div><div class="ribbon">Готово</div><p class="lead">Изборът ти е отчетен.</p>`]] };
    const st = ui.witch || (ui.witch = { save: false, poison: null });
    return {
      top,
      main: [
        ['q', q('flask', 'Вещице, събуди се')],
        ['victim', `<div class="panel center">${w.victim
          ? `<div class="lead">Върколаците нападнаха <b>${esc(w.victim.name)}</b>.</div>${w.heal ? `<button class="btn ${st.save ? '' : 'sec'} slim" data-act="witch-save" style="margin-top:8px">${st.save ? '✓ Ще го спасиш' : 'Спаси с еликсира'}</button>` : '<div class="muted small">Еликсирът вече е използван.</div>'}`
          : '<div class="lead">Тази нощ няма жертва.</div>'}</div>`],
        ['poison', w.poison
          ? `<div class="panel"><h3>Отрова (по желание)</h3><div class="pick">${alivePlayers().filter((p) => p.id !== S.me.id).map((p) => `<button data-poison="${p.id}" class="${st.poison === p.id ? 'sel' : ''}"><span class="av">${I.skull}</span><span class="nm">${esc(p.name)}</span><span class="radio"></span></button>`).join('')}</div></div>`
          : '<div class="center muted small">Отровата вече е използвана.</div>'],
      ],
      foot: [['f', `<div class="foot-row">${cardBtn}<button class="btn" data-act="witch">${st.save || st.poison ? 'Потвърди' : 'Нищо тази нощ'}</button></div>`]],
    };
  }
  if (role === 'cupid' && S.lovers) return sleep(`<p class="center small" style="color:#F08A9A">Влюбени: ${esc(S.lovers.join(' и '))}</p>`);
  return sleep(S.lover ? `<p class="center small" style="color:#F08A9A">❤ Влюбен си в ${esc(S.lover)}</p>` : '');
}

function deathsHtml(deaths, skipId) {
  const rest = deaths.filter((d) => d.id !== skipId);
  if (!rest.length) return '';
  return `<div class="panel"><div class="rows">${rest.map((d) => `<div class="row dead"><span class="av">${d.cause === 'love' ? I.heart : I.skull}</span><span class="nm">${esc(d.name)}${d.cause === 'love' ? ' <span class="tag">почина от мъка</span>' : ''}</span><span class="badge ${ROLE[d.role].cls}">${esc(roleName(d.role))}</span></div>`).join('')}</div></div>`;
}

function morningView() {
  const m = S.morning || { deaths: [] };
  const ds = m.deaths || [];
  const meDead = ds.some((d) => d.id === S.me.id);
  let body;
  if (!ds.length) body = `<div class="ribbon">Никой не отпадна</div><div class="bigicon"></div><p class="lead">Селото се събуди невредимо.</p>`;
  else if (ds.length === 1) {
    const d = ds[0];
    body = `<div class="ribbon">${d.id === S.me.id ? 'Ти отпадна' : esc(d.name) + ' отпадна'}</div>${faceCard(d.role)}<p class="lead">Ролята на ${esc(d.name)} беше <b>${esc(roleName(d.role))}</b>.</p>`;
  } else {
    body = `<div class="ribbon">Тази нощ отпаднаха ${ds.length}</div><div style="display:flex;gap:10px;justify-content:center">${ds.slice(0, 2).map((d) => `<div class="card" style="width:40vw;max-width:170px"><img src="cards/${ROLE[d.role].img}" alt=""></div>`).join('')}</div>${deathsHtml(ds)}`;
  }
  const love = m.round === 1 && S.lover && !meDead ? `<div class="panel center" style="border-color:#B04A5A"><span style="color:#F08A9A">❤</span> Купидон те влюби в <b>${esc(S.lover)}</b>. Ако единият отпадне, отпада и другият.</div>` : '';
  return {
    top: header({ title: 'Сутрин', icon: 'sun', timer: true, sky: 'dawn' }),
    main: [['m', body + (meDead ? '<p class="center muted">Вече можеш само да наблюдаваш и да пишеш в чата на отпадналите.</p>' : '') + love]],
    foot: [['f', `<div class="foot-note">Продължаваме след малко…</div>`]],
  };
}

function hunterView() {
  const h = S.hunter || {};
  const mine = h.id === S.me.id;
  if (mine) {
    return {
      top: header({ title: 'Ловецът', icon: 'bow', timer: true, sky: 'dusk' }),
      main: [
        ['q', `<div class="big-q">Отпадна, но дърпаш спусъка!</div><p class="center muted">Кого ще вземеш със себе си?</p>`],
        ['pick', pickList(alivePlayers().filter((p) => p.id !== S.me.id))],
      ],
      foot: [['f', `<button class="btn red" data-act="shoot" ${ui.sel ? '' : 'disabled'}>Стреляй</button><div class="foot-note">Ако времето изтече, няма изстрел.</div>`]],
    };
  }
  return {
    top: header({ title: 'Ловецът', icon: 'bow', timer: true, sky: 'dusk' }),
    main: [['h', `${faceCard('hunter')}<div class="ribbon">${esc(h.name)} се прицелва…</div><p class="lead">${esc(h.name)} беше Ловец и има право на последен изстрел.</p>`]],
  };
}

function shotView() {
  const r = S.shot || { deaths: [] };
  const t = r.target;
  return {
    top: header({ title: 'Изстрел', icon: 'bow', timer: true, sky: 'dusk' }),
    main: [['s', t
      ? `<div class="ribbon">${t.id === S.me.id ? 'Ловецът застреля теб' : 'Ловецът застреля ' + esc(t.name)}</div>${faceCard(t.role)}<p class="lead">${esc(t.name)} беше <b>${esc(roleName(t.role))}</b>.</p>${deathsHtml(r.deaths, t.id)}`
      : `<div class="ribbon">Изстрелът не прозвуча</div><p class="lead">${esc(r.hunter)} не стреля.</p>`]],
    foot: [['f', `<div class="foot-note">Продължаваме след малко…</div>`]],
  };
}

function dayView() {
  ui.autoMain = true;
  const al = alivePlayers(); const readyN = al.filter((p) => p.ready).length;
  return {
    top: header({ title: `Ден ${S.round}`, icon: 'sun', timer: true, sky: 'day' }),
    main: [['chat', chatList(S.chat.day, 'd')]],
    foot: [
      ['bar', chatBar('day')],
      ['rd', `<div style="height:10px"></div>${S.me.ready
        ? `<button class="btn sec slim" data-act="ready">Готов за гласуване ✓ ${readyN}/${al.length}</button>`
        : `<button class="btn red slim" data-act="ready">Към гласуване · ${readyN}/${al.length}</button>`}`],
    ],
  };
}

function voteView() {
  const al = alivePlayers(); const votedN = al.filter((p) => p.voted).length;
  return {
    top: header({ title: 'Гласуване', icon: 'gavel', timer: true, sky: 'dusk' }),
    main: [
      ['q', `<p class="lead">Избери играч, срещу когото да гласуваш:</p>`],
      ['pick', pickList(al.filter((p) => p.id !== S.me.id), { mine: S.myVote })],
    ],
    foot: [['f', `${S.myVote ? done('Гласът ти е отчетен') : `<button class="btn red" data-act="vote" ${ui.sel ? '' : 'disabled'}>Гласувай</button>`}
      <div class="foot-note">Гласували: ${votedN}/${al.length} · При равенство никой не отпада.</div>`]],
  };
}

function voteResultView() {
  const r = S.voteReveal || { votes: [], tally: [] };
  const o = r.out;
  return {
    top: header({ title: 'Резултат', icon: 'gavel', timer: true, sky: 'dusk' }),
    main: [
      ['res', o
        ? `<div class="ribbon">${o.id === S.me.id ? 'Ти беше изгонен' : esc(o.name) + ' е изгонен'}</div>${faceCard(o.role)}<p class="lead">${esc(o.name)} беше <b>${esc(roleName(o.role))}</b>.</p>${r.mayorBreak ? '<p class="center small" style="color:var(--gold-hi)">Имаше равенство — гласът на Кмета реши.</p>' : ''}${deathsHtml(r.deaths || [], o.id)}`
        : `<div class="ribbon">${r.tie ? 'Равенство' : 'Няма гласове'}</div><p class="lead">Никой не отпада днес.</p>`],
      ['votes', `<div class="panel"><h3>Гласовете</h3>${r.tally.length ? `<div class="tally">${r.tally.map((t) => `<span class="badge village">${esc(t.name)}: ${t.count}</span>`).join('')}</div><hr class="orn-line">` : ''}
        <div class="votes">${r.votes.length ? r.votes.map((v) => `<div class="v"><span>${esc(v.voter)}</span><span>→ ${esc(v.target)}</span></div>`).join('') : '<div class="chat-empty">Никой не гласува.</div>'}</div></div>`],
    ],
    foot: [['f', `<div class="foot-note">Продължаваме след малко…</div>`]],
  };
}

function logHtml(log) {
  const ic = { night: 'moon', dawn: 'sun', day: 'sun', death: 'skull', vote: 'gavel', start: 'card', end: 'star', shot: 'bow' };
  return `<div class="log">${log.slice().reverse().map((e) => `<div class="e"><span class="ic">${I[ic[e.icon]] || I.star}</span><div><b>${esc(e.title)}</b><span>${esc(e.text)}</span></div></div>`).join('')}</div>`;
}

function spectatorView() {
  const sub = { night: `Нощ ${S.round}`, witch: `Нощ ${S.round}`, day: `Ден ${S.round}`, vote: 'Гласуване' }[S.phase] || '';
  const sky = { night: 'night', witch: 'night', day: 'day', vote: 'dusk' }[S.phase] || 'night';
  const t = ui.tab;
  if (t !== 'log') ui.autoMain = true;
  const content = t === 'log' ? logHtml(S.log) : t === 'dead' ? chatList(S.chat.dead, 'x') : chatList(S.chat.day, 'd');
  return {
    top: header({ title: 'Наблюдаваш', icon: 'eye', timer: true, sky }),
    main: [
      ['sub', `<div class="center muted small">Отпадна си · сега е ${esc(sub)}</div>
        <div class="tabs"><button class="${t === 'log' ? 'on' : ''}" data-tab="log">Дневник</button><button class="${t === 'dead' ? 'on' : ''}" data-tab="dead">Чат на отпадналите</button><button class="${t === 'day' ? 'on' : ''}" data-tab="day">Дневен чат</button></div>`],
      ['c-' + t, content],
    ],
    foot: t === 'dead' ? [['bar', chatBar('dead', 'Пиши на отпадналите…')]] : t === 'day' ? [['n', '<div class="chat-closed">Само живите пишат в дневния чат.</div>']] : [],
  };
}

function endView() {
  const v = S.winner === 'village'; const lv = S.winner === 'lovers';
  const list = S.players.slice().sort((a, b) => ORDER.indexOf(a.role) - ORDER.indexOf(b.role));
  const lovers = S.lovers || [];
  return {
    top: header({ title: 'Край', icon: 'star', sky: v ? 'dawn' : 'dusk' }),
    main: [
      ['w', `<div class="ribbon" style="font-size:32px">${lv ? 'Влюбените печелят' : v ? 'Селото печели' : 'Върколаците печелят'}</div>
        <p class="lead">${lv ? `${esc(lovers.join(' и '))} останаха последни — любовта победи!` : v ? 'Върколаците бяха разобличени и селото се спаси!' : 'Върколаците надвиха селото.'}</p><hr class="orn-line">`],
      ['roles', `<div class="panel"><h3>Разкриване на ролите</h3><div class="rows">${list.map((p) => `
        <div class="row ${p.alive ? '' : 'dead'}"><span class="av">${p.role === 'werewolf' ? I.wolf : I.user}</span><span class="nm">${esc(p.name)}${lovers.includes(p.name) ? ' <span style="color:#F08A9A">❤</span>' : ''}</span><span class="badge ${ROLE[p.role]?.cls || ''}">${esc(roleName(p.role))}</span></div>`).join('')}</div></div>`],
      ['log', `<div class="panel"><h3>Дневник на играта</h3>${logHtml(S.log)}</div>`],
    ],
    foot: [['f', `${S.me.isHost ? '<button class="btn" data-act="rematch">Реванш</button>' : done('Чакаме домакина за реванш…')}
      <button class="linkbtn" data-act="exit">Излез</button>`]],
  };
}

// ------------------------------------------------------------ листове (overlay)
function openSheet(html) { const o = $('#overlay'); o.innerHTML = `<div class="sheet">${html}</div>`; o.hidden = false; }
function closeSheet() { const o = $('#overlay'); o.hidden = true; o.innerHTML = ''; }
function confirmSheet(text, yes, label = 'Да') {
  openSheet(`<h2>Сигурен ли си?</h2><p class="lead">${esc(text)}</p><button class="btn red" data-act="confirm-yes">${esc(label)}</button><button class="btn sec" data-act="close">Отказ</button>`);
  confirmSheet.yes = yes;
}
function menuSheet() {
  const inGame = S && S.phase !== 'lobby';
  openSheet(`<h2>Меню</h2><div class="menu">
    ${inGame && S.me.role ? '<button data-act="mycard">Моята карта</button>' : ''}
    <button data-act="rules">Правила накратко</button>
    ${inGame && S.me.isHost && S.phase !== 'end' ? '<button class="danger" data-act="abort">Прекрати играта (за всички)</button>' : ''}
    <button class="danger" data-act="exit">${inGame ? 'Излез от екрана' : 'Напусни стаята'}</button>
    <button data-act="close">Затвори</button></div>`);
}
function playersSheet() {
  openSheet(`<h2>Играчи</h2><div class="rows">${S.players.map((p) => `
    <div class="row ${p.alive ? '' : 'dead'} ${p.connected ? '' : 'off'}"><span class="av">${p.alive ? I.user : I.skull}</span>
    <span class="nm">${esc(p.name)}${p.id === S.me.id ? ' <span class="tag">(ти)</span>' : ''}</span>
    ${p.isHost ? `<span class="crown">${I.crown}</span>` : ''}${p.role && S.phase !== 'lobby' && (p.id !== S.me.id || !p.alive) ? `<span class="badge ${ROLE[p.role].cls}">${esc(roleName(p.role))}</span>` : ''}</div>`).join('')}</div>
    <div class="foot-note">Живи: ${alivePlayers().length} от ${S.players.length}</div>
    <button class="btn sec slim" data-act="close" style="margin-top:14px">Затвори</button>`);
}
function rulesSheet() {
  openSheet(`<h2>Правила накратко</h2><div class="howto" style="color:var(--text)">
    <p><b>Нощ.</b> Върколаците избират жертва в таен чат. Ако не са единодушни, печели мнозинството, а при равенство — жребий. Гадателката вижда ролята на един играч. Лечителят пази един играч, но не същия две нощи подред. Купидон влюбва двама само първата нощ. След това се буди Вещицата: вижда жертвата и може да я спаси с еликсира и/или да отрови някого — всяко веднъж за играта.</p>
    <p><b>Червената шапчица</b> не може да бъде изядена, докато Ловецът е жив (освен ако той не умре същата нощ). Не я пази от отрова и гласуване.</p>
    <p><b>Влюбените.</b> Ако единият отпадне, другият отпада веднага. Ако двамата са от различни отбори и останат последни, печелят заедно.</p>
    <p><b>Ловецът.</b> ${S && S.settings.hunterRule === 'any' ? 'Когато отпадне по какъвто и да е начин, застрелва един играч.' : 'Ако го изядат върколаците, застрелва един играч. При гласуване, отрова или смърт от мъка не стреля.'}</p>
    <p><b>Ден и гласуване.</b> Изгонен е играчът с най-много гласове. При равенство решава гласът на живия Кмет, ако е за някой от равните. Иначе никой не отпада.</p>
    <p><b>Край.</b> Селото печели, щом няма живи върколаци. Върколаците печелят, щом станат поне толкова, колкото останалите.</p>
    <p><b>Авто състав.</b> Картите се подбират по броя играчи според стойностите от правилата, така че сборът да е около 0 (балансирано).</p></div>
    <button class="btn sec slim" data-act="close">Затвори</button>`);
}

// ------------------------------------------------------------ събития
document.addEventListener('click', async (e) => {
  const o = $('#overlay');
  if (e.target === o) return closeSheet();
  const pick = e.target.closest('[data-pick]');
  if (pick && !pick.disabled) {
    const id = pick.dataset.pick;
    if (S && S.me.role === 'cupid' && S.cupidTurn && !S.myPick && S.phase === 'night') {
      const cur = Array.isArray(ui.sel) ? ui.sel.slice() : [];
      ui.sel = cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id].slice(-2);
    } else ui.sel = id;
    render(); return;
  }
  const po = e.target.closest('[data-poison]');
  if (po) { const st = ui.witch || (ui.witch = { save: false, poison: null }); st.poison = st.poison === po.dataset.poison ? null : po.dataset.poison; render(); return; }
  const ro = e.target.closest('[data-role]');
  if (ro && S && S.me.isHost) { act('settings', { settings: { role: ro.dataset.role } }); return; }
  const tab = e.target.closest('[data-tab]');
  if (tab) { ui.tab = tab.dataset.tab; render(); return; }
  const set = e.target.closest('[data-set]');
  if (set && S && S.me.isHost) {
    const k = set.dataset.set; let v = set.dataset.val;
    v = v === 'true' ? true : v === 'false' ? false : isNaN(Number(v)) ? v : Number(v);
    act('settings', { settings: { [k]: v } });
    return;
  }
  const b = e.target.closest('[data-act]');
  if (!b || b.disabled) return;
  const a = b.dataset.act;
  switch (a) {
    case 'toggleJoin': ui.joinOpen = !ui.joinOpen; if (!ui.joinOpen) history.replaceState(null, '', location.pathname); render(); break;
    case 'create': case 'join': {
      const name = ($('#nm')?.value || '').trim();
      if (!name) { toast('Въведи име.'); $('#nm')?.focus(); return; }
      LS.set('name', name);
      const code = ($('#cd')?.value || '').trim().toUpperCase();
      if (a === 'join' && code.length !== 4) { toast('Въведи 4-символния код.'); return; }
      if (ui.busy) return; ui.busy = true;
      try {
        const r = a === 'create' ? await api('/api/create', { name }) : await api('/api/join', { name, code });
        history.replaceState(null, '', location.pathname);
        ui.joinOpen = false;
        connect(r.code);
      } catch (err) { toast(err.message); } finally { ui.busy = false; }
      break;
    }
    case 'copy':
      try { await navigator.clipboard.writeText(S.code); toast('Кодът е копиран.'); } catch { toast('Код: ' + S.code); }
      break;
    case 'share': {
      const url = `${BASE || location.origin}/?c=${S.code}`;
      if (navigator.share) { try { await navigator.share({ title: 'Върколаци', text: `Влез в играта, код ${S.code}`, url }); } catch { /* cancelled */ } }
      else { try { await navigator.clipboard.writeText(url); toast('Връзката е копирана.'); } catch { toast(url); } }
      break;
    }
    case 'start': act('start'); break;
    case 'ready': act('ready'); break;
    case 'night': if (ui.sel) act('night', { target: ui.sel }); break;
    case 'vote': if (ui.sel) act('vote', { target: ui.sel }); break;
    case 'shoot': if (ui.sel) act('shoot', { target: ui.sel }); break;
    case 'cupid': if (Array.isArray(ui.sel) && ui.sel.length === 2) act('night', { targets: ui.sel }); break;
    case 'witch-save': { const st = ui.witch || (ui.witch = { save: false, poison: null }); st.save = !st.save; render(); break; }
    case 'witch': { const st = ui.witch || {}; act('witch', { save: !!st.save, poison: st.poison || null }); break; }
    case 'rematch': act('rematch'); break;
    case 'menu': menuSheet(); break;
    case 'players': playersSheet(); break;
    case 'rules': rulesSheet(); break;
    case 'mycard': openSheet(`<h2>Моята карта</h2>${cardHtml(S.me.role, wolfMatesText())}<button class="btn sec slim" data-act="close" style="margin-top:12px">Затвори</button>`); break;
    case 'close': closeSheet(); break;
    case 'abort': confirmSheet('Играта ще бъде прекратена за всички и ще се върнете в лобито.', () => act('abort'), 'Прекрати'); break;
    case 'exit':
      if (S && S.phase === 'lobby') confirmSheet('Ще напуснеш стаята.', async () => { await act('leave'); leaveLocal(); }, 'Напусни');
      else if (S && S.phase !== 'end') confirmSheet('Излизаш само от екрана — оставаш в играта и можеш да се върнеш с кода.', leaveLocal, 'Излез');
      else leaveLocal();
      break;
    case 'confirm-yes': { const f = confirmSheet.yes; closeSheet(); if (f) f(); break; }
  }
});

document.addEventListener('submit', async (e) => {
  const f = e.target.closest('form[data-chat]');
  if (!f) return;
  e.preventDefault();
  const inp = f.querySelector('input');
  const text = inp.value.trim();
  if (!text) return;
  inp.value = '';
  await act('chat', { channel: f.dataset.chat, text });
  inp.focus();
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && (e.target.id === 'nm' || e.target.id === 'cd')) {
    const btn = document.querySelector(ui.joinOpen ? '[data-act="join"]' : '[data-act="create"]');
    btn?.click();
  }
});
document.addEventListener('input', (e) => { if (e.target.id === 'cd') e.target.value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''); });

// --------------------------- скрита карта: показва се само докато се държи
function hideCards() {
  document.querySelectorAll('.card.show').forEach((c) => c.classList.remove('show'));
  document.querySelectorAll('.reveal-info.show').forEach((c) => c.classList.remove('show'));
}
document.addEventListener('pointerdown', (e) => {
  const c = e.target.closest('.card[data-hold]');
  if (!c) return;
  e.preventDefault();
  try { c.setPointerCapture(e.pointerId); } catch { /* ignore */ }
  c.classList.add('show');
  c.parentElement.querySelector('.reveal-info')?.classList.add('show');
});
['pointerup', 'pointercancel', 'lostpointercapture', 'blur', 'pagehide'].forEach((ev) => window.addEventListener(ev, hideCards, true));
document.addEventListener('visibilitychange', hideCards);
document.addEventListener('contextmenu', (e) => { if (e.target.closest('.card')) e.preventDefault(); });

// ------------------------------------------------------------ таймер
function tick() {
  const el = $('#tmr');
  if (!el || !S || !S.phaseEndsAt) return;
  const left = Math.max(0, S.phaseEndsAt - (Date.now() + offset));
  const s = Math.ceil(left / 1000);
  el.querySelector('span').textContent = `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  el.classList.toggle('low', s <= 10);
  const p = $('#prog');
  if (p && ui.total > 0) p.style.width = Math.max(0, Math.min(100, (left / ui.total) * 100)) + '%';
}
setInterval(tick, 250);

// ------------------------------------------------------------ старт
(function boot() {
  const pre = new URLSearchParams(location.search).get('c');
  const saved = LS.get('code');
  if (saved && (!pre || pre.toUpperCase() === saved)) { render(); recheck(saved); }
  else render();
  // предварително зареждане на лицата, за да няма забавяне при задържане
  Object.values(ROLE).forEach((r) => { const i = new Image(); i.src = 'cards/' + r.img; });
})();
