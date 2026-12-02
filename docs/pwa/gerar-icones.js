/* Gera os ícones do PWA a partir da gota do logotipo do Orvalho (o mesmo desenho e gradiente do HUD, do véu e do
   favicon) sobre o céu Aero do fundo do site. Uso: node docs/pwa/gerar-icones.js  → icones/*.png
   - icone-192/512 ("any"): quadrado arredondado, cantos transparentes;
   - icone-maskable-512: céu até a borda, gota dentro da zona segura (círculo central de 80%);
   - apple-touch-icon (180): céu até a borda (o iOS arredonda sozinho). */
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
/* gota: path do logotipo (viewBox 26×30) */
const GOTA = `<path d="M13 1C13 1 2 13 2 19.5A11 11 0 0 0 24 19.5C24 13 13 1 13 1z" fill="url(#dg)" stroke="#fff" stroke-width="1.3"/>
  <ellipse cx="9" cy="15" rx="3" ry="5" fill="#fff" opacity=".8" transform="rotate(20 9 15)"/>`;
function svg(tam, { raio, escala }){
  const g = 26 * escala, h = 30 * escala, x = (tam - g) / 2, y = (tam - h) / 2 + tam * 0.015;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${tam}" height="${tam}" viewBox="0 0 ${tam} ${tam}">
  <defs>
    <linearGradient id="ceu" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0b62bd"/><stop offset=".45" stop-color="#2a93e4"/><stop offset="1" stop-color="#7cc8f5"/></linearGradient>
    <radialGradient id="sol" cx="22%" cy="12%" r="60%"><stop offset="0" stop-color="#fff" stop-opacity=".7"/><stop offset=".45" stop-color="#fff" stop-opacity=".15"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
    <radialGradient id="dg" cx="35%" cy="40%" r="70%"><stop offset="0" stop-color="#c9f3ff"/><stop offset=".5" stop-color="#2f9be8"/><stop offset="1" stop-color="#0a4f9c"/></radialGradient>
    <clipPath id="forma"><rect width="${tam}" height="${tam}" rx="${raio * tam}"/></clipPath>
  </defs>
  <g clip-path="url(#forma)">
    <rect width="${tam}" height="${tam}" fill="url(#ceu)"/>
    <rect width="${tam}" height="${tam}" fill="url(#sol)"/>
    <ellipse cx="${tam * .5}" cy="${tam * 1.12}" rx="${tam * .8}" ry="${tam * .3}" fill="#5cb825" opacity=".9"/>
    <ellipse cx="${tam * .5}" cy="${y + h * .98}" rx="${g * .42}" ry="${tam * .025}" fill="#06305f" opacity=".25"/>
    <g transform="translate(${x} ${y}) scale(${escala})">${GOTA}</g>
  </g>
</svg>`;
}
const ALVOS = [
  ['icone-192.png', 192, { raio: 0.22, escala: 192 * 0.62 / 30 }],
  ['icone-512.png', 512, { raio: 0.22, escala: 512 * 0.62 / 30 }],
  ['icone-maskable-512.png', 512, { raio: 0, escala: 512 * 0.5 / 30 }],
  ['apple-touch-icon.png', 180, { raio: 0, escala: 180 * 0.6 / 30 }]
];
(async () => {
  fs.mkdirSync(SAIDA, { recursive: true });
  const b = await chromium.launch({ executablePath: chromiumPath() });
  const p = await b.newPage({ deviceScaleFactor: 1 });
  for (const [nome, tam, o] of ALVOS) {
    await p.setViewportSize({ width: tam, height: tam });
    await p.setContent(`<html><body style="margin:0;background:transparent">${svg(tam, o)}</body></html>`);
    await p.screenshot({ path: path.join(SAIDA, nome), omitBackground: true, clip: { x: 0, y: 0, width: tam, height: tam } });
    console.log('  ✔ icones/' + nome);
  }
  await b.close();
})();
