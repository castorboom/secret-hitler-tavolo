'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { makeRooms } = require('../lib/rooms');
const { memoryStore } = require('../lib/store');

test('Posti esclusivi, cambio posto, ordine orario e blocco durante il gioco', async () => {
  const rooms = makeRooms(memoryStore());
  const gm = await rooms.create({ name: 'GM', gm: true });
  const players = [];
  for (const name of ['Anna','Elio','Leo','Eva','Roberto']) {
    players.push(await rooms.join({ code: gm.code, name }));
  }
  const seat = (m, seat) => rooms.op('seat', { code: gm.code, token: m.token, seat });
  await assert.rejects(seat(gm, 1));
  for (const n of [0,11,1.5,'1']) await assert.rejects(seat(players[0], n));
  const attempts = await Promise.allSettled(players.slice(0,2).map(m => seat(m, 4)));
  assert.equal(attempts.filter(a => a.status === 'fulfilled').length, 1);
  await assert.rejects(rooms.op('start', gm), /Mancano/);
  await seat(players[attempts.findIndex(a => a.status === 'fulfilled')], null);
  const positions = [9,1,6,3,10];
  for (const [i,m] of players.entries()) await seat(m, positions[i]);
  const { pub } = await rooms.op('start', gm);
  assert.deepEqual(pub.game.order, [1,3,2,0,4].map(i => players[i].id));
  await assert.rejects(seat(players[0], null));
});
