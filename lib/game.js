'use strict';
// Motore di gioco di Secret Hitler. Lo stato è un semplice oggetto JSON
// serializzabile: nessun timer, nessun I/O. Tutto il resto (stanze, tempi,
// rete) vive fuori da qui.
const { randomInt } = require('crypto');

class GameError extends Error {}

// Ripartizione dei ruoli: [liberali, fascisti] + 1 Hitler
const ROLES = { 5: [3, 1], 6: [4, 1], 7: [4, 2], 8: [5, 2], 9: [5, 3], 10: [6, 3] };
// Potere presidenziale sbloccato dalla 1ª..5ª legge fascista emanata
const SMALL = [null, null, 'peek', 'execution', 'execution'];
const MEDIUM = [null, 'investigate', 'special', 'execution', 'execution'];
const LARGE = ['investigate', 'investigate', 'special', 'execution', 'execution'];
const POWERS = { 5: SMALL, 6: SMALL, 7: MEDIUM, 8: MEDIUM, 9: LARGE, 10: LARGE };
const PAUSES = ['voteResult', 'enacted', 'vetoed', 'executed'];
const LIBERAL_TO_WIN = 5, FASCIST_TO_WIN = 6, MAX_ELECTION_TRACKER = 3;

function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function newGame(ids) {
  const n = ids.length;
  if (!ROLES[n]) throw new GameError('Servono da 5 a 10 giocatori');
  const [l, f] = ROLES[n];
  const roles = shuffle([...Array(l).fill('liberale'), ...Array(f).fill('fascista'), 'hitler']);
  const players = {};
  ids.forEach((id, i) => { players[id] = { role: roles[i], alive: true, investigated: false, cleared: false }; });
  return {
    n, order: ids.slice(), players,
    ptr: randomInt(n), presidentId: null, nomineeId: null, chancellorId: null,
    lastPresident: null, lastChancellor: null, specialNext: null,
    deck: shuffle([...Array(6).fill('L'), ...Array(11).fill('F')]), discard: [],
    liberal: 0, fascist: 0, electionTracker: 0,
    phase: 'roles', ready: [], hand: [], votes: {},
    lastVote: null, lastEnacted: null, power: null, inv: null,
    vetoRefused: false, executedId: null, winner: null, reason: null,
    log: [], elected: 0, rejected: 0, step: 0,
  };
}

const alive = (g) => g.order.filter((id) => g.players[id].alive);
const setPhase = (g, p) => { g.phase = p; g.step++; };
const log = (g, e) => { g.log.push(e); if (g.log.length > 40) g.log.shift(); };
const need = (cond, msg) => { if (!cond) throw new GameError(msg); };

function ensureDeck(g) {
  if (g.deck.length < 3) { g.deck = shuffle(g.deck.concat(g.discard)); g.discard = []; }
}

function finish(g, winner, reason) {
  g.winner = winner; g.reason = reason; g.hand = [];
  setPhase(g, 'over');
}

function startRound(g) {
  g.nomineeId = null; g.chancellorId = null; g.votes = {}; g.hand = [];
  g.power = null; g.inv = null; g.vetoRefused = false; g.executedId = null;
  if (g.specialNext) {
    g.presidentId = g.specialNext; g.specialNext = null;
  } else {
    do { g.ptr = (g.ptr + 1) % g.n; } while (!g.players[g.order[g.ptr]].alive);
    g.presidentId = g.order[g.ptr];
  }
  setPhase(g, 'nominate');
}

function eligible(g) {
  const few = alive(g).length <= 5;
  return alive(g).filter((id) => id !== g.presidentId && id !== g.lastChancellor && (few || id !== g.lastPresident));
}

function enact(g, card, chaos) {
  if (card === 'L') g.liberal++; else g.fascist++;
  g.electionTracker = 0;
  if (chaos) { g.lastPresident = null; g.lastChancellor = null; }
  const power = !chaos && card === 'F' ? POWERS[g.n][g.fascist - 1] || null : null;
  g.lastEnacted = { card, chaos, power };
  g.hand = [];
  log(g, { k: 'enacted', card, chaos });
  ensureDeck(g);
  if (g.liberal >= LIBERAL_TO_WIN) return finish(g, 'liberali', 'leggi');
  if (g.fascist >= FASCIST_TO_WIN) return finish(g, 'fascisti', 'leggi');
  setPhase(g, 'enacted');
}

