'use strict';
// Server Node autonomo: serve /public e l'API. Per giocare in rete locale o
// per ospitare il gioco su un qualsiasi server (senza Vercel).
const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { handle } = require('./lib/api');

const PUBLIC = path.join(__dirname, 'public');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8', '.webmanifest': 'application/manifest+json' };

const server = http.createServer((req, res) => {
  const { pathname } = new URL(req.url, 'http://x');
  if (pathname === '/api' || pathname.startsWith('/api/')) return handle(req, res);
  let rel = decodeURIComponent(pathname);
  if (rel.endsWith('/')) rel += 'index.html';
  if (!path.extname(rel)) rel += '.html';
  if (['/board.html', '/index.html'].includes(rel) || new URL(req.url, 'http://x').searchParams.has('room')) {
    res.setHeader('X-Robots-Tag', 'noindex, nofollow, noarchive');
  }
  const file = path.join(PUBLIC, rel);
  if (!file.startsWith(PUBLIC + path.sep)) { res.statusCode = 403; return res.end(); }
  fs.readFile(file, (err, data) => {
    if (err) { res.statusCode = 404; return res.end('Non trovato'); }
    res.setHeader('Content-Type', TYPES[path.extname(file)] || 'application/octet-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.end(data);
  });
});

const port = Number(process.env.PORT) || 3000;
server.listen(port, () => {
  console.log(`Congiura in ascolto su http://localhost:${port}`);
  for (const list of Object.values(os.networkInterfaces())) {
    for (const i of list || []) if (i.family === 'IPv4' && !i.internal) console.log(`  in rete locale: http://${i.address}:${port}`);
  }
});
