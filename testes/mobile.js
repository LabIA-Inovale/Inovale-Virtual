/* Suporte mobile e PWA. Uso: npm run teste:mobile
   Emulação de navegador (Chromium do Playwright com perfis de aparelho), não um Android real: o relatório diz isso.
   O site é montado como no workflow de publicação (só os arquivos que o GitHub Pages recebe) e servido em /Orvalho/.
   - "modo instalado" é simulado trocando o resultado de matchMedia('(display-mode: standalone)') antes da página carregar
     (o Chromium headless não abre a janela de app); a lógica do jogo continua lendo o display-mode como no aparelho.
   - beforeinstallprompt e appinstalled são eventos sintéticos (o prompt nativo não existe em headless).
   - toques: Input.dispatchTouchEvent do CDP (gera Pointer Events de toque reais, com um pointerId por dedo). */
const http = require('http'), fs = require('fs'), os = require('os'), path = require('path');
const { chromium, devices } = require('playwright-core');

const RAIZ = path.resolve(__dirname, '..');
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.json': 'application/json' };
const SO = process.argv.find(a => a.startsWith('--so='));          // --so=estrutura,deteccao,… roda só essas seções
const secoes = SO ? SO.slice(5).split(',') : null;
const roda = s => !secoes || secoes.includes(s);

const falhas = [], erros = [], info = [];
const ok = (c, m) => { console.log((c ? '  ✔ ' : '  ✘ ') + m); if (!c) falhas.push(m); };
const nota = m => { console.log('  ℹ ' + m); info.push(m); };
const titulo = t => console.log('\n' + t);
const espera = ms => new Promise(r => setTimeout(r, ms));

/* ---------- site como o GitHub Pages recebe ---------- */
const WORKFLOW = fs.readFileSync(path.join(RAIZ, '.github/workflows/pages.yml'), 'utf8');
const PUBLICADOS = WORKFLOW.match(/cp -R (.+) _site\//)[1].trim().split(/\s+/);
function copiar(o, d){ const s = fs.statSync(o); if (s.isDirectory()) { fs.mkdirSync(d, { recursive: true }); for (const f of fs.readdirSync(o)) copiar(path.join(o, f), path.join(d, f)); } else fs.copyFileSync(o, d); }
function montarSite(versao, marcador){
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'orvalho-site-'));
  for (const f of PUBLICADOS) copiar(path.join(RAIZ, f), path.join(dir, f));
  const sw = path.join(dir, 'sw.js'); fs.writeFileSync(sw, fs.readFileSync(sw, 'utf8').replace('__VERSAO__', versao));
  if (marcador) fs.appendFileSync(path.join(dir, 'src/orvalho.js'), '\n/* ' + marcador + ' */\n');
  return dir;
}
let SITE = null; const respostas404 = [];
function servidor(){
  return new Promise(resolve => {
    const srv = http.createServer((req, rsp) => {
      let u = decodeURIComponent(req.url.split('?')[0]);
      if (!u.startsWith('/Orvalho/')) { respostas404.push(u); rsp.writeHead(404); return rsp.end(); }
      u = u.slice('/Orvalho'.length); if (u === '/') u = '/index.html';
      const f = path.join(SITE, u);
      if (!f.startsWith(SITE) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { respostas404.push(req.url); rsp.writeHead(404); return rsp.end(); }
      rsp.writeHead(200, { 'Content-Type': TIPOS[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'max-age=600' });   // como o GitHub Pages
      fs.createReadStream(f).pipe(rsp);
    }).listen(0, '127.0.0.1', () => resolve(srv));
  });
}
function chromiumPath(){
  if (process.env.CHROMIUM) return process.env.CHROMIUM;
  const base = path.join(process.env.HOME || '', 'Library/Caches/ms-playwright');
  if (!fs.existsSync(base)) return undefined;
  for (const d of fs.readdirSync(base).filter(d => /^chromium-\d+$/.test(d)).sort().reverse())
    for (const sub of ['chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing', 'chrome-mac/Chromium.app/Contents/MacOS/Chromium', 'chrome-linux/chrome']) {
      const f = path.join(base, d, sub); if (fs.existsSync(f)) return f;
    }
}

/* ---------- simulações ---------- */
const INSTALADO = `(() => { const orig = window.matchMedia.bind(window);
  const falso = (q, v) => ({ matches: v, media: q, onchange: null, addEventListener(){}, removeEventListener(){}, addListener(){}, removeListener(){}, dispatchEvent(){ return false; } });
  window.matchMedia = q => /display-mode:\\s*standalone/.test(q) ? falso(q, true) : /display-mode/.test(q) ? falso(q, false) : orig(q); })();`;
/* notebook com tela de toque: ponteiro principal fino, hover, e um ponteiro grosso extra (o Playwright não emula isso sozinho) */
const HIBRIDO = `(() => { const orig = window.matchMedia.bind(window);
  const falso = (q, v) => ({ matches: v, media: q, onchange: null, addEventListener(){}, removeEventListener(){}, addListener(){}, removeListener(){}, dispatchEvent(){ return false; } });
  const tab = { '(pointer: coarse)': false, '(pointer: fine)': true, '(any-pointer: fine)': true, '(hover: none)': false, '(any-hover: hover)': true };
  window.matchMedia = q => q in tab ? falso(q, tab[q]) : orig(q); })();`;
/* registra os pedidos de tela cheia (o Chromium headless não tem barras de sistema para esconder) */
const ESPIA_TELA_CHEIA = `(() => { window.__telaCheia = []; const orig = Element.prototype.requestFullscreen;
  Element.prototype.requestFullscreen = function(o){ window.__telaCheia.push(o || {}); return orig ? orig.call(this, o).catch(() => {}) : Promise.resolve(); }; })();`;
const AVATAR = corpo => `try { if (!localStorage.getItem('orvalho-avatar-cor')) { localStorage.setItem('orvalho-avatar-cor', 'azul'); localStorage.setItem('orvalho-avatar-corpo', '${corpo}'); } } catch (e) {}`;
const UA_INSTAGRAM = 'Mozilla/5.0 (Linux; Android 14; Pixel 7 Build/UQ1A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/141.0.0.0 Mobile Safari/537.36 Instagram 350.0.0.0 Android';
const UA_DESKTOP_LINUX = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36';
const TECLADO = /\bWASD\b|\bShift\b|Espaço|\bEsc\b|teclad|\bmouse\b|clique|cursor|roda aproxima|\bsetas\b|\btecla/i;

/* ---------- dedos (CDP) ---------- */
function dedos(cdp){
  const ativos = new Map();
  const pts = () => [...ativos].map(([id, p]) => ({ id, x: p.x, y: p.y, radiusX: 4, radiusY: 4, force: 1 }));
  return {
    async por(id, x, y){ const novo = !ativos.has(id); ativos.set(id, { x, y }); await cdp.send('Input.dispatchTouchEvent', { type: novo ? 'touchStart' : 'touchMove', touchPoints: pts() }); },
    async mover(id, x, y, passos = 6){ const a = ativos.get(id); for (let i = 1; i <= passos; i++) { ativos.set(id, { x: a.x + (x - a.x) * i / passos, y: a.y + (y - a.y) * i / passos }); await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: pts() }); await espera(16); } },
    /* touchEnd/touchCancel do CDP levam os dedos que SAEM da tela (os outros continuam) */
    async tirar(id){ const q = ativos.get(id); if (!q) return; ativos.delete(id); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [{ id, x: q.x, y: q.y }] }); },
    async cancelar(){ if (!ativos.size) return; ativos.clear(); await cdp.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] }); },
    async tocar(x, y){ await this.por(99, x, y); await espera(60); await this.tirar(99); },
    quantos: () => ativos.size
  };
}
async function centro(page, sel){ return page.evaluate(s => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height }; }, sel); }
async function estado(page){ return page.evaluate(() => { const d = Orvalho.jogo._debug(); return { x: d.st.x, y: d.st.y, z: d.st.z, vx: d.st.vx, vz: d.st.vz, jy: d.st.jy, rumo: d.st.rumo, yaw: d.cam.yaw, pitch: d.cam.pitch, dist: d.cam.dist, toque: Object.assign({}, d.toque), sentado: Orvalho.jogo.sentado(), amb: Orvalho.jogo.ambienteAtual() }; }); }
/* todo elemento visível dentro da tela e sem nada por cima no centro */
async function dentroDaTela(page, sel){
  return page.evaluate(s => [...document.querySelectorAll(s)].filter(e => e.offsetParent !== null && getComputedStyle(e).visibility !== 'hidden').map(e => {
    const r = e.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    const dentro = r.left >= -1 && r.top >= -1 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1;
    const topo = document.elementFromPoint(cx, cy); const livre = !!topo && (topo === e || e.contains(topo));
    return { id: e.id || e.className || e.textContent.trim().slice(0, 20), dentro, livre, w: r.width, h: r.height };
  }), sel);
}
async function textoVisivel(page){
  return page.evaluate(() => {
    const out = [];
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (w.nextNode()) { const n = w.currentNode, e = n.parentElement; if (!n.textContent.trim() || !e) continue;
      if (e.closest('script,style,[hidden]')) continue;
      const r = e.getBoundingClientRect(), cs = getComputedStyle(e);
      if (!r.width || !r.height || cs.visibility === 'hidden' || +cs.opacity === 0 || e.closest('.some')) continue;
      out.push(n.textContent.trim()); }
    const kbd = [...document.querySelectorAll('kbd')].filter(k => k.offsetParent !== null && getComputedStyle(k).visibility !== 'hidden').length;
    const rotulos = [...document.querySelectorAll('[aria-label],[title]')].filter(e => e.offsetParent !== null).map(e => (e.getAttribute('aria-label') || '') + ' ' + (e.getAttribute('title') || ''));
    return { texto: out.join(' | '), kbd, rotulos: rotulos.join(' | ') };
  });
}
/* põe o boneco num ponto de frente para (ax, az) e a câmera atrás dele */
async function colocar(page, x, z, ax, az, y){
  await page.evaluate(([x, z, ax, az, y]) => {
    const d = Orvalho.jogo._debug(), st = d.st, p = { x, z }; st.y = y == null ? st.y : y;
    d.amb.colisao.resolver(p, d.raio, st.y); st.x = p.x; st.z = p.z; st.vx = st.vz = 0;
    st.rumo = Math.atan2(ax - st.x, az - st.z); d.cam.yaw = st.rumo + Math.PI;
  }, [x, z, ax, az, y]);
  await espera(400);
}

