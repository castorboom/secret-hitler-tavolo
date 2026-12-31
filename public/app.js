'use strict';
// Interfaccia per telefono: registrazione, sala d'attesa, azioni di gioco, Game Master.
const app = $('#app');
const params = new URLSearchParams(location.search);
let session = null;   // { code, id, token }
let state = null;     // ultimo stato ricevuto { pub, priv }
let poll = null;
let ui = { roleShown: false, logShown: false, gmRolesShown: false, peeking: false, busy: false };

const saved = (code) => { try { return JSON.parse(localStorage.getItem('sh:' + code)); } catch (e) { return null; } };

function toast(msg) {
  const t = $('#toast');
  t.textContent = msg; t.hidden = false;
  clearTimeout(toast.t); toast.t = setTimeout(() => { t.hidden = true; }, 3500);
}

function enter(s) {
  session = { code: s.code, id: s.id, token: s.token };
  localStorage.setItem('sh:' + s.code, JSON.stringify(session));
  localStorage.setItem('sh:last', s.code);
  history.replaceState(null, '', '/?room=' + s.code);
  ui = { roleShown: false, logShown: false, gmRolesShown: false, peeking: false, busy: false };
  if (poll) poll.stop();
  poll = startPolling(s.code, s.token, (j) => { state = j; render(); }, (e) => {
    document.body.classList.toggle('offline', !!e);
    if (e && (e.status === 404 || e.status === 401)) { localStorage.removeItem('sh:' + s.code); exit(e.message); }
  });
}

function exit(msg) {
  if (poll) poll.stop();
  session = null; state = null; poll = null;
  history.replaceState(null, '', '/gioca');
  render();
  if (msg) toast(msg);
}

async function send(op, body) {
  if (ui.busy) return;
  ui.busy = true;
  try { poll.push(await api(op, { code: session.code, token: session.token, ...body })); }
  catch (e) { toast(e.message); }
  ui.busy = false;
}
const act = (a, body) => send('act', { a, ...body });

// ---- schermate ------------------------------------------------------------

function homeHTML() {
  const code = (params.get('room') || '').toUpperCase();
  const name = esc(localStorage.getItem('sh:name') || '');
  return `<div class="home">
    <header class="brand"><div class="fan" aria-hidden="true"><img src="/img/vote-yes.png" alt=""><img src="/img/vote-no.png" alt=""></div><img class="crest" src="/img/logo512.png" alt="Secret Hitler" width="96" height="96"><h1>Secret Hitler</h1><p>Dal vivo · 5–10 persone nella stessa stanza</p></header>
    <form class="card" data-form="join">
      <h2>Entra in una stanza</h2>
      <p class="muted">Partita in presenza, senza avversari online. Chiedi il codice a chi è al tavolo con te.</p>
      <label>Il tuo nome<input name="name" maxlength="16" autocomplete="nickname" value="${name}" required></label>
      <label>Codice stanza<input name="code" class="code" maxlength="4" autocapitalize="characters" autocomplete="off" placeholder="ABCD" value="${esc(code)}" required></label>
      <button class="btn primary">Entra</button>
    </form>
    <details id="crea" class="create-room" ${location.hash === '#crea' ? 'open' : ''}><summary>Crea una stanza</summary>
    <form class="card" data-form="create">
      <label>Il tuo nome<input name="name" maxlength="16" autocomplete="nickname" value="${name}" required></label>
      <label class="check"><input type="checkbox" name="gm"><span><b>Faccio il Game Master</b><br><small>Non gioco: detto io i tempi della partita. Senza Game Master i tempi li detta il gioco.</small></span></label>
      <button class="btn">Crea stanza</button>
    </form>
    </details>
    <a class="btn ghost" href="/board">Apri la plancia sul tablet</a>
    <a class="btn ghost" href="/#regole">Come si gioca</a>
    ${creditsHTML()}
  </div>`;
}

