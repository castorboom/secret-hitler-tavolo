'use strict';
// Funzioni condivise tra telefono (app.js) e tabellone (board.js).
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

async function api(op, body) {
  const r = await fetch('/api', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ op, ...body }) });
  const j = await r.json().catch(() => ({ error: 'Errore di rete' }));
  if (!r.ok) { const e = new Error(j.error || 'Errore'); e.status = r.status; throw e; }
  return j;
}

// Interroga il server a intervalli regolari; chiama onState solo quando cambia qualcosa.
function startPolling(code, token, onState, onError) {
  let v = 0, stopped = false, timer = null, skew = 0;
  async function tick() {
    if (stopped) return;
    try {
      const q = new URLSearchParams({ op: 'state', code, v });
      if (token) q.set('token', token);
      const r = await fetch('/api?' + q);
      const j = await r.json();
      if (!r.ok) { const e = new Error(j.error || 'Errore'); e.status = r.status; throw e; }
      skew = j.now - Date.now();
      if (!j.same && !stopped && j.v > v) { v = j.v; onState(j); }
      onError(null);
    } catch (e) { onError(e); if (e.status === 404 || e.status === 401) stopped = true; }
    if (!stopped) timer = setTimeout(tick, document.hidden ? 5000 : 1200);
  }
  tick();
  document.addEventListener('visibilitychange', () => { if (!document.hidden && !stopped) { clearTimeout(timer); tick(); } });
  return {
    push(j) { if (j && j.v >= v && j.pub) { v = j.v; skew = j.now - Date.now(); onState(j); } },
    stop() { stopped = true; clearTimeout(timer); },
    serverNow: () => Date.now() + skew,
  };
}

const POWER = {
  investigate: { icon: '🔍', name: 'Investigazione', desc: 'Il Presidente scopre lo schieramento di un giocatore' },
  special: { icon: '👑', name: 'Elezione straordinaria', desc: 'Il Presidente sceglie il prossimo candidato Presidente' },
  peek: { icon: '🔮', name: 'Sguardo alle leggi', desc: 'Il Presidente guarda le prime tre leggi del mazzo di pesca' },
  execution: { icon: '💀', name: 'Esecuzione', desc: 'Il Presidente giustizia un giocatore' },
};
const ROLE = {
  liberale: { name: 'Liberale', side: 'liberal', icon: '🕊️', goal: 'Emana 5 leggi liberali oppure giustizia Hitler.' },
  fascista: { name: 'Fascista', side: 'fascist', icon: '🗡️', goal: 'Emana 6 leggi fasciste oppure fai eleggere Hitler Cancelliere dopo la 3ª legge fascista.' },
  hitler: { name: 'Hitler', side: 'fascist', icon: '☠️', goal: 'Resta nascosto. Vinci con 6 leggi fasciste o se vieni eletto Cancelliere dopo la 3ª legge fascista.' },
};
const ROLE_IMG = {
  liberale: `/img/role-liberal-${Math.ceil(Math.random() * 6)}.png`,
  fascista: `/img/role-fascist-${Math.ceil(Math.random() * 3)}.png`,
  hitler: '/img/role-hitler.png',
};
const cardName = (c) => (c === 'L' ? 'Legge liberale' : 'Legge fascista');
const cardClass = (c) => (c === 'L' ? 'liberal' : 'fascist');