(async () => {
  const t0 = Date.now();
  SITE = montarSite('v1-teste');
  const srv = await servidor(), URL0 = `http://127.0.0.1:${srv.address().port}/Orvalho/`;
  const browser = await chromium.launch({ executablePath: chromiumPath(), headless: !process.argv.includes('--janela'), args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
  require('./navegador').comNome(browser);   // o nome é obrigatório para entrar
  const SAIDA = path.join(__dirname, 'mobile'); fs.mkdirSync(SAIDA, { recursive: true });
  async function contexto(perfil, scripts = []){
    const c = await browser.newContext(perfil);
    for (const s of scripts) await c.addInitScript(s);
    const p = await c.newPage();
    p.on('pageerror', e => erros.push(e.message));
    p.on('console', m => { if (m.type() === 'error' && !/fonts\.(googleapis|gstatic)/.test(m.text())) erros.push(m.text()); });
    return { c, p };
  }
  try {
    /* =============== 1. estrutura do PWA =============== */
    if (roda('estrutura')) {
      titulo('Estrutura do PWA (arquivos publicados)');
      const man = JSON.parse(fs.readFileSync(path.join(RAIZ, 'manifest.webmanifest'), 'utf8'));
      ok(man.name && man.short_name === 'Orvalho' && man.display === 'standalone' && man.orientation === 'landscape', 'manifest: nome, nome curto, standalone e horizontal');
      ok(man.display_override && man.display_override[0] === 'fullscreen' && man.display === 'standalone', 'manifest: tela cheia (display_override), com standalone de reserva');
      ok(man.start_url === './' && man.scope === './' && man.id === './', 'manifest: start_url, scope e id relativos (servem em /Orvalho/ e em qualquer pasta)');
      ok(/^#[0-9a-f]{6}$/i.test(man.theme_color) && /^#[0-9a-f]{6}$/i.test(man.background_color), 'manifest: theme_color e background_color');
      const png = f => { const b = fs.readFileSync(path.join(RAIZ, f)); return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) }; };
      const ic = man.icons.map(i => ({ ...i, real: png(i.src) }));
      ok(ic.some(i => i.sizes === '192x192' && i.real.w === 192 && i.purpose === 'any') && ic.some(i => i.sizes === '512x512' && i.real.w === 512 && i.purpose === 'any'), 'ícones 192 e 512 ("any") com o tamanho declarado');
      ok(ic.some(i => i.purpose === 'maskable' && i.real.w === 512 && i.real.h === 512), 'ícone maskable 512');
      const html = fs.readFileSync(path.join(RAIZ, 'index.html'), 'utf8');
      const locais = [...html.matchAll(/<(?:script src|link rel="(?:stylesheet|manifest|apple-touch-icon)" href)="([^"]+)"/g)].map(m => m[1]).filter(u => !/^https?:/.test(u));
      const sw = fs.readFileSync(path.join(RAIZ, 'sw.js'), 'utf8');
      const lista = JSON.parse('[' + sw.match(/var ARQUIVOS = \[([\s\S]*?)\];/)[1].replace(/\/\*[\s\S]*?\*\//g, '').replace(/'/g, '"') + ']');
      const faltam = locais.concat(man.icons.map(i => i.src)).filter(u => !lista.includes(u));
      ok(!faltam.length, 'service worker guarda todos os arquivos do index.html e do manifest' + (faltam.length ? ' (faltam: ' + faltam.join(', ') + ')' : ` (${lista.length} entradas)`));
      const inexistentes = lista.filter(u => u !== './' && !fs.existsSync(path.join(SITE, u)));
      ok(!inexistentes.length, 'cada arquivo do cache existe no site publicado' + (inexistentes.length ? ': ' + inexistentes.join(', ') : ''));
      const topo = fs.readdirSync(SITE).sort();
      ok(JSON.stringify(topo) === JSON.stringify(['ambientes', 'assets', 'css', 'icones', 'index.html', 'logos', 'manifest.webmanifest', 'src', 'sw.js', 'vendor']), 'site publicado só com o jogo: ' + topo.join(', '));
      ok(!/docs|testes|referencia|\.bundle|\.7z|\.jpe?g|\.pdf/i.test(PUBLICADOS.join(' ')), 'workflow não publica documentação, testes, referências, fotos, backups nem o VR');
      ok(/sed -i "s\/__VERSAO__\//.test(WORKFLOW) && sw.includes("'__VERSAO__'"), 'workflow grava o commit publicado como versão do service worker');
    }

    /* =============== 2. identificação da plataforma =============== */
    if (roda('deteccao')) {
      titulo('Identificação da plataforma (perfis emulados)');
      const casos = [
        ['computador (teclado e mouse)', { viewport: { width: 1280, height: 800 } }, [], { tipo: 'computador', movel: false, exige: false, toque: false }],
        ['computador híbrido (tela de toque, media features simuladas)', { viewport: { width: 1280, height: 800 }, hasTouch: true }, [HIBRIDO], { tipo: 'computador', movel: false, exige: false, toque: false, hibrido: true }],
        ['Android celular (Pixel 7, Chrome)', devices['Pixel 7'], [], { tipo: 'celular', movel: true, exige: true, toque: true, so: 'android', nav: 'chrome' }],
        ['Android tablet (Galaxy Tab S4)', devices['Galaxy Tab S4'], [], { tipo: 'tablet', movel: true, exige: true, toque: true, so: 'android' }],
        ['Android com "versão para computador" (User-Agent de desktop)', { viewport: { width: 980, height: 440 }, hasTouch: true, isMobile: true, userAgent: UA_DESKTOP_LINUX }, [], { movel: true, exige: true, toque: true }],
        ['iPhone (Safari)', devices['iPhone 13'], [], { tipo: 'celular', movel: true, exige: true, so: 'ios', nav: 'safari' }],
        ['navegador do Instagram no Android', { ...devices['Pixel 7'], userAgent: UA_INSTAGRAM }, [], { tipo: 'celular', exige: true, nav: 'app' }],
        ['Android com o app instalado (standalone simulado)', devices['Pixel 7 landscape'], [INSTALADO], { tipo: 'celular', movel: true, exige: false, toque: true, instalado: true }]
      ];
      for (const [nome, perfil, scripts, esp] of casos) {
        const { c, p } = await contexto(perfil, scripts);
        await p.goto(URL0); await espera(300);
        const r = await p.evaluate(() => { const P = Orvalho.plataforma; return { tipo: P.tipo, movel: P.movel, exige: P.exigeInstalacao, toque: P.modoToque(), hibrido: P.hibrido, instalado: P.instalado, so: P.so, nav: P.navegador }; });
        const dif = Object.keys(esp).filter(k => r[k] !== esp[k]);
        ok(!dif.length, nome + ' → ' + r.tipo + (r.exige ? ', exige instalação' : '') + (r.instalado ? ', instalado' : '') + (r.toque ? ', toque' : '') + (r.hibrido ? ', híbrido' : '') + (dif.length ? ' (esperado ' + JSON.stringify(esp) + ', veio ' + JSON.stringify(r) + ')' : ''));
        await c.close();
      }
    }

    /* =============== 3. computador: nada muda =============== */
    if (roda('desktop')) {
      titulo('Computador no navegador');
      const { c, p } = await contexto({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2 }, [AVATAR('jujuba'), ESPIA_TELA_CHEIA]);
      await p.goto(URL0); await espera(1500);
      const r = await p.evaluate(async () => ({ inst: !document.getElementById('instalar').hidden || getComputedStyle(document.getElementById('instalar')).display !== 'none', inicio: document.getElementById('inicio').offsetParent !== null || getComputedStyle(document.getElementById('inicio')).display !== 'none', sw: (await navigator.serviceWorker.getRegistrations()).length, cls: document.documentElement.className }));
      ok(!r.inst && r.inicio, 'sem tela de instalação: a tela inicial abre direto');
      ok(r.sw === 0, 'sem service worker no computador (o carregamento continua como antes)');
      await p.click('#btn-entrar'); await p.waitForFunction(() => Orvalho.jogo.ativo()); await espera(1200);
      const g = await p.evaluate(() => ({ camada: getComputedStyle(document.getElementById('toque')).display, dica: getComputedStyle(document.getElementById('hud-dica')).display, dicaToque: getComputedStyle(document.getElementById('hud-dica-toque')).display, dpr: Orvalho.jogo.resolucao(), aviso: getComputedStyle(document.querySelector('#aviso kbd')).display }));
      ok(g.camada === 'none' && g.dicaToque === 'none' && g.dica !== 'none' && g.aviso !== 'none', 'controles de toque ocultos; dicas de teclado (WASD, Shift, E…) e o E da bolha continuam');
      ok((await p.evaluate(() => window.__telaCheia.length)) === 0, 'computador não pede tela cheia (o navegador fica como estava)');
      ok(g.dpr === 2, 'resolução do desktop igual à de antes (até 2 pixels por ponto): ' + g.dpr);
      const a = await estado(p); await p.keyboard.down('KeyW'); await espera(900); const b = await estado(p); await p.keyboard.up('KeyW');
      ok(Math.hypot(b.x - a.x, b.z - a.z) > 0.8 && Math.abs(Math.hypot(b.vx, b.vz) - 1.8) < 0.1, 'W anda a 1,8 m/s pelo mesmo caminho de sempre');
      await c.close();
    }

    /* =============== 4. celular no navegador: instalação obrigatória =============== */
    if (roda('instalacao')) {
      titulo('Celular no navegador: instalação obrigatória');
      for (const [nome, perfil] of [['retrato', devices['Pixel 7']], ['paisagem', devices['Pixel 7 landscape']]]) {
        const { c, p } = await contexto(perfil, [AVATAR('jujuba')]);
        await p.goto(URL0); await espera(900);
        const r = await p.evaluate(() => ({ inst: document.getElementById('instalar').offsetParent !== null || getComputedStyle(document.getElementById('instalar')).display === 'grid', entrar: document.getElementById('btn-entrar').getBoundingClientRect().height, botao: !document.getElementById('inst-btn').hidden, passos: document.getElementById('inst-passos').children.length, ativo: Orvalho.jogo.ativo() }));
        ok(r.inst && !r.entrar && !r.ativo, `${nome}: tela de instalação no lugar da tela inicial; não há como entrar no jogo`);
        ok(!r.botao && r.passos >= 2, `${nome}: sem o evento do navegador, nenhum botão "Instalar" (não funcionaria); instruções do menu do Chrome`);
        await p.evaluate(() => { window.__prompt = 0; const e = new Event('beforeinstallprompt', { cancelable: true }); e.prompt = () => { window.__prompt++; return Promise.resolve(); }; e.userChoice = Promise.resolve({ outcome: 'accepted', platform: 'web' }); window.dispatchEvent(e); });
        ok(await p.isVisible('#inst-btn'), `${nome}: com beforeinstallprompt aparece "Instalar Orvalho"`);
        const tela = await dentroDaTela(p, '#instalar .btn, #instalar h1');
        ok(tela.every(t => t.dentro || nome === 'retrato') && tela.every(t => t.w > 0), `${nome}: botão e título visíveis` + (nome === 'paisagem' ? ' sem rolar' : ''));
        await p.screenshot({ path: path.join(SAIDA, `instalacao-${nome}.png`) });
        await p.tap('#inst-btn'); await espera(300);
        const d = await p.evaluate(() => ({ prompt: window.__prompt, btn: !document.getElementById('inst-btn').hidden, estado: document.getElementById('inst-estado').textContent }));
        ok(d.prompt === 1 && !d.btn && /Instalando/.test(d.estado), `${nome}: o toque chama o prompt nativo uma vez; o botão some e explica como abrir depois`);
        await p.evaluate(() => window.dispatchEvent(new Event('appinstalled'))); await espera(100);
        ok(/abra pelo ícone/i.test(await p.textContent('#inst-estado')), `${nome}: depois de instalado, orienta abrir pelo ícone`);
        if (nome === 'paisagem') {
          const reg = await p.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(); return r && r.scope; });
          ok(reg && reg.endsWith('/Orvalho/'), 'service worker registrado já no navegador do celular, com escopo /Orvalho/: ' + reg);
          await p.evaluate(() => localStorage.setItem('orvalho-instalado', '1')); await p.reload(); await espera(600);
          ok(await p.evaluate(() => Orvalho.plataforma.exigeInstalacao && !Orvalho.jogo.ativo()), 'um registro no localStorage não libera o jogo (vale o modo real de execução)');
        }
        await c.close();
      }
      for (const [nome, perfil, esp] of [['iPhone (Safari)', devices['iPhone 13'], /Compartilhar[\s\S]*Adicionar à Tela de Início/], ['Instagram no Android', { ...devices['Pixel 7'], userAgent: UA_INSTAGRAM }, /Abrir no navegador/]]) {
        const { c, p } = await contexto(perfil);
        await p.goto(URL0); await espera(500);
        const t = await p.textContent('#instalar');
        ok(esp.test(t) && !(await p.isVisible('#inst-btn')), `${nome}: instruções próprias, sem botão de instalação`);
        if (nome.startsWith('Instagram')) ok(/intent:\/\/.*package=com\.android\.chrome/.test(await p.getAttribute('#inst-chrome', 'href') || ''), 'Instagram no Android: "Abrir no Chrome" leva ao Chrome (intent)');
        await c.close();
      }
    }

    /* =============== 5. app instalado: jogo por toque, nos três corpos =============== */
    if (roda('jogo')) for (const corpo of (process.env.CORPOS || 'jujuba,gota,esguio').split(',')) {
      titulo(`App instalado (standalone simulado) · Pixel 7 deitado · corpo ${corpo}`);
      const { c, p } = await contexto(devices['Pixel 7 landscape'], [INSTALADO, AVATAR(corpo), ESPIA_TELA_CHEIA]);
      const cdp = await c.newCDPSession(p), D = dedos(cdp);
      await p.goto(URL0); await espera(700);
      ok(await p.isVisible('#btn-entrar') && !(await p.isVisible('#instalar')), 'aberto como app: tela inicial normal, sem exigir instalação');
      const home = await textoVisivel(p);
      ok(!TECLADO.test(home.texto) && home.kbd === 0, 'tela inicial sem instruções de teclado ou mouse' + (TECLADO.test(home.texto) ? ': ' + home.texto.match(TECLADO)[0] : ''));
      if (corpo === 'jujuba') await p.screenshot({ path: path.join(SAIDA, 'inicio-app.png') });
      await D.tocar(...Object.values(await centro(p, '#btn-entrar')).slice(0, 2));
      await p.waitForFunction(() => Orvalho.jogo.ativo()); await espera(1600);
      const tc = await p.evaluate(() => window.__telaCheia);
      ok(tc.length >= 1 && tc[0].navigationUI === 'hide', 'app instalado: o primeiro toque pede tela cheia sem a barra de status e a de navegação');
      await p.evaluate(() => Orvalho.jogo.irPara('terceiro-andar')).catch(() => {}); await espera(300);
      const g0 = await p.evaluate(() => ({ raio: Orvalho.jogo._debug().raio, corpo: localStorage.getItem('orvalho-avatar-corpo'), dpr: Orvalho.jogo.resolucao(), livre: !Orvalho.toque.estado().bloqueado }));
      ok(g0.corpo === corpo && g0.livre, `jogo aberto com o corpo ${corpo} (raio ${g0.raio}) e controles de toque ativos`);
      ok(g0.dpr <= 1.5, 'resolução inicial do celular limitada a 1,5 pixel por ponto (tela de 2,625): ' + g0.dpr);
      const hud = await textoVisivel(p);
      ok(!TECLADO.test(hud.texto) && hud.kbd === 0 && !TECLADO.test(hud.rotulos) && !/\(P\)|\(E\)|\(Esc\)/.test(hud.rotulos), 'durante o jogo: nada de WASD, Shift, Espaço, E, Esc, mouse ou clique (textos e rótulos acessíveis)' + (TECLADO.test(hud.texto + hud.rotulos) ? ': ' + (hud.texto + hud.rotulos).match(TECLADO)[0] : ''));
      ok(/joystick/.test(hud.texto) && /arraste o dedo/.test(hud.texto), 'dicas de toque: joystick, arrastar o dedo, botões');
      const base = await centro(p, '#toque-base'), R = base.w / 2;
      const alvo = await centro(p, '#toque-camera');

      /* área aberta para medir velocidades: o meio do corredor do 3º andar */
      async function areaLivre(){ await p.evaluate(() => { const d = Orvalho.jogo._debug(), e = d.amb.def.entrada; d.st.x = e.x; d.st.z = e.z; d.st.y = 0; d.st.vx = d.st.vz = 0; }); }
      async function medirJoy(dx, dy, ms = 900){
        await areaLivre(); await espera(150);
        const a = await estado(p);
        await D.por(1, base.x, base.y); await D.mover(1, base.x + dx, base.y + dy, 4); await espera(ms);
        const b = await estado(p); await D.tirar(1); await espera(50);
        const fx = -Math.sin(a.yaw), fz = -Math.cos(a.yaw), v = Math.hypot(b.vx, b.vz);
        return { v, cos: v > 0.05 ? (b.vx * fx + b.vz * fz) / v : 0, rx: v > 0.05 ? (b.vx * -fz + b.vz * fx) / v : 0, des: Math.hypot(b.x - a.x, b.z - a.z), toque: b.toque };
      }
      /* põe o boneco onde há mais espaço à frente da câmera (para medir sem bater em nada) */
      await p.evaluate(() => { const d = Orvalho.jogo._debug(), e = d.amb.def.entrada; let best = 0, by = 0; for (let k = 0; k < 24; k++) { const a = k / 24 * Math.PI * 2, r = d.amb.colisao.raio(e.x, e.z, -Math.sin(a), -Math.cos(a), 0); if (r > best) { best = r; by = a; } } d.cam.yaw = by; });
      let m = await medirJoy(0, -R * 1.2);
      ok(Math.abs(m.v - 1.8) < 0.08 && m.cos > 0.97, `joystick todo para cima: anda para a frente da câmera a ${m.v.toFixed(2)} m/s (andar = 1,8)`);
      m = await medirJoy(0, -R * 0.57);
      ok(m.v > 0.75 && m.v < 1.05, `meia inclinação: ${m.v.toFixed(2)} m/s (proporcional, ~0,9)`);
      m = await medirJoy(0, -R * 0.1, 600);
      ok(m.v < 0.02 && m.des < 0.02, `dentro da zona morta (10% do raio): parado (${m.v.toFixed(3)} m/s)`);
      m = await medirJoy(R * 0.85, -R * 0.85);
      ok(m.v <= 1.85 && m.v > 1.7 && m.rx > 0.6 && m.cos > 0.6, `diagonal até a borda: ${m.v.toFixed(2)} m/s, sem ganho de velocidade (cos ${m.cos.toFixed(2)}, lado ${m.rx.toFixed(2)})`);
      m = await medirJoy(-R * 1.2, 0, 700);
      ok(m.rx < -0.95, 'joystick para a esquerda: anda para a esquerda da câmera');
      ok(m.toque.x !== 0 || m.toque.z !== 0, 'o joystick passa pela entrada do jogo (O.jogo.mover → passo, física e colisão)');

      /* correr: botão liga com o joystick seguro; soltar o joystick desliga */
      await areaLivre(); await espera(100);
      await D.por(1, base.x, base.y); await D.mover(1, base.x, base.y - R * 1.2, 3);
      const run = await centro(p, '#toque-correr');
      await D.por(2, run.x, run.y); await espera(60); await D.tirar(2); await espera(900);
      let e = await estado(p);
      ok(Math.abs(Math.hypot(e.vx, e.vz) - 3.0) < 0.1 && Math.hypot(e.vx, e.vz) <= 3.05, `correr com o joystick todo inclinado: ${Math.hypot(e.vx, e.vz).toFixed(2)} m/s (correr = 3,0; nunca acima)`);
      /* câmera ao mesmo tempo que anda e corre (multitoque) */
      const y0 = e.yaw, p0 = { x: e.x, z: e.z };
      await D.por(3, alvo.x + 120, alvo.y); await D.mover(3, alvo.x + 280, alvo.y, 8); await espera(200);
      e = await estado(p);
      ok(Math.abs(e.yaw - y0) > 0.5 && Math.hypot(e.x - p0.x, e.z - p0.z) > 0.3 && (await p.evaluate(() => Orvalho.toque.estado().correr)), `andar, correr e girar a câmera juntos: yaw ${(e.yaw - y0).toFixed(2)} rad, ${Math.hypot(e.x - p0.x, e.z - p0.z).toFixed(2)} m`);
      await D.tirar(3); await D.tirar(1); await espera(700);
      e = await estado(p);
      ok(!(await p.evaluate(() => Orvalho.toque.estado().correr)) && Math.hypot(e.vx, e.vz) < 0.05 && !e.toque.x && !e.toque.z, 'soltar os dedos: corrida desliga e o boneco para (nada fica acionado)');

      /* câmera: limites verticais e sensibilidade */
      await D.por(3, alvo.x, alvo.y); await D.mover(3, alvo.x - 200, alvo.y, 6); await D.tirar(3);
      const e2 = await estado(p);
      ok(Math.abs((e2.yaw - e.yaw) - 200 * 0.0055 * 1.15) < 0.05, `arrastar 200 px gira ${(e2.yaw - e.yaw).toFixed(2)} rad (sensibilidade do mouse × 1,15)`);
      const lim = await p.evaluate(() => Orvalho.jogo._debug().amb.def.camera || {});
      await D.por(3, alvo.x, 30); await D.mover(3, alvo.x, 340, 10); await D.tirar(3);
      const pMax = (await estado(p)).pitch;
      await D.por(3, alvo.x, 340); await D.mover(3, alvo.x, 30, 10); await D.mover(3, alvo.x, 340 - 900, 1); await D.tirar(3);
      const pMin = (await estado(p)).pitch;
      ok(Math.abs(pMax - 1.2) < 1e-6 && Math.abs(pMin - (lim.pitchMin != null ? lim.pitchMin : -0.1)) < 1e-6, `inclinação vertical presa aos limites da câmera do ambiente (${pMin.toFixed(2)} a ${pMax.toFixed(2)})`);
      /* pinça */
      const d0 = (await estado(p)).dist;
      await D.por(4, alvo.x - 40, alvo.y); await D.por(5, alvo.x + 40, alvo.y);
      await D.mover(5, alvo.x + 200, alvo.y, 6); await D.tirar(5); await D.tirar(4);
      const d1 = (await estado(p)).dist;
      await D.por(4, alvo.x + 20, alvo.y); await D.por(5, alvo.x + 360, alvo.y);   // os dois dedos à direita, fora da área do joystick
      for (let i = 0; i < 3; i++) { await D.mover(5, alvo.x + 70, alvo.y, 4); await D.tirar(5); await D.por(5, alvo.x + 360, alvo.y); }
      await D.tirar(5); await D.tirar(4);
      const d2 = (await estado(p)).dist;
      ok(d1 < d0 && d2 > d1 && d1 >= 1.6 - 1e-6 && d2 <= 4.4 + 1e-6, `pinça aproxima (${d0.toFixed(2)} → ${d1.toFixed(2)} m) e afasta (→ ${d2.toFixed(2)} m), dentro de 1,6–4,4 m`);

      /* interrupções: cancelar, perder o foco, sair do app */
      for (const [nome, acao] of [
        ['touchcancel do sistema', () => D.cancelar()],
        ['perda de foco da janela', () => p.evaluate(() => window.dispatchEvent(new Event('blur')))],
        ['troca de aplicativo (página oculta)', () => p.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); })]
      ]) {
        await areaLivre(); await D.por(1, base.x, base.y); await D.mover(1, base.x, base.y - R, 3);
        const run2 = await centro(p, '#toque-correr'); await D.por(2, run2.x, run2.y); await D.tirar(2);
        await D.por(3, alvo.x, alvo.y); await espera(300);
        await acao(); await espera(80);
        if (nome.startsWith('troca')) { await p.evaluate(() => { delete document.hidden; document.dispatchEvent(new Event('visibilitychange')); }); await espera(150); }
        const s = await p.evaluate(() => ({ t: Orvalho.toque.estado(), j: Object.assign({}, Orvalho.jogo._debug().toque) }));
        ok(!s.t.mover && !s.t.correr && s.t.dedosCamera === 0 && !s.j.x && !s.j.z && !s.j.correr, `${nome}: joystick, corrida e câmera soltos`);
        await D.cancelar(); await espera(100);
      }

      /* colisão: empurrar contra uma parede não atravessa */
      await areaLivre(); await espera(100);
      const col = await p.evaluate(() => { const d = Orvalho.jogo._debug(), st = d.st; let best = 99, by = 0; for (let k = 0; k < 36; k++) { const a = k / 36 * Math.PI * 2, r = d.amb.colisao.raio(st.x, st.z, -Math.sin(a), -Math.cos(a), st.y); if (r < best && r > 1) { best = r; by = a; } } d.cam.yaw = by; return { dist: best, yaw: by, x: st.x, z: st.z }; });
      await D.por(1, base.x, base.y); await D.mover(1, base.x, base.y - R * 1.2, 3); await espera(Math.min(5000, (col.dist / 1.8) * 1000 + 1800));
      e = await estado(p); await D.tirar(1); await espera(300);
      const fx = -Math.sin(col.yaw), fz = -Math.cos(col.yaw), avanco = (e.x - col.x) * fx + (e.z - col.z) * fz;
      const folga = await p.evaluate(() => { const d = Orvalho.jogo._debug(); return d.amb.colisao.folga(d.st, d.st.y); });
      ok(avanco < col.dist && avanco > col.dist - 1.0 && folga >= g0.raio - 0.03, `joystick contra o obstáculo a ${col.dist.toFixed(2)} m: para encostado (${avanco.toFixed(2)} m, folga ${folga.toFixed(2)} ≥ raio)`);

      /* pulo */
      const jb = await centro(p, '#toque-pular');
      await D.tocar(jb.x, jb.y);
      let jy = 0; for (let i = 0; i < 20; i++) { jy = Math.max(jy, (await estado(p)).jy); await espera(25); }
      ok(jy > 0.25, `botão de pulo: o mesmo pulo do Espaço (subiu ${jy.toFixed(2)} m)`);

      /* interação: equipamento do Lab (3º andar) */
      const it = await p.evaluate(() => { const d = Orvalho.jogo._debug(); const i = d.amb.interativos.find(i => !i.npc && !i.assento && !i.acao && i.conteudo && (i.piso == null || i.piso === 0) && i.y < 3); return i && { x: i.x, z: i.z, y: i.y, raio: i.raio, rotulo: i.rotulo || 'Interagir', alvo: i.alvo }; });
      const aproximar = async (i) => {
        await p.evaluate(i => { const d = Orvalho.jogo._debug(); let melhor = null; for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2, r = Math.min(i.raio * 0.7, 0.9); const q = { x: i.x + Math.sin(a) * r, z: i.z + Math.cos(a) * r }; const q2 = { x: q.x, z: q.z }; d.amb.colisao.resolver(q2, d.raio, 0); const dd = Math.hypot(q2.x - i.x, q2.z - i.z); if (dd < i.raio * 0.95 && (!melhor || Math.hypot(q2.x - q.x, q2.z - q.z) < melhor.desl)) melhor = { x: q2.x, z: q2.z, desl: Math.hypot(q2.x - q.x, q2.z - q.z) }; } if (!melhor) return; const st = d.st, ax = i.alvo ? i.alvo[0] : i.x, az = i.alvo ? i.alvo[2] : i.z; st.x = melhor.x; st.z = melhor.z; st.vx = st.vz = 0; st.rumo = Math.atan2(ax - st.x, az - st.z); d.cam.yaw = st.rumo + Math.PI; }, i);
        await espera(500);
      };
      await aproximar(it);
      let bi = await p.evaluate(() => { const b = document.getElementById('toque-interagir'); return { vis: !b.hidden, txt: b.textContent.trim() }; });
      ok(bi.vis && bi.txt === it.rotulo, `perto e de frente para um equipamento, o botão de interação mostra "${bi.txt}"`);
      if (corpo === 'jujuba') await p.screenshot({ path: path.join(SAIDA, 'jogo-interacao.png') });
      const ib = await centro(p, '#toque-interagir');
      await D.por(1, base.x, base.y); await D.mover(1, base.x, base.y - R * 0.3, 2);   // segurando o joystick ao tocar em interagir
      await D.por(2, ib.x, ib.y); await D.tirar(2); await espera(400);
      let pn = await p.evaluate(() => ({ aberto: Orvalho.jogo.painelAberto(), bloq: Orvalho.toque.estado().bloqueado, vis: getComputedStyle(document.getElementById('toque')).visibility, mover: Orvalho.toque.estado().mover }));
      ok(pn.aberto && pn.bloq && pn.vis === 'hidden' && !pn.mover, 'tocar em interagir (com outro dedo no joystick) abre o painel; os controles somem e soltam');
      await D.tirar(1);
      if (corpo === 'jujuba') await p.screenshot({ path: path.join(SAIDA, 'jogo-painel.png') });
      const pxs = await dentroDaTela(p, '#painel-x'); ok(pxs.length && pxs[0].dentro && pxs[0].livre, 'botão de fechar do painel dentro da tela e livre');
      const xc = await centro(p, '#painel-x'); await D.tocar(xc.x, xc.y); await espera(300);
      ok(!(await p.evaluate(() => Orvalho.jogo.painelAberto())) && !(await p.evaluate(() => Orvalho.toque.estado().bloqueado)), 'fechar o painel devolve os controles');

      /* portas: andar com o joystick até uma porta automática do 3º andar */
      const porta = await p.evaluate(() => { const d = Orvalho.jogo._debug(), ps = d.amb.portas().filter(q => !q.trancada && Math.abs(q.y || 0) < 0.5); return ps.map(q => q.id); });
      let portaOk = null;
      for (const id of porta.slice(0, 6)) {
        const r = await p.evaluate(id => { const d = Orvalho.jogo._debug(), q = d.amb.portas().find(q => q.id === id); for (const [ux, uz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const o = { x: q.x + ux * 1.6, z: q.z + uz * 1.6 }, o2 = { x: o.x, z: o.z }; d.amb.colisao.resolver(o2, d.raio, 0); if (Math.hypot(o2.x - o.x, o2.z - o.z) > 0.02) continue; if (d.amb.alturaPiso && d.amb.alturaPiso(o.x, o.z, 0) == null) continue; return { id, ox: o.x, oz: o.z, ux, uz, cx: q.x, cz: q.z }; } return null; }, id);
        if (!r) continue;
        await p.evaluate(r => { const d = Orvalho.jogo._debug(), st = d.st; st.x = r.ox; st.z = r.oz; st.y = 0; st.vx = st.vz = 0; d.cam.yaw = Math.atan2(r.ux, r.uz); }, r);   // frente da câmera = (-ux, -uz): para a porta
        await espera(300);
        await D.por(1, base.x, base.y); await D.mover(1, base.x, base.y - R * 1.2, 3);
        let ab = 0; for (let i = 0; i < 16; i++) { await espera(200); ab = Math.max(ab, await p.evaluate(id => Orvalho.jogo._debug().amb.portas().find(q => q.id === id).aberta, r.id)); }
        await D.tirar(1); await espera(200);
        const s = await estado(p), lado = (s.x - r.cx) * r.ux + (s.z - r.cz) * r.uz;
        if (ab > 0.5 && lado < -0.3) { portaOk = { id: r.id, ab, lado }; break; }
      }
      ok(!!portaOk, portaOk ? `porta ${portaOk.id}: abre com a aproximação pelo joystick e o boneco passa (${portaOk.lado.toFixed(2)} m do outro lado)` : 'nenhuma porta atravessada com o joystick');

      /* Hall: NPC, maquete, assento e elevador */
      await p.evaluate(() => Orvalho.jogo.irPara('hall-inovale')); await p.waitForFunction(() => Orvalho.jogo.ambienteAtual() === 'hall-inovale' && document.getElementById('veu').hidden, null, { timeout: 15000 }); await espera(500);
      const itens = await p.evaluate(() => Orvalho.jogo._debug().amb.interativos.map(i => ({ id: i.id, x: i.x, y: i.y, z: i.z, raio: i.raio, rotulo: i.rotulo || 'Interagir', alvo: i.alvo, npc: !!i.npc, assento: !!i.assento, elevador: !!(i.acao && i.acao.elevador), piso: i.piso })));
      const terreo = i => (i.piso != null ? i.piso : (i.y > 3 ? 4.2 : 0)) === 0;
      for (const [nome, i] of [['NPC', itens.find(i => i.npc && terreo(i))], ['maquete', itens.find(i => i.id === 'expositores')]]) {
        await p.evaluate(() => { Orvalho.jogo._debug().st.y = 0; });
        await aproximar(i);
        bi = await p.evaluate(() => { const b = document.getElementById('toque-interagir'); return { vis: !b.hidden, txt: b.textContent.trim() }; });
        const c2 = await centro(p, '#toque-interagir');
        if (bi.vis) { await D.tocar(c2.x, c2.y); await espera(400); }
        const r = await p.evaluate(() => ({ aberto: Orvalho.jogo.painelAberto(), conversa: document.getElementById('painel').classList.contains('conversa'), t: document.getElementById('painel-t').textContent }));
        ok(bi.vis && bi.txt === i.rotulo && r.aberto && (nome !== 'NPC' || r.conversa), `${nome}: botão "${bi.txt}" e o mesmo painel do E${nome === 'NPC' ? ' (conversa)' : ''}: ${r.t}` + (bi.vis && r.aberto ? '' : ' ' + JSON.stringify({ bi, r, rot: i.rotulo, st: await estado(p) })));
        if (nome === 'NPC' && corpo === 'jujuba') await p.screenshot({ path: path.join(SAIDA, 'jogo-conversa.png') });
        if (r.aberto) { const x = await centro(p, '#painel-x'); await D.tocar(x.x, x.y); await espera(300); }
      }
      const as = itens.find(i => i.assento && terreo(i));
      await aproximar(as);
      let ic2 = await centro(p, '#toque-interagir'); await D.tocar(ic2.x, ic2.y); await espera(400);
      bi = await p.evaluate(() => ({ s: Orvalho.jogo.sentado(), txt: document.getElementById('toque-interagir').textContent.trim() }));
      ok(bi.s && bi.txt === 'Levantar', 'assento: o botão senta, e passa a mostrar "Levantar"');
      ic2 = await centro(p, '#toque-interagir'); await D.tocar(ic2.x, ic2.y); await espera(300);
      ok(!(await p.evaluate(() => Orvalho.jogo.sentado())), 'tocar em "Levantar" levanta');
      await aproximar(as); ic2 = await centro(p, '#toque-interagir'); await D.tocar(ic2.x, ic2.y); await espera(300);
      await D.por(1, base.x, base.y); await D.mover(1, base.x, base.y - R, 3); await espera(200); await D.tirar(1);
      ok(!(await p.evaluate(() => Orvalho.jogo.sentado())), 'sentado, inclinar o joystick também levanta (como as teclas de andar)');
      const el = itens.find(i => i.elevador && terreo(i));
      if (el) {
        await p.evaluate(() => { Orvalho.jogo._debug().st.y = 0; });
        await aproximar(el);
        ic2 = await centro(p, '#toque-interagir');
        const tem = await p.evaluate(() => !document.getElementById('toque-interagir').hidden);
        if (tem) { await D.tocar(ic2.x, ic2.y); await espera(400); }
        const acao = await centro(p, '#painel-c .btn');
        if (acao) { await D.tocar(acao.x, acao.y); await espera(900); }
        const r = await p.evaluate(() => ({ ui: Orvalho.elevador.aberto(), bloq: Orvalho.toque.estado().bloqueado }));
        if (!(tem && r.ui)) console.log('    diag elevador', JSON.stringify({ tem, acao, r, el, st: await estado(p) }));
        ok(tem && r.ui && r.bloq, 'elevador: botão de interação → painel → "usar o elevador"; controles ocultos com o painel do elevador aberto');
        const be = await dentroDaTela(p, '.elevador-andares button, .elevador-fechar');
        ok(be.length === 5 && be.every(b => b.dentro && b.livre && b.h >= 40), `botões do elevador dentro da tela, livres e com altura para o dedo (${be.map(b => Math.round(b.h)).join(', ')} px)`);
        if (corpo === 'jujuba') await p.screenshot({ path: path.join(SAIDA, 'jogo-elevador.png') });
        const b3 = await centro(p, '.elevador-andares button[data-piso="3"]'); await D.tocar(b3.x, b3.y);
        await p.waitForFunction(() => Orvalho.jogo.ambienteAtual() === 'terceiro-andar' && !Orvalho.elevador.aberto(), null, { timeout: 20000 }).catch(() => {});
        await espera(800);
        ok(await p.evaluate(() => Orvalho.jogo.ambienteAtual() === 'terceiro-andar' && !Orvalho.toque.estado().bloqueado), 'viagem ao 3º andar pelo toque; controles voltam na chegada');
        /* 2º andar (07/12/2026): ida pelo toque, joystick na recepção, interação com a SANCON pelo botão, porta trancada e volta */
        await p.evaluate(() => { const d = Orvalho.jogo._debug(), pa = d.amb.def.elevador.paradas[0].chegada; Object.assign(d.st, { x: pa.x, y: 0, z: pa.z, vx: 0, vz: 0, rumo: Math.PI }); Orvalho.jogo.usarElevador(); });
        await p.waitForSelector('.elevador-ui:not([hidden])'); await espera(400);
        const b2 = await centro(p, '.elevador-andares button[data-piso="2"]'), b2ok = await p.evaluate(() => !document.querySelector('.elevador-andares button[data-piso="2"]').disabled);
        await D.tocar(b2.x, b2.y);
        await p.waitForFunction(() => Orvalho.jogo.ambienteAtual() === 'segundo-andar' && !Orvalho.elevador.aberto(), null, { timeout: 20000 }).catch(() => {});
        await espera(900);
        const s2 = await estado(p);
        ok(b2ok && s2.amb === 'segundo-andar' && !(await p.evaluate(() => Orvalho.toque.estado().bloqueado)) && Math.hypot(s2.x - 4.45, s2.z - 3.25) < 0.3, `2º andar: botão liberado, viagem pelo toque e chegada diante do elevador (${s2.x.toFixed(2)}, ${s2.z.toFixed(2)})`);
        if (corpo === 'jujuba') await p.screenshot({ path: path.join(SAIDA, 'jogo-segundo-andar.png') });
        await p.evaluate(() => { const d = Orvalho.jogo._debug(); d.cam.yaw = Math.PI / 4; });   // frente da câmera (−sen, −cos) = (−0,7; −0,7): para a recepção
        await espera(300); await D.por(1, base.x, base.y); await D.mover(1, base.x, base.y - R * 1.2, 3); await espera(1300); await D.tirar(1); await espera(300);
        const s3 = await estado(p), pub = await p.evaluate(s => Orvalho.jogo._debug().amb.limites.dentroDaSala(s.x, s.z), s3);
        ok(Math.hypot(s3.x - s2.x, s3.z - s2.z) > 0.8 && pub, `2º andar: o joystick anda pela recepção (${Math.hypot(s3.x - s2.x, s3.z - s2.z).toFixed(2)} m) e o boneco segue na área pública`);
        await p.evaluate(() => { const d = Orvalho.jogo._debug(), st = d.st; Object.assign(st, { x: 4.2, z: 2.45, y: 0, vx: 0, vz: 0 }); st.rumo = Math.atan2(5.1 - st.x, 2.25 - st.z); d.cam.yaw = st.rumo + Math.PI; });
        await espera(500);
        const bs = await p.evaluate(() => { const b = document.getElementById('toque-interagir'); return { vis: !b.hidden, txt: b.textContent.trim() }; });
        if (bs.vis) { const c3 = await centro(p, '#toque-interagir'); await D.tocar(c3.x, c3.y); await espera(400); }
        const ps = await p.evaluate(() => ({ aberto: Orvalho.jogo.painelAberto(), t: document.getElementById('painel-t').textContent }));
        ok(bs.vis && bs.txt === 'SANCON' && ps.aberto && ps.t === 'SANCON', `2º andar: botão "${bs.txt}" abre o painel "${ps.t}"`);
        if (ps.aberto) { const x = await centro(p, '#painel-x'); await D.tocar(x.x, x.y); await espera(300); }
        /* joystick contra a porta de vidro trancada da SANCON: não passa */
        await p.evaluate(() => { const d = Orvalho.jogo._debug(), st = d.st; Object.assign(st, { x: 4.35, z: 2.25, y: 0, vx: 0, vz: 0 }); d.cam.yaw = -Math.PI / 2; });
        await espera(300); await D.por(1, base.x, base.y); await D.mover(1, base.x, base.y - R * 1.2, 3); await espera(1400); await D.tirar(1); await espera(300);
        const s4 = await estado(p);
        ok(s4.x <= 5.15 - 0.2 && s4.amb === 'segundo-andar', `2º andar: a porta trancada da SANCON segura o boneco (x = ${s4.x.toFixed(2)}, vidro em 5,15)`);
        await p.evaluate(() => { const d = Orvalho.jogo._debug(), pa = d.amb.def.elevador.paradas[0].chegada; Object.assign(d.st, { x: pa.x, y: 0, z: pa.z, vx: 0, vz: 0 }); Orvalho.jogo.usarElevador(); });
        await p.waitForSelector('.elevador-ui:not([hidden])'); await espera(400);
        const b3b = await centro(p, '.elevador-andares button[data-piso="3"]'); await D.tocar(b3b.x, b3b.y);
        await p.waitForFunction(() => Orvalho.jogo.ambienteAtual() === 'terceiro-andar' && !Orvalho.elevador.aberto(), null, { timeout: 20000 }).catch(() => {});
        await espera(800);
        ok(await p.evaluate(() => Orvalho.jogo.ambienteAtual() === 'terceiro-andar' && !Orvalho.toque.estado().bloqueado), 'do 2º andar de volta ao 3º pelo toque');
      } else ok(false, 'interativo do elevador não encontrado no Hall');

      /* girar o aparelho no meio do jogo */
      const antes = await estado(p), f0 = await p.evaluate(() => Orvalho.jogo._debug().info.render.frame);
      await p.setViewportSize({ width: 360, height: 780 }); await espera(700);
      const ret = await p.evaluate(() => ({ girar: !document.getElementById('girar-aparelho').hidden, bloq: Orvalho.toque.estado().bloqueado, ativo: Orvalho.jogo.ativo() }));
      if (corpo === 'jujuba') await p.screenshot({ path: path.join(SAIDA, 'jogo-retrato.png') });
      await p.setViewportSize(devices['Pixel 7 landscape'].viewport); await espera(700);
      const dep = await estado(p), f1 = await p.evaluate(() => Orvalho.jogo._debug().info.render.frame);
      const vol = await p.evaluate(() => ({ girar: !document.getElementById('girar-aparelho').hidden, bloq: Orvalho.toque.estado().bloqueado, cw: document.getElementById('jogo-canvas').width, iw: innerWidth }));
      ok(ret.girar && ret.bloq && ret.ativo, 'na vertical: aviso para girar o aparelho, controles soltos, jogo continua aberto');
      ok(!vol.girar && !vol.bloq && Math.hypot(dep.x - antes.x, dep.z - antes.z) < 0.01 && dep.amb === antes.amb && f1 > f0, `de volta à horizontal: mesmo lugar (${dep.x.toFixed(2)}, ${dep.z.toFixed(2)}), mesmo ambiente, sem reiniciar e sem travar (${f1 - f0} quadros)`);

      /* provador no jogo (menus) e troca de corpo */
      const hp = await centro(p, '#hud-prov'); await D.tocar(hp.x, hp.y); await espera(700);
      ok(await p.evaluate(() => Orvalho.provador.aberto() && Orvalho.toque.estado().bloqueado), 'botão do provador abre o menu e esconde os controles');
      const pb = await dentroDaTela(p, '#prov-save, #prov-cancel, #prov-close, .prov .cat:not(#cat-mouse), #prov-rand');
      ok(pb.length >= 7 && pb.every(b => b.dentro && b.livre), 'provador no celular deitado: botões e categorias dentro da tela, sem nada por cima' + (pb.some(b => !b.dentro || !b.livre) ? ': ' + JSON.stringify(pb.filter(b => !b.dentro || !b.livre)) : ''));
      const prov = await textoVisivel(p);
      ok(!TECLADO.test(prov.texto), 'provador sem instruções de teclado ou mouse' + (TECLADO.test(prov.texto) ? ': ' + prov.texto.match(TECLADO)[0] : ''));
      const cc = await centro(p, '#cat-corpo'); await D.tocar(cc.x, cc.y); await espera(300);
      const corpos = await dentroDaTela(p, '#prov-pane [data-v="jujuba"], #prov-pane [data-v="gota"], #prov-pane [data-v="esguio"]');
      ok(corpos.length === 3 && corpos.every(b => b.dentro && b.livre), 'os três corpos aparecem inteiros e tocáveis');
      if (corpo === 'jujuba') await p.screenshot({ path: path.join(SAIDA, 'provador.png') });
      /* aba Acessórios pelo toque: abre com todas as opções e a Tiara (a última adicionada) pode ser escolhida */
      const ca = await centro(p, '#cat-acess'); await D.tocar(ca.x, ca.y); await espera(300);
      const ac = await p.evaluate(() => ({ titulo: (document.querySelector('#prov-pane h2') || {}).textContent, n: document.querySelectorAll('#prov-pane .opt[data-v]').length, total: Object.keys(Orvalho.paleta.ACC).length }));
      ok(ac.titulo === 'Acessórios' && ac.n === ac.total, `aba Acessórios abre pelo toque com ${ac.n}/${ac.total} opções`);
      if (corpo === 'jujuba') await p.screenshot({ path: path.join(SAIDA, 'provador-acessorios.png') });
      await p.evaluate(() => document.querySelector('#prov-pane .opt[data-v="tiara"]').scrollIntoView({ block: 'center' })); await espera(150);
      const ti = await centro(p, '#prov-pane .opt[data-v="tiara"]'); await D.tocar(ti.x, ti.y); await espera(200);
      ok((await p.getAttribute('#prov-pane .opt[data-v="tiara"]', 'aria-checked')) === 'true', 'Tiara escolhida pelo toque');
      await D.tocar(cc.x, cc.y); await espera(300);
      const outro = corpo === 'gota' ? 'esguio' : 'gota', oc = await centro(p, `#prov-pane [data-v="${outro}"]`);
      await D.tocar(oc.x, oc.y); await espera(200);
      const sv = await centro(p, '#prov-save'); await D.tocar(sv.x, sv.y); await espera(700);
      const tr = await p.evaluate(() => ({ corpo: localStorage.getItem('orvalho-avatar-corpo'), raio: Orvalho.jogo._debug().raio, livre: !Orvalho.toque.estado().bloqueado }));
      ok(tr.corpo === outro && tr.raio !== g0.raio && tr.livre, `trocar para ${outro} pelo toque: novo raio ${tr.raio} e controles de volta`);
      /* devolve o corpo do cenário */
      await p.evaluate(c => localStorage.setItem('orvalho-avatar-corpo', c), corpo);
      await c.close();
    }

    /* =============== 6. cache, offline e atualização =============== */
    if (roda('cache')) {
      titulo('Service worker: cache, offline e atualização entre duas versões');
      const { c, p } = await contexto(devices['Pixel 7 landscape'], [INSTALADO, AVATAR('jujuba')]);
      await p.goto(URL0);
      await p.waitForFunction(async () => { const r = await navigator.serviceWorker.getRegistration(); return r && r.active; }, null, { timeout: 20000 });
      await p.reload(); await p.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 10000 });
      const info1 = await p.evaluate(async () => { const ks = await caches.keys(); const app = ks.filter(k => k.startsWith('orvalho-app-')); const n = app.length ? (await (await caches.open(app[0])).keys()).length : 0; return { ks, n }; });
      ok(info1.ks.includes('orvalho-app-v1-teste') && info1.n >= 40, `versão v1 instalada inteira no cache próprio (${info1.n} arquivos em ${info1.ks.filter(k => k.startsWith('orvalho-app-')).join(', ')})`);
      await p.tap('#btn-entrar'); await p.waitForFunction(() => Orvalho.jogo.ativo()); await espera(1500);
      await p.evaluate(() => { const d = Orvalho.jogo._debug(); d.st.x += 0.5; }); await espera(1800);
      await p.evaluate(() => Orvalho.app.voltarInicio()); await espera(300);
      const dados = await p.evaluate(() => ({ jogo: localStorage.getItem('orvalho-jogo'), cor: localStorage.getItem('orvalho-avatar-cor') }));
      /* offline */
      await c.setOffline(true);
      await p.reload(); await espera(800);
      const off = await p.evaluate(() => ({ ok: !!(window.Orvalho && Orvalho.jogo), tela: !document.getElementById('inicio').hidden }));
      await p.tap('#btn-continuar').catch(() => p.tap('#btn-entrar')); await p.waitForFunction(() => Orvalho.jogo.ativo(), null, { timeout: 15000 }).catch(() => {});
      await espera(1200);
      const offJogo = await p.evaluate(() => ({ ativo: Orvalho.jogo.ativo(), amb: Orvalho.jogo.ambienteAtual() }));
      ok(off.ok && off.tela && offJogo.ativo, `sem conexão: o app abre do cache e o jogo entra (${offJogo.amb})`);
      if (true) await p.screenshot({ path: path.join(SAIDA, 'offline-jogo.png') });
      await p.evaluate(() => Orvalho.app.voltarInicio());
      await c.setOffline(false);
      /* versão 2 publicada */
      const v1 = SITE; SITE = montarSite('v2-teste', 'marcador da versão 2');
      await p.evaluate(() => { window.__mesmaPagina = 1; });
      await p.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(); await r.update(); });
      await p.waitForSelector('#atualizacao:not([hidden])', { timeout: 20000 }).catch(() => {});
      const av = await p.evaluate(async () => ({ aviso: !document.getElementById('atualizacao').hidden, mesma: window.__mesmaPagina === 1, js: (await (await fetch('src/orvalho.js')).text()).includes('versão 2'), ks: await caches.keys() }));
      ok(av.aviso && av.mesma, 'versão nova detectada: aviso "Nova versão disponível", sem recarregar a sessão por conta própria');
      ok(!av.js && av.ks.includes('orvalho-app-v1-teste') && av.ks.includes('orvalho-app-v2-teste'), 'enquanto a pessoa não decide, a página continua inteira na v1 (sem mistura); a v2 já está completa no cache dela');
      await p.screenshot({ path: path.join(SAIDA, 'atualizacao.png') });
      await Promise.all([p.waitForEvent('load', { timeout: 15000 }), p.tap('#atualizacao-sim')]).catch(() => {});
      await espera(1500);
      const v2 = await p.evaluate(async () => ({ js: (await (await fetch('src/orvalho.js')).text()).includes('versão 2'), ks: await caches.keys(), jogo: localStorage.getItem('orvalho-jogo'), cor: localStorage.getItem('orvalho-avatar-cor'), nova: window.__mesmaPagina !== 1 }));
      ok(v2.nova && v2.js && !v2.ks.includes('orvalho-app-v1-teste') && v2.ks.includes('orvalho-app-v2-teste'), '"Atualizar" troca para a v2 e apaga o cache da v1');
      ok(v2.jogo === dados.jogo && v2.cor === dados.cor && !!dados.jogo, 'avatar e posição salva preservados na atualização (sem desinstalar)');
      fs.rmSync(v1, { recursive: true, force: true });
      await c.close();
    }

    /* =============== 7. desempenho (medido em emulação, informativo) =============== */
    if (roda('desempenho')) {
      titulo('Desempenho (emulação: GPU do computador, CPU desacelerada 4×; não é um Android real)');
      const { c, p } = await contexto(devices['Pixel 7 landscape'], [INSTALADO, AVATAR('jujuba')]);
      const cdp = await c.newCDPSession(p);
      await p.goto(URL0); await p.tap('#btn-entrar'); await p.waitForFunction(() => Orvalho.jogo.ativo()); await espera(1500);
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
      for (const amb of ['terceiro-andar', 'hall-inovale']) {
        await p.evaluate(a => Orvalho.jogo.irPara(a), amb); await p.waitForFunction(a => Orvalho.jogo.ambienteAtual() === a && document.getElementById('veu').hidden, amb, { timeout: 20000 }); await espera(1500);
        const r = await p.evaluate(() => new Promise(res => { const d = Orvalho.jogo._debug(), f0 = d.info.render.frame, t0 = performance.now(); setTimeout(() => { const f = d.info.render.frame - f0, s = (performance.now() - t0) / 1000; res({ fps: f / s, calls: d.info.render.calls, tri: d.info.render.triangles, geo: d.info.memory.geometries, tex: d.info.memory.textures, dpr: Orvalho.jogo.resolucao(), px: d.renderer.domElement.width + '×' + d.renderer.domElement.height }); }, 3000); }));
        nota(`${amb}: ${r.fps.toFixed(0)} quadros/s · ${r.calls} chamadas de desenho · ${(r.tri / 1000).toFixed(0)} mil triângulos · ${r.geo} geometrias, ${r.tex} texturas · ${r.px} px (dpr ${r.dpr})`);
      }
      /* carga pesada (CPU 20× mais lenta): o ajuste adaptativo tem de baixar a resolução, sem tirar nada da cena */
      /* "a cena continua igual": conta os objetos visíveis da cena (malhas, sprites, linhas) e a memória do renderizador, e
         não as chamadas de desenho. As chamadas dependem do que cai dentro do quadro, e no Hall as bolhas sobem de posições
         sorteadas (Math.random) e entram e saem dele: variam de 505 a 508 entre execuções, mesmo sem carga (07/12/2026) */
      const cena = () => p.evaluate(() => { const d = Orvalho.jogo._debug(); let obj = 0;
        const visto = o => { if (!o.visible) return; if (o.isMesh || o.isSprite || o.isLine || o.isPoints) obj++; o.children.forEach(visto); };
        visto(d.amb.grupo); visto(d.player.root);
        return { dpr: Orvalho.jogo.resolucao(), obj, geo: d.info.memory.geometries, tex: d.info.memory.textures, calls: d.info.render.calls, e: Orvalho.desempenho.estado() }; });
      const antesCarga = await cena();
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: 20 });
      await espera(14000);
      const sob = await cena();
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
      nota('ajustes de resolução sob carga: ' + sob.e.historico.map(h => `${h.de}→${h.para} (${h.fps} q/s)`).join(', '));
      /* a resolução tem de descer por causa dos quadros lentos. Se a máquina já estava lenta na fase de 4× e a resolução já
         chegou ao mínimo (1) antes da carga pesada, vale a descida registrada no histórico, com menos de 40 quadros/s */
      const desceuAntes = antesCarga.dpr <= 1.001 && sob.e.historico.some(h => h.para < h.de && h.fps < 40);
      ok((sob.e.dpr < antesCarga.dpr || desceuAntes) && sob.e.dpr >= 1 && sob.obj === antesCarga.obj && sob.geo === antesCarga.geo && sob.tex === antesCarga.tex,
        `sob carga a resolução desce (${desceuAntes ? 'já no mínimo, descida registrada na fase de 4×: ' : ''}${antesCarga.dpr} → ${sob.e.dpr}) e a cena continua igual (${antesCarga.obj} → ${sob.obj} objetos visíveis, ${antesCarga.geo} → ${sob.geo} geometrias, ${antesCarga.tex} → ${sob.tex} texturas; ${antesCarga.calls} → ${sob.calls} chamadas de desenho, informativo)`);
      await c.close();
    }

    titulo('Geral');
    ok(!respostas404.filter(u => !/favicon/.test(u)).length, 'nenhum arquivo faltando no subdiretório /Orvalho/' + (respostas404.length ? ': ' + [...new Set(respostas404)].join(', ') : ''));
    ok(!erros.length, 'console sem erros' + (erros.length ? ': ' + [...new Set(erros)].slice(0, 5).join(' | ') : ''));
  } catch (e) {
    console.error(e); falhas.push('exceção: ' + e.message);
  } finally {
    await browser.close(); srv.close();
    fs.rmSync(SITE, { recursive: true, force: true });
    const total = falhas.length;
    fs.writeFileSync(path.join(__dirname, 'relatorio-mobile.json'), JSON.stringify({ quando: new Date().toISOString(), ambiente: 'emulação Chromium (Playwright), não Android real', falhas, info, erros: [...new Set(erros)], segundos: Math.round((Date.now() - t0) / 1000) }, null, 2));
    console.log(total ? `\n✘ ${total} falha(s)` : '\n✔ mobile e PWA: tudo certo · relatório em testes/relatorio-mobile.json');
    process.exit(total ? 1 : 0);
  }
})();