function lobbyHTML() {
  const { pub, priv } = state;
  const players = pub.members.filter((m) => m.id !== pub.gmId);
  const gm = pub.members.find((m) => m.id === pub.gmId);
  const seated = players.filter(m => m.seat).length;
  const pending = seated && seated < players.length;
  const can = !pending && players.length >= 5 && players.length <= 10;
  const boardUrl = `${location.origin}/board?room=${pub.code}`;
  return `<div class="lobby">
    <div class="roomcode"><small>Stanza · dal vivo</small><b>${pub.code}</b></div>
    <section class="card">
      <h2>${priv.isGM ? 'Posti al tavolo' : 'Scegli il tuo posto'} <small>${seated} / ${players.length} seduti</small></h2>
      ${tableHTML(pub, priv)}
      <p class="muted">Allinea il triangolo a quello del tablet. Turni in senso orario. ${pending ? 'Tutti devono scegliere un posto.' : !seated ? 'Senza posti si segue l’ordine di ingresso.' : ''}</p>
    </section>
    <div class="card">
      <h2>Giocatori <small>${players.length} / 10</small></h2>
      <ul class="plist">${players.map((m) => `<li>${m.seat || "–"} · ${esc(m.name)}${m.id === priv.id ? ' <em>(tu)</em>' : ''}${m.id === pub.hostId ? ' <span class="tag">host</span>' : ''}${priv.isController && m.id !== priv.id ? `<button class="x" data-do="kick" data-id="${m.id}" aria-label="Rimuovi">✕</button>` : ''}</li>`).join('')}</ul>
      ${gm ? `<p class="muted">Game Master: <b>${esc(gm.name)}</b></p>` : ''}
    </div>
    <div class="card">
      <h2>Plance</h2>
      <p class="muted">Apri questo indirizzo su TV, tablet o su un dispositivo collegato via Chromecast / AirPlay:</p>
      <p class="url">${esc(boardUrl)}</p>
      <a class="btn small" href="/board?room=${pub.code}" target="_blank" rel="noopener">Apri plance qui</a>
    </div>
    ${priv.isController ? `<div class="card">
      <h2>Ritmo di gioco</h2>
      <div class="seg"><button data-do="pace" data-pace="auto" class="${pub.pace === 'auto' ? 'sel' : ''}">Automatico</button><button data-do="pace" data-pace="manual" class="${pub.pace === 'manual' ? 'sel' : ''}">Manuale</button></div>
      <p class="muted">${pub.pace === 'auto' ? 'I risultati restano a schermo qualche secondo, poi il gioco prosegue da solo.' : 'Il gioco prosegue solo quando premi "Avanti".'}</p>
    </div>
    <button class="btn primary big" data-do="start" ${can ? '' : 'disabled'}>${can ? 'Inizia la partita' : players.length < 5 ? 'Servono almeno 5 giocatori' : 'In attesa dei posti'}</button>` : `<p class="wait">In attesa che ${gm ? 'il Game Master' : 'l\u2019host'} avvii la partita…</p>`}
    <button class="btn ghost" data-do="leave">Esci dalla stanza</button>
  </div>`;
}

function roleCardHTML(pg, N) {
  const r = ROLE[pg.role];
  const img = ROLE_IMG[pg.role];
  const allies = pg.allies.length ? `<div class="allies"><small>Sai che:</small>${pg.allies.map((a) => `<div>${ROLE[a.role].icon} <b>${N(a.id)}</b> è ${a.role === 'hitler' ? 'Hitler' : 'un Fascista'}</div>`).join('')}</div>`
    : pg.role === 'hitler' ? '<div class="allies"><small>Non sai chi sono i Fascisti, ma loro sanno chi sei tu.</small></div>' : '';
  return `<div class="rolecard ${r.side}"><img class="ri" src="${img}" alt="${r.name}"  width="140"><div class="rn">${r.name}</div><p>${r.goal}</p>${allies}</div>`;
}

const pickHTML = (ids, N, label) => `<div class="picks">${ids.map((id) => `<button class="btn pick" data-act="${label}" data-target="${id}">${N(id)}</button>`).join('')}</div>`;
const cardsHTML = (hand, a) => `<div class="hand">${hand.map((c, i) => `<button class="edict ${cardClass(c)}" data-act="${a}" data-idx="${i}"><img src="/img/policy-${c === 'L' ? 'liberal' : 'fascist'}.png" alt="${cardName(c)}"><span>${cardName(c)}</span></button>`).join('')}</div>`;

