'use strict';
// Archivio delle stanze. Due implementazioni con la stessa interfaccia:
//  - memoria: per sviluppo locale o un server Node sempre acceso
//  - Upstash Redis (REST): per Vercel / serverless, dove non c'è memoria condivisa
// cas(code, expectedV, room) scrive solo se la versione salvata è expectedV
// (0 = la stanza non deve esistere): evita che due richieste si sovrascrivano.
const TTL = 60 * 60 * 24;

function memoryStore() {
  const m = new Map();
  return {
    kind: 'memory',
    async get(code) {
      const e = m.get(code);
      if (!e) return null;
      if (e.exp < Date.now()) { m.delete(code); return null; }
      return JSON.parse(e.json);
    },
    async cas(code, expectedV, room) {
      // Nessuna sospensione tra confronto della versione e scrittura.
      const entry = m.get(code);
      const cur = entry && entry.exp >= Date.now() ? JSON.parse(entry.json) : null;
      if ((cur ? cur.v : 0) !== expectedV) return false;
      m.set(code, { json: JSON.stringify(room), exp: Date.now() + TTL * 1000 });
      return true;
    },
  };
}

const CAS_LUA = `local c=redis.call('GET',KEYS[1])
local v=0
if c then v=cjson.decode(c).v end
if v==tonumber(ARGV[1]) then redis.call('SET',KEYS[1],ARGV[2],'EX',ARGV[3]) return 1 end
return 0`;

function upstashStore(url, token) {
  const cmd = async (args) => {
    const r = await fetch(url, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(args),
    });
    const j = await r.json();
    if (!r.ok || j.error) throw new Error(`Redis: ${j.error || r.status}`);
    return j.result;
  };
  const key = (code) => `congiura:room:${code}`;
  return {
    kind: 'upstash',
    async get(code) {
      const s = await cmd(['GET', key(code)]);
      return s ? JSON.parse(s) : null;
    },
    async cas(code, expectedV, room) {
      return (await cmd(['EVAL', CAS_LUA, '1', key(code), String(expectedV), JSON.stringify(room), String(TTL)])) === 1;
    },
  };
}

let singleton;
function getStore() {
  if (singleton) return singleton;
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  singleton = url && token ? upstashStore(url, token) : memoryStore();
  return singleton;
}

module.exports = { getStore, memoryStore, upstashStore };
