(function () {
'use strict';
var BASE = (window.SERVER_URL || '').replace(/\/$/, '');
var IN_APP = !!(window.Capacitor) || location.protocol === 'capacitor:' || location.protocol === 'file:';
var ROLES = {}; window.ROLE_COPY.forEach(function (r) { ROLES[r.id] = r; });
var ORDER = ['wolf', 'seer', 'healer', 'witch', 'cupid', 'hunter', 'girl'];
var ERR = {
  no_room: 'Няма стая с този код. Провери го при водещия.',
  started: 'Партията вече започна. Попитай водещия за следващата.',
  name_taken: 'Това име вече е заето в стаята. Добави инициал.',
  name_required: 'Въведи име.', full: 'Стаята е пълна.', busy: 'Сървърът е зает. Опитай след малко.',
  count_mismatch: 'Участниците трябва да са колкото картите.', bad_config: 'Съставът не е валиден.'
};
var S = null;           // сесия {mode, code, token, name}
var V = null;           // състояние от сървъра
var ui = { screen: 'home', err: '', revealed: false, qr: false, mark: null, confirm: false, drawn: false, wasPlaying: false, join: { code: '', name: '' }, cfg: null };
var es = null;

function el(tag, a) {
  var n = document.createElement(tag), i = 2, k;
  a = a || {};
  for (k in a) { if (k === 'class') n.className = a[k]; else if (k.slice(0, 2) === 'on') n.addEventListener(k.slice(2), a[k]); else if (a[k] !== false && a[k] != null) n.setAttribute(k, a[k]); }
  for (; i < arguments.length; i++) { var c = arguments[i]; if (c == null || c === false) continue; n.appendChild(typeof c === 'string' || typeof c === 'number' ? document.createTextNode(c) : c); }
  return n;
}
var $app = document.getElementById('app');
function save() { try { if (S) localStorage.setItem('vk', JSON.stringify(S)); else localStorage.removeItem('vk'); } catch (e) {} }
function load() { try { S = JSON.parse(localStorage.getItem('vk') || 'null'); } catch (e) { S = null; } }
function api(path, body) {
  return fetch(BASE + '/api/rooms' + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) })
    .then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error(j.error || 'server'); return j; }); });
}
function fail(e) { ui.err = ERR[e.message] || (e instanceof TypeError ? 'Няма връзка със сървъра.' : 'Нещо се обърка. Опитай пак.'); render(); }
function act(path, body) { return api('/' + S.code + path, Object.assign({ token: S.token }, body || {})).catch(fail); }

// ---------- връзка на живо ----------
function connect() {
  disconnect();
  if (!S) return;
  es = new EventSource(BASE + '/api/rooms/' + S.code + '/events?token=' + encodeURIComponent(S.token));
  es.addEventListener('state', function (e) { document.getElementById('net').hidden = true; setState(JSON.parse(e.data)); });
  es.addEventListener('gone', function () { leave(); });
  es.onerror = function () { document.getElementById('net').hidden = false; if (es.readyState === 2) setTimeout(connect, 2000); };
}
function disconnect() { if (es) { es.close(); es = null; } }
function leave() { disconnect(); S = null; V = null; save(); ui.screen = 'home'; ui.drawn = false; ui.wasPlaying = false; render(); }
function setState(v) {
  var prevPhase = V && V.phase;
  V = v;
  if (v.kind === 'player') {
    if (v.phase === 'playing') ui.wasPlaying = true;
    if (v.phase !== 'playing') ui.drawn = false;
    if (prevPhase === 'playing' && v.phase === 'lobby') ui.revealed = false;
  } else if (ui.screen === 'home' || ui.screen === 'join') ui.screen = 'host';
  if (v.kind === 'host' && v.phase === 'playing' && prevPhase === 'lobby') ui.screen = 'host';
  if (v.kind === 'host' && v.phase === 'lobby' && prevPhase === 'playing') { ui.screen = 'host'; ui.confirm = false; }
  render();
}

// ---------- екрани ----------
function head(title, sub) { return [el('p', { class: 'brand' }, 'Върколаци'), el('h1', {}, title), sub ? el('p', { class: 'sub' }, sub) : null]; }
function errBox() { return ui.err ? el('p', { class: 'err' }, ui.err) : null; }
function go(s) { ui.screen = s; ui.err = ''; render(); }