function envelopeHTML(count) {
  return `<div class="dispatch">
    <div class="envelope" aria-hidden="true">
      ${'<i></i>'.repeat(count)}
      <span>◆</span>
    </div>
    <h3>${count === 3 ? 'Dal mazzo' : 'Dal Presidente'} · ${count} leggi</h3>
    <p class="muted">Assicurati che solo tu possa vedere lo schermo.</p>
    <button class="btn primary" data-do="openHand">OK, mostra le ${count} leggi</button>
  </div>`;
}

function officeHTML(g, id) {
  if (g.phase === 'over' || !g.players[id]?.alive) return '';
  const president = id === g.presidentId;
  if (!president && id !== g.chancellorId) return '';
  return `<footer class="office ${president ? 'pres' : 'chan'}">
    <svg viewBox="0 0 48 48" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6">
      <circle cx="24" cy="24" r="22"/><circle cx="24" cy="24" r="19" stroke-dasharray="1 3"/>
      ${president ? '<path d="M11 20L24 12L37 20ZM16 22V31M21 22V31M27 22V31M32 22V31M13 33H35M11 36H37"/>'
        : '<path d="M24 13V34M16 35H32M12 18H36M16 18L11 28H21ZM32 18L27 28H37Z"/>'}
    </svg>
    <div><small>La tua carica</small><strong>${president ? 'Presidente' : 'Cancelliere'}</strong></div>
  </footer>`;
}

// Cosa deve fare QUESTO giocatore adesso (null = attendere).
function actionHTML() {
  const { pub, priv } = state, g = pub.game, pg = priv.game, N = namer(pub), me = priv.id;
  if (!pg) return null;
  if (pg.hand && ui.openHandStep !== g.step) return envelopeHTML(pg.hand.length);
  switch (g.phase) {
    case 'roles':
      return `<div class="peek-wrap">
        <div class="peek-placeholder"><p>Documento riservato</p></div>
        <button class="btn peek-btn primary big" data-do="peek">Tieni premuto per vedere il ruolo</button>
      </div>` + (g.players[me].ready ? '<p class="wait">Attendi gli altri giocatori…</p>' : '<button class="btn primary big" data-act="ready">Ho capito, sono pronto</button>');
    case 'nominate':
      return me === g.presidentId ? `<h3>Sei il Presidente: nomina il Cancelliere</h3>${pickHTML(g.eligible, N, 'nominate')}` : null;
    case 'vote':
      if (!pg.alive) return null;
      if (pg.myVote !== null) return `<p class="wait">Hai votato <b>${pg.myVote ? 'Ja!' : 'Nein!'}</b>. Attendi gli altri…</p>`;
      return `<h3>Approvi questo governo?</h3><p class="gov">Presidente <b>${N(g.presidentId)}</b> · Cancelliere <b>${N(g.nomineeId)}</b></p>
        <div class="ballot"><button class="votecard" data-act="vote" data-yes="1"><img src="/img/vote-yes.png" alt="Ja!"></button><button class="votecard" data-act="vote" data-yes="0"><img src="/img/vote-no.png" alt="Nein!"></button></div>`;
    case 'presidentDiscard':
      return pg.hand ? `<h3>Tocca la legge da <u>scartare</u></h3><p class="muted">Le altre due passano al Cancelliere. Non mostrare lo schermo!</p>${cardsHTML(pg.hand, 'presidentDiscard')}` : null;
    case 'chancellorEnact':
      return pg.hand ? `<h3>Tocca la legge da <u>emanare</u></h3><p class="muted">L\u2019altra viene scartata in segreto.</p>${cardsHTML(pg.hand, 'chancellorEnact')}
        ${g.vetoUnlocked && !g.vetoRefused ? '<button class="btn ghost" data-act="proposeVeto">Proponi il veto (scarta entrambe)</button>' : ''}${g.vetoRefused ? '<p class="muted">Il Presidente ha rifiutato il veto.</p>' : ''}` : null;
    case 'veto':
      return me === g.presidentId ? `<h3>Il Cancelliere propone il veto</h3><p class="muted">Se accetti, entrambe le leggi vengono scartate e il contatore elezioni avanza.</p>
        <div class="ballot"><button class="btn yes" data-act="answerVeto" data-accept="1">Concordo</button><button class="btn no" data-act="answerVeto" data-accept="0">Rifiuto</button></div>` : null;
    case 'power': {
      if (me !== g.presidentId) return null;
      const p = POWER[g.power];
      if (g.power === 'peek') return `<h3>${p.icon} Le prime tre leggi del mazzo</h3><div class="hand">${pg.peek.map((c, i) => `<div class="edict ${cardClass(c)}"><img src="/img/policy-${c === 'L' ? 'liberal' : 'fascist'}.png" alt="${cardName(c)}"><span>${i + 1}° — ${cardName(c)}</span></div>`).join('')}</div><button class="btn primary big" data-act="ackPower">Ho visto</button>`;
      const targets = g.order.filter((id) => id !== me && g.players[id].alive && (g.power !== 'investigate' || !g.players[id].investigated));
      return `<h3>${p.icon} ${p.name}</h3><p class="muted">${p.desc}. Scegli chi.</p>${pickHTML(targets, N, 'powerTarget')}`;
    }
    case 'invResult':
      return pg.inv ? `<h3>🔍 Esito dell\u2019investigazione</h3><div class="rolecard ${pg.inv.party === 'liberale' ? 'liberal' : 'fascist'}"><div class="rn">${N(pg.inv.target)}</div><p>appartiene al <b>partito ${pg.inv.party === 'liberale' ? 'Liberale' : 'Fascista'}</b></p></div><p class="muted">Puoi dire agli altri ciò che vuoi… anche mentire.</p><button class="btn primary big" data-act="ackPower">Continua</button>` : null;
  }
  return null;
}

