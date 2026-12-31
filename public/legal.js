'use strict';
// Pagine legali: inserisce titolare e fornitori dell'istanza (variabili LEGAL_NAME / LEGAL_EMAIL).
fetch('/api?op=legal').then(r => r.json()).then(l => {
  const fill = (key, text) => document.querySelectorAll(`[data-legal="${key}"]`).forEach(el => { el.textContent = text; });
  fill('name', l.name || '[titolare non configurato]');
  fill('email', l.email || '[contatto non configurato]');
  document.querySelectorAll('a[data-legal="mailto"]').forEach(a => { if (l.email) a.href = 'mailto:' + l.email; });
  document.querySelectorAll('[data-if]').forEach(el => { const k = el.dataset.if; el.hidden = k[0] === '!' ? !!l[k.slice(1)] : !l[k]; });
  const warn = document.querySelector('.warn');
  if (warn) warn.hidden = !!(l.name && l.email);
}).catch(() => {});
