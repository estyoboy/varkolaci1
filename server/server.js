// Върколаци — автоматична онлайн игра
// Сървър без външни библиотеки: Node http + Server-Sent Events.
'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = process.env.PORT || 3000;
const PUBLIC = path.resolve(process.env.WWW_DIR || path.join(__dirname, '..', 'app', 'www'));
// Класическият режим (с човек водещ) живее в classic.js и отговаря на /api/rooms/…
const classic = require('./classic.js');

// ---------------------------------------------------------------- роли
// value = стойност от правилата (+ помага на селото, − на върколаците)
const ROLES = {
  werewolf: { name: 'Върколак', team: 'wolves', value: -6 },
  villager: { name: 'Селянин', team: 'village', value: 1 },
  seer: { name: 'Гадателка', team: 'village', value: 7 },
  healer: { name: 'Лечител', team: 'village', value: 3 },
  hunter: { name: 'Ловец', team: 'village', value: 3 },
  witch: { name: 'Вещица', team: 'village', value: 5 },
  cupid: { name: 'Купидон', team: 'village', value: -2 },
  rrh: { name: 'Червената шапчица', team: 'village', value: 3 },
  mayor: { name: 'Кмет', team: 'village', value: 2 },
};
// Ред на важност — при ръчен избор, ако картите са повече от играчите, отпадат отзад напред.
const SPECIALS = ['seer', 'healer', 'hunter', 'witch', 'cupid', 'rrh', 'mayor'];

// Автоматичен състав по брой играчи (останалите са Селяни).
// Балансиран по стойностите от правилата: сбор около 0 до +3.
const PRESETS = {
  4: { wolves: 1, roles: ['seer'] }, //                                         +3
  5: { wolves: 1, roles: ['seer'] }, //                                         +4
  6: { wolves: 1, roles: ['seer', 'cupid'] }, //                                +2
  7: { wolves: 2, roles: ['seer', 'healer'] }, //                               +1
  8: { wolves: 2, roles: ['seer', 'healer', 'hunter', 'cupid'] }, //            +1
  9: { wolves: 2, roles: ['seer', 'healer', 'hunter', 'cupid', 'mayor'] }, //   +3
  10: { wolves: 3, roles: ['seer', 'witch', 'healer', 'hunter', 'cupid'] }, //  0
  11: { wolves: 3, roles: ['seer', 'witch', 'hunter', 'cupid', 'mayor'] }, //   0 (примерът от правилата)
  12: { wolves: 3, roles: ['seer', 'witch', 'hunter', 'rrh', 'cupid', 'mayor'] }, // +3
  13: { wolves: 4, roles: SPECIALS }, //                                        −1
  14: { wolves: 4, roles: SPECIALS }, //                                         0
  15: { wolves: 4, roles: SPECIALS }, //                                        +1
  16: { wolves: 4, roles: SPECIALS }, //                                        +2
};

const MIN_PLAYERS = 4;
const MAX_PLAYERS = 16;
const T = { roles: 25, morning: 9, voteResult: 10, witch: 30, hunter: 30, shot: 8 }; // секунди
const CHAT_LIMIT = 200;

const maxWolves = (n) => Math.max(1, Math.floor((Math.max(n, MIN_PLAYERS) - 1) / 2));
const preset = (n) => PRESETS[Math.min(MAX_PLAYERS, Math.max(MIN_PLAYERS, n))];

// ---------------------------------------------------------------- стаи
const rooms = new Map(); // code -> room
const streams = new Map(); // code -> Set<{res, playerId}>