function gmDashboardHTML() {
  const { pub, priv } = state, g = pub.game, N = namer(pub);
  const t = phaseText(pub);
  const over = g.phase === 'over';
  const paused = ['voteResult', 'enacted', 'vetoed', 'executed'].includes(g.phase);
  const canAdv = priv.isController && (paused || g.phase === 'roles');
  const gmRoles = priv.gmRoles ? Object.fromEntries(priv.gmRoles.map((r) => [r.id, r.role])) : {};
  const gmTag = (id) => ui.gmRolesShown && gmRoles[id] ? `<span class="tag ${ROLE[gmRoles[id]].side}">${ROLE[gmRoles[id]].icon} ${ROLE[gmRoles[id]].name}</span>` : '';
  const tags = (id) => [id === g.presidentId && !over ? '<span class="tag pres">Presidente</span>' : '', id === (g.chancellorId || g.nomineeId) && !over ? `<span class="tag chan">${g.chancellorId ? 'Cancelliere' : 'Candidato'}</span>` : '',
    g.phase === 'vote' && g.players[id].voted ? '<span class="tag">ha votato</span>' : '', g.phase === 'roles' && g.players[id].ready ? '<span class="tag">pronto</span>' : '',
    !g.players[id].alive ? '<span class="tag dead">giustiziato</span>' : '', g.players[id].cleared && g.players[id].alive && !over ? '<span class="tag">non è Hitler</span>' : '',
    over ? `<span class="tag ${ROLE[g.players[id].role].side}">${ROLE[g.players[id].role].icon} ${ROLE[g.players[id].role].name}</span>` : gmTag(id)].join('');
  const alive = g.order.filter((id) => g.players[id].alive).length;
  return `<div class="game gm-dash ${over ? 'over ' + g.winner : ''}">
    ${over ? `<img class="victory-hdr" src="/img/victory-${g.winner === 'liberali' ? 'liberal' : 'fascist'}-header.png" alt="${g.winner === 'liberali' ? 'Vittoria Liberale' : 'Vittoria Fascista'}">` : ''}
    <header class="bar">
      <span class="rc">${pub.code}</span>
      <span class="tag gm-badge">Game Master</span>
    </header>
    <section class="now">
      <div class="status"><h2>${t.title}</h2>${t.sub ? `<p>${t.sub}</p>` : ''}</div>
      ${g.phase === 'voteResult' ? votesHTML(pub) : ''}
      ${g.phase === 'enacted' ? `<div class="edict show ${cardClass(g.lastEnacted.card)}"><img src="/img/policy-${g.lastEnacted.card === 'L' ? 'liberal' : 'fascist'}.png" alt="${cardName(g.lastEnacted.card)}"><span>${cardName(g.lastEnacted.card)}</span></div>` : ''}
    </section>
    ${canAdv ? `<button class="btn primary big gm-advance" data-do="advance">Avanti ▸${pub.pauseUntil ? ` <span data-until="${pub.pauseUntil}"></span>` : ''}</button>` : ''}
    ${archiveHTML(pub)}
    ${over && priv.isController ? '<div class="gm-ctrl-row"><button class="btn primary" data-do="start">Nuova partita</button><button class="btn ghost" data-do="lobby">Torna alla sala d\u2019attesa</button></div>' : ''}
    <section class="gm-scores">
      <div class="gm-score-tile liberal"><span class="gm-score-n">${g.liberal}</span><span class="gm-score-lbl">/ 5 Liberali</span></div>
      <div class="gm-score-tile fascist"><span class="gm-score-n">${g.fascist}</span><span class="gm-score-lbl">/ 6 Fasciste</span></div>
      <div class="gm-score-tile"><span class="gm-score-n">${g.electionTracker}</span><span class="gm-score-lbl">/ 3 Elezioni</span></div>
    </section>
    <section class="gm-ctrl card">
      <h2>Comandi</h2>
      <div class="gm-ctrl-row">
        <button class="btn ${pub.pace === 'auto' ? 'sel' : 'ghost'}" data-do="pace" data-pace="auto">⏩ Automatico</button>
        <button class="btn ${pub.pace === 'manual' ? 'sel' : 'ghost'}" data-do="pace" data-pace="manual">✋ Manuale</button>
      </div>
      <div class="gm-ctrl-row">
        <button class="btn ${ui.gmRolesShown ? 'danger' : 'ghost'}" data-do="gmroles">${ui.gmRolesShown ? '🔓 Nascondi ruoli' : '🔒 Mostra ruoli'}</button>
      </div>
      <p class="muted">${pub.pace === 'auto' ? 'I risultati restano a schermo qualche secondo, poi il gioco prosegue.' : 'Il gioco prosegue solo quando premi "Avanti".'}</p>
    </section>
    ${ui.gmRolesShown || over ? `<section class="card">
      <h2>Giocatori <small>${alive} / ${g.n} in vita</small></h2>
      <ul class="plist">${g.order.map((id) => `<li class="${g.players[id].alive ? '' : 'out'}">${N(id)}${tags(id)}${g.players[id].alive && priv.isController ? `<button class="x" data-do="kick" data-id="${id}" aria-label="Rimuovi">✕</button>` : ''}</li>`).join('')}</ul>
      <p class="muted">Mazzo: ${g.deck} · Scarti: ${g.discard}</p>
    </section>` : ''}
    <section class="card"><button type="button" data-do="log" aria-expanded="${ui.logShown}" class="fold">Cronaca <span>${ui.logShown ? '▾' : '▸'}</span></button>${ui.logShown ? `<ol class="log">${g.log.slice().reverse().map((e) => `<li>${logText(e, N)}</li>`).join('') || '<li>Ancora nulla.</li>'}</ol>` : ''}</section>
    <button class="btn ghost small" data-do="leave">Esci dalla stanza</button>
  </div>`;
}