// Crediti e licenze, mostrati nella home e nella sala d'attesa della plancia.
const creditsHTML = () => `<details class="credits"><summary>Crediti e licenze</summary>
  <p><b>Secret Hitler</b> © 2016–2021 Goat, Wolf, &amp; Cabbage, licenza
  <a href="https://creativecommons.org/licenses/by-nc-sa/4.0/deed.it" target="_blank" rel="noopener">CC BY-NC-SA 4.0</a>
  (<a href="https://www.secrethitler.com/" target="_blank" rel="noopener">secrethitler.com</a>).</p>
  <p>Questa è un’<b>adattazione non ufficiale e non commerciale</b>, rilasciata con la stessa licenza CC BY-NC-SA 4.0
  e non affiliata agli autori. Grafica e palette da secrethitler.online.</p>
  <p><b>Musiche ed effetti sonori</b> © Il Laurice, realizzati con Suno su licenza commerciale.
  Tutti i diritti riservati: non rientrano nella licenza CC.</p>
  <p>Font Germania One e Montserrat, licenza SIL Open Font License.</p>
</details>
<p class="legal-links"><a href="/privacy">Privacy</a> · <a href="/cookie">Cookie</a></p>`;

function namer(pub) {
  const m = Object.fromEntries(pub.members.map((x) => [x.id, x.name]));
  return (id) => esc(m[id] || '?');
}

// Descrizione pubblica della fase corrente (tabellone, Game Master, giocatori in attesa).
function phaseText(pub) {
  const g = pub.game, N = namer(pub);
  if (!g) return { title: 'In attesa dei giocatori', sub: '' };
  const pres = `<b>${N(g.presidentId)}</b>`;
  switch (g.phase) {
    case 'roles': return { title: 'Guardate in segreto il vostro ruolo', sub: `Pronti: ${g.order.filter((id) => g.players[id].ready).length} su ${g.n}` };
    case 'nominate': return { title: `Il Presidente ${pres} nomina il Cancelliere`, sub: 'Discutete: di chi vi fidate?' };
    case 'vote': return { title: `Votate il governo: Presidente ${pres}, Cancelliere <b>${N(g.nomineeId)}</b>`, sub: `Voti ricevuti: ${g.order.filter((id) => g.players[id].voted).length} su ${g.order.filter((id) => g.players[id].alive).length}` };
    case 'voteResult': return g.lastVote.passed
      ? { title: 'Governo eletto!', sub: `Presidente ${pres}, Cancelliere <b>${N(g.nomineeId)}</b>` }
      : { title: 'Governo respinto!', sub: g.electionTracker >= 2 ? 'Il paese crolla nel caos: la prima legge del mazzo sarà emanata' : 'Il contatore elezioni avanza' };
    case 'presidentDiscard': return { title: `Il Presidente ${pres} esamina tre leggi`, sub: 'Ne scarta una in segreto e passa le altre due al Cancelliere.' };
    case 'chancellorEnact': return { title: `Il Cancelliere <b>${N(g.chancellorId)}</b> emana una legge`, sub: g.vetoRefused ? 'Veto rifiutato dal Presidente: deve emanarne una' : 'Ne emana una e scarta l\u2019altra in segreto.' };
    case 'veto': return { title: 'Il Cancelliere propone il veto', sub: `Il Presidente ${pres} deve accettare o rifiutare` };
    case 'vetoed': return { title: 'Veto accolto: nessuna legge emanata', sub: 'Il contatore elezioni avanza' };
    case 'enacted': {
      const e = g.lastEnacted, p = e.power && POWER[e.power];
      return { title: `${e.chaos ? 'Il paese è nel caos!' : 'Emanata una'} ${e.chaos ? cardName(e.card) : cardName(e.card).toLowerCase()}`, sub: p ? `Potere presidenziale: ${p.icon} ${p.name}` : '' };
    }
    case 'power': { const p = POWER[g.power]; return { title: `${p.icon} ${p.name}`, sub: `${p.desc}: tocca a ${pres}` }; }
    case 'invResult': return { title: `${POWER.investigate.icon} Investigazione`, sub: `${pres} conosce ora lo schieramento di <b>${N(g.invTarget)}</b>` };
    case 'executed': return { title: `<b>${N(g.executedId)}</b> è stato giustiziato`, sub: 'Non era Hitler. Non può più parlare, votare o essere candidato.' };
    case 'over': return { title: g.winner === 'liberali' ? 'Vincono i Liberali!' : 'Vincono i Fascisti!', sub: winReason(g) };
  }
  return { title: '', sub: '' };
}

