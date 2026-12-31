'use strict';
// Plance per TV / tablet / Chromecast / AirPlay. Sola lettura, nessun segreto.
// ?room=ABCD&view=tutto|liberal|fascist  (es. TV = fascist, iPad = liberal)
const root = $('#board');
const params = new URLSearchParams(location.search);
const code = (params.get('room') || '').toUpperCase();
let view = ['tutto', 'liberal', 'fascist'].includes(params.get('view')) ? params.get('view') : 'tutto';
let state = null, poll = null, error = null;
let finalTimer, showingLastLaw = false;

function lobbyHTML(pub) {
  const players = pub.members.filter((m) => m.id !== pub.gmId);
  const join = `${location.origin}/?room=${pub.code}`;
  return tableHTML(pub, null, `<div class="blobby">
    <div class="qr"><img src="/api?op=qr&text=${encodeURIComponent(join)}" alt="QR per entrare"><p>Inquadra dal tavolo</p></div>
    <div class="binfo">
      <p class="bjoin">Vai su <b>${esc(location.host)}</b> e inserisci il codice</p>
      <div class="bcode">${pub.code}</div>
      <p class="muted">${players.length} giocatori · 5–10 in presenza</p>
      ${creditsHTML()}
    </div>
  </div>`);
}

function playersHTML(pub) {
  const g = pub.game, N = namer(pub), over = g.phase === 'over';
  return `<footer class="seats">${g.order.map((id) => {
    const p = g.players[id];
    const cls = [needsAction(g, id) ? 'acting' : '', p.alive ? '' : 'out', id === g.presidentId && !over ? 'pres' : '', id === (g.chancellorId || g.nomineeId) && !over ? 'chan' : '', over ? ROLE[p.role].side : ''].join(' ');
    const badge = over ? `${ROLE[p.role].icon} ${ROLE[p.role].name}` : !p.alive ? 'giustiziato' : id === g.presidentId ? 'Presidente' : id === g.chancellorId ? 'Cancelliere' : id === g.nomineeId ? 'Candidato' : '';
    const mark = g.phase === 'vote' ? (p.alive ? (p.voted ? '✓' : '…') : '') : g.phase === 'roles' ? (p.ready ? '✓' : '…') : '';
    const lv = ['voteResult'].includes(g.phase) && g.lastVote && id in g.lastVote.votes ? `<img class="v-img" src="/img/vote-${g.lastVote.votes[id] ? 'yes' : 'no'}.png" alt="${g.lastVote.votes[id] ? 'Ja!' : 'Nein!'}">` : '';
    return `<div class="seat ${cls}"><span class="sn">${N(id)}</span><span class="sb">${badge}</span>${mark ? `<span class="sm">${mark}</span>` : ''}${lv}</div>`;
  }).join('')}</footer>`;
}

const trackerPosition = failures => (600 + 155 * failures) / 1683 * 100 + '%';

// Centri delle caselle misurati sui PNG originali (1683 × 650).
function trackHTML(g, side) {
  const liberal = side === 'liberal';
  const group = g.n <= 6 ? '5-6' : g.n <= 8 ? '7-8' : '9-10';
  const art = liberal ? 'liberal' : 'fascist-' + group;
  const centers = liberal ? [388,616,845,1073,1302] : [272,500,728,956,1185,1413];
  const count = g[side];
  const title = liberal ? 'Liberali' : 'Fascisti';
  const zoom = view === 'tutto';
  const cards = centers.slice(0,count).map((x,i) =>
    `<img class="placed-law${i === count-1 ? ' latest' : ''}" alt="" draggable="false"
      src="/img/board-policy-${side}.png" style="left:${100*x/1683}%">`).join('');
  const token = liberal ? `<img class="election-token" src="/img/board-tracker.png" alt=""
    style="left:${trackerPosition(g.electionTracker)}">` : '';
  return `<section class="track ${side}">
    <button class="artwork" data-side="${side}" data-view="${zoom ? side : 'tutto'}" style="background-image:url(/img/board-${art}.png)"
      aria-label="${title}, ${count} leggi su ${centers.length}. ${zoom ? 'Ingrandisci' : 'Mostra entrambe le plance'}">
      ${cards}${token}
    </button>
  </section>`;
}

function boardMeta(g) {
  const powers = g.powers.map((p,i) => p ? (i+1) + ' · ' + POWER[p].name : '').filter(Boolean);
  return `<div class="meta">
    <span class="law-count"><b>${g.liberal}/5</b> · <b>${g.fascist}/6</b></span>
    <span>Governi respinti <b>${g.electionTracker}/3</b></span>
    <div class="piles"><span>Mazzo <b>${g.deck}</b></span><span>Scarti <b>${g.discard}</b></span></div>
  </div>
  ${view === 'fascist' ? `<div class="power-key">${powers.join('　')} · Veto dalla 5ª legge</div>` : ''}
  ${g.fascist >= 3 && !g.winner ? '<div class="warn">Se Hitler diventa Cancelliere, vincono i Fascisti.</div>' : ''}`;
}

