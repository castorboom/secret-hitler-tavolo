'use strict';

// Solo sulla plancia. Il contesto nasce da un gesto esplicito sul tablet.
window.tableAudio = (() => {
  const panel = document.querySelector('#sound');
  const toggle = panel.querySelector('button');
  let ctx, music, fx, timer, phase = 'lobby', beat = 0, tense = false;
  const levels = panel.querySelectorAll('input');
  function volume(input, bus) {
    if (bus) bus.gain.setTargetAtTime((input.value / 100) ** 2, ctx.currentTime, .03);
  }
  levels.forEach((input,i) => {
    const key = 'sh:volume:' + i;
    input.value = localStorage.getItem(key) ?? input.value;
    input.oninput = () => {
      localStorage.setItem(key, input.value);
      volume(input, i ? fx : music);
    };
  });

  function note(bus, hz, duration, gain, attack = .015, type = 'sine', end = hz) {
    if (!ctx || ctx.state !== 'running' || document.hidden) return;
    const osc = ctx.createOscillator(), envelope = ctx.createGain(), t = ctx.currentTime;
    osc.type = type;
    osc.frequency.setValueAtTime(hz,t);
    osc.frequency.exponentialRampToValueAtTime(end,t + duration);
    envelope.gain.setValueAtTime(0,t);
    envelope.gain.linearRampToValueAtTime(gain,t + attack);
    envelope.gain.exponentialRampToValueAtTime(.0001,t + duration);
    osc.connect(envelope).connect(bus);
    osc.start(t);
    osc.stop(t + duration);
  }

  // File in public/audio: attesa in sala (a rotazione), fine voto, uccisione, vittoria.
  const LOBBY = ['LobbySH_1','LobbySH_02','LobbySH_03','LobbySH_04'].map(n => `/audio/${n}.mp3`);
  const VOTE_END = ['VotazioneTerminata_01','VotazioneTerminata_02'].map(n => `/audio/${n}.mp3`);
  const clips = {};
  let track = Math.floor(Math.random() * LOBBY.length);
  function clip(src, bus) {
    if (!clips[src]) ctx.createMediaElementSource(clips[src] = new Audio(src)).connect(bus);
    return clips[src];
  }
  function sample(src) {
    if (document.hidden) return;
    const a = clip(src, fx);
    a.currentTime = 0;
    a.play().catch(() => {});
  }
  function lobbyMusic() {
    if (document.hidden) return;
    const a = clip(LOBBY[track], music);
    a.onended = () => { track = (track + 1) % LOBBY.length; if (phase === 'lobby') lobbyMusic(); };
    a.play().catch(() => {});
  }
  function stopLobby() {
    LOBBY.forEach(src => { if (clips[src]) { clips[src].onended = null; clips[src].pause(); } });
  }
  function ambience() { phase === 'lobby' ? lobbyMusic() : play(); }

  // Accompagnamento originale, con basso pulsante durante il voto.
  function play() {
    if (phase === 'counting' || phase === 'over') return;
    const voting = phase === 'vote';
    const bass = [73.42, 87.31, 65.41, 69.30][Math.floor(beat / 8) % 4];
    if (beat % 4 === 0) {
      note(music,bass,3.8,.24,.35);
      note(music,bass*1.5,3.4,.11,.5);
    }
    if (beat % 2 === 0) note(music,bass*[3,2,2.38,4,3,2,4.49,3][beat/2%8],1.6,.075,.05,'triangle');
    if (voting || tense) note(music,105,.33,.23,.012,'sine',48);
    beat++;
    timer = setTimeout(play,voting ? 415 : tense ? 610 : 820);
  }
  function change(next,g) {
    phase = next;
    tense = g?.fascist >= 3;
    clearTimeout(timer);
    if (!ctx) return;
    stopLobby();
    if (ctx.state !== 'running') return;
    if (phase === 'over') sample('/audio/Vittoria.mp3');
    else if (phase === 'voteResult') sample(VOTE_END[Math.floor(Math.random() * VOTE_END.length)]);
    else if (phase === 'executed') sample('/audio/Kill_01.mp3');
    else if (['enacted','vetoed'].includes(phase)) note(fx,210,.55,.55,.006,'triangle',47);
    else note(fx,540,.2,.16,.012,'sine',310);
    ambience();
  }
  toggle.onclick = async () => {
    try {
      if (!ctx) {
        ctx = new AudioContext();
        music = ctx.createGain(); fx = ctx.createGain();
        music.connect(ctx.destination); fx.connect(ctx.destination);
        volume(levels[0],music); volume(levels[1],fx);
      } else if (ctx.state === 'running') {
        clearTimeout(timer);
        stopLobby();
        await ctx.suspend();
        toggle.textContent = 'Attiva audio';
        return;
      }
      await ctx.resume();
      toggle.textContent = 'Silenzia';
      note(fx,440,.32,.16);
      clearTimeout(timer);
      ambience();
    } catch { toggle.textContent = 'Audio non disponibile'; }
  };
  return {change, flip: () => note(fx,860,.13,.23,.006,'triangle',160)};
})();