function failGovernment(g) {
  g.electionTracker++;
  if (g.electionTracker >= MAX_ELECTION_TRACKER) {
    ensureDeck(g);
    enact(g, g.deck.shift(), true);
  } else startRound(g);
}

// ---- azioni dei giocatori -------------------------------------------------

function ready(g, id) {
  need(g.phase === 'roles', 'Non è il momento');
  need(g.players[id], 'Non sei un giocatore');
  if (!g.ready.includes(id)) g.ready.push(id);
  if (g.ready.length === g.n) startRound(g);
}

function nominate(g, id, target) {
  need(g.phase === 'nominate' && id === g.presidentId, 'Solo il Presidente può nominare il Cancelliere');
  need(eligible(g).includes(target), 'Questo giocatore non può essere nominato');
  g.nomineeId = target; g.votes = {};
  setPhase(g, 'vote');
}

function vote(g, id, yes) {
  need(g.phase === 'vote', 'Non si sta votando');
  need(g.players[id] && g.players[id].alive, 'Non puoi votare');
  need(!(id in g.votes), 'Hai già votato');
  g.votes[id] = !!yes;
  const voters = alive(g);
  if (voters.every((v) => v in g.votes)) {
    const yesCount = voters.filter((v) => g.votes[v]).length;
    const passed = yesCount * 2 > voters.length;
    g.lastVote = { votes: g.votes, passed, presidentId: g.presidentId, nomineeId: g.nomineeId };
    const result = passed ? 'elected' : 'rejected';
    g[result] = (g[result] ?? g.log.filter(e => e.k === result).length) + 1;
    log(g, { k: passed ? 'elected' : 'rejected', president: g.presidentId, chancellor: g.nomineeId });
    setPhase(g, 'voteResult');
  }
}

function presidentDiscard(g, id, idx) {
  need(g.phase === 'presidentDiscard' && id === g.presidentId, 'Non tocca a te');
  need(Number.isInteger(idx) && idx >= 0 && idx < g.hand.length, 'Legge non valida');
  g.discard.push(g.hand.splice(idx, 1)[0]);
  setPhase(g, 'chancellorEnact');
}

function chancellorEnact(g, id, idx) {
  need(g.phase === 'chancellorEnact' && id === g.chancellorId, 'Non tocca a te');
  need(Number.isInteger(idx) && idx >= 0 && idx < g.hand.length, 'Legge non valida');
  const card = g.hand.splice(idx, 1)[0];
  g.discard.push(...g.hand);
  enact(g, card, false);
}

function proposeVeto(g, id) {
  need(g.phase === 'chancellorEnact' && id === g.chancellorId, 'Non tocca a te');
  need(g.fascist >= 5, 'Il potere di veto non è ancora attivo');
  need(!g.vetoRefused, 'Il Presidente ha già rifiutato il veto');
  setPhase(g, 'veto');
}

function answerVeto(g, id, accept) {
  need(g.phase === 'veto' && id === g.presidentId, 'Non tocca a te');
  if (!accept) { g.vetoRefused = true; return setPhase(g, 'chancellorEnact'); }
  g.discard.push(...g.hand); g.hand = [];
  log(g, { k: 'veto', president: g.presidentId, chancellor: g.chancellorId });
  setPhase(g, 'vetoed');
}

function powerTarget(g, id, target) {
  need(g.phase === 'power' && id === g.presidentId, 'Non tocca a te');
  const t = g.players[target];
  need(t && t.alive && target !== id, 'Bersaglio non valido');
  if (g.power === 'investigate') {
    need(!t.investigated, 'Questo giocatore è già stato investigato');
    t.investigated = true;
    g.inv = { target, party: t.role === 'liberale' ? 'liberale' : 'fascista' };
    log(g, { k: 'investigate', president: id, target });
    setPhase(g, 'invResult');
  } else if (g.power === 'special') {
    g.specialNext = target;
    log(g, { k: 'special', president: id, target });
    startRound(g);
  } else if (g.power === 'execution') {
    t.alive = false; g.executedId = target;
    log(g, { k: 'execution', president: id, target });
    if (t.role === 'hitler') return finish(g, 'liberali', 'esecuzione');
    t.cleared = true;
    setPhase(g, 'executed');
  } else throw new GameError('Nessun bersaglio richiesto');
}