function home() {
  return [el('img', { class: 'hero', src: 'assets/village.png', alt: '' }), head('Върколаци', 'Игра с водещ на живо. Всеки влиза от телефона си и тегли тайна карта.'),
    errBox(),
    el('button', { class: 'pri', onclick: createRoom }, 'Създай стая'),
    el('button', { onclick: function () { go('join'); } }, 'Влез с код')];
}
function createRoom() {
  if (IN_APP && !BASE) { ui.err = 'Липсва адрес на сървъра (app/www/config.js).'; return render(); }
  api('').then(function (r) { S = { mode: 'host', code: r.code, token: r.token }; save(); ui.screen = 'host'; connect(); }).catch(fail);
}
function join() {
  var code = el('input', { class: 'code', maxlength: 4, placeholder: 'ABCD', value: ui.join.code, autocapitalize: 'characters', autocomplete: 'off', oninput: function () { ui.join.code = code.value; } });
  var name = el('input', { maxlength: 20, placeholder: 'Как да те наричат', value: ui.join.name, oninput: function () { ui.join.name = name.value; } });
  function submit() {
    if (IN_APP && !BASE) { ui.err = 'Липсва адрес на сървъра (app/www/config.js).'; return render(); }
    var c = ui.join.code.trim().toUpperCase(), n = ui.join.name.trim();
    if (c.length !== 4) { ui.err = 'Въведи 4-знаковия код.'; return render(); }
    var old = null; try { old = JSON.parse(localStorage.getItem('vk-' + c) || 'null'); } catch (e) {}
    api('/' + c + '/join', { name: n, token: old && old.name.toLowerCase() === n.toLowerCase() ? old.token : undefined })
      .then(function (r) { S = { mode: 'player', code: c, token: r.token, name: n }; try { localStorage.setItem('vk-' + c, JSON.stringify({ name: n, token: r.token })); } catch (e) {} save(); ui.err = ''; connect(); })
      .catch(fail);
  }
  return [head('Влез в стая'), errBox(), el('label', {}, 'Код на стаята'), code, el('label', {}, 'Твоето име'), name,
    el('button', { class: 'pri', onclick: submit }, 'Присъедини се'), el('button', { onclick: function () { go('home'); } }, 'Назад')];
}

function qrSvg(text) {
  var Q = window.QRCodeLib, q = new Q(-1, 0); q.addData(text); q.make();
  var n = q.getModuleCount(), d = '', r, c;
  for (r = 0; r < n; r++) for (c = 0; c < n; c++) if (q.isDark(r, c)) d += 'M' + c + ' ' + r + 'h1v1h-1z';
  var s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 ' + n + ' ' + n); s.setAttribute('shape-rendering', 'crispEdges');
  var p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', d); p.setAttribute('fill', '#000'); s.appendChild(p);
  return s;
}
function roleName(id) { return ROLES[id] ? ROLES[id].name : ''; }
function total(counts) { var t = 0; for (var k in counts) t += counts[k]; return t; }