function gameHTML() {
  const { pub, priv } = state, g = pub.game, pg = priv.game, N = namer(pub), me = priv.id;
  if (priv.isGM) return gmDashboardHTML();
  const t = phaseText(pub);
  const mine = actionHTML();
  const over = g.phase === 'over';
  const paused = ['voteResult', 'enacted', 'vetoed', 'executed'].includes(g.phase);
  const control = priv.isController && (paused || g.phase === 'roles')
    ? `<button class="btn ${pub.pace === 'manual' ? 'primary big' : 'ghost'}" data-do="advance">Avanti ▸${pub.pauseUntil ? ` <span data-until="${pub.pauseUntil}"></span>` : ''}</button>` : '';
  return `<div class="game ${over ? 'over ' + g.winner : ''}">
    ${over ? `<img class="victory-hdr" src="/img/victory-${g.winner === 'liberali' ? 'liberal' : 'fascist'}-header.png" alt="${g.winner === 'liberali' ? 'Vittoria Liberale' : 'Vittoria Fascista'}">` : ''}
    <header class="bar">
      <span class="rc">${pub.code}</span>
      <span class="score"><i class="liberal">🕊 ${g.liberal}/5</i><i class="fascist">💀 ${g.fascist}/6</i><i>🔔 ${g.electionTracker}/3</i></span>
      ${pg && g.phase !== 'roles' ? `<button class="rolebtn" data-do="role">${ui.roleShown ? 'Nascondi' : 'Ruolo'}</button>` : ''}
    </header>
    ${ui.roleShown && pg && g.phase !== 'roles' ? roleCardHTML(pg, N) : ''}
    ${pg && !pg.alive && !over ? '<div class="banner dead">Sei stato giustiziato: non puoi più parlare, votare o essere candidato.</div>' : ''}
    <section class="now ${mine ? 'mine' : ''}">
      <div class="status"><h2>${t.title}</h2>${t.sub ? `<p>${t.sub}</p>` : ''}</div>
      ${g.phase === 'voteResult' ? votesHTML(pub) : ''}
      ${g.phase === 'enacted' ? `<div class="edict show ${cardClass(g.lastEnacted.card)}"><img src="/img/policy-${g.lastEnacted.card === 'L' ? 'liberal' : 'fascist'}.png" alt="${cardName(g.lastEnacted.card)}"><span>${cardName(g.lastEnacted.card)}</span></div>` : ''}
      ${mine || ''}
      ${!mine && !paused && !over ? '<p class="wait">Guarda le plance e attendi…</p>' : ''}
      ${paused && !control && pub.pauseUntil ? `<p class="wait">Si prosegue tra <span data-until="${pub.pauseUntil}"></span>…</p>` : ''}
      ${paused && !control && !pub.pauseUntil ? '<p class="wait">In attesa del Game Master…</p>' : ''}
      ${control}
      ${archiveHTML(pub)}
      ${over && priv.isController ? '<button class="btn primary big" data-do="start">Nuova partita</button><button class="btn ghost" data-do="lobby">Torna alla sala d\u2019attesa</button>' : ''}
    </section>
    <section class="card"><button type="button" data-do="log" aria-expanded="${ui.logShown}" class="fold">Cronaca <span>${ui.logShown ? '▾' : '▸'}</span></button>${ui.logShown ? `<ol class="log">${g.log.slice().reverse().map((e) => `<li>${logText(e, N)}</li>`).join('') || '<li>Ancora nulla.</li>'}</ol>` : ''}</section>
    ${officeHTML(g, me)}
  </div>`;
}