function ackPower(g, id) {
  need(id === g.presidentId, 'Non tocca a te');
  need(g.phase === 'invResult' || (g.phase === 'power' && g.power === 'peek'), 'Non è il momento');
  startRound(g);
}

// Fa proseguire il gioco dalle fasi di "pausa" (risultati mostrati a tutti).
// Chiamata dal timer automatico o dal Game Master.
function advance(g) {
  switch (g.phase) {
    case 'roles': return startRound(g);
    case 'voteResult': {
      if (!g.lastVote.passed) return failGovernment(g);
      g.chancellorId = g.nomineeId; g.lastPresident = g.presidentId; g.lastChancellor = g.chancellorId;
      if (g.fascist >= 3) {
        if (g.players[g.chancellorId].role === 'hitler') return finish(g, 'fascisti', 'hitler');
        g.players[g.chancellorId].cleared = true;
      }
      ensureDeck(g);
      g.hand = g.deck.splice(0, 3);
      return setPhase(g, 'presidentDiscard');
    }
    case 'enacted': {
      const p = g.lastEnacted.power;
      if (!p) return startRound(g);
      g.power = p;
      if (p === 'peek') { ensureDeck(g); log(g, { k: 'peek', president: g.presidentId }); }
      return setPhase(g, 'power');
    }
    case 'vetoed': return failGovernment(g);
    case 'executed': return startRound(g);
    default: throw new GameError('Niente da far avanzare in questa fase');
  }
}

// ---- viste ------------------------------------------------------------------

function publicView(g) {
  const over = g.phase === 'over';
  const voting = g.phase === 'vote';
  return {
    phase: g.phase, step: g.step, n: g.n, order: g.order,
    players: Object.fromEntries(g.order.map((id) => [id, {
      alive: g.players[id].alive, cleared: g.players[id].cleared,
      investigated: g.players[id].investigated,
      ready: g.ready.includes(id), voted: voting && id in g.votes,
      role: over ? g.players[id].role : undefined,
    }])),
    presidentId: g.presidentId, nomineeId: g.nomineeId, chancellorId: g.chancellorId,
    eligible: g.phase === 'nominate' ? eligible(g) : [],
    liberal: g.liberal, fascist: g.fascist, electionTracker: g.electionTracker,
    deck: g.deck.length, discard: g.discard.length,
    powers: POWERS[g.n], vetoUnlocked: g.fascist >= 5, vetoRefused: g.vetoRefused,
    lastVote: voting || g.phase === 'nominate' ? null : g.lastVote,
    lastEnacted: g.lastEnacted, power: g.power, executedId: g.executedId,
    invTarget: g.inv ? g.inv.target : null,
    elected: g.elected, rejected: g.rejected,
    winner: g.winner, reason: g.reason, log: g.log,
  };
}

function gmView(g) {
  return g.order.map((id) => ({ id, role: g.players[id].role, alive: g.players[id].alive }));
}

function privateView(g, id) {
  const me = g.players[id];
  if (!me) return null;
  const v = { role: me.role, alive: me.alive, allies: [], hand: null, peek: null, inv: null };
  const evil = g.order.filter((p) => g.players[p].role !== 'liberale' && p !== id);
  if (me.role === 'fascista' || (me.role === 'hitler' && g.n <= 6)) {
    v.allies = evil.map((p) => ({ id: p, role: g.players[p].role }));
  }
  v.myVote = id in g.votes ? g.votes[id] : null;
  if ((g.phase === 'presidentDiscard' && id === g.presidentId) || (g.phase === 'chancellorEnact' && id === g.chancellorId)) v.hand = g.hand;
  if (g.phase === 'power' && g.power === 'peek' && id === g.presidentId) v.peek = g.deck.slice(0, 3);
  if (g.phase === 'invResult' && id === g.presidentId) v.inv = g.inv;
  return v;
}

module.exports = {
  GameError, PAUSES, ROLES, POWERS, newGame, eligible, alive, advance, gmView,
  ready, nominate, vote, presidentDiscard, chancellorEnact, proposeVeto, answerVeto, powerTarget, ackPower,
  publicView, privateView,
};