function hostLobby() {
  var link = (BASE || location.origin) + '/?code=' + V.code, ready = V.players.length === V.n;
  var list = V.players.map(function (p) {
    return el('div', { class: 'panel row' }, el('span', { class: 'nm' }, p.name), el('button', { class: 'sm danger', onclick: function () { act('/kick', { pid: p.id }); } }, 'Махни'));
  });
  return [head('Стая', 'Сподели кода или QR кода с играчите.'), el('div', { class: 'big' }, V.code), errBox(),
    el('button', { onclick: function () { ui.qr = !ui.qr; render(); } }, ui.qr ? 'Скрий QR кода' : 'Покажи QR кода'),
    ui.qr ? el('div', {}, el('div', { class: 'qr' }, qrSvg(link)), el('p', { class: 'sub', style: 'text-align:center;word-break:break-all' }, link)) : null,
    el('h2', {}, 'В стаята: ' + V.players.length + ' от ' + V.n), list.length ? list : el('p', { class: 'sub' }, 'Още никой не се е присъединил.'),
    el('p', { class: 'sub' }, 'Състав: ' + composition(V.counts, V.n)),
    el('button', { onclick: function () { ui.cfg = { n: V.n, counts: Object.assign({}, V.counts) }; go('roles'); } }, 'Настрой роли'),
    el('button', { class: 'pri', disabled: !ready, onclick: function () { act('/deal'); } }, 'Раздай роли'),
    !ready ? el('p', { class: 'sub' }, V.players.length < V.n ? 'Чакаме още ' + (V.n - V.players.length) + '.' : 'Играчите са повече от картите. Махни излишните или увеличи броя.') : null];
}
function composition(counts, n) {
  var parts = [], k;
  ORDER.forEach(function (k) { if (counts[k]) parts.push(counts[k] + ' ' + roleName(k).toLowerCase()); });
  parts.push((n - total(counts)) + ' селяни');
  return parts.join(', ');
}
function hostRoles() {
  var c = ui.cfg, vill = c.n - total(c.counts), rows = [];
  function stepper(label, val, minus, plus, dis) {
    return el('div', { class: 'panel row' }, el('span', { class: 'nm' }, label), el('span', { class: 'step' }, el('button', { onclick: minus }, '−'), el('b', {}, val), el('button', { onclick: plus, disabled: dis }, '+')));
  }
  rows.push(stepper('Играчи', c.n, function () { if (c.n > 4) { c.n--; render(); } }, function () { if (c.n < 24) { c.n++; render(); } }));
  ORDER.forEach(function (k) {
    var max = k === 'wolf' ? 8 : 1, min = k === 'wolf' ? 1 : 0;
    rows.push(stepper(roleName(k), c.counts[k] || 0, function () { if ((c.counts[k] || 0) > min) { c.counts[k]--; render(); } }, function () { if ((c.counts[k] || 0) < max) { c.counts[k] = (c.counts[k] || 0) + 1; render(); } }, vill <= 0));
  });
  return [head('Настрой роли', 'Останалите места се попълват със селяни.'), errBox(), rows,
    el('div', { class: 'panel row' }, el('span', { class: 'nm' }, 'Селяни'), el('b', {}, Math.max(vill, 0))),
    el('button', { class: 'pri', disabled: vill < 0, onclick: function () { act('/config', { n: c.n, counts: c.counts }).then(function () { go('host'); }); } }, 'Запази състава'),
    el('button', { onclick: function () { go('host'); } }, 'Назад')];
}

