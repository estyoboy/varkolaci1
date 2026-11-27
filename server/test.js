// Проверка на автоматичната игра (всички роли): node test.js
const http = require('http');
const assert = require('assert');
const { server, T, rooms } = require('./server.js');
Object.assign(T, { roles: 1, morning: 1, voteResult: 1, witch: 3, hunter: 3, shot: 1 });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let base;
function post(path, body) {
  return new Promise((res, rej) => {
    const d = JSON.stringify(body);
    const r = http.request(base + path, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(d) } }, (resp) => {
      let s = ''; resp.on('data', (c) => (s += c)); resp.on('end', () => res({ status: resp.statusCode, body: JSON.parse(s || '{}') }));
    });
    r.on('error', rej); r.end(d);
  });
}
function client(name) {
  const c = { name, token: 'tok' + Math.random().toString(36).slice(2, 14) + Math.random().toString(36).slice(2, 10), state: null };
  c.listen = (code) => new Promise((resolve) => {
    c.req = http.get(`${base}/api/stream?code=${code}&token=${c.token}`, (resp) => {
      let buf = '';
      resp.on('data', (ch) => { buf += ch; let i; while ((i = buf.indexOf('\n\n')) >= 0) { const ev = buf.slice(0, i); buf = buf.slice(i + 2); const l = ev.split('\n').find((x) => x.startsWith('data: ')); if (l) { c.state = JSON.parse(l.slice(6)); resolve(); } } });
    });
  });
  c.act = async (type, extra = {}) => { const r = await post('/api/action', { token: c.token, code: c.code, type, ...extra }); return r; };
  c.must = async (type, extra = {}) => { const r = await c.act(type, extra); assert.equal(r.status, 200, `${c.name} ${type}: ${JSON.stringify(r.body)}`); };
  c.id = () => c.state.me.id;
  return c;
}
async function waitFor(fn, ms = 8000, what = '') { const t = Date.now(); while (Date.now() - t < ms) { if (fn()) return; await sleep(20); } throw new Error('timeout ' + what); }

// Създава игра с точно зададени роли.
async function setup(roleList, settings = {}) {
  const cs = roleList.map((r, i) => client(r + i));
  const r = await post('/api/create', { token: cs[0].token, name: cs[0].name });
  const code = r.body.code;
  for (const c of cs.slice(1)) await post('/api/join', { token: c.token, name: c.name, code });
  for (const c of cs) { c.code = code; await c.listen(code); }
  await cs[0].must('start');
  const room = rooms.get(code);
  Object.assign(room.settings, settings);
  room.players.forEach((p, i) => { p.role = roleList[i]; });
  for (const c of cs) await c.must('ready');
  await waitFor(() => cs[0].state.phase === 'night', 3000, 'night');
  const by = (role, k = 0) => cs.filter((c) => c.state.me.role === role)[k];
  return { cs, room, by, code };
}
const phase = (g) => g.cs[0].state.phase;

