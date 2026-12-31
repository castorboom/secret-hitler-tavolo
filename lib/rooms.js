'use strict';
// Logica delle stanze: iscrizione, Game Master, ritmo di gioco, viste.
// Ogni operazione è: carica stanza -> modifica -> salva con controllo di versione.
const { randomBytes, randomInt } = require('crypto');
const G = require('./game');

class ApiError extends Error {
  constructor(msg, status = 400) { super(msg); this.status = status; }
}

const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const PAUSE_MS = { voteResult: 7000, enacted: 7000, vetoed: 6000, executed: 7000 };
const newCode = () => Array.from({ length: 4 }, () => LETTERS[randomInt(LETTERS.length)]).join('');
const newId = () => randomBytes(5).toString('hex');
const newToken = () => randomBytes(16).toString('hex');
const need = (c, msg, status) => { if (!c) throw new ApiError(msg, status); };

function cleanName(raw, room) {
  let name = String(raw || '').replace(/\s+/g, ' ').trim().slice(0, 16);
  need(name.length >= 1, 'Inserisci un nome');
  const taken = new Set((room ? room.members : []).map((m) => m.name.toLowerCase()));
  let out = name, i = 2;
  while (taken.has(out.toLowerCase())) out = `${name} ${i++}`;
  return out;
}

const playersOf = (room) => room.members.filter((m) => m.id !== room.gmId);
const controllerId = (room) => room.gmId || room.hostId;

// In ritmo automatico le fasi di pausa scadono da sole; in ritmo manuale
// aspettano il Game Master (o l'host).
function syncPause(room) {
  const g = room.game;
  if (g && room.pace === 'auto' && G.PAUSES.includes(g.phase)) {
    if (room.pauseStep !== g.step) { room.pauseStep = g.step; room.pauseUntil = Date.now() + PAUSE_MS[g.phase]; }
  } else { room.pauseStep = null; room.pauseUntil = null; }
}

function view(room, token) {
  const me = token ? room.members.find((m) => m.token === token) : null;
  const g = room.game;
  return {
    v: room.v, now: Date.now(),
    pub: {
      code: room.code, pace: room.pace, gmId: room.gmId, hostId: room.hostId,
      members: room.members.map((m) => ({ id: m.id, name: m.name, seat: m.seat ?? null })),
      pauseUntil: room.pauseUntil, voteAt: room.voteAt,
      game: g ? G.publicView(g) : null,
    },
    priv: me ? {
      id: me.id, isGM: me.id === room.gmId, isController: me.id === controllerId(room),
      game: g ? G.privateView(g, me.id) : null,
      gmRoles: me.id === room.gmId && g ? G.gmView(g) : undefined,
    } : null,
  };
}

const ACTIONS = {
  ready: (g, id) => G.ready(g, id),
  nominate: (g, id, b) => G.nominate(g, id, b.target),
  vote: (g, id, b) => G.vote(g, id, b.yes === true),
  presidentDiscard: (g, id, b) => G.presidentDiscard(g, id, b.idx),
  chancellorEnact: (g, id, b) => G.chancellorEnact(g, id, b.idx),
  proposeVeto: (g, id) => G.proposeVeto(g, id),
  answerVeto: (g, id, b) => G.answerVeto(g, id, b.accept === true),
  powerTarget: (g, id, b) => G.powerTarget(g, id, b.target),
  ackPower: (g, id) => G.ackPower(g, id),
};

// Operazioni che modificano una stanza esistente: (room, me, body) => void
const MUTATIONS = {
  seat(room, me, { seat }) {
    need(!room.game && me.id !== room.gmId, 'Puoi scegliere il posto solo come giocatore in sala');
    need(seat === null || (Number.isInteger(seat) && seat >= 1 && seat <= 10), 'Posto non valido');
    need(!seat || !room.members.some(m => m !== me && m.seat === seat), 'Posto già occupato', 409);
    me.seat = seat;
  },
  start(room, me) {
    need(me.id === controllerId(room), 'Solo chi gestisce la stanza può iniziare', 403);
    need(!room.game || room.game.phase === 'over', 'Partita già in corso');
    const players = playersOf(room);
    if (players.some(m => m.seat)) {
      need(players.every(m => m.seat), 'Mancano dei posti da scegliere');
      players.sort((a, b) => a.seat - b.seat);
    }
    const ids = players.map((m) => m.id);
    need(ids.length >= 5 && ids.length <= 10, 'Servono da 5 a 10 giocatori');
    room.game = G.newGame(ids);
  },
  lobby(room, me) {
    need(me.id === controllerId(room), 'Non autorizzato', 403);
    room.game = null;
  },
  pace(room, me, b) {
    need(me.id === controllerId(room), 'Non autorizzato', 403);
    need(b.pace === 'auto' || b.pace === 'manual', 'Ritmo non valido');
    room.pace = b.pace;
  },
  kick(room, me, b) {
    need(me.id === controllerId(room), 'Non autorizzato', 403);
    need(!room.game, 'Non si può rimuovere un giocatore a partita in corso');
    need(b.id !== me.id, 'Non puoi rimuovere te stesso');
    room.members = room.members.filter((m) => m.id !== b.id);
  },
  leave(room, me) {
    need(!room.game, 'Non puoi uscire a partita in corso');
    room.members = room.members.filter((m) => m.id !== me.id);
    if (room.gmId === me.id) { room.gmId = null; room.pace = 'auto'; }
    if (room.hostId === me.id) room.hostId = playersOf(room)[0] ? playersOf(room)[0].id : null;
  },
  advance(room, me) {
    need(me.id === controllerId(room), 'Solo chi gestisce la stanza può far avanzare il gioco', 403);
    need(room.game, 'Nessuna partita in corso');
    G.advance(room.game);
  },
  act(room, me, b) {
    need(room.game, 'Nessuna partita in corso');
    const fn = Object.prototype.hasOwnProperty.call(ACTIONS, b.a) ? ACTIONS[b.a] : null;
    need(fn, 'Azione sconosciuta');
    fn(room.game, me.id, b);
  },
};

