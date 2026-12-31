'use strict';
const test = require('node:test');
const assert = require('node:assert');
const G = require('../lib/game');
const { makeRooms } = require('../lib/rooms');
const { memoryStore } = require('../lib/store');

const pick = (a) => a[Math.floor(Math.random() * a.length)];

function playRandom(n) {
  const ids = Array.from({ length: n }, (_, i) => 'p' + i);
  const g = G.newGame(ids);
  ids.forEach((id) => G.ready(g, id));
  for (let guard = 0; g.phase !== 'over'; guard++) {
    assert.ok(guard < 2000, 'la partita non termina');
    assert.strictEqual(g.deck.length + g.discard.length + g.hand.length + g.liberal + g.fascist, 17);
    switch (g.phase) {
      case 'nominate': G.nominate(g, g.presidentId, pick(G.eligible(g))); break;
      case 'vote': G.alive(g).forEach((id) => G.vote(g, id, Math.random() < 0.6)); break;
      case 'presidentDiscard': assert.strictEqual(g.hand.length, 3); G.presidentDiscard(g, g.presidentId, pick([0, 1, 2])); break;
      case 'chancellorEnact':
        if (g.fascist >= 5 && !g.vetoRefused && Math.random() < 0.5) G.proposeVeto(g, g.chancellorId);
        else G.chancellorEnact(g, g.chancellorId, pick([0, 1]));
        break;
      case 'veto': G.answerVeto(g, g.presidentId, Math.random() < 0.5); break;
      case 'power':
        if (g.power === 'peek') { assert.strictEqual(G.privateView(g, g.presidentId).peek.length, 3); G.ackPower(g, g.presidentId); }
        else {
          const targets = G.alive(g).filter((id) => id !== g.presidentId && (g.power !== 'investigate' || !g.players[id].investigated));
          G.powerTarget(g, g.presidentId, pick(targets));
        }
        break;
      case 'invResult': G.ackPower(g, g.presidentId); break;
      default: G.advance(g);
    }
  }
  return g;
}

test('partite casuali terminano con un vincitore per ogni numero di giocatori', () => {
  for (let n = 5; n <= 10; n++) {
    for (let i = 0; i < 300; i++) {
      const g = playRandom(n);
      assert.ok(['liberali', 'fascisti'].includes(g.winner));
      if (g.reason === 'leggi') assert.ok(g.liberal === 5 || g.fascist === 6);
    }
  }
});

test('ruoli e conoscenze', () => {
  for (let n = 5; n <= 10; n++) {
    const ids = Array.from({ length: n }, (_, i) => 'p' + i);
    const g = G.newGame(ids);
    const roles = ids.map((id) => g.players[id].role);
    assert.strictEqual(roles.filter((r) => r === 'hitler').length, 1);
    assert.strictEqual(roles.filter((r) => r === 'liberale').length, G.ROLES[n][0]);
    const h = ids.find((id) => g.players[id].role === 'hitler');
    const f = ids.find((id) => g.players[id].role === 'fascista');
    const l = ids.find((id) => g.players[id].role === 'liberale');
    assert.strictEqual(G.privateView(g, l).allies.length, 0);
    assert.strictEqual(G.privateView(g, f).allies.length, G.ROLES[n][1]);
    assert.strictEqual(G.privateView(g, h).allies.length, n <= 6 ? 1 : 0);
    assert.strictEqual(G.publicView(g).players[h].role, undefined);
  }
});

test('tre governi respinti: il paese crolla nel caos e impone la prima legge', () => {
  const ids = ['a', 'b', 'c', 'd', 'e'];
  const g = G.newGame(ids);
  G.advance(g);
  for (let i = 0; i < 3; i++) {
    G.nominate(g, g.presidentId, G.eligible(g)[0]);
    ids.forEach((id) => G.vote(g, id, false));
    assert.strictEqual(g.phase, 'voteResult');
    G.advance(g);
  }
  assert.strictEqual(g.phase, 'enacted');
  assert.strictEqual(g.liberal + g.fascist, 1);
  assert.strictEqual(g.lastEnacted.chaos, true);
  assert.strictEqual(g.lastEnacted.power, null);
  assert.strictEqual(g.electionTracker, 0);
});

test('Hitler eletto Cancelliere dopo 3 leggi fasciste: vincono i Fascisti', () => {
  const ids = ['a', 'b', 'c', 'd', 'e'];
  const g = G.newGame(ids);
  G.advance(g);
  g.fascist = 3;
  const h = ids.find((id) => g.players[id].role === 'hitler');
  if (g.presidentId === h) { g.presidentId = ids.find((id) => id !== h); }
  G.nominate(g, g.presidentId, h);
  ids.forEach((id) => G.vote(g, id, true));
  G.advance(g);
  assert.strictEqual(g.winner, 'fascisti');
  assert.strictEqual(g.reason, 'hitler');
});

