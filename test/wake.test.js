'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const source = fs.readFileSync(require.resolve('../public/common.js'), 'utf8');

function page(request) {
  const document = new EventTarget(), window = new EventTarget();
  const navigator = request ? { wakeLock: { request } } : {};
  vm.runInNewContext(source, { document, window, navigator });
  return { document, window };
}

test('schermo acceso dal caricamento, ripristino dopo rifiuto, revoca e cambio app', async () => {
  let calls = 0;
  const locks = [];
  const { document, window } = page(async type => {
    assert.equal(type, 'screen');
    if (++calls === 1) throw Error('risparmio energetico');
    const lock = { released: false, async release() { this.released = true; } };
    locks.push(lock);
    return lock;
  });
  assert.equal(calls, 1);
  await new Promise(setImmediate);
  document.dispatchEvent(new Event('pointerup'));
  window.dispatchEvent(new Event('pageshow'));
  await new Promise(setImmediate);
  document.dispatchEvent(new Event('pointerup'));
  assert.equal(calls, 2);
  locks[0].released = true;
  document.dispatchEvent(new Event('pointerup'));
  assert.equal(calls, 3);
  document.hidden = true;
  document.dispatchEvent(new Event('visibilitychange'));
  await new Promise(setImmediate);
  assert.ok(locks[1].released);
  document.hidden = false;
  document.dispatchEvent(new Event('visibilitychange'));
  await new Promise(setImmediate);
  window.dispatchEvent(new Event('pagehide'));
  assert.ok(locks[2].released);
  window.dispatchEvent(new Event('pageshow'));
  assert.equal(calls, 5);
});

test('la pagina funziona anche senza Wake Lock API', () => {
  assert.doesNotThrow(() => page());
});
