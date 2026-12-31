'use strict';

// Regia delle sole informazioni pubbliche. Una fase può essere ridisegnata
// molte volte dal polling, ma la sua entrata si esegue una volta sola.
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let lastScene = '';
function stage(container, pub, counting = false) {
  const g = pub?.game;
  const phase = counting ? 'counting' : g?.phase || (pub ? 'lobby' : 'home');
  document.body.dataset.phase = phase;
  const scene = [pub?.code, g?.step, phase].join('/');
  if (scene === lastScene) return;
  lastScene = scene;
  window.tableAudio?.change(phase, g);
  if (!g || reducedMotion.matches) return;
  const animate = (selector, frames, duration, stagger = 0) => {
    container.querySelectorAll(selector).forEach((el,i) => el.animate(frames, {
      duration, delay: stagger*i, fill:'backwards', easing:'cubic-bezier(.2,.7,.25,1)'
    }));
  };
  const slide = [{opacity:0,transform:'translateY(22px)'},{opacity:1,transform:'none'}];
  const stamp = [{opacity:0,transform:'scale(1.65) rotate(-6deg)'},{opacity:1,transform:'scale(.96)'},{transform:'none'}];
  const turn = [{opacity:0,transform:'perspective(800px) rotateY(-95deg) translateZ(50px)'},{opacity:1,transform:'none'}];
  if (phase === 'roles') animate('.place.taken span,.seat,.peek-placeholder',slide,400,65);
  if (phase === 'over') revealArchive(container);
  if (phase === 'nominate') animate('.pick',slide,240,30);
  if (phase === 'nominate' || phase === 'presidentDiscard') animate('.office',slide,380);
  if (phase === 'voteResult' || phase === 'executed' || phase === 'vetoed') {
    animate('.banner h1,.status h2',stamp,460);
  } else animate('.banner,.status',slide,380);
  if (phase === 'power') {
    const effects = {
      investigate: 'inset(0 100% 0 0)', special:'circle(0% at 50% 50%)',
      peek:'inset(50% 0)', execution:'inset(0 0 100% 0)'
    };
    animate('.banner h1,.status h2',[{clipPath:effects[g.power]},{clipPath:g.power === 'special' ? 'circle(100% at 50% 50%)' : 'inset(0)'}],850);
  }
  animate('.hand .edict,.ballot img',turn,440,95);
  if (phase !== 'enacted') return;
  animate('.edict.show',turn,750);
}

function revealArchive(container) {
  if (reducedMotion.matches) return;
  container.querySelectorAll('.archive figure').forEach((el,i) => el.animate([
    {opacity:0,transform:'perspective(800px) rotateY(-85deg)'}, {opacity:1,transform:'none'}
  ],{duration:500,delay:i*80,fill:'backwards',easing:'ease-out'}));
}

// La carta animata è quella che rimarrà sulla plancia. Al termine eredita
// la posizione della casella anche se il tablet ha cambiato orientamento.
function placeLaw(card) {
  if (!card || reducedMotion.matches) return;
  const rect = card.getBoundingClientRect();
  if (!rect.height) return;
  const x = innerWidth/2 - rect.left - rect.width/2;
  const y = innerHeight/2 - rect.top - rect.height/2;
  const scale = Math.min(innerHeight,innerWidth)*.39/rect.height;
  const center = `translate(${x}px,${y}px) perspective(850px) scale(${scale})`;
  card.closest('.track').classList.add('landing');
  const motion = card.animate([
    {transform:center+' rotateY(90deg)',opacity:0,easing:'ease-out'},
    {transform:center+' rotateY(-7deg)',opacity:1,offset:.22},
    {transform:center+' rotateZ(2deg)',offset:.55,easing:'ease-in-out'},
    {transform:'scale(1.07) rotateZ(-2deg)',offset:.93},
    {transform:'none'}
  ],{duration:1850});
  motion.onfinish = () => card.closest('.track')?.classList.remove('landing');
}

function archiveHTML(pub) {
  const g = pub.game;
  if (g.phase !== 'over') return '';
  const portraits = { liberale: 0, fascista: 0 };
  const count = key => g[key] ?? g.log.filter(e => e.k === key).length;
  return `<section class="archive">
    <p>${count('elected')} governi eletti · ${count('rejected')} respinti<br>
    ${g.liberal} leggi liberali · ${g.fascist} fasciste</p>
    <div>${g.order.map(id => {
      const role = g.players[id].role;
      const portrait = role === 'hitler' ? ROLE_IMG.hitler
        : `/img/role-${ROLE[role].side}-${++portraits[role]}.png`;
      return `<figure class="${ROLE[role].side}"><img src="${portrait}" alt="">
        <figcaption>${namer(pub)(id)}<small>${ROLE[role].name}</small></figcaption></figure>`;
    }).join('')}</div></section>`;
}
