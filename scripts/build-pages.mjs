// Run node scripts/build-pages.mjs after changing the app landing page.
import { readFileSync, writeFileSync, cpSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
process.chdir(fileURLToPath(new URL('../', import.meta.url)));

const wiki = 'https://github.com/castorboom/secret-hitler-tavolo/wiki';
const game = 'https://secrethitler.laurice.it/';
const html = readFileSync('public/index.html', 'utf8')
  .replace(/<script>.*location.replace.*<\/script>\n/, '')
  .replace('href="/"', 'href="./"')
  .replace('href="/wiki"', `href="${wiki}"`)
  .replace('href="/wiki"', `href="${wiki}/Self-hosting"`)
  .replace(/<div class="actions">.*<\/div>/, `<div class="actions"><a class="primary" href="${game}">Gioca in presenza <span>›</span></a><a href="${game}board">Apri la plancia</a></div>`)
  .replace('href="/board">Apri la plancia su tablet o TV', `href="${wiki}/Come-si-gioca">Guida alla prima partita`)
  .replace('<a href="/privacy">Privacy</a> · <a href="/cookie">Cookie</a>', `<a href="${wiki}/Privacy-e-conformit%C3%A0-UE">Privacy e UE</a> · <a href="https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement">Privacy di GitHub</a>`);

const site = 'https://castorboom.github.io/secret-hitler-tavolo/';
const image = site + 'docs/social.png';
const title = html.match(/<title>([^<]+)<\/title>/)[1];
const description = html.match(/name="description" content="([^"]+)"/)[1];
const alt = 'Secret Hitler al tavolo, carte dei ruoli e voti Ja! e Nein!';
const metadata = [
  ['og:type','website'], ['og:locale','it_IT'], ['og:url',site],
  ['og:title',title], ['og:description',description], ['og:image',image],
  ['og:image:width',1200], ['og:image:height',630], ['og:image:alt',alt],
  ['twitter:card','summary_large_image'], ['twitter:title',title],
  ['twitter:description',description], ['twitter:image',image], ['twitter:image:alt',alt]
].map(([key,value]) => `<meta ${key.startsWith('og:') ? 'property' : 'name'}="${key}" content="${value}">`).join('\n');
const schema = {
  '@context':'https://schema.org', '@type':'WebPage', url:site, name:title,
  description, inLanguage:'it', image,
  mainEntity: {
    '@type':'WebApplication', name:'Secret Hitler al tavolo', applicationCategory:'GameApplication',
    operatingSystem:'Web', inLanguage:'it', url:game,
    description:'Versione italiana non ufficiale per 5–10 persone in presenza.'
  }
};
const pageHead = `<link rel="canonical" href="${site}">
${metadata}
<script type="application/ld+json">${JSON.stringify(schema)}</script>`;
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>${site}</loc></url>
</urlset>
`;
for (const dir of ['', 'docs/']) writeFileSync(dir + 'sitemap.xml', sitemap);

for (const asset of ['fonts', 'seal.svg', ...Array.from(html.matchAll(/src="\/(img\/[\w-]+\.png)"/g), m => m[1])]) {
  cpSync('public/' + asset, 'docs/' + asset, { recursive: true });
}
writeFileSync('docs/landing.css', readFileSync('public/landing.css', 'utf8').replaceAll('url(/fonts/', 'url(./fonts/'));
for (const [file, prefix] of [['index.html', './docs/'], ['docs/index.html', './']]) {
  const page = html.replace('</head>', pageHead + '\n</head>').replace(/"\/(seal.svg|landing.css|img\/[\w-]+\.png)"/g, `"${prefix}$1"`);
  if (/(href|src)="\//.test(page)) throw Error('Unexpected root-relative URL in ' + file);
  writeFileSync(file, page);
}