function hostGame() {
  var inGame = V.players.filter(function (p) { return !p.out; }), out = V.players.filter(function (p) { return p.out; });
  var seen = V.players.filter(function (p) { return p.seen; }).length;
  var wolves = inGame.filter(function (p) { return p.role === 'wolf'; }).length;
  function status(p) { return p.seen ? 'Видя ролята си' : 'Картата е готова'; }
  var live = inGame.map(function (p) {
    var open = ui.mark === p.id;
    return el('div', { class: 'panel' }, el('div', { class: 'row' }, el('div', {}, el('div', { class: 'nm' }, p.name), el('div', { class: 'rl' }, roleName(p.role) + ' · ' + status(p))),
      el('button', { class: 'sm', onclick: function () { ui.mark = open ? null : p.id; render(); } }, open ? 'Затвори' : 'Отбележи')),
      open ? el('div', { class: 'opts' }, el('button', { onclick: function () { ui.mark = null; act('/mark', { pid: p.id, how: 'night' }); } }, 'Убит през нощта'),
        el('button', { onclick: function () { ui.mark = null; act('/mark', { pid: p.id, how: 'vote' }); } }, 'Изгонен при гласуване')) : null);
  });
  var gone = out.map(function (p) {
    return el('div', { class: 'panel row out' }, el('div', {}, el('div', { class: 'nm' }, p.name + ' · ' + roleName(p.role)), el('div', { class: 'rl' }, p.out.how === 'night' ? 'Убит през нощта' : 'Изгонен при гласуване')),
      el('button', { class: 'sm', onclick: function () { act('/unmark', { pid: p.id }); } }, 'Върни'));
  });
  return [head('Партия', 'Стая ' + V.code + ' · ' + inGame.length + ' в играта · ' + out.length + ' отпаднал' + (out.length === 1 ? '' : 'и')), errBox(),
    el('p', { class: 'sub' }, seen + ' от ' + V.players.length + ' играчи са видели ролята си. Живи върколаци: ' + wolves + ', други: ' + (inGame.length - wolves) + '.'),
    el('h2', {}, 'В играта'), live, out.length ? el('h2', {}, 'Отпаднали') : null, gone,
    el('div', { style: 'height:14px' }), el('button', { onclick: function () { go('night'); } }, 'Нощен ред'),
    el('button', { onclick: function () { ui.confirm = true; render(); } }, 'Рестартирай партията')];
}
function restartConfirm() {
  return el('div', { class: 'panel' }, el('h2', { style: 'margin-top:4px' }, 'Рестартирай партията?'),
    el('p', { class: 'sub' }, 'Картите ще се приберат и всички ще се върнат в стаята. Кодът и имената се запазват.'),
    el('button', { class: 'pri', onclick: function () { act('/restart').then(function () { ui.confirm = false; ui.mark = null; render(); }); } }, 'Рестартирай'),
    el('button', { onclick: function () { ui.confirm = false; render(); } }, 'Назад'));
}
function night() {
  var c = V.counts, items = [];
  function say(t) { items.push(el('div', { class: 'say' }, t)); }
  function note(t) { items.push(el('div', { class: 'note' }, 'Инструкция: ' + t)); }
  say('Селото заспива. Всички затворете очи.');
  if (c.cupid) { say('Амур, отвори очи и посочи двама влюбени.'); note('Само първата нощ. След избора Амур заспива. Без думи покажи на двамата, че са влюбени.'); }
  if (c.healer) { say('Лекарю, отвори очи и посочи кого пазиш тази нощ.'); note('Лекарят заспива. Изборът е таен. Защитата важи само срещу нападението на върколаците.'); }
  say('Върколаци, отворете очи. Посочете един играч.'); note('Изчакай общ избор. Ако не се разберат, дай им още един опит. Ако пак няма общ избор, няма нападение.');
  if (c.girl) note('Малкото момиче може да надникне именно сега.');
  say('Върколаци, заспете.');
  if (c.seer) { say('Ясновидецо, отвори очи и посочи играч.'); note('Отговори с кимване за върколак и поклащане на глава за всеки друг.'); say('Ясновидецо, заспи.'); }
  if (c.witch) { say('Вещице, отвори очи.'); note('Покажи с жест жертвата, ако има такава след лекарската защита. Вещицата може да я спаси, да посочи играч, когото да отрови, или да пропусне. Всяка отвара е еднократна, най-много една на нощ. Може да спаси себе си. Отбележи употребата насаме.'); say('Вещице, заспи.'); }
  note('Отбележи резултата за сутринта. Ако играч отпадне, способността му приключва. При отпадане на Ловеца или на влюбен виж правилата.');
  say('Селото се събужда.'); note('Обяви кой е отпаднал или че всички са оцелели. Ролите не се обявяват по подразбиране. Около две минути обсъждане, после гласуване. При равенство има балотаж, при второ равенство никой не отпада.');
  return [head('Нощен ред', 'Прочети наслух репликите. Инструкциите са само за теб.'), items, el('button', { class: 'pri', onclick: function () { go('host'); } }, 'Към партията')];
}