function render() {
  // Mantieni il pulsante sotto il dito anche quando arrivano conferme dal tavolo.
  if (ui.peeking && state?.pub.game?.phase === 'roles') return;
  ui.peeking = false;
  if (!state?.priv?.game?.hand || state.pub.game.step !== ui.openHandStep) ui.openHandStep = null;
  if (state && scrutiny(app, state.pub, poll.serverNow, render)) return;

  if (!session) app.innerHTML = homeHTML();
  else if (!state) app.innerHTML = '<p class="wait">Connessione…</p>';
  else app.innerHTML = state.pub.game ? gameHTML() : lobbyHTML();
  stage(app, state?.pub);
  if (poll) tickCountdowns(poll.serverNow);
}

// ---- eventi -----------------------------------------------------------------

app.addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const f = ev.target, d = new FormData(f), name = d.get('name');
  localStorage.setItem('sh:name', name);
  try {
    if (f.dataset.form === 'create') enter(await api('create', { name, gm: d.get('gm') === 'on' }));
    else {
      const code = String(d.get('code')).toUpperCase().trim();
      const old = saved(code);
      if (old) return enter(old);
      enter(await api('join', { code, name }));
    }
  } catch (e) { toast(e.message); }
});

// Blocca selezione e menu nativi solo per la consultazione del ruolo.
for (const event of ['selectstart', 'contextmenu', 'dragstart']) {
  app.addEventListener(event, ev => {
    if (ui.peeking || ev.target.closest('.peek-wrap')) ev.preventDefault();
  });
}
app.addEventListener('touchstart', ev => {
  if (ev.cancelable && ev.target.closest('.peek-btn')) ev.preventDefault();
}, { passive: false });