function winReason(g) {
  if (g.reason === 'esecuzione') return 'Hitler è stato giustiziato!';
  if (g.reason === 'hitler') return 'Hitler è stato eletto Cancelliere!';
  return g.winner === 'liberali' ? 'Cinque leggi liberali emanate' : 'Sei leggi fasciste emanate';
}

function logText(e, N) {
  switch (e.k) {
    case 'elected': return `Governo eletto: Presidente ${N(e.president)}, Cancelliere ${N(e.chancellor)}`;
    case 'rejected': return `Governo respinto: Presidente ${N(e.president)}, Cancelliere ${N(e.chancellor)}`;
    case 'enacted': return `${e.chaos ? 'Caos! Emanata' : 'Emanata'} una ${cardName(e.card).toLowerCase()}`;
    case 'veto': return `Veto di ${N(e.president)} e ${N(e.chancellor)}`;
    case 'investigate': return `${N(e.president)} investiga ${N(e.target)}`;
    case 'special': return `${N(e.president)} invoca elezione straordinaria per ${N(e.target)}`;
    case 'peek': return `${N(e.president)} guarda le prime tre leggi del mazzo`;
    case 'execution': return `${N(e.president)} giustizia ${N(e.target)}`;
  }
  return '';
}

function votesHTML(pub) {
  const g = pub.game, N = namer(pub), lv = g.lastVote;
  if (!lv) return '';
  return `<div class="votes">${g.order.filter((id) => id in lv.votes).map((id) => `<span class="vote ${lv.votes[id] ? 'yes' : 'no'}">${N(id)}<b>${lv.votes[id] ? 'Ja!' : 'Nein!'}</b></span>`).join('')}</div>`;
}

// Aggiorna i conti alla rovescia: <span data-until="timestamp">
function tickCountdowns(serverNow) {
  document.querySelectorAll('[data-until]').forEach((el) => {
    const s = Math.max(0, Math.ceil((Number(el.dataset.until) - serverNow()) / 1000));
    el.textContent = s;
  });
}

// Una sola richiesta per pagina, anche se il primo tocco coincide con pageshow.
function keepAwake() {
  if (!navigator.wakeLock?.request) return;
  let lock = null, pending = false, active = true;

  function release() {
    const current = lock;
    lock = null;
    if (current && !current.released) current.release().catch(() => {});
  }

  async function sync() {
    if (!active || document.hidden) return release();
    if (pending || (lock && !lock.released)) return;
    pending = true;
    try {
      lock = await navigator.wakeLock.request('screen');
      // La pagina può essere passata in background durante la richiesta.
      if (!active || document.hidden) release();
    } catch {
      // Il sistema può negare il blocco, ad esempio in risparmio energetico.
      // Si riprova al prossimo gesto o rientro, senza timer in background.
    } finally {
      pending = false;
    }
  }

  document.addEventListener('visibilitychange', sync);
  document.addEventListener('pointerup', sync, { capture: true, passive: true });
  window.addEventListener('pagehide', () => { active = false; release(); });
  window.addEventListener('pageshow', () => { active = true; sync(); });
  sync();
}
keepAwake();

// Solo azioni pubbliche, senza usare il ruolo segreto o il valore del voto.
function needsAction(g, id) {
  const player = g?.players[id];
  if (!player?.alive) return false;
  switch (g.phase) {
    case 'roles': return !player.ready;
    case 'vote': return !player.voted;
    case 'chancellorEnact': return id === g.chancellorId;
    case 'nominate':
    case 'presidentDiscard':
    case 'veto':
    case 'power':
    case 'invResult': return id === g.presidentId;
    default: return false;
  }
}