function newCode() {
  const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let c;
  do { c = Array.from({ length: 4 }, () => A[crypto.randomInt(A.length)]).join(''); }
  while (rooms.has(c));
  return c;
}
const newId = () => crypto.randomBytes(6).toString('hex');
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = crypto.randomInt(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const pickRandom = (a) => a[crypto.randomInt(a.length)];

function createRoom(host) {
  const room = {
    code: newCode(), hostId: host.id, players: [host], touchedAt: Date.now(),
    settings: {
      mode: 'auto', wolves: 2,
      roles: { seer: true, healer: true, hunter: true, witch: false, cupid: false, rrh: false, mayor: false },
      dayTime: 120, nightTime: 45, voteTime: 40,
      hunterRule: 'wolves', // 'wolves' = стреля само ако го изядат върколаците; 'any' = при всяка смърт (по правилата)
    },
  };
  resetGame(room);
  rooms.set(room.code, room);
  return room;
}

function resetGame(room) {
  room.phase = 'lobby';
  room.phaseEndsAt = null;
  room.round = 0;
  room.chat = { day: [], wolves: [], dead: [] };
  room.log = [];
  room.night = null;
  room.lastHeal = null;
  room.votes = {};
  room.voteReveal = null;
  room.morning = null;
  room.shot = null;
  room.winner = null;
  room.ready = new Set();
  room.seerResults = {};
  room.composition = null;
  room.lovers = null;
  room.potions = { heal: true, poison: true };
  room.hunterQueue = [];
  room.hunterId = null;
  room.after = null;
  clearTimeout(room.timer);
  for (const p of room.players) { p.alive = true; p.role = null; }
}

const player = (room, id) => room.players.find((p) => p.id === id);
const alive = (room) => room.players.filter((p) => p.alive);
const aliveWolves = (room) => alive(room).filter((p) => p.role === 'werewolf');
const aliveRole = (room, role) => alive(room).find((p) => p.role === role);
const loverOf = (room, id) => (room.lovers && room.lovers.includes(id) ? room.lovers.find((x) => x !== id) : null);

function addLog(room, icon, title, text) {
  room.log.push({ icon, title, text, t: Date.now() });
}

function pushChat(room, channel, from, text) {
  const list = room.chat[channel];
  list.push({ id: newId(), from: from.id, name: from.name, text, t: Date.now() });
  if (list.length > CHAT_LIMIT) list.splice(0, list.length - CHAT_LIMIT);
}

// ---------------------------------------------------------------- състав
function composition(room) {
  const n = room.players.length;
  const s = room.settings;
  let wolves; let specials;
  if (s.mode === 'auto') {
    const p = preset(n);
    wolves = p.wolves; specials = [...p.roles];
  } else {
    wolves = Math.max(1, Math.min(s.wolves | 0, maxWolves(n)));
    specials = SPECIALS.filter((r) => s.roles[r]);
  }
  if (!specials.includes('hunter')) specials = specials.filter((r) => r !== 'rrh'); // Шапчицата иска Ловец
  while (wolves + specials.length > n && specials.length) {
    specials.pop();
    if (!specials.includes('hunter')) specials = specials.filter((r) => r !== 'rrh');
  }
  const roles = [...Array(Math.min(wolves, n)).fill('werewolf'), ...specials];
  while (roles.length < n) roles.push('villager');
  return roles;
}
function countRoles(roles) {
  const c = {};
  for (const r of roles) c[r] = (c[r] || 0) + 1;
  return c;
}
const balance = (roles) => roles.reduce((s, r) => s + ROLES[r].value, 0);
function compText(c) {
  return ['werewolf', ...SPECIALS, 'villager'].filter((r) => c[r]).map((r) => `${ROLES[r].name}${c[r] > 1 ? ' ×' + c[r] : ''}`).join(', ');
}

// ---------------------------------------------------------------- смърт и вериги
// Убива играч и всички последствия: влюбеният умира от мъка, Ловецът чака изстрел.
function kill(room, p, cause, deaths) {
  if (!p || !p.alive) return;
  p.alive = false;
  // Навън не издаваме дали е от върколаци или от отрова.
  deaths.push({ id: p.id, name: p.name, role: p.role, cause: cause === 'wolves' || cause === 'poison' ? 'night' : cause });
  const how = { love: 'Почина от мъка по любимия си.', shot: 'Застрелян от Ловеца.', vote: 'Изгонен с гласуване.', wolves: 'През нощта.', poison: 'През нощта.' }[cause] || '';
  addLog(room, cause === 'vote' ? 'vote' : 'death', `${p.name} отпадна`, `${how} Беше ${ROLES[p.role].name}.`);
  if (p.role === 'hunter' && (room.settings.hunterRule === 'any' || cause === 'wolves')) room.hunterQueue.push(p.id);
  const l = loverOf(room, p.id);
  if (l) kill(room, player(room, l), 'love', deaths);
}

// ---------------------------------------------------------------- фази
function setPhase(room, phase, seconds) {
  clearTimeout(room.timer);
  room.phase = phase;
  room.phaseEndsAt = seconds ? Date.now() + seconds * 1000 : null;
  if (seconds) room.timer = setTimeout(() => { onTimeout(room); }, seconds * 1000 + 300);
  broadcast(room);
}

function onTimeout(room) {
  if (!rooms.has(room.code)) return;
  switch (room.phase) {
    case 'roles': return startNight(room);
    case 'night': return endNightMain(room);
    case 'witch': return resolveNight(room);
    case 'morning': case 'voteResult': case 'shot': return afterAnnouncement(room);
    case 'hunter': return resolveShot(room, null);
    case 'day': return startVote(room);
    case 'vote': return resolveVote(room);
  }
}

function startGame(room) {
  const roles = shuffle(composition(room));
  room.players.forEach((p, i) => { p.role = roles[i]; p.alive = true; });
  room.composition = countRoles(roles);
  room.balance = balance(roles);
  room.ready = new Set();
  room.round = 0;
  addLog(room, 'start', 'Играта започна', `${room.players.length} играчи: ${compText(room.composition)}.`);
  setPhase(room, 'roles', T.roles);
}

function startNight(room) {
  room.round += 1;
  room.night = { wolfVotes: {}, seer: null, heal: null, cupid: false, witchDone: false, save: false, poison: null };
  room.ready = new Set();
  addLog(room, 'night', `Нощ ${room.round}`, 'Селото заспа.');
  setPhase(room, 'night', room.settings.nightTime);
}

const cupidActs = (room) => room.round === 1 && !room.lovers && !!aliveRole(room, 'cupid');

function nightDone(room) {
  const n = room.night;
  if (aliveWolves(room).some((w) => !n.wolfVotes[w.id])) return false;
  if (aliveRole(room, 'seer') && !n.seer) return false;
  if (aliveRole(room, 'healer') && !n.heal) return false;
  if (cupidActs(room) && !n.cupid) return false;
  return true;
}

// Мнозинство сред върколаците; при равенство между водещите — жребий.
function wolfTarget(room) {
  const tally = {};
  for (const w of aliveWolves(room)) {
    const t = room.night.wolfVotes[w.id];
    if (t) tally[t] = (tally[t] || 0) + 1;
  }
  const entries = Object.entries(tally);
  if (!entries.length) return null;
  const top = Math.max(...entries.map((e) => e[1]));
  return pickRandom(entries.filter((e) => e[1] === top).map((e) => e[0]));
}

// Жертвата, ако никой не я спаси (Лечител / Шапчица). poisonId — кого трови Вещицата.
function pendingVictim(room, poisonId) {
  const n = room.night;
  const v = n.target && player(room, n.target);
  if (!v || !v.alive) return null;
  if (n.heal === v.id) return null;
  if (v.role === 'rrh') {
    const h = aliveRole(room, 'hunter');
    if (h && h.id !== poisonId) return null; // Ловецът е жив и не умира тази нощ
  }
  return v;
}

function endNightMain(room) {
  if (room.phase !== 'night') return;
  room.night.target = wolfTarget(room);
  const w = aliveRole(room, 'witch');
  if (w && (room.potions.heal || room.potions.poison)) return setPhase(room, 'witch', T.witch);
  resolveNight(room);
}

function resolveNight(room) {
  if (room.phase !== 'night' && room.phase !== 'witch') return;
  const n = room.night;
  if (n.target === undefined) n.target = wolfTarget(room);
  room.lastHeal = aliveRole(room, 'healer') ? n.heal : null;
  const deaths = [];
  const victim = pendingVictim(room, n.poison);
  if (victim && !(n.save && room.potions.heal)) kill(room, victim, 'wolves', deaths);
  if (n.save) room.potions.heal = false;
  if (n.poison) { room.potions.poison = false; kill(room, player(room, n.poison), 'poison', deaths); }
  if (!deaths.length) addLog(room, 'dawn', 'Сутрин', 'Никой не отпадна тази нощ.');
  room.morning = { round: room.round, deaths };
  room.after = 'day';
  setPhase(room, 'morning', T.morning);
}

function startDay(room) {
  room.ready = new Set();
  addLog(room, 'day', `Ден ${room.round}`, 'Селото обсъжда.');
  setPhase(room, 'day', room.settings.dayTime);
}

function startVote(room) {
  room.votes = {};
  setPhase(room, 'vote', room.settings.voteTime);
}

// Мнозинство от гласовете. При равенство: гласът на живия Кмет решава, ако е за някой от водещите; иначе никой не отпада.
function resolveVote(room) {
  if (room.phase !== 'vote') return;
  const tally = {};
  for (const [voter, target] of Object.entries(room.votes)) {
    if (player(room, voter)?.alive) tally[target] = (tally[target] || 0) + 1;
  }
  const entries = Object.entries(tally).sort((a, b) => b[1] - a[1]);
  let out = null; let tie = false; let mayorBreak = false;
  if (entries.length) {
    const top = entries[0][1];
    const leaders = entries.filter((e) => e[1] === top).map((e) => e[0]);
    if (leaders.length === 1) out = player(room, leaders[0]);
    else {
      const mayor = aliveRole(room, 'mayor');
      const mv = mayor && room.votes[mayor.id];
      if (mv && leaders.includes(mv)) { out = player(room, mv); mayorBreak = true; } else tie = true;
    }
  }
  const votes = Object.entries(room.votes).map(([v, t]) => ({ voter: player(room, v).name, target: player(room, t).name }));
  const deaths = [];
  if (out) kill(room, out, 'vote', deaths);
  else addLog(room, 'vote', 'Гласуване', tie ? 'Равенство — никой не отпада.' : 'Никой не беше изгонен.');
  room.voteReveal = {
    round: room.round, votes, tie, mayorBreak, deaths,
    tally: entries.map(([id, c]) => ({ name: player(room, id).name, count: c })),
    out: out ? { id: out.id, name: out.name, role: out.role } : null,
  };
  room.after = 'night';
  setPhase(room, 'voteResult', T.voteResult);
}

function startHunter(room) {
  room.hunterId = room.hunterQueue.shift();
  setPhase(room, 'hunter', T.hunter);
}

function resolveShot(room, targetId) {
  if (room.phase !== 'hunter') return;
  const h = player(room, room.hunterId);
  const deaths = [];
  const t = targetId && player(room, targetId);
  if (t && t.alive) kill(room, t, 'shot', deaths);
  else addLog(room, 'shot', 'Ловецът', `${h.name} не стреля.`);
  room.shot = { hunter: h.name, target: t ? { id: t.id, name: t.name, role: t.role } : null, deaths };
  room.hunterId = null;
  setPhase(room, 'shot', T.shot);
}

function checkWinner(room) {
  const al = alive(room);
  const wolves = al.filter((p) => p.role === 'werewolf').length;
  if (room.lovers && al.length === 2 && room.lovers.every((id) => player(room, id).alive)) {
    const [a, b] = room.lovers.map((id) => player(room, id));
    if ((a.role === 'werewolf') !== (b.role === 'werewolf')) return 'lovers';
  }
  if (wolves === 0) return 'village';
  if (wolves >= al.length - wolves) return 'wolves';
  return null;
}

// След всяко обявяване: първо изстрели на Ловец, после проверка за победа, после следващата фаза.
function afterAnnouncement(room) {
  const w = checkWinner(room);
  if (room.hunterQueue.length && w !== 'village' && alive(room).length > 0) return startHunter(room);
  room.hunterQueue = [];
  if (w) {
    room.winner = w;
    const title = { village: 'Селото печели', wolves: 'Върколаците печелят', lovers: 'Влюбените печелят' }[w];
    addLog(room, 'end', title, '');
    return setPhase(room, 'end', 0);
  }
  return room.after === 'night' ? startNight(room) : startDay(room);
}

// ---------------------------------------------------------------- изглед за всеки играч
function viewFor(room, me) {
  const ended = room.phase === 'end';
  const inGame = room.phase !== 'lobby';
  const isWolf = me.role === 'werewolf';
  const comp = room.composition ? null : composition(room);
  const v = {
    serverNow: Date.now(),
    code: room.code,
    phase: room.phase,
    phaseEndsAt: room.phaseEndsAt,
    round: room.round,
    settings: room.settings,
    hostId: room.hostId,
    composition: room.composition || countRoles(comp),
    balance: room.composition ? room.balance : balance(comp),
    minPlayers: MIN_PLAYERS,
    maxWolves: maxWolves(room.players.length),
    me: {
      id: me.id, name: me.name, alive: me.alive, isHost: room.hostId === me.id,
      role: inGame ? me.role : null,
      ready: room.ready.has(me.id),
    },
    players: room.players.map((p) => ({
      id: p.id, name: p.name, alive: p.alive, connected: p.connected > 0,
      isHost: room.hostId === p.id,
      role: (ended || (!p.alive && inGame) || p.id === me.id || (isWolf && p.role === 'werewolf' && inGame)) ? p.role : null,
      ready: room.ready.has(p.id),
      voted: room.phase === 'vote' ? !!room.votes[p.id] : undefined,
    })),
    chat: {},
    log: room.log,
    morning: room.morning,
    voteReveal: room.voteReveal,
    shot: room.shot,
    winner: room.winner,
  };
  if (inGame) {
    v.chat.day = room.chat.day;
    if (isWolf) v.chat.wolves = room.chat.wolves;
    if (!me.alive || ended) v.chat.dead = room.chat.dead;
    const l = loverOf(room, me.id);
    if (l) v.lover = player(room, l).name;
    if (me.role === 'cupid' && room.lovers) v.lovers = room.lovers.map((id) => player(room, id).name);
    if (ended && room.lovers) v.lovers = room.lovers.map((id) => player(room, id).name);
  }
  const n = room.night;
  if ((room.phase === 'night' || room.phase === 'witch') && n) {
    if (isWolf) {
      v.wolfVotes = Object.fromEntries(Object.entries(n.wolfVotes).map(([w, t]) => [player(room, w).name, player(room, t).name]));
      v.myPick = n.wolfVotes[me.id] || null;
    }
    if (me.role === 'seer') v.myPick = n.seer;
    if (me.role === 'healer') v.myPick = n.heal;
    if (me.role === 'cupid') { v.cupidTurn = room.round === 1 && (cupidActs(room) || n.cupid); v.myPick = n.cupid ? 'done' : null; }
    if (me.role === 'witch' && room.phase === 'witch') {
      const pv = pendingVictim(room, null);
      v.witch = { heal: room.potions.heal, poison: room.potions.poison, victim: pv ? { id: pv.id, name: pv.name } : null, done: n.witchDone };
    }
  }
  if (me.role === 'witch' && inGame) v.potions = room.potions;
  if (room.phase === 'hunter') {
    const h = player(room, room.hunterId);
    v.hunter = { id: h.id, name: h.name };
  }
  if (me.role === 'healer') v.lastHeal = room.lastHeal;
  if (me.role === 'seer') v.seerResults = room.seerResults[me.id] || [];
  if (room.phase === 'vote') v.myVote = room.votes[me.id] || null;
  return v;
}

function send(res, data) { res.write(`data: ${JSON.stringify(data)}\n\n`); }

function broadcast(room) {
  room.touchedAt = Date.now();
  const set = streams.get(room.code);
  if (!set) return;
  for (const s of set) {
    const p = player(room, s.playerId);
    if (p) send(s.res, viewFor(room, p));
    else { send(s.res, { kicked: true }); }
  }
}

// ---------------------------------------------------------------- действия
function fail(msg) { const e = new Error(msg); e.user = true; throw e; }

function act(room, me, a) {
  const isHost = room.hostId === me.id;
  switch (a.type) {
    case 'settings': {
      if (!isHost || room.phase !== 'lobby') fail('Само домакинът променя настройките.');
      const s = room.settings; const x = a.settings || {};
      if (x.mode === 'auto' || x.mode === 'custom') {
        if (x.mode === 'custom' && s.mode === 'auto') { // започни ръчния режим от текущия автоматичен състав
          const p = preset(room.players.length);
          s.wolves = p.wolves;
          for (const r of SPECIALS) s.roles[r] = p.roles.includes(r);
        }
        s.mode = x.mode;
      }
      if ('wolves' in x) s.wolves = Math.max(1, Math.min(maxWolves(room.players.length), x.wolves | 0));
      if (x.role && SPECIALS.includes(x.role)) {
        s.roles[x.role] = !s.roles[x.role];
        if (x.role === 'rrh' && s.roles.rrh) s.roles.hunter = true;
        if (x.role === 'hunter' && !s.roles.hunter) s.roles.rrh = false;
      }
      if ([60, 90, 120, 180, 300].includes(x.dayTime)) s.dayTime = x.dayTime;
      if ([30, 45, 60, 90].includes(x.nightTime)) s.nightTime = x.nightTime;
      if ([30, 40, 60].includes(x.voteTime)) s.voteTime = x.voteTime;
      if (x.hunterRule === 'wolves' || x.hunterRule === 'any') s.hunterRule = x.hunterRule;
      break;
    }
    case 'start':
      if (!isHost) fail('Само домакинът стартира.');
      if (room.phase !== 'lobby') fail('Играта вече върви.');
      if (room.players.length < MIN_PLAYERS) fail(`Нужни са поне ${MIN_PLAYERS} играчи.`);
      startGame(room);
      return;
    case 'ready':
      if (room.phase === 'roles') {
        room.ready.add(me.id);
        if (room.players.every((p) => room.ready.has(p.id))) return startNight(room);
      } else if (room.phase === 'day' && me.alive) {
        if (room.ready.has(me.id)) room.ready.delete(me.id); else room.ready.add(me.id);
        if (alive(room).every((p) => room.ready.has(p.id))) return startVote(room);
      }
      break;
    case 'night': {
      if (room.phase !== 'night' || !me.alive) fail('Не можеш да действаш сега.');
      const n = room.night;
      if (me.role === 'cupid') {
        if (!cupidActs(room)) fail('Купидон избира само през първата нощ.');
        const ids = Array.isArray(a.targets) ? [...new Set(a.targets)] : [];
        const ps = ids.map((id) => player(room, id));
        if (ps.length !== 2 || ps.some((p) => !p || !p.alive)) fail('Избери двама различни играчи.');
        room.lovers = ps.map((p) => p.id);
        n.cupid = true;
      } else {
        const t = player(room, a.target);
        if (!t || !t.alive) fail('Невалидна цел.');
        if (me.role === 'werewolf') {
          if (n.wolfVotes[me.id]) fail('Изборът ти вече е отчетен.');
          if (t.role === 'werewolf') fail('Избери някой, който не е върколак.');
          n.wolfVotes[me.id] = t.id;
        } else if (me.role === 'seer') {
          if (n.seer) fail('Изборът ти вече е отчетен.');
          if (t.id === me.id) fail('Избери друг играч.');
          n.seer = t.id;
          (room.seerResults[me.id] ||= []).push({ round: room.round, name: t.name, role: t.role });
        } else if (me.role === 'healer') {
          if (n.heal) fail('Изборът ти вече е отчетен.');
          if (t.id === room.lastHeal) fail('Не може да пазиш същия играч две нощи подред.');
          n.heal = t.id;
        } else fail('Нямаш нощно действие сега.');
      }
      if (nightDone(room)) { broadcast(room); setTimeout(() => endNightMain(room), 1500); return; }
      break;
    }
    case 'witch': {
      if (room.phase !== 'witch' || !me.alive || me.role !== 'witch') fail('Не можеш да действаш сега.');
      const n = room.night;
      if (n.witchDone) fail('Изборът ти вече е отчетен.');
      if (a.save) {
        if (!room.potions.heal) fail('Еликсирът вече е използван.');
        if (!pendingVictim(room, null)) fail('Няма кого да спасиш.');
        n.save = true;
      }
      if (a.poison) {
        if (!room.potions.poison) fail('Отровата вече е използвана.');
        const t = player(room, a.poison);
        if (!t || !t.alive || t.id === me.id) fail('Невалидна цел за отровата.');
        n.poison = t.id;
      }
      n.witchDone = true;
      broadcast(room);
      setTimeout(() => resolveNight(room), 1200);
      return;
    }
    case 'shoot': {
      if (room.phase !== 'hunter' || room.hunterId !== me.id) fail('Не можеш да стреляш сега.');
      const t = player(room, a.target);
      if (!t || !t.alive || t.id === me.id) fail('Невалидна цел.');
      return resolveShot(room, t.id);
    }
    case 'vote': {
      if (room.phase !== 'vote' || !me.alive) fail('Не можеш да гласуваш сега.');
      if (room.votes[me.id]) fail('Гласът ти вече е отчетен.');
      const t = player(room, a.target);
      if (!t || !t.alive || t.id === me.id) fail('Невалиден избор.');
      room.votes[me.id] = t.id;
      if (alive(room).every((p) => room.votes[p.id])) { broadcast(room); setTimeout(() => resolveVote(room), 1200); return; }
      break;
    }
    case 'chat': {
      const text = String(a.text || '').trim().slice(0, 300);
      if (!text) return;
      const ch = a.channel;
      if (ch === 'day') {
        if (!me.alive || !['day', 'vote', 'morning', 'voteResult', 'shot', 'hunter'].includes(room.phase)) fail('Дневният чат е затворен.');
      } else if (ch === 'wolves') {
        if (!me.alive || me.role !== 'werewolf' || !['night', 'witch'].includes(room.phase)) fail('Чатът на върколаците е отворен само нощем.');
      } else if (ch === 'dead') {
        if (me.alive || room.phase === 'lobby') fail('Само за отпадналите.');
      } else fail('Няма такъв чат.');
      const now = Date.now();
      if (me.lastChat && now - me.lastChat < 400) fail('Пишеш твърде бързо.');
      me.lastChat = now;
      pushChat(room, ch, me, text);
      break;
    }
    case 'rematch':
      if (!isHost) fail('Само домакинът започва реванш.');
      if (room.phase !== 'end') fail('Играта не е приключила.');
      resetGame(room);
      break;
    case 'abort':
      if (!isHost) fail('Само домакинът може да прекрати играта.');
      resetGame(room);
      break;
    case 'leave':
      if (room.phase !== 'lobby') fail('Не може да напуснеш по време на игра.');
      room.players = room.players.filter((p) => p.id !== me.id);
      if (room.hostId === me.id && room.players.length) room.hostId = room.players[0].id;
      if (!room.players.length) { rooms.delete(room.code); return; }
      break;
    default: fail('Непознато действие.');
  }
  broadcast(room);
}

// ---------------------------------------------------------------- HTTP
function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', (c) => { data += c; if (data.length > 1e5) req.destroy(); });
    req.on('end', () => { try { resolve(data ? JSON.parse(data) : {}); } catch { reject(new Error('bad json')); } });
    req.on('error', reject);
  });
}
// Мобилното приложение (Capacitor) се зарежда от друг адрес, затова позволяваме CORS.
function cors(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
}
function json(res, code, obj) {
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(obj));
}
function cleanName(n) {
  return String(n || '').replace(/\s+/g, ' ').trim().slice(0, 18);
}
function uniqueName(room, name) {
  let n = name; let i = 2;
  while (room.players.some((p) => p.name.toLowerCase() === n.toLowerCase())) n = `${name} ${i++}`;
  return n;
}
function findByToken(room, token) { return room.players.find((p) => p.token === token); }
function validToken(t) { return typeof t === 'string' && /^[a-zA-Z0-9-]{16,64}$/.test(t); }