app.addEventListener('pointerdown', ev => {
  const button = ev.target.closest('.peek-btn');
  if (!button || !ev.isPrimary || ev.button !== 0 || ui.peeking) return;
  ev.preventDefault();
  button.setPointerCapture(ev.pointerId);
  ui.peeking = true;
  button.textContent = 'Rilascia per nascondere';
  button.classList.replace('primary', 'danger');
  button.previousElementSibling.outerHTML = roleCardHTML(state.priv.game, namer(state.pub));
});

function hidePeek() {
  if (!ui.peeking) return;
  ui.peeking = false;
  render();
}
for (const event of ['pointerup', 'lostpointercapture', 'pointercancel']) {
  app.addEventListener(event, hidePeek);
}
window.addEventListener('blur', hidePeek);
window.addEventListener('pagehide', hidePeek);

app.addEventListener('click', (ev) => {
  const b = ev.target.closest('[data-act],[data-do]');
  if (!b || b.disabled) return;
  const d = b.dataset;
  if (d.act) {
    const body = {};
    if (d.target) body.target = d.target;
    if (d.idx) body.idx = Number(d.idx);
    if (d.yes) body.yes = d.yes === '1';
    if (d.accept) body.accept = d.accept === '1';
    if (d.act === 'powerTarget' && state.pub.game.power === 'execution' && !confirm('Giustiziare questo giocatore? La scelta è definitiva.')) return;
    return act(d.act, body);
  }
  switch (d.do) {
    case 'seat': return send('seat', { seat: Number(d.seat) || null });
    case 'openHand':
      if (!state.priv.game?.hand || document.hidden) return;
      ui.openHandStep = state.pub.game.step;
      render();
      // Un doppio tocco su OK non deve scartare o emanare una legge.
      app.querySelectorAll('.now [data-act]').forEach(button => {
        button.disabled = true;
        setTimeout(() => { button.disabled = false; }, reducedMotion.matches ? 320 : 570);
      });
      if (!reducedMotion.matches) {
        app.querySelectorAll('.hand .edict').forEach((card, i) => card.animate([
          { opacity: 0, transform: 'perspective(600px) translateY(36px) rotateY(90deg)' },
          { opacity: 1, transform: 'none' }
        ], { duration: 380, delay: i * 95, easing: 'ease-out', fill: 'backwards' }));
      }
      return;
    case 'role': ui.roleShown = !ui.roleShown; return render();
    case 'gmroles': ui.gmRolesShown = !ui.gmRolesShown; return render();
    case 'log': ui.logShown = !ui.logShown; return render();
    case 'pace': return send('pace', { pace: d.pace });
    case 'kick': return send('kick', { id: d.id });
    case 'start': return send('start');
    case 'lobby': return send('lobby');
    case 'advance': return send('advance');
    case 'leave': if (confirm('Uscire dalla stanza?')) { const s = session; api('leave', s).catch(() => {}); localStorage.removeItem('sh:' + s.code); exit(); } return;
  }
});

setInterval(() => { if (poll) tickCountdowns(poll.serverNow); }, 250);

// Avvio: se ho già un posto in questa stanza, rientro (es. dopo un refresh).
(function boot() {
  const code = (params.get('room') || '').toUpperCase();
  const s = code && saved(code);
  if (s) enter(s); else render();
})();

document.addEventListener('visibilitychange', () => {
  if (document.hidden && (ui.peeking || ui.roleShown || ui.gmRolesShown || ui.openHandStep != null)) {
    ui.openHandStep = null;
    ui.peeking = ui.roleShown = ui.gmRolesShown = false;
    render();
  }
});