(async () => {
  await new Promise((r) => server.listen(0, r));
  base = 'http://127.0.0.1:' + server.address().port;

  // ---- Тест 1: Купидон влюбва селянин + Ловец; върколаците ядат селянина -> Ловецът умира от мъка и стреля.
  {
    const g = await setup(['werewolf', 'werewolf', 'seer', 'healer', 'hunter', 'witch', 'cupid', 'villager', 'mayor'], { hunterRule: 'any' });
    const W1 = g.by('werewolf'), W2 = g.by('werewolf', 1), V = g.by('villager'), H = g.by('hunter');
    await g.by('cupid').must('night', { targets: [V.id(), H.id()] });
    await sleep(50);
    assert.equal(V.state.lover, H.name); assert.equal(H.state.lover, V.name);
    assert.ok(!W1.state.lover);
    await W1.must('night', { target: V.id() }); await W2.must('night', { target: V.id() });
    await g.by('seer').must('night', { target: W1.id() });
    await g.by('healer').must('night', { target: g.by('seer').id() });
    await waitFor(() => phase(g) === 'witch', 4000, 'witch');
    assert.equal(g.by('witch').state.witch.victim.name, V.name);
    assert.ok(!W1.state.witch, 'others do not get witch info');
    await g.by('witch').must('witch', { save: false, poison: null });
    await waitFor(() => phase(g) === 'morning');
    const ds = g.cs[0].state.morning.deaths.map((d) => d.name + ':' + d.cause);
    console.log('T1 morning', ds);
    assert.deepEqual(ds, [V.name + ':night', H.name + ':love']);
    await waitFor(() => phase(g) === 'hunter', 3000, 'hunter');
    assert.equal(g.cs[0].state.hunter.name, H.name);
    assert.equal((await W1.act('shoot', { target: W2.id() })).status, 400);
    await H.must('shoot', { target: W1.id() });
    await waitFor(() => phase(g) === 'shot');
    assert.equal(g.cs[0].state.shot.target.name, W1.name);
    await waitFor(() => phase(g) === 'day');
    console.log('T1 ok: lovers chain + hunter shot');

    // ---- Кмет решава равенство
    for (const c of g.cs) if (c.state.me.alive) await c.must('ready');
    await waitFor(() => phase(g) === 'vote');
    const alive = g.cs.filter((c) => c.state.me.alive); // W2, seer, healer, witch, cupid, mayor = 6
    const M = g.by('mayor'), S = g.by('seer');
    // 3 гласа за W2 (вкл. кмета), 3 за seer
    const plan = new Map([[M, W2], [S, W2], [g.by('healer'), W2], [W2, S], [g.by('witch'), S], [g.by('cupid'), S]]);
    assert.equal(alive.length, 6);
    for (const [c, t] of plan) await c.must('vote', { target: t.id() });
    await waitFor(() => phase(g) === 'voteResult');
    const vr = g.cs[0].state.voteReveal;
    assert.equal(vr.mayorBreak, true); assert.equal(vr.out.name, W2.name);
    await waitFor(() => phase(g) === 'end');
    assert.equal(g.cs[0].state.winner, 'village');
    console.log('T2 ok: mayor tie-break, village wins');
  }

  // ---- Тест 3: Шапчицата е защитена при жив Ловец; вещицата трови Ловеца -> защитата пада.
  {
    const g = await setup(['werewolf', 'rrh', 'hunter', 'witch', 'villager', 'villager']);
    const W = g.by('werewolf'), R = g.by('rrh'), H = g.by('hunter'), Wi = g.by('witch');
    await W.must('night', { target: R.id() });
    await waitFor(() => phase(g) === 'witch');
    assert.equal(Wi.state.witch.victim, null, 'rrh protected -> witch sees no victim');
    await Wi.must('witch', { poison: H.id() });
    await waitFor(() => phase(g) === 'morning');
    const ds = g.cs[0].state.morning.deaths.map((d) => d.name);
    console.log('T3 morning', ds);
    assert.ok(ds.includes(R.name) && ds.includes(H.name), 'poisoned hunter -> rrh dies too');
    await waitFor(() => phase(g) !== 'morning');
    assert.equal(phase(g), 'day', 'poisoned hunter does not shoot by default');
    assert.equal(g.room.potions.poison, false);
    console.log('T3 ok: rrh + witch poison, hunter timeout');
  }
  // ---- Тест 4: Шапчица оцелява; вещица спасява жертва
  {
    const g = await setup(['werewolf', 'rrh', 'hunter', 'witch', 'villager', 'villager']);
    const W = g.by('werewolf'), R = g.by('rrh');
    await W.must('night', { target: R.id() });
    await waitFor(() => phase(g) === 'witch');
    await g.by('witch').must('witch', {});
    await waitFor(() => phase(g) === 'morning');
    assert.equal(g.cs[0].state.morning.deaths.length, 0);
    await waitFor(() => phase(g) === 'day');
    for (const c of g.cs) await c.must('ready');
    await waitFor(() => phase(g) === 'vote');
    for (const c of g.cs) await c.must('vote', { target: (c === g.by('villager') ? g.by('villager', 1) : g.by('villager')).id() });
    await waitFor(() => phase(g) === 'night', 5000, 'night2');
    const V2 = g.by('villager', 1);
    await W.must('night', { target: V2.id() });
    await waitFor(() => phase(g) === 'witch');
    assert.equal(g.by('witch').state.witch.victim.name, V2.name);
    await g.by('witch').must('witch', { save: true });
    await waitFor(() => phase(g) === 'morning');
    assert.equal(g.cs[0].state.morning.deaths.length, 0);
    assert.equal(g.room.potions.heal, false);
    console.log('T4 ok: rrh survives, witch save');
  }
  // ---- Тест 5: влюбени от различни отбори остават последни
  {
    const g = await setup(['werewolf', 'cupid', 'villager', 'villager']);
    const W = g.by('werewolf'), C = g.by('cupid'), V1 = g.by('villager'), V2 = g.by('villager', 1);
    await C.must('night', { targets: [W.id(), V1.id()] });
    await W.must('night', { target: V2.id() });
    await waitFor(() => phase(g) === 'day', 5000);
    // 3 живи: W, C, V1 -> вот за C
    for (const c of g.cs) if (c.state.me.alive) await c.must('ready');
    await waitFor(() => phase(g) === 'vote');
    await W.must('vote', { target: C.id() }); await V1.must('vote', { target: C.id() }); await C.must('vote', { target: W.id() });
    await waitFor(() => phase(g) === 'end');
    assert.equal(g.cs[0].state.winner, 'lovers');
    console.log('T5 ok: lovers win');
  }
  // ---- Тест 6: правило по подразбиране — изгонен Ловец не стреля, изяден Ловец стреля
  {
    const g = await setup(['werewolf', 'hunter', 'villager', 'villager', 'villager', 'seer']);
    const W = g.by('werewolf'), H = g.by('hunter'), V = g.by('villager');
    await W.must('night', { target: V.id() });
    await g.by('seer').must('night', { target: V.id() });
    await waitFor(() => phase(g) === 'day', 5000);
    for (const c of g.cs) if (c.state.me.alive) await c.must('ready');
    await waitFor(() => phase(g) === 'vote');
    for (const c of g.cs) if (c.state.me.alive) await c.must('vote', { target: (c === H ? W : H).id() });
    await waitFor(() => phase(g) === 'voteResult');
    assert.equal(g.cs[0].state.voteReveal.out.name, H.name);
    await waitFor(() => phase(g) !== 'voteResult');
    assert.equal(phase(g), 'night', 'voted-out hunter does not shoot');
    console.log('T6a ok: voted hunter no shot');
  }
  {
    const g = await setup(['werewolf', 'hunter', 'villager', 'villager', 'villager', 'seer']);
    await g.by('werewolf').must('night', { target: g.by('hunter').id() });
    await g.by('seer').must('night', { target: g.by('villager').id() });
    await waitFor(() => phase(g) === 'hunter', 5000);
    await g.by('hunter').must('shoot', { target: g.by('werewolf').id() });
    await waitFor(() => phase(g) === 'end', 5000);
    assert.equal(g.cs[0].state.winner, 'village');
    console.log('T6b ok: eaten hunter shoots, village wins');
  }
  console.log('ALL OK');
  process.exit(0);
})().catch((e) => { console.error('FAIL', e); process.exit(1); });