async function api(req, res, url) {
  if (url.pathname === '/api/stream' && req.method === 'GET') {
    const room = rooms.get((url.searchParams.get('code') || '').toUpperCase());
    const me = room && findByToken(room, url.searchParams.get('token'));
    if (!me) return json(res, 404, { error: 'Стаята не е намерена.' });
    res.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-store', Connection: 'keep-alive', 'X-Accel-Buffering': 'no',
    });
    res.write('retry: 2000\n\n');
    const entry = { res, playerId: me.id };
    if (!streams.has(room.code)) streams.set(room.code, new Set());
    streams.get(room.code).add(entry);
    me.connected = (me.connected || 0) + 1;
    broadcast(room);
    const ping = setInterval(() => res.write(': ping\n\n'), 20000);
    req.on('close', () => {
      clearInterval(ping);
      streams.get(room.code)?.delete(entry);
      me.connected = Math.max(0, (me.connected || 1) - 1);
      if (rooms.has(room.code)) broadcast(room);
    });
    return;
  }

  if (req.method !== 'POST') return json(res, 405, { error: 'Method not allowed' });
  let body;
  try { body = await readBody(req); } catch { return json(res, 400, { error: 'Невалидна заявка.' }); }
  if (!validToken(body.token)) return json(res, 400, { error: 'Липсва идентификатор.' });

  try {
    if (url.pathname === '/api/create') {
      const name = cleanName(body.name);
      if (!name) fail('Въведи име.');
      const host = { id: newId(), token: body.token, name, alive: true, role: null, connected: 0 };
      const room = createRoom(host);
      return json(res, 200, { code: room.code });
    }
    if (url.pathname === '/api/join') {
      const room = rooms.get(String(body.code || '').toUpperCase().trim());
      if (!room) fail('Няма стая с този код.');
      const existing = findByToken(room, body.token);
      if (existing) return json(res, 200, { code: room.code });
      if (room.phase !== 'lobby') fail('Играта в тази стая вече е започнала.');
      if (room.players.length >= MAX_PLAYERS) fail('Стаята е пълна.');
      const name = cleanName(body.name);
      if (!name) fail('Въведи име.');
      room.players.push({ id: newId(), token: body.token, name: uniqueName(room, name), alive: true, role: null, connected: 0 });
      broadcast(room);
      return json(res, 200, { code: room.code });
    }
    if (url.pathname === '/api/action') {
      const room = rooms.get(String(body.code || '').toUpperCase());
      const me = room && findByToken(room, body.token);
      if (!me) fail('Не си в тази стая.');
      act(room, me, body);
      return json(res, 200, { ok: true });
    }
    return json(res, 404, { error: 'Not found' });
  } catch (e) {
    if (e.user) return json(res, 400, { error: e.message });
    console.error(e);
    return json(res, 500, { error: 'Грешка на сървъра.' });
  }
}

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.json': 'application/json', '.ico': 'image/x-icon',
};