test('limiti di mandato', () => {
  const ids = ['a', 'b', 'c', 'd', 'e', 'f'];
  const g = G.newGame(ids);
  G.advance(g);
  const pres1 = g.presidentId, chan1 = G.eligible(g)[2];
  G.nominate(g, pres1, chan1);
  ids.forEach((id) => G.vote(g, id, true));
  G.advance(g);
  G.presidentDiscard(g, pres1, 0); G.chancellorEnact(g, chan1, 0);
  if (g.phase === 'enacted') G.advance(g);
  assert.strictEqual(g.phase, 'nominate');
  assert.ok(!G.eligible(g).includes(chan1));
  assert.ok(!G.eligible(g).includes(pres1));
  assert.throws(() => G.nominate(g, g.presidentId, chan1), G.GameError);
});

test('stanze: creazione, ingresso, permessi, viste private', async () => {
  const rooms = makeRooms(memoryStore());
  const gm = await rooms.create({ name: 'Master', gm: true });
  const ps = [];
  for (let i = 0; i < 5; i++) ps.push(await rooms.join({ code: gm.code, name: 'Gio' }));
  assert.deepStrictEqual(ps.map((p) => p.pub.members.at(-1).name), ['Gio', 'Gio 2', 'Gio 3', 'Gio 4', 'Gio 5']);
  await assert.rejects(rooms.op('start', { code: gm.code, token: ps[0].token }), /Solo chi gestisce/);
  const s = await rooms.op('start', { code: gm.code, token: gm.token });
  assert.strictEqual(s.pub.game.phase, 'roles');
  assert.strictEqual(s.pub.game.n, 5);
  assert.strictEqual(s.priv.game, null);
  const board = await rooms.state({ code: gm.code });
  assert.strictEqual(board.priv, null);
  assert.ok(!JSON.stringify(board.pub).includes('hitler'));
  const p0 = await rooms.state({ code: gm.code, token: ps[0].token });
  assert.ok(['liberale', 'fascista', 'hitler'].includes(p0.priv.game.role));
  const same = await rooms.state({ code: gm.code, token: ps[0].token, v: p0.v });
  assert.strictEqual(same.same, true);
  await assert.rejects(rooms.join({ code: gm.code, name: 'Tardi' }), /già iniziata/);
  await assert.rejects(rooms.state({ code: gm.code, token: 'x' }), /Non fai più parte/);
});

test('ritmo automatico: le pause scadono da sole alla lettura successiva', async () => {
  const rooms = makeRooms(memoryStore());
  const host = await rooms.create({ name: 'A' });
  const toks = [host.token];
  for (const n of ['B', 'C', 'D', 'E']) toks.push((await rooms.join({ code: host.code, name: n })).token);
  let s = await rooms.op('start', { code: host.code, token: host.token });
  for (const t of toks) s = await rooms.op('act', { code: host.code, token: t, a: 'ready' });
  assert.strictEqual(s.pub.game.phase, 'nominate');
  const idOf = {}; for (const t of toks) idOf[(await rooms.state({ code: host.code, token: t })).priv.id] = t;
  await rooms.op('act', { code: host.code, token: idOf[s.pub.game.presidentId], a: 'nominate', target: s.pub.game.eligible[0] });
  for (const t of toks) s = await rooms.op('act', { code: host.code, token: t, a: 'vote', yes: true });
  assert.strictEqual(s.pub.game.phase, 'voteResult');
  assert.ok(s.pub.pauseUntil > Date.now());
  const realNow = Date.now;
  Date.now = () => realNow() + 60000;
  try { s = await rooms.state({ code: host.code }); } finally { Date.now = realNow; }
  assert.strictEqual(s.pub.game.phase, 'presidentDiscard');
});

test('il riepilogo conta ogni scrutinio completo anche quando la cronaca è piena', () => {
  const ids = ['a', 'b', 'c', 'd', 'e'];
  const g = G.newGame(ids);
  G.advance(g);
  for (const yes of [false, true]) {
    G.nominate(g, g.presidentId, G.eligible(g)[0]);
    ids.slice(1).forEach(id => G.vote(g, id, yes));
    assert.strictEqual(G.publicView(g).elected, 0);
    G.vote(g, ids[0], yes);
    if (!yes) {
      G.advance(g);
      // Riempie la cronaca per far uscire il primo scrutinio al voto successivo.
      while (g.log.length < 40) g.log.push({ k: 'peek' });
    }
  }
  assert.strictEqual(G.publicView(g).rejected, 1);
  assert.strictEqual(G.publicView(g).elected, 1);
});