function playerWait() {
  var msg = ui.wasPlaying ? 'Водещият започва нова партия. Изчакай новата си карта.' : 'Вече си в стаята. Изчакай водещият да раздаде ролите.';
  return [head(V.me.name, 'Стая ' + V.code), el('div', { class: 'panel' }, el('p', { class: 'nm', style: 'margin:0 0 4px' }, msg), el('p', { class: 'rl', style: 'margin:0' }, 'В стаята са ' + V.joined + ' души.')),
    el('button', { onclick: function () { if (confirm('Излизане от стаята?')) leave(); } }, 'Излез от стаята')];
}
function cardFace(role) {
  var r = ROLES[role], card = el('div', { class: 'card', style: '--cc:' + r.accent },
    el('div', { class: 'in' }, el('div', { class: 'sym' }, el('img', { src: 'assets/' + (role === 'healer' ? 'healer' : role) + '-symbol.png', alt: r.name })),
      el('h3', { class: 'tn' }, r.name), el('p', { class: 'tt' }, r.team), el('hr'), el('p', { class: 'ac' }, r.action), el('p', { class: 'wn' }, r.win)));
  return card;
}
var cardBox, holdBtn;
function playerCard() {
  var out = V.me.out;
  var wrap = [head('Твоята карта', 'Стая ' + V.code), errBox(), out ? el('div', { class: 'panel' }, el('b', {}, 'Отпаднал си. '), 'Водещият те отбеляза като отпаднал.') : null];
  cardBox = el('div', {});
  holdBtn = null;
  wrap.push(cardBox);
  if (!ui.drawn) {
    wrap.push(el('button', { class: 'pri', onclick: function () { ui.drawn = true; render(); } }, 'Изтегли карта'));
  } else {
    holdBtn = el('button', { class: 'pri' }, 'Задръж, за да видиш ролята');
    var on = function (e) { e.preventDefault(); setReveal(true); }, off = function () { setReveal(false); };
    holdBtn.addEventListener('pointerdown', on);
    ['pointerup', 'pointerleave', 'pointercancel'].forEach(function (t) { holdBtn.addEventListener(t, off); });
    holdBtn.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    holdBtn.style.touchAction = 'none';
    wrap.push(holdBtn);
  }
  setTimeout(function () { paintCard(); }, 0);
  return wrap;
}
function paintCard() {
  if (!cardBox) return;
  cardBox.textContent = '';
  if (ui.drawn && ui.revealed && V.me.role) { cardBox.appendChild(cardFace(V.me.role)); if (holdBtn) holdBtn.textContent = 'Пусни, за да скриеш'; }
  else { cardBox.appendChild(el('img', { class: 'back', src: 'assets/card-back.png', alt: 'Гръб на карта' })); if (holdBtn) holdBtn.textContent = 'Задръж, за да видиш ролята'; }
}
function setReveal(v) {
  if (ui.revealed === v) return;
  ui.revealed = v; paintCard();
  if (v && !V.me.seen) act('/seen');
}
document.addEventListener('visibilitychange', function () { if (document.hidden && ui.revealed) { ui.revealed = false; paintCard(); } });

// ---------- рисуване ----------
var lastKey = '', lastCardKey = null;
function render() {
  var out;
  // на екрана с картата не пребоядисваме при дребни промени (напр. „видя ролята си“), за да не се прекъсва задържането
  var ck = S && V && V.kind === 'player' && V.phase === 'playing' && V.me.role ? JSON.stringify(['c', V.code, V.me.role, V.me.out, ui.drawn, ui.err]) : null;
  if (ck && ck === lastCardKey && $app.firstChild) return;
  lastCardKey = ck;
  if (!S) out = ui.screen === 'join' ? join() : home();
  else if (!V) out = [head('Свързване…'), el('p', { class: 'sub' }, 'Стая ' + S.code)];
  else if (V.kind === 'host') {
    if (ui.confirm) out = [head('Партия'), restartConfirm()];
    else if (ui.screen === 'roles' && V.phase === 'lobby') out = hostRoles();
    else if (ui.screen === 'night' && V.phase === 'playing') out = night();
    else out = V.phase === 'playing' ? hostGame() : hostLobby();
  } else out = V.phase === 'playing' && V.me.role ? playerCard() : playerWait();
  var key = JSON.stringify([ui.screen, !!S, V, ui.err, ui.qr, ui.mark, ui.confirm, ui.drawn, ui.cfg && ui.cfg.n, ui.cfg && ui.cfg.counts, ui.join]);
  var focused = document.activeElement && document.activeElement.tagName === 'INPUT';
  if (key === lastKey && focused) return;
  lastKey = key;
  $app.textContent = '';
  (Array.isArray(out) ? out : [out]).forEach(function (n) { appendAll($app, n); });
}
function appendAll(p, n) { if (Array.isArray(n)) n.forEach(function (x) { appendAll(p, x); }); else if (n) p.appendChild(n); }

// ---------- старт ----------
load();
var qc = new URLSearchParams(location.search).get('code');
if (qc) { ui.join.code = qc.toUpperCase().slice(0, 4); if (!S) ui.screen = 'join'; }
if (S) connect();
render();
})();
