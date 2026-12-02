/* Gera os ícones do PWA: a gota do Orvalho em vidro, sobre o céu Aero com a colina verde do fundo do site.
   Uso: node docs/pwa/gerar-icones.js  → icones/*.png
   - icone-192/512 ("any"): quadrado arredondado, cantos transparentes (o 512 também é a imagem da tela de abertura do Android);
   - icone-maskable-512: céu até a borda, gota dentro da zona segura (círculo central de 80%);
   - apple-touch-icon (180): céu até a borda (o iOS arredonda sozinho).
   Cada ícone é desenhado num SVG do tamanho final e fotografado pelo elemento (não pela janela), com fundo transparente. */
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright-core');
const RAIZ = path.resolve(__dirname, '../..'), SAIDA = path.join(RAIZ, 'icones');

function chromiumPath(){
  const base = path.join(process.env.HOME || '', 'Library/Caches/ms-playwright');
  if (!fs.existsSync(base)) return undefined;
  for (const d of fs.readdirSync(base).filter(d => /^chromium-\d+$/.test(d)).sort().reverse())
    for (const sub of ['chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing', 'chrome-mac/Chromium.app/Contents/MacOS/Chromium', 'chrome-linux/chrome']) {
      const f = path.join(base, d, sub); if (fs.existsSync(f)) return f;
    }
}

/* gota em vidro (caixa 100 × 120): corpo azul com luz de cima à esquerda, brilho refratado embaixo, reflexo da colina,
   aro fino escuro, aro de luz por dentro, reflexo grande em meia-lua e um ponto de brilho. `p` prefixa os ids. */
const FORMA = 'M50 3C45 17 12 49 12 77C12 99 29 117 50 117C71 117 88 99 88 77C88 49 55 17 50 3Z';
function gota(p){
  return `<defs>
    <radialGradient id="${p}corpo" cx="34%" cy="38%" r="78%"><stop offset="0" stop-color="#d8f6ff"/><stop offset=".28" stop-color="#5bbcf3"/><stop offset=".62" stop-color="#1f86dd"/><stop offset="1" stop-color="#083f8a"/></radialGradient>
    <radialGradient id="${p}fundo" cx="58%" cy="92%" r="46%"><stop offset="0" stop-color="#bff4ff" stop-opacity=".95"/><stop offset=".55" stop-color="#6fd3ff" stop-opacity=".35"/><stop offset="1" stop-color="#6fd3ff" stop-opacity="0"/></radialGradient>
    <linearGradient id="${p}grama" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8fe35a" stop-opacity="0"/><stop offset="1" stop-color="#8fe35a" stop-opacity=".55"/></linearGradient>
    <linearGradient id="${p}reflexo" x1="0" y1="0" x2=".35" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop offset="1" stop-color="#fff" stop-opacity=".05"/></linearGradient>
    <clipPath id="${p}clip"><path d="${FORMA}"/></clipPath>
  </defs>
  <path d="${FORMA}" fill="url(#${p}corpo)"/>
  <g clip-path="url(#${p}clip)">
    <rect x="0" y="92" width="100" height="30" fill="url(#${p}grama)"/>
    <ellipse cx="58" cy="104" rx="30" ry="16" fill="url(#${p}fundo)"/>
    <path d="${FORMA}" fill="none" stroke="#fff" stroke-opacity=".28" stroke-width="3.5" transform="translate(50 62) scale(.94) translate(-50 -62)"/>
  </g>
  <path d="M33 47C24 60 20 72 21 84C22 92 26 99 31 103C27 92 27 79 31 67C33 60 36 53 40 46C38 43 35 44 33 47Z" fill="url(#${p}reflexo)"/>
  <ellipse cx="44" cy="36" rx="4.2" ry="6.5" fill="#fff" opacity=".9" transform="rotate(28 44 36)"/>
  <circle cx="70" cy="84" r="3" fill="#fff" opacity=".55"/>
  <path d="${FORMA}" fill="none" stroke="#063a7d" stroke-width="2.2"/>`;
}