function makeRooms(store) {
  async function load(code) {
    code = String(code || '').toUpperCase().trim();
    need(/^[A-Z]{4}$/.test(code), 'Codice stanza non valido');
    const room = await store.get(code);
    need(room, 'Stanza non trovata', 404);
    return room;
  }

  // Applica fn alla stanza e salva; riprova se un'altra richiesta ha scritto nel frattempo.
  async function mutate(code, fn) {
    for (let i = 0; i < 6; i++) {
      const room = await load(code);
      const expected = room.v;
      let out;
      try { out = fn(room); } catch (e) {
        if (e instanceof G.GameError) throw new ApiError(e.message);
        throw e;
      }
      if (room.game?.phase !== 'voteResult') room.voteAt = null;
      else room.voteAt ??= Date.now();
      room.v++;
      syncPause(room);
      if (await store.cas(room.code, expected, room)) return { room, out };
    }
    throw new ApiError('Troppe richieste contemporanee, riprova', 409);
  }

  return {
    async create(b) {
      const name = cleanName(b.name);
      const me = { id: newId(), token: newToken(), name };
      const gm = b.gm === true;
      for (let i = 0; i < 8; i++) {
        const room = {
          code: newCode(), v: 1, createdAt: Date.now(),
          pace: gm ? 'manual' : 'auto', gmId: gm ? me.id : null, hostId: gm ? null : me.id,
          members: [me], game: null, pauseUntil: null, pauseStep: null,
        };
        if (await store.cas(room.code, 0, room)) return { code: room.code, id: me.id, token: me.token, ...view(room, me.token) };
      }
      throw new ApiError('Impossibile creare la stanza, riprova', 503);
    },

    async join(b) {
      let me;
      const { room } = await mutate(b.code, (room) => {
        need(!room.game, 'La partita è già iniziata');
        need(playersOf(room).length < 10, 'La stanza è piena (massimo 10 giocatori)');
        me = { id: newId(), token: newToken(), name: cleanName(b.name, room) };
        room.members.push(me);
        if (!room.hostId && !room.gmId) room.hostId = me.id;
      });
      return { code: room.code, id: me.id, token: me.token, ...view(room, me.token) };
    },

    // Lettura (polling). Se una pausa automatica è scaduta, fa avanzare il gioco:
    // così non servono timer lato server e funziona anche in serverless.
    async state(q) {
      let room = await load(q.code);
      if (room.pauseUntil && Date.now() >= room.pauseUntil) {
        try {
          ({ room } = await mutate(room.code, (r) => {
            if (r.pauseUntil && Date.now() >= r.pauseUntil) G.advance(r.game);
          }));
        } catch (e) { room = await load(q.code); }
      }
      if (q.token) need(room.members.some((m) => m.token === q.token), 'Non fai più parte di questa stanza', 401);
      if (Number(q.v) === room.v) return { v: room.v, same: true, now: Date.now() };
      return view(room, q.token);
    },

    async op(name, b) {
      const fn = Object.prototype.hasOwnProperty.call(MUTATIONS, name) ? MUTATIONS[name] : null;
      need(fn, 'Operazione sconosciuta', 404);
      const { room } = await mutate(b.code, (room) => {
        const me = room.members.find((m) => m.token === b.token);
        need(me, 'Non fai parte di questa stanza', 401);
        fn(room, me, b);
      });
      return view(room, name === 'leave' ? null : b.token);
    },
  };
}

module.exports = { makeRooms, ApiError };