// Dall'angolo superiore sinistro, in senso orario sui quattro lati.
function tableHTML(pub, priv, center = '') {
  const g = pub.game;
  const places = ['2/1','3/1','4/1','5/2','5/3','4/4','3/4','2/4','1/3','1/2'];
  const seats = places.map((pos, i) => {
    const n = i + 1, m = pub.members.find(x => x.seat === n);
    const mine = m && m.id === priv?.id;
    const player = m && g?.players[m.id];
    let status = mine ? 'Tu' : '';
    if (player) {
      status = g.phase === 'over' ? ROLE[player.role].name : !player.alive ? 'Eliminato'
        : m.id === g.presidentId ? 'Presidente' : m.id === g.chancellorId ? 'Cancelliere'
        : m.id === g.nomineeId ? 'Candidato' : '';
      if (g.phase === 'voteResult' && m.id in g.lastVote.votes) status = g.lastVote.votes[m.id] ? 'Ja!' : 'Nein!';
      if (player.voted && g.phase === 'vote' || player.ready && g.phase === 'roles') status += ' ✓';
    }
    const [x,y] = pos.split('/');
    const label = `<b>${n}</b><span>${m ? esc(m.name) : 'Libero'}</span><small>${status}</small>`;
    const attrs = `class="place ${m && needsAction(g, m.id) ? 'acting' : ''} ${mine ? 'mine' : m ? 'taken' : ''}" style="grid-area:${y}/${x}"`;
    return priv && !priv.isGM ? `<button ${attrs} data-do="seat" data-seat="${mine ? 0 : n}" ${m && !mine ? 'disabled' : ''}>${label}</button>`
      : `<div ${attrs}>${label}</div>`;
  }).join('');
  const own = pub.members.find(m => m.id === priv?.id)?.seat;
  return `<div class="tablemap">${seats}<div class="felt"><span class="north">▲</span>${center || `<strong>${own ? 'Posto ' + own : 'Tablet'}</strong><small>${own ? 'Tocca di nuovo per liberare' : '↻ Senso orario'}</small>`}</div></div>`;
}

// Il server determina l'inizio dello scrutinio anche per chi si riconnette.
let revealTimer;
function scrutiny(container, pub, now, repaint) {
  clearTimeout(revealTimer);
  if (pub.game?.phase !== 'voteResult' || !pub.voteAt) return false;
  const elapsed = now() - pub.voteAt;
  const votes = pub.game.lastVote.votes;
  const ids = pub.game.order.filter(id => id in votes);
  const name = namer(pub);
  const revealAt = ids.map((_,i) => 1050 + i*240 + (i === ids.length-1 ? 520 : 0));
  const duration = revealAt.at(-1) + 850;
  if (elapsed >= duration) return false;
  stage(container,pub,true);
  container.innerHTML = `<section class="counting"><h1>Scrutinio</h1>
    <output aria-live="polite"></output>
    <div>${ids.map(id => `<figure><div class="ballot-face">
      <img src="/img/vote-${votes[id] ? 'yes' : 'no'}.png" alt=""></div>
      <figcaption>${name(id)}</figcaption></figure>`).join('')}</div></section>`;
  const figures = container.querySelectorAll('figure');
  let shown = 0, yes = 0;
  function update(initial) {
    const age = now() - pub.voteAt;
    if (age >= duration) return repaint();
    while (shown < ids.length && age >= revealAt[shown]) {
      const positive = votes[ids[shown]];
      if (positive) yes++;
      const figure = figures[shown++];
      figure.classList.add('open');
      figure.querySelector('img').alt = positive ? 'Ja!' : 'Nein!';
      if (!initial) window.tableAudio?.flip();
    }
    container.querySelector('output').textContent = 'Ja!  ' + yes + '    /    ' + (shown-yes) + '  Nein!';
    revealTimer = setTimeout(() => update(false), (revealAt[shown] ?? duration) - age);
  }
  update(true);
  return true;
}
