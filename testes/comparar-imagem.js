/* Comparação visual pixel a pixel entre duas cópias do jogo (só desenvolvimento): garante que uma otimização não mudou a
   imagem. Para cada ponto, monta o ambiente, congela o laço e desenha UM quadro com a mesma câmera nas duas cópias.
   Bolhas (posições sorteadas) ficam ocultas; NPCs e o Benben também, por padrão (a animação depende do relógio), a menos
   que se passe --pessoas (aí eles entram com o relógio zerado, na mesma pose nas duas cópias).
   Uso: node testes/comparar-imagem.js --a=/copia/da/main --b=. [--pontos=hall,palco] [--pessoas] [--qualidade=alta]
   Saída: diferença por ponto (pixels com diferença > 2/255 e > 8/255, maior diferença) e as imagens em testes/comparacao/. */
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright-core');
const { chromiumPath } = require('./navegador');
const arg = (n, d) => { const a = process.argv.find(x => x.startsWith('--' + n + '=')); return a ? a.split('=').slice(1).join('=') : (process.argv.includes('--' + n) ? true : d); };
const A = path.resolve(arg('a', '.')), Bp = path.resolve(arg('b', '.')), PESSOAS = !!arg('pessoas', false), QUAL = arg('qualidade', 'alta');
const SAIDA = path.join(__dirname, 'comparacao'); fs.mkdirSync(SAIDA, { recursive: true });
const TIPOS = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.json': 'application/json', '.webmanifest': 'application/manifest+json' };
function servidor(raiz) {
  return new Promise(res => { const s = http.createServer((q, r) => { const f = path.join(raiz, decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/, '/index.html')); if (!f.startsWith(raiz) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': TIPOS[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(0, '127.0.0.1', () => res(s)); });
}
async function capturar(browser, raiz, pontos) {
  const srv = await servidor(raiz), ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
  await ctx.addInitScript(q => { localStorage.setItem('orvalho-perfil', JSON.stringify({ nome: 'Teste', perguntado: true })); localStorage.setItem('orvalho-qualidade', q); localStorage.setItem('orvalho-som-mudo', '1'); }, QUAL);
  const p = await ctx.newPage(); const erros = []; p.on('pageerror', e => erros.push(e.message));
  await p.goto(`http://127.0.0.1:${srv.address().port}/index.html`);
  await p.click('#btn-entrar'); await p.waitForFunction(() => Orvalho.jogo.ativo() && document.getElementById('veu').hidden, null, { timeout: 60000 });
  const out = {};
  for (const pt of pontos) {
    if (await p.evaluate(() => Orvalho.jogo.ambienteAtual()) !== pt.ambiente) {
      await p.evaluate(q => Orvalho.jogo.irPara(q.ambiente, { x: q.x, y: q.y, z: q.z, rumo: 0 }), pt);
      await p.waitForFunction(a => Orvalho.jogo.ambienteAtual() === a && document.getElementById('veu').hidden, pt.ambiente, { timeout: 60000 });
    }
    await p.waitForTimeout(300);
    out[pt.id] = await p.evaluate(([q, pessoas]) => {
      const d = Orvalho.jogo._debug(), r = d.renderer, cam = d.camera, cena = d.amb.grupo.parent;
      Orvalho.jogo.pausar();
      const st = d.st; st.x = q.x; st.z = q.z; st.y = q.y; st.rumo = 0; d.player.root.position.set(q.x, q.y, q.z);
      const ocultos = [];
      cena.traverse(o => { if (o.isSprite && o.visible) { o.visible = false; ocultos.push(o); } });
      const a = q.rumo * Math.PI / 180;
      cam.position.set(q.x - Math.sin(a) * 2.2, q.y + 1.6, q.z - Math.cos(a) * 2.2);
      cam.lookAt(q.x + Math.sin(a) * 6, q.y + 1.2 + (q.inclinacao || 0) * 0.08, q.z + Math.cos(a) * 6);
      cam.updateMatrixWorld();
      if (d.amb.detalhes) d.amb.detalhes(cam, 0);
      if (!pessoas) { if (d.amb.npcs) { d.amb.npcs.grupo.visible = false; ocultos.push(d.amb.npcs.grupo); } d.player.root.visible = false; ocultos.push(d.player.root); }
      else {   // 1,5 s de animação com esta câmera: as suavizações (olhar, aceno) convergem igual nas duas cópias
        if (d.amb.npcs) for (let k = 0; k <= 90; k++) d.amb.npcs.atualizar(k / 60, 1 / 60, cam.position, null);
        d.player.update(0, 0);
      }
      if (d.inter && d.inter.grupo) { d.inter.grupo.visible = false; ocultos.push(d.inter.grupo); }
      cena.updateMatrixWorld(true);
      r.render(cena, cam); r.render(cena, cam);
      const url = r.domElement.toDataURL('image/png');
      ocultos.forEach(o => { o.visible = true; });
      Orvalho.jogo.retomar();
      return url;
    }, [pt, PESSOAS]);
  }
  await ctx.close(); srv.close();
  if (erros.length) console.log('  erros:', erros.slice(0, 3));
  return out;
}
(async () => {
  const browser = await chromium.launch({ executablePath: chromiumPath(), headless: true, args: ['--use-gl=angle', '--use-angle=' + ({ win32: 'd3d11', darwin: 'metal', linux: 'gl' }[process.platform] || 'default'), '--ignore-gpu-blocklist', '--enable-gpu'] });
  const vg = fs.readFileSync(path.join(A, 'src/dados/visita-guiada.js'), 'utf8');
  const todos = []; const re = /id: '([^']+)', ambiente: '([^']+)'[\s\S]*?posicao: \{ x: ([-\d.]+), y: ([-\d.]+), z: ([-\d.]+) \}, rumo: ([-\d.]+)(?:, inclinacao: ([-\d.]+))?/g; let m;
  while ((m = re.exec(vg))) todos.push({ id: m[1], ambiente: m[2], x: +m[3], y: +m[4], z: +m[5], rumo: +m[6], inclinacao: m[7] ? +m[7] : 0 });
  const filtro = arg('pontos', null), pontos = filtro ? todos.filter(p => filtro.split(',').includes(p.id)) : todos;
  console.log(`[comparar] A = ${A}\n           B = ${Bp}\n           ${pontos.length} pontos · ${PESSOAS ? 'com' : 'sem'} pessoas · qualidade ${QUAL}`);
  const ia = await capturar(browser, A, pontos), ib = await capturar(browser, Bp, pontos);
  const pg = await browser.newPage();
  let pior = 0;
  for (const pt of pontos) {
    const r = await pg.evaluate(async ([a, b]) => {
      const img = u => new Promise(res => { const i = new Image(); i.onload = () => res(i); i.src = u; });
      const [x, y] = await Promise.all([img(a), img(b)]), w = x.width, h = x.height, c = document.createElement('canvas'); c.width = w; c.height = h;
      const g = c.getContext('2d'); g.drawImage(x, 0, 0); const da = g.getImageData(0, 0, w, h).data; g.drawImage(y, 0, 0); const db = g.getImageData(0, 0, w, h).data;
      const dif = g.createImageData(w, h); let n2 = 0, n8 = 0, max = 0, soma = 0;
      for (let i = 0; i < da.length; i += 4) {
        const d = Math.max(Math.abs(da[i] - db[i]), Math.abs(da[i + 1] - db[i + 1]), Math.abs(da[i + 2] - db[i + 2]));
        if (d > 2) n2++; if (d > 8) n8++; if (d > max) max = d; soma += d;
        const v = Math.min(255, d * 8); dif.data[i] = v; dif.data[i + 1] = d > 8 ? 0 : v; dif.data[i + 2] = d > 8 ? 0 : v; dif.data[i + 3] = 255;
      }
      g.putImageData(dif, 0, 0);
      const px = w * h; return { acima2: +(100 * n2 / px).toFixed(3), acima8: +(100 * n8 / px).toFixed(3), max, media: +(soma / px).toFixed(3), dif: c.toDataURL('image/png') };
    }, [ia[pt.id], ib[pt.id]]);
    pior = Math.max(pior, r.acima8);
    fs.writeFileSync(path.join(SAIDA, `${pt.id}-a.png`), Buffer.from(ia[pt.id].split(',')[1], 'base64'));
    fs.writeFileSync(path.join(SAIDA, `${pt.id}-b.png`), Buffer.from(ib[pt.id].split(',')[1], 'base64'));
    fs.writeFileSync(path.join(SAIDA, `${pt.id}-dif.png`), Buffer.from(r.dif.split(',')[1], 'base64'));
    console.log(`${pt.id.padEnd(20)} pixels com diferença > 2/255: ${String(r.acima2).padStart(7)}% · > 8/255: ${String(r.acima8).padStart(7)}% · maior ${String(r.max).padStart(3)} · média ${r.media}`);
  }
  console.log(`pior ponto: ${pior}% dos pixels com diferença > 8/255 · imagens em ${SAIDA}`);
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