function icone(tam, { raio, altura }){
  /* altura: fração do ícone ocupada pela gota */
  const h = tam * altura, k = h / 120, w = 100 * k, x = (tam - w) / 2, y = tam * 0.5 - h * 0.54;
  const chao = y + h - 1.5 * k;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${tam}" height="${tam}" viewBox="0 0 ${tam} ${tam}" style="display:block">
  <defs>
    <linearGradient id="ceu" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0a56b3"/><stop offset=".5" stop-color="#2b94e6"/><stop offset="1" stop-color="#9bdcfb"/></linearGradient>
    <radialGradient id="sol" cx="20%" cy="8%" r="50%"><stop offset="0" stop-color="#fff" stop-opacity=".6"/><stop offset=".4" stop-color="#fff" stop-opacity=".18"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
    <linearGradient id="verniz" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".26"/><stop offset=".7" stop-color="#fff" stop-opacity=".06"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
    <linearGradient id="colina" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9ee85f"/><stop offset=".35" stop-color="#5cb825"/><stop offset="1" stop-color="#2f8a12"/></linearGradient>
    <linearGradient id="colina2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7fd34a"/><stop offset="1" stop-color="#3d9a1a"/></linearGradient>
    <radialGradient id="sombra"><stop offset="0" stop-color="#0b3d10" stop-opacity=".45"/><stop offset="1" stop-color="#0b3d10" stop-opacity="0"/></radialGradient>
    <radialGradient id="bolha" cx="35%" cy="30%" r="70%"><stop offset="0" stop-color="#fff" stop-opacity=".9"/><stop offset=".35" stop-color="#fff" stop-opacity=".2"/><stop offset=".85" stop-color="#fff" stop-opacity=".08"/><stop offset="1" stop-color="#fff" stop-opacity=".6"/></radialGradient>
    <clipPath id="forma"><rect width="${tam}" height="${tam}" rx="${raio * tam}"/></clipPath>
  </defs>
  <g clip-path="url(#forma)">
    <rect width="${tam}" height="${tam}" fill="url(#ceu)"/>
    <rect width="${tam}" height="${tam}" fill="url(#sol)"/>
    <circle cx="${tam * .8}" cy="${tam * .24}" r="${tam * .055}" fill="url(#bolha)"/>
    <circle cx="${tam * .88}" cy="${tam * .4}" r="${tam * .028}" fill="url(#bolha)"/>
    <circle cx="${tam * .15}" cy="${tam * .5}" r="${tam * .035}" fill="url(#bolha)"/>
    <ellipse cx="${tam * .1}" cy="${chao + tam * .2}" rx="${tam * .55}" ry="${tam * .2}" fill="url(#colina2)"/>
    <ellipse cx="${tam * .62}" cy="${chao + tam * .27}" rx="${tam * .75}" ry="${tam * .28}" fill="url(#colina)"/>
    <ellipse cx="${tam * .5}" cy="${chao + 1.5 * k}" rx="${w * .46}" ry="${tam * .028}" fill="url(#sombra)"/>
    <g transform="translate(${x} ${y}) scale(${k})">${gota('g')}</g>
    <path d="M0 0H${tam}V${tam * .46}C${tam * .7} ${tam * .38} ${tam * .3} ${tam * .38} 0 ${tam * .46}Z" fill="url(#verniz)"/>
  </g>
</svg>`;
}

const ALVOS = [
  ['icone-192.png', 192, { raio: 0.225, altura: 0.66 }],
  ['icone-512.png', 512, { raio: 0.225, altura: 0.66 }],
  ['icone-maskable-512.png', 512, { raio: 0, altura: 0.57 }],
  ['apple-touch-icon.png', 180, { raio: 0, altura: 0.64 }]
];
(async () => {
  fs.mkdirSync(SAIDA, { recursive: true });
  const b = await chromium.launch({ executablePath: chromiumPath() });
  const p = await b.newPage({ viewport: { width: 800, height: 800 }, deviceScaleFactor: 1 });
  for (const [nome, tam, o] of ALVOS) {
    await p.setContent(`<!doctype html><html><body style="margin:0;background:transparent">${icone(tam, o)}</body></html>`);
    await p.locator('svg').screenshot({ path: path.join(SAIDA, nome), omitBackground: true });
    console.log('  ✔ icones/' + nome);
  }
  await b.close();
})();