function serveStatic(req, res, url) {
  let p = decodeURIComponent(url.pathname);
  if (p === '/classic') { res.writeHead(301, { Location: '/classic/' + url.search }); return res.end(); }
  if (p.endsWith('/')) p += 'index.html';
  else if (!path.extname(p)) p = '/index.html';
  const file = path.normalize(path.join(PUBLIC, p));
  if (!file.startsWith(PUBLIC + path.sep)) { res.writeHead(403); return res.end(); }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); return res.end('Not found'); }
    const ext = path.extname(file);
    res.writeHead(200, {
      'Content-Type': MIME[ext] || 'application/octet-stream',
      'Cache-Control': ['.jpg', '.png', '.webp'].includes(ext) ? 'public, max-age=604800' : 'no-cache',
    });
    res.end(data);
  });
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  if (url.pathname === '/healthz' || url.pathname === '/api/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify({ ok: true, rooms: rooms.size, classicRooms: classic.rooms.size }));
  }
  if (url.pathname === '/api/rooms' || url.pathname.startsWith('/api/rooms/')) return classic.server.emit('request', req, res);
  if (req.method === 'OPTIONS') { cors(res); res.writeHead(204); return res.end(); }
  if (url.pathname.startsWith('/api/')) { cors(res); return api(req, res, url); }
  serveStatic(req, res, url);
});

// Изчистване на стари стаи (без връзки повече от 3 часа).
setInterval(() => {
  const now = Date.now();
  for (const [code, room] of rooms) {
    const open = streams.get(code)?.size || 0;
    if (!open && now - room.touchedAt > 3 * 3600 * 1000) {
      clearTimeout(room.timer); rooms.delete(code); streams.delete(code);
    }
  }
}, 10 * 60 * 1000).unref();

if (require.main === module) {
  server.listen(PORT, () => console.log(`Върколаци слуша на порт ${PORT}`));
}
module.exports = { server, rooms, ROLES, PRESETS, T, composition, balance };
