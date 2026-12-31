'use strict';
// Unico punto d'ingresso HTTP, usato sia da Vercel (api/index.js) sia dal
// server Node (server.js).  GET /api?op=state|qr   POST /api  { op, ... }
const QRCode = require('qrcode');
const { getStore } = require('./store');
const { makeRooms, ApiError } = require('./rooms');

let rooms;

function readBody(req) {
  if (req.body !== undefined) return Promise.resolve(typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {});
  return new Promise((resolve, reject) => {
    let s = '';
    req.on('data', (c) => { s += c; if (s.length > 1e5) reject(new ApiError('Richiesta troppo grande', 413)); });
    req.on('end', () => { try { resolve(s ? JSON.parse(s) : {}); } catch (e) { reject(new ApiError('JSON non valido')); } });
    req.on('error', reject);
  });
}

async function handle(req, res) {
  rooms = rooms || makeRooms(getStore());
  const send = (status, obj) => {
    res.statusCode = status;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    res.end(JSON.stringify(obj));
  };
  try {
    const url = new URL(req.url, 'http://x');
    if (req.method === 'GET') {
      const q = Object.fromEntries(url.searchParams);
      if (q.op === 'qr') {
        const svg = await QRCode.toString(String(q.text || '').slice(0, 300), { type: 'svg', margin: 1, errorCorrectionLevel: 'M' });
        res.statusCode = 200;
        res.setHeader('Content-Type', 'image/svg+xml');
        res.setHeader('Cache-Control', 'public, max-age=86400');
        return res.end(svg);
      }
      if (q.op === 'state') return send(200, await rooms.state(q));
      if (q.op === 'legal') return send(200, {
        name: process.env.LEGAL_NAME || '', email: process.env.LEGAL_EMAIL || '',
        vercel: !!process.env.VERCEL, upstash: getStore().kind === 'upstash',
      });
      throw new ApiError('Operazione sconosciuta', 404);
    }
    if (req.method === 'POST') {
      const b = await readBody(req);
      if (b.op === 'create') return send(200, await rooms.create(b));
      if (b.op === 'join') return send(200, await rooms.join(b));
      return send(200, await rooms.op(b.op, b));
    }
    throw new ApiError('Metodo non supportato', 405);
  } catch (e) {
    if (e instanceof ApiError) return send(e.status, { error: e.message });
    console.error(e);
    send(500, { error: 'Errore interno' });
  }
}

module.exports = { handle };