function gameHTML(pub) {
  const g = pub.game, t = phaseText(pub);
  const over = g.phase === 'over';
  const tone = over ? (g.winner === 'liberali' ? 'liberal' : 'fascist') : g.phase === 'enacted' ? cardClass(g.lastEnacted.card) : g.phase === 'voteResult' ? (g.lastVote.passed ? 'ok' : 'ko') : '';
  const center = `<div class="banner ${tone} ${over ? 'final' : ''}">${over ? `<img class="victory-hdr" src="/img/victory-${g.winner === 'liberali' ? 'liberal' : 'fascist'}-header.png" alt="">` : ''}<h1>${t.title}</h1>${t.sub ? `<p>${t.sub}</p>` : ''}${pub.pauseUntil ? `<span class="cd" data-until="${pub.pauseUntil}"></span>` : ''}</div>
    ${over && !showingLastLaw ? archiveHTML(pub) : `<div class="tracks v-${view}">
      ${view !== 'fascist' ? trackHTML(g, 'liberal') : ''}
      ${view !== 'liberal' ? trackHTML(g, 'fascist') : ''}
    </div>
    ${boardMeta(g)}`}
    `;
  if (!pub.members.some(m => m.seat)) return center + playersHTML(pub);
  return tableHTML(pub, null, center);
}

function render() {
  if (state && scrutiny(root, state.pub, poll.serverNow, render)) return;
  const top = `<header class="btop"><span class="logo"><img src="/img/logo192.png" alt="" class="logo-icon"> Secret Hitler</span>
    <nav>${[['tutto', 'Entrambe'], ['liberal', 'Liberali'], ['fascist', 'Fascisti']].map(([k, l]) => `<button data-view="${k}" class="${view === k ? 'sel' : ''}">${l}</button>`).join('')}<button data-full aria-label="Schermo intero">⛶</button></nav>
    ${state ? `<span class="rc">Stanza <b>${state.pub.code}</b></span>` : ''}</header>`;
  let body;
  if (!code) body = `<form class="bask"><h1>Plancia per la partita dal vivo</h1><p>Per giocare in presenza, inserisci il codice del tuo tavolo. Non ci sono stanze online da cercare.</p><input name="room" maxlength="4" aria-label="Codice stanza" placeholder="ABCD" autocapitalize="characters" autocomplete="off"><button class="btn primary">Mostra plance</button></form>`;
  else if (error && !state) body = `<div class="bask"><h1>${esc(error)}</h1><a class="btn" href="/board">Cambia stanza</a></div>`;
  else if (!state) body = '<div class="bask"><h1>Connessione…</h1></div>';
  else body = state.pub.game ? gameHTML(state.pub) : lobbyHTML(state.pub);
  root.innerHTML = top + body;
  stage(root, state?.pub);
  if (poll) tickCountdowns(poll.serverNow);
}

root.addEventListener('click', (ev) => {
  const b = ev.target.closest('button');
  if (!b) return;
  if (b.dataset.view) {
    const side = b.dataset.side;
    const before = b.getBoundingClientRect();
    view = b.dataset.view;
    params.set('view', view); history.replaceState(null, '', '?' + params);
    render();
    if (side) {
      const art = root.querySelector('.' + side + '.track .artwork');
      if (!art) return;
      art.focus({preventScroll:true});
      const after = art.getBoundingClientRect();
      if (!reducedMotion.matches) art.animate([
        { transformOrigin:'top left', transform:`translate(${before.x-after.x}px,${before.y-after.y}px) scale(${before.width/after.width})` },
        { transformOrigin:'top left', transform:'none' }
      ], {duration:360, easing:'ease-out'});
    }
  } else if ('full' in b.dataset) {
    if (document.fullscreenElement) document.exitFullscreen();
    else if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(() => {});
  }
});
root.addEventListener('submit', (ev) => {
  ev.preventDefault();
  const c = new FormData(ev.target).get('room').toUpperCase().trim();
  if (c) location.href = '/board?room=' + encodeURIComponent(c);
});

if (code) {
  poll = startPolling(code, null, (j) => {
    const g = j.pub.game;
    const previous = state?.pub.game;
    const side = g?.lastEnacted && cardClass(g.lastEnacted.card);
    const newLaw = side && previous && g[side] > previous[side];
    if (g?.phase !== 'over') {
      clearTimeout(finalTimer);
      showingLastLaw = false;
    } else if (newLaw && g.reason === 'leggi' && (view === 'tutto' || view === side)) {
      showingLastLaw = true;
      finalTimer = setTimeout(() => { showingLastLaw = false; render(); revealArchive(root); }, 3200);
    }
    state = j;
    render();
    if (previous && g && !reducedMotion.matches && g.electionTracker !== previous.electionTracker) {
      root.querySelector('.election-token')?.animate([
        {left: trackerPosition(previous.electionTracker)}, {left: trackerPosition(g.electionTracker)}
      ], {duration:420, easing:'ease-out'});
    }
    if (newLaw) placeLaw(root.querySelector('.track.' + side + ' .latest'));
  }, (e) => {
    document.body.classList.toggle('offline', !!e);
    if (e && !state) { error = e.message; render(); }
  });
  setInterval(() => tickCountdowns(poll.serverNow), 250);
}
// La barra in alto sparisce dopo qualche secondo di inattività (schermo pulito in TV).
let idle;
const wake = () => { document.body.classList.remove('idle'); clearTimeout(idle); idle = setTimeout(() => document.body.classList.add('idle'), 5000); };
['mousemove', 'touchstart', 'keydown'].forEach((e) => document.addEventListener(e, wake));
wake();
render();
