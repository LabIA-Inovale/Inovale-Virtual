/* Visita guiada (src/visita/, roteiro em src/dados/visita-guiada.js). Uso: npm run teste:visita  (GPU=1 acelera; --janela abre a janela)
   Verificações só do modo novo, nos três modos de uso:
    1. computador: menu (Exploração livre + Visita guiada), entrada no 1º ponto, Benben oculto, sem andar/pular/interagir, olhar
       com o mouse, avanço e retorno (botões e teclado), um clique duplo avança uma etapa só, todos os pontos (os três ambientes,
       um por vez), encerrar no meio, fim com as três opções, repetir, exploração livre no ponto salvo, menu inicial;
       o ponto salvo da exploração livre nunca muda durante a visita;
    2. celular (Pixel 7 deitado, app instalado simulado): botão no menu, joystick e botões de ação somem, olhar pelo toque, botões grandes;
    3. VR emulado (IWER, perfil Meta Quest 3): "Visita guiada em VR", locomoção desligada, gatilho avança uma etapa por aperto e nada
       durante a transição, A/X voltam, troca de pavimento na mesma sessão, laser nos botões do card, encerrar, fim, exploração livre
       dentro da sessão, altura da vista sentado, sair do VR no meio (a visita segue na tela) e voltar ao menu pelo card.
   EMULAÇÃO: nada disto mede o Quest (desempenho, conforto, legibilidade, mira real). A validação física é no headset. */
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium, devices } = require('playwright-core');
const { chromiumPath } = require('./navegador');

const RAIZ = path.resolve(__dirname, '..');
const IWER = fs.readFileSync(require.resolve('iwer/build/iwer.min.js'), 'utf8');
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.webp': 'image/webp', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml' };
const SALVO = { amb: 'terceiro-andar', x: 14.2, y: 0, z: 7.5, rumo: 1.4, yaw: 4.5, pitch: 0.4, dist: 2.9 };
const falhas = [], erros = [], rel = { emulacao: 'Chromium do Playwright; VR pelo IWER 2.7.0 (metaQuest3); nenhum headset físico', etapas: [] };
const ok = (c, m) => { console.log((c ? '  ✔ ' : '  ✘ ') + m); if (!c) falhas.push(m); return c; };
const titulo = t => console.log('\n' + t);
const SAIDA = __dirname;

function servidor() {
  return new Promise(resolve => {
    const srv = http.createServer((req, rsp) => {
      const arquivo = path.join(RAIZ, decodeURIComponent(req.url.split('?')[0]).replace(/^\/$/, '/index.html'));
      if (!arquivo.startsWith(RAIZ) || !fs.existsSync(arquivo) || fs.statSync(arquivo).isDirectory()) { rsp.writeHead(404); return rsp.end(); }
      rsp.writeHead(200, { 'Content-Type': TIPOS[path.extname(arquivo)] || 'application/octet-stream' });
      fs.createReadStream(arquivo).pipe(rsp);
    }).listen(0, '127.0.0.1', () => resolve(srv));
  });
}
function vigiar(page, nome) {
  page.on('pageerror', e => erros.push(nome + ': ' + e.message));
  page.on('console', m => { if (m.type() === 'error' && !/fonts\.(googleapis|gstatic)|Failed to load resource/.test(m.text())) erros.push(nome + ': ' + m.text()); });
}
async function preparar(page, url) {
  await page.goto(url);
  await page.evaluate(s => { localStorage.clear(); localStorage.setItem('orvalho-jogo', JSON.stringify(s)); }, SALVO);
  await page.reload();
}
const vis = pg => pg.evaluate(() => window.Orvalho.visita.estado());
const salvoTxt = pg => pg.evaluate(() => localStorage.getItem('orvalho-jogo'));
const jogo = pg => pg.evaluate(() => {
  const d = window.Orvalho.jogo._debug();
  return { amb: window.Orvalho.jogo.ambienteAtual(), st: { x: d.st.x, y: d.st.y, z: d.st.z, jy: d.st.jy }, benben: d.player.root.visible, fov: d.camera.fov,
    bolhas: d.inter.grupo.visible, painel: window.Orvalho.jogo.painelAberto(), cena: d.camera.parent ? 'rig' : 'solta' };
});
/* espera a transição terminar no ponto i */
const noPonto = (pg, i, ms) => pg.waitForFunction(i => { const e = window.Orvalho.visita.estado(); return e.i === i && !e.transicao; }, i, { timeout: ms || 30000 }).then(() => true, () => false);
const semTransicao = (pg, ms) => pg.waitForFunction(() => !window.Orvalho.visita.estado().transicao, null, { timeout: ms || 30000 }).then(() => true, () => false);
const perto = (a, b, d) => Math.hypot(a.x - b.x, a.z - b.z) <= (d || 0.05);

/* ---------- VR (helpers do teste do VR, que vieram do Orvalho-VR de Kalil Massignani da Rosa) ---------- */
async function paginaXR(browser) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await ctx.newPage(); vigiar(page, 'vr');
  await page.addInitScript(IWER);
  await page.addInitScript(() => { window.__xr = new window.IWER.XRDevice(window.IWER.metaQuest3); window.__xr.installRuntime({ forceInstall: true }); });
  /* quem gravou o ponto salvo (diagnóstico quando ele muda) */
  await page.addInitScript(() => { const orig = Storage.prototype.setItem; window.__gravacoes = [];
    Storage.prototype.setItem = function(k, v){ if (k === 'orvalho-jogo') window.__gravacoes.push((new Error().stack || '').split('\n').slice(2, 6).map(l => l.trim().replace(/^at /, '').replace(/\(?https?:\/\/[^/]+\//, '')).join(' < ')); return orig.call(this, k, v); }; });
  return page;
}
/* quadros da sessão XR; se a sessão acabar no meio (segurar B), o relógio da página garante a volta */
const quadrosXR = (pg, n) => pg.evaluate(n => new Promise(r => {
  const s = window.Orvalho.jogo._debug().renderer.xr.getSession(); let k = 0;
  if (!s) return r();
  const t = setTimeout(r, 400 + n * 60);
  (function f(){ if (++k >= n) { clearTimeout(t); r(); } else s.requestAnimationFrame(f); })();
}), n);
const botao = (pg, lado, id, v) => pg.evaluate(([l, id, v]) => window.__xr.controllers[l].updateButtonValue(id, v), [lado, id, v]);
const apertar = async (pg, lado, id, quadros) => { await botao(pg, lado, id, 1); await quadrosXR(pg, quadros || 4); await botao(pg, lado, id, 0); await quadrosXR(pg, 4); };
const stick = (pg, lado, x, y) => pg.evaluate(([l, x, y]) => window.__xr.controllers[l].updateAxes('thumbstick', x, y), [lado, x, y]);
const guia = pg => pg.evaluate(() => { const g = window.Orvalho.xr.sessao.guia(); return g ? g.estado() : null; });
/* espera um quadro da sessão de cada vez até a condição valer (a transição do VR anda pelos quadros do headset) */
async function esperarXR(pg, fn, arg, max) {
  for (let k = 0; k < (max || 400); k++) { if (await pg.evaluate(fn, arg)) return true; await quadrosXR(pg, 2); }
  return false;
}
const pontoVR = (pg, i) => esperarXR(pg, i => { const e = window.Orvalho.visita.estado(); return e.i === i && !e.transicao; }, i);
/* o guia aceita comandos (fora da transição e da pausa de 0,4 s depois dela) */
const livreVR = pg => esperarXR(pg, () => { const g = window.Orvalho.xr.sessao.guia(); return g && g.estado().livre; });
const mirarEm = async (pg, lado, alvo) => {
  for (let k = 0; k < 4; k++) {
    await pg.evaluate(([lado, alvo]) => {
      const p = window.Orvalho.xr.sessao.maos().ponta(lado), c = window.__xr.controllers[lado], rig = window.Orvalho.jogo._debug().camera.parent;
      const quer = new THREE.Vector3(alvo.x - p.pos.x, alvo.y - p.pos.y, alvo.z - p.pos.z).normalize();
      const qr = new THREE.Quaternion(); rig.getWorldQuaternion(qr);
      const atualL = p.dir.clone().applyQuaternion(qr.clone().invert()), querL = quer.applyQuaternion(qr.clone().invert());
      const corr = new THREE.Quaternion().setFromUnitVectors(atualL, querL), q0 = new THREE.Quaternion(c.quaternion.x, c.quaternion.y, c.quaternion.z, c.quaternion.w);
      const q = corr.multiply(q0); c.quaternion.set(q.x, q.y, q.z, q.w);
    }, [lado, alvo]);
    await quadrosXR(pg, 3);
  }
};
const desmirar = pg => pg.evaluate(() => { const c = window.__xr.controllers.right; c.quaternion.set(-0.5, 0, 0, 0.866); c.position.set(0.25, 1.0, -0.2); });
async function clicarBotaoVR(pg, acao) {
  const c = await pg.evaluate(a => window.Orvalho.xr.sessao.guia().centroBotao(a), acao);
  if (!ok(!!c, `VR: botão "${acao}" no card`)) return false;
  await livreVR(pg);
  await mirarEm(pg, 'right', c);
  const g = await guia(pg);
  ok(g.foco === acao, `VR: o laser foca "${acao}" (foco ${g.foco})`);
  await apertar(pg, 'right', 'trigger');
  await desmirar(pg); await quadrosXR(pg, 3);
  return true;
}

(async () => {
  const t0 = Date.now();
  const srv = await servidor(), URL0 = `http://127.0.0.1:${srv.address().port}/index.html`;
  const GPU = /^(1|sim|true)$/i.test(process.env.GPU || '');
  const browser = await chromium.launch({ executablePath: chromiumPath(), headless: !process.argv.includes('--janela'),
    args: GPU ? ['--use-gl=angle', '--use-angle=' + ({ darwin: 'metal', win32: 'd3d11' }[process.platform] || 'gl'), '--ignore-gpu-blocklist', '--enable-gpu'] : ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
  require('./navegador').comNome(browser);   // o nome é obrigatório para entrar
  const roteiro = [], SO = process.env.SO || '';   // SO=computador|celular|vr roda só uma parte
  let N = 0;
  try {
    if (!SO || SO === 'computador' || SO === 'celular') {
    /* ================= 1. computador ================= */
    titulo('1. Computador (mouse e teclado)');
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 760 } });
    const pg = await ctx.newPage(); vigiar(pg, 'computador');
    await preparar(pg, URL0);
    const salvo0 = await salvoTxt(pg);
    const menu = await pg.evaluate(() => ({ livre: document.querySelector('#btn-entrar span').textContent, visita: !document.getElementById('btn-visita').hidden && getComputedStyle(document.getElementById('btn-visita')).display !== 'none',
      visitaVR: getComputedStyle(document.getElementById('btn-visita-vr')).display, continuar: !document.getElementById('btn-continuar').hidden }));
    ok(menu.livre === 'Exploração livre' && menu.visita, 'menu: "Exploração livre" e "Visita guiada"');
    ok(menu.visitaVR === 'none', 'menu: "Visita guiada em VR" oculto sem WebXR');
    ok(menu.continuar, 'menu: "Continuar exploração" segue com o ponto salvo');
    Object.assign(roteiro, await pg.evaluate(() => window.Orvalho.visita.pontos.map(p => ({ id: p.id, ambiente: p.ambiente, titulo: p.titulo, pos: p.posicao, rumo: p.rumo, fim: !!p.fim }))));
    N = roteiro.length;
    if (SO !== 'celular') {
    await pg.click('#btn-visita');
    await pg.waitForFunction(() => window.Orvalho.jogo.ativo() && document.getElementById('veu').hidden, null, { timeout: 60000 });
    let e = await vis(pg), j = await jogo(pg);
    ok(e.ativa && e.i === 0 && e.total === N, `início no ponto 1 de ${N} (${e.id})`);
    ok(j.amb === roteiro[0].ambiente && perto(j.st, roteiro[0].pos), `ambiente e posição do 1º ponto (${j.amb}, ${j.st.x.toFixed(2)}, ${j.st.z.toFixed(2)})`);
    ok(!j.benben && !j.bolhas && Math.abs(j.fov - 70) < 0.01, 'vista em 1ª pessoa: Benben e bolhas ocultos, campo de visão 70°');
    const card = await pg.evaluate(() => ({ vis: !document.getElementById('visita').hidden, etapa: document.getElementById('visita-etapa').textContent, t: document.getElementById('visita-t').textContent,
      d: document.getElementById('visita-d').textContent, voltar: document.getElementById('visita-voltar').disabled, dica: getComputedStyle(document.getElementById('hud-dica')).display,
      r: document.querySelector('.visita-card').getBoundingClientRect().toJSON() }));
    ok(card.vis && card.etapa === `Etapa 1 de ${N}` && card.t === roteiro[0].titulo && card.d.length > 20, `card: "${card.t}" · ${card.etapa}`);
    ok(card.voltar, 'card: "Voltar" desabilitado na 1ª etapa');
    ok(card.r.width * card.r.height < 1280 * 760 * 0.3, `card discreto (${Math.round(card.r.width)}×${Math.round(card.r.height)} px, ${(card.r.width * card.r.height / (1280 * 760) * 100).toFixed(0)}% da tela)`);
    await pg.screenshot({ path: path.join(SAIDA, 'visita-computador-1.png') });

    titulo('   sem locomoção nem interação');
    const st0 = (await jogo(pg)).st;
    await pg.keyboard.down('KeyW'); await pg.keyboard.down('ShiftLeft'); await pg.waitForTimeout(700); await pg.keyboard.up('ShiftLeft'); await pg.keyboard.up('KeyW');
    await pg.evaluate(() => window.Orvalho.jogo.pular && window.Orvalho.jogo.pular()); await pg.waitForTimeout(150);
    await pg.keyboard.press('KeyE'); await pg.waitForTimeout(200);
    j = await jogo(pg);
    ok(perto(j.st, st0, 0.001) && !j.st.jy, 'W, Shift, pulo: o jogador não anda nem pula (Espaço é "continuar" na visita)');
    ok(!j.painel, 'E: nenhum card de interação abre');
    const y0 = (await vis(pg)).olhar.yaw;
    await pg.mouse.move(800, 300); await pg.mouse.down(); await pg.mouse.move(700, 280, { steps: 6 }); await pg.mouse.up();
    e = await vis(pg);
    ok(Math.abs(e.olhar.yaw - y0) > 0.2, `arrastar com o mouse olha ao redor (yaw ${y0.toFixed(2)} → ${e.olhar.yaw.toFixed(2)})`);
    ok(perto((await jogo(pg)).st, st0, 0.001), 'olhar não move o jogador');

    titulo('   avançar e voltar');
    await pg.click('#visita-avancar'); await pg.click('#visita-avancar', { force: true }).catch(() => {});
    await semTransicao(pg); await pg.waitForTimeout(200);
    e = await vis(pg);
    ok(e.i === 1, `clique duplo em "Continuar": uma etapa só (etapa ${e.i + 1})`);
    await pg.keyboard.press('ArrowRight'); ok(await noPonto(pg, 2), 'seta → avança');
    await pg.keyboard.press('ArrowLeft'); ok(await noPonto(pg, 1), 'seta ← volta');
    await pg.click('#visita-voltar'); ok(await noPonto(pg, 0), '"Voltar" volta');
    ok(Math.abs((await vis(pg)).olhar.yaw - (roteiro[0].rumo || 0) * Math.PI / 180) < 1e-6, 'orientação do ponto reaplicada ao voltar');
    await pg.click('#jogo-canvas', { position: { x: 900, y: 250 } });
    await pg.keyboard.press('Space'); ok(await noPonto(pg, 1), 'Espaço avança');
    await pg.keyboard.press('ArrowLeft'); await noPonto(pg, 0);

    titulo('   encerrar no meio');
    await pg.keyboard.press('ArrowRight'); await noPonto(pg, 1);
    await pg.click('#visita-encerrar'); await pg.waitForTimeout(100);
    e = await vis(pg);
    const sair = await pg.evaluate(() => ({ t: document.getElementById('visita-t').textContent, botoes: [...document.querySelectorAll('#visita-fim button')].filter(b => !b.hidden).map(b => b.dataset.acao) }));
    ok(e.modo === 'sair' && /Encerrar a visita/.test(sair.t) && sair.botoes.join() === 'continuar,explorar,menu', `"Encerrar visita": pergunta com ${sair.botoes.join(', ')}`);
    await pg.click('#visita-fim [data-acao="continuar"]'); e = await vis(pg);
    ok(e.modo === 'etapa' && e.i === 1, '"Continuar a visita" volta à mesma etapa');
    await pg.keyboard.press('Escape'); ok((await vis(pg)).modo === 'sair', 'Esc pede para encerrar');
    await pg.keyboard.press('Escape'); ok((await vis(pg)).modo === 'etapa', 'Esc de novo continua');

    titulo(`   todos os pontos (${N}), pelo botão "Continuar"`);
    let trocas = 0, ambAntes = (await jogo(pg)).amb;
    for (let i = 2; i < N; i++) {
      await pg.click('#visita-avancar');
      const chegou = await noPonto(pg, i, 60000);
      e = await vis(pg); j = await jogo(pg);
      const r = roteiro[i], cartao = await pg.evaluate(() => ({ t: document.getElementById('visita-t').textContent, d: document.getElementById('visita-d').textContent, etapa: document.getElementById('visita-etapa').textContent }));
      if (j.amb !== ambAntes) { trocas++; ambAntes = j.amb; }
      const pos = perto(j.st, r.pos, 0.06), cenas = await pg.evaluate(() => { const d = window.Orvalho.jogo._debug(); return d.camera.parent ? 0 : 1; });
      ok(chegou && j.amb === r.ambiente && pos && cartao.etapa === `Etapa ${i + 1} de ${N}`, `${String(i + 1).padStart(2)} · ${r.titulo} (${j.amb}; ${j.st.x.toFixed(2)}, ${j.st.y.toFixed(1)}, ${j.st.z.toFixed(2)})`);
      if (!r.fim) ok(cartao.t === r.titulo && cartao.d.length > 15, `     card: "${cartao.d.slice(0, 70)}…"`);
      rel.etapas.push({ i: i + 1, id: r.id, ambiente: j.amb, x: +j.st.x.toFixed(2), y: +j.st.y.toFixed(2), z: +j.st.z.toFixed(2), titulo: cartao.t, texto: cartao.d });
      if (i === 5 || i === 9 || i === 12) await pg.screenshot({ path: path.join(SAIDA, `visita-computador-${i + 1}.png`) });
    }
    ok(trocas >= 3, `trocas de pavimento sem elevador: ${trocas} (só um ambiente montado por vez)`);
    ok(await salvoTxt(pg) === salvo0, 'o ponto salvo da exploração livre não mudou durante a visita');
    e = await vis(pg);
    const fim = await pg.evaluate(() => ({ t: document.getElementById('visita-t').textContent, botoes: [...document.querySelectorAll('#visita-fim button')].filter(b => !b.hidden).map(b => b.dataset.acao), avancar: !document.getElementById('visita-acoes').hidden }));
    ok(e.modo === 'fim' && fim.t === 'Você concluiu sua visita ao Polo Inovale.', `fim: "${fim.t}"`);
    ok(fim.botoes.join() === 'repetir,explorar,menu' && !fim.avancar, 'fim: Repetir a visita · Iniciar a exploração livre · Voltar ao menu inicial');
    await pg.keyboard.press('ArrowRight'); await pg.waitForTimeout(300);
    ok((await vis(pg)).i === N - 1, 'no fim, avançar não faz nada');
    await pg.screenshot({ path: path.join(SAIDA, 'visita-computador-fim.png') });

    titulo('   repetir, exploração livre e menu');
    await pg.click('#visita-fim [data-acao="repetir"]');
    ok(await noPonto(pg, 0, 60000) && (await jogo(pg)).amb === roteiro[0].ambiente, '"Repetir a visita" volta ao 1º ponto');
    await pg.evaluate(n => window.Orvalho.visita.irPara(n - 1), N); await noPonto(pg, N - 1, 60000);
    await pg.click('#visita-fim [data-acao="explorar"]');
    await pg.waitForFunction(() => !window.Orvalho.visita.ativa() && !window.Orvalho.visita.estado().transicao, null, { timeout: 60000 });
    await pg.waitForTimeout(600);
    j = await jogo(pg);
    const ui = await pg.evaluate(() => ({ card: document.getElementById('visita').hidden, classe: document.body.classList.contains('em-visita') }));
    ok(j.amb === SALVO.amb && perto(j.st, SALVO, 0.05), `exploração livre no ponto salvo (${j.amb}; ${j.st.x.toFixed(2)}, ${j.st.z.toFixed(2)})`);
    ok(j.benben && j.bolhas && Math.abs(j.fov - 55) < 0.01 && ui.card && !ui.classe, 'Benben, bolhas, câmera de 55° e HUD de sempre de volta');
    ok(await salvoTxt(pg) === salvo0, 'ponto salvo intacto ao sair da visita');
    const antes = (await jogo(pg)).st;
    await pg.click('#jogo-canvas', { position: { x: 900, y: 300 } });
    await pg.keyboard.down('KeyW'); await pg.waitForTimeout(700); await pg.keyboard.up('KeyW'); await pg.waitForTimeout(200);
    j = await jogo(pg);
    ok(Math.hypot(j.st.x - antes.x, j.st.z - antes.z) > 0.4, `exploração livre: W anda de novo (${Math.hypot(j.st.x - antes.x, j.st.z - antes.z).toFixed(2)} m)`);
    await pg.click('#hud-casa'); await pg.waitForTimeout(300);
    const salvo1 = await salvoTxt(pg);
    await pg.click('#btn-visita');
    await pg.waitForFunction(() => window.Orvalho.visita.ativa() && window.Orvalho.jogo.ativo() && document.getElementById('veu').hidden, null, { timeout: 60000 });
    await pg.evaluate(n => window.Orvalho.visita.irPara(n - 1), N); await noPonto(pg, N - 1, 60000);
    await pg.click('#visita-fim [data-acao="menu"]'); await pg.waitForTimeout(400);
    const m = await pg.evaluate(() => ({ inicio: !document.getElementById('inicio').hidden, jogo: window.Orvalho.jogo.ativo(), visita: window.Orvalho.visita.ativa() }));
    ok(m.inicio && !m.jogo && !m.visita, '"Voltar ao menu inicial" volta à tela inicial');
    ok(await salvoTxt(pg) === salvo1, 'ponto salvo intacto depois de uma 2ª visita');
    /* HUD "Início" no meio da visita */
    await pg.click('#btn-visita'); await pg.waitForFunction(() => window.Orvalho.visita.ativa() && document.getElementById('veu').hidden, null, { timeout: 60000 });
    await pg.click('#hud-casa'); await pg.waitForTimeout(300);
    ok(!(await pg.evaluate(() => window.Orvalho.visita.ativa())) && await salvoTxt(pg) === salvo1, 'botão "Início" do HUD encerra a visita sem gravar');
    }
    await ctx.close();
    }
    if (!SO || SO === 'celular') {

    /* ================= 2. celular ================= */
    titulo('2. Celular (Pixel 7 deitado, app instalado simulado)');
    const INSTALADO = `(() => { const orig = window.matchMedia.bind(window);
      const falso = (q, v) => ({ matches: v, media: q, onchange: null, addEventListener(){}, removeEventListener(){}, addListener(){}, removeListener(){}, dispatchEvent(){ return false; } });
      window.matchMedia = q => /display-mode:\\s*standalone/.test(q) ? falso(q, true) : /display-mode/.test(q) ? falso(q, false) : orig(q); })();`;
    const cm = await browser.newContext(devices['Pixel 7 landscape']); await cm.addInitScript(INSTALADO);
    const pm = await cm.newPage(); vigiar(pm, 'celular');
    await preparar(pm, URL0);
    const bt = await pm.evaluate(() => { const b = document.getElementById('btn-visita').getBoundingClientRect(); return { vis: b.width > 0, dentro: b.right <= innerWidth + 1 && b.bottom <= innerHeight + 1, h: b.height, toque: document.documentElement.classList.contains('toque') }; });
    ok(bt.toque && bt.vis && bt.dentro, `menu: "Visita guiada" visível e inteiro na tela (${Math.round(bt.h)} px de altura)`);
    await pm.screenshot({ path: path.join(SAIDA, 'visita-celular-menu.png') });
    await pm.tap('#btn-visita');
    await pm.waitForFunction(() => window.Orvalho.jogo.ativo() && document.getElementById('veu').hidden, null, { timeout: 60000 });
    await pm.waitForTimeout(500);
    const cel = await pm.evaluate(() => {
      const d = s => getComputedStyle(document.querySelector(s)).display, b = document.getElementById('visita-avancar').getBoundingClientRect(), c = document.querySelector('.visita-card').getBoundingClientRect();
      return { mover: d('.toque-mover'), acoes: d('.toque-acoes'), cam: d('.toque-camera'), btnH: b.height, cardW: c.width / innerWidth, cardH: c.height / innerHeight };
    });
    ok(cel.mover === 'none' && cel.acoes === 'none' && cel.cam !== 'none', 'joystick e botões de correr/pular/interagir somem; a área de olhar continua');
    ok(cel.btnH >= 48, `botões grandes (${Math.round(cel.btnH)} px)`);
    ok(cel.cardW <= 0.52, `card ocupa ${(cel.cardW * 100).toFixed(0)}% da largura e ${(cel.cardH * 100).toFixed(0)}% da altura`);
    const ym = (await vis(pm)).olhar.yaw, sm = (await jogo(pm)).st;
    await pm.evaluate(() => { window.Orvalho.jogo.girarCamera(-90, 0); window.Orvalho.jogo.mover(0, 1, true); });
    await pm.waitForTimeout(600); await pm.evaluate(() => window.Orvalho.jogo.mover(0, 0, false));
    ok(Math.abs((await vis(pm)).olhar.yaw - ym) > 0.2, 'arrastar o dedo (camada de toque) olha ao redor');
    ok(perto((await jogo(pm)).st, sm, 0.001) && (await pm.evaluate(() => window.Orvalho.jogo.interacao())) === null, 'o joystick não move e não há interação');
    await pm.screenshot({ path: path.join(SAIDA, 'visita-celular-1.png') });
    await pm.tap('#visita-avancar'); ok(await noPonto(pm, 1, 60000), 'toque em "Continuar" avança');
    await pm.tap('#visita-voltar'); ok(await noPonto(pm, 0, 60000), 'toque em "Voltar" volta');
    await pm.evaluate(n => window.Orvalho.visita.irPara(n - 1), N); await noPonto(pm, N - 1, 60000);
    await pm.screenshot({ path: path.join(SAIDA, 'visita-celular-fim.png') });
    const bf = await pm.evaluate(() => [...document.querySelectorAll('#visita-fim button')].filter(b => !b.hidden).map(b => { const r = b.getBoundingClientRect(); return r.bottom <= innerHeight + 1 && r.height >= 44; }));
    ok(bf.length === 3 && bf.every(Boolean), 'fim: as três opções cabem na tela, com altura de toque');
    ok(await salvoTxt(pm) === JSON.stringify(SALVO), 'ponto salvo intacto (celular)');
    await cm.close();
    }
    if (!SO || SO === 'vr') {

    /* ================= 3. VR emulado ================= */
    titulo('3. VR emulado (IWER · Meta Quest 3)');
    const px = await paginaXR(browser);
    await preparar(px, URL0);
    if (!N) { Object.assign(roteiro, await px.evaluate(() => window.Orvalho.visita.pontos.map(p => ({ id: p.id, ambiente: p.ambiente, titulo: p.titulo, pos: p.posicao, rumo: p.rumo, fim: !!p.fim })))); N = roteiro.length; }
    await px.waitForFunction(() => window.Orvalho.xr.sessao.suportado(), null, { timeout: 8000 }).catch(() => {});
    ok(await px.evaluate(() => getComputedStyle(document.getElementById('btn-visita-vr')).display !== 'none'), 'menu: "Visita guiada em VR" aparece com immersive-vr');
    await px.click('#btn-visita-vr');
    await px.waitForFunction(() => window.Orvalho.xr.sessao.ativa(), null, { timeout: 20000 }).catch(() => {});
    ok(await px.evaluate(() => window.Orvalho.xr.sessao.ativa() && window.Orvalho.visita.ativa()), 'sessão imersiva aberta já na visita guiada');
    await quadrosXR(px, 30);
    let g = await guia(px); e = await vis(px); j = await jogo(px);
    ok(g && g.iniciado && g.card && e.i === 0 && j.amb === roteiro[0].ambiente, `guia ligado, card no mundo, ponto 1 (${j.amb})`);
    ok(!j.benben && j.cena === 'rig', 'câmera no rig (1ª pessoa), Benben oculto');
    const rx = await px.evaluate(() => window.Orvalho.xr.sessao.raio().estado());
    ok(!rx.direita && !rx.esquerda, 'laser dos pontos de interação desligado');
    /* locomoção desligada */
    const sv = (await jogo(px)).st;
    await stick(px, 'left', 0, -1); await quadrosXR(px, 30); await stick(px, 'left', 0, 0); await quadrosXR(px, 4);
    await livreVR(px);
    await apertar(px, 'left', 'y-button'); await apertar(px, 'right', 'a-button', 2);
    await esperarXR(px, () => !window.Orvalho.visita.estado().transicao);
    e = await vis(px);
    ok(perto((await jogo(px)).st, sv, 0.02), 'stick esquerdo: sem andar nem teleporte');
    ok(e.i === 0, 'A na 1ª etapa: nada (não há etapa anterior)');
    /* gatilho: uma etapa por aperto, nada durante a transição */
    let maxCob = 0;
    await livreVR(px);
    await botao(px, 'right', 'trigger', 1);
    for (let k = 0; k < 40; k++) { await quadrosXR(px, 2); const c = await guia(px); maxCob = Math.max(maxCob, c.cobertura); }
    await botao(px, 'right', 'trigger', 0);
    ok(await pontoVR(px, 1), 'gatilho avança para a etapa 2');
    ok(maxCob >= 0.99, `transição escurece a vista por completo (preto ${maxCob.toFixed(2)})`);
    ok((await vis(px)).i === 1, 'gatilho segurado avança uma etapa só');
    await livreVR(px);
    await botao(px, 'right', 'trigger', 1);
    const emTrans = await esperarXR(px, () => window.Orvalho.xr.sessao.guia().estado().transicao === 1, null, 60);
    await botao(px, 'right', 'trigger', 0); await quadrosXR(px, 2);
    await botao(px, 'left', 'trigger', 1); await quadrosXR(px, 2);   // durante a transição: ignorado
    const aindaTrans = (await guia(px)).transicao > 0;
    await botao(px, 'left', 'trigger', 0);
    await pontoVR(px, 2); await livreVR(px); await quadrosXR(px, 6);
    ok(emTrans && aindaTrans && (await vis(px)).i === 2, `gatilho durante a transição é ignorado (etapa ${(await vis(px)).i + 1}; apertado na transição: ${aindaTrans})`);
    await livreVR(px); await apertar(px, 'right', 'a-button'); ok(await pontoVR(px, 1), 'A volta uma etapa');
    await livreVR(px); await apertar(px, 'left', 'x-button'); ok(await pontoVR(px, 0), 'X volta uma etapa');
    await livreVR(px);
    /* altura da vista sentado */
    await px.evaluate(() => { window.__xr.position.y = 1.1; window.Orvalho.xr.sessao.guia().medirPostura(); });
    await quadrosXR(px, 90);
    g = await guia(px);
    ok(g.elevacao > 0.3 && g.elevacao < 0.5, `sentado (cabeça a 1,10 m): a vista sobe ${g.elevacao.toFixed(2)} m`);
    await px.evaluate(() => { window.__xr.position.y = 1.6; window.Orvalho.xr.sessao.guia().medirPostura(); }); await quadrosXR(px, 90);
    ok((await guia(px)).elevacao === 0, 'em pé (1,60 m): altura real');
    /* laser no card: encerrar e continuar */
    await px.screenshot({ path: path.join(SAIDA, 'visita-vr-1.png') });
    await clicarBotaoVR(px, 'encerrar'); e = await vis(px);
    ok(e.modo === 'sair', 'laser + gatilho em "Encerrar": pergunta (continuar, exploração livre, menu)');
    ok((await guia(px)).botoes.join() === 'continuar,explorar,menu', 'card do VR com as três opções');
    await clicarBotaoVR(px, 'continuar'); ok((await vis(px)).modo === 'etapa', '"Continuar a visita" pelo laser');
    /* todos os pontos pelo gatilho, sem sair da sessão */
    let ambs = [roteiro[0].ambiente];
    for (let i = 1; i < N; i++) {
      await livreVR(px);
      await apertar(px, i % 2 ? 'right' : 'left', 'trigger');
      const chegou = await pontoVR(px, i);
      await quadrosXR(px, 12);
      const s = await px.evaluate(() => { const d = window.Orvalho.jogo._debug(), v = new THREE.Vector3(); d.camera.getWorldPosition(v); return { amb: window.Orvalho.jogo.ambienteAtual(), cab: { x: v.x, y: v.y, z: v.z }, st: { x: d.st.x, y: d.st.y, z: d.st.z }, sessao: window.Orvalho.xr.sessao.ativa() }; });
      if (s.amb !== ambs[ambs.length - 1]) ambs.push(s.amb);
      const r = roteiro[i];
      ok(chegou && s.sessao && s.amb === r.ambiente && perto(s.cab, r.pos, 0.35) && s.cab.y - (r.pos.y || 0) > 1.3, `VR ${String(i + 1).padStart(2)} · ${r.titulo} (${s.amb}; cabeça ${s.cab.x.toFixed(2)}, ${s.cab.y.toFixed(2)}, ${s.cab.z.toFixed(2)})`);
      if (i === 9 || i === 13) await px.screenshot({ path: path.join(SAIDA, `visita-vr-${i + 1}.png`) });
    }
    ok(ambs.length >= 4, `pavimentos trocados na mesma sessão: ${ambs.join(' → ')}`);
    ok(await salvoTxt(px) === JSON.stringify(SALVO), 'ponto salvo intacto durante a visita em VR');
    e = await vis(px); g = await guia(px);
    ok(e.modo === 'fim' && g.botoes.join() === 'repetir,explorar,menu', 'fim em VR: Repetir · Exploração livre · Menu inicial');
    await desmirar(px); await quadrosXR(px, 20);
    await apertar(px, 'right', 'trigger'); await quadrosXR(px, 10);
    ok((await vis(px)).modo === 'fim' && (await vis(px)).i === N - 1, 'no fim, gatilho sem apontar não sai do lugar');
    await px.screenshot({ path: path.join(SAIDA, 'visita-vr-fim.png') });
    await clicarBotaoVR(px, 'explorar');
    await esperarXR(px, () => !window.Orvalho.visita.ativa() && !window.Orvalho.visita.estado().transicao);
    await quadrosXR(px, 40);
    j = await jogo(px);
    ok(await px.evaluate(() => window.Orvalho.xr.sessao.ativa() && !window.Orvalho.visita.ativa()), 'exploração livre dentro da mesma sessão de VR');
    ok(j.amb === SALVO.amb && perto(j.st, SALVO, 0.3), `no ponto salvo (${j.amb}; ${j.st.x.toFixed(2)}, ${j.st.z.toFixed(2)})`);
    g = await guia(px);
    ok(g.iniciado === false && g.cobertura === 0 && !g.card, `guia desligado e vista clara (iniciado ${g.iniciado}, preto ${g.cobertura}, card ${g.card})`);
    const sl = (await jogo(px)).st;
    await stick(px, 'left', 0, -1); await quadrosXR(px, 40); await stick(px, 'left', 0, 0); await quadrosXR(px, 4);
    j = await jogo(px);
    ok(Math.hypot(j.st.x - sl.x, j.st.z - sl.z) > 0.3, `locomoção de volta (${Math.hypot(j.st.x - sl.x, j.st.z - sl.z).toFixed(2)} m)`);
    await px.evaluate(() => window.Orvalho.xr.sessao.sair()); await px.waitForTimeout(400);

    /* sair do VR no meio da visita: segue na tela; voltar ao VR pelo HUD; menu inicial pelo card */
    titulo('   sair do VR no meio e menu inicial');
    await preparar(px, URL0);
    await px.waitForFunction(() => window.Orvalho.xr.sessao.suportado(), null, { timeout: 8000 }).catch(() => {});
    await px.click('#btn-visita-vr');
    await px.waitForFunction(() => window.Orvalho.xr.sessao.ativa(), null, { timeout: 20000 }).catch(() => {});
    await quadrosXR(px, 30);
    await livreVR(px); await apertar(px, 'right', 'trigger'); await pontoVR(px, 1); await livreVR(px);
    await botao(px, 'right', 'b-button', 1);
    await esperarXR(px, () => !window.Orvalho.xr.sessao.ativa(), null, 600);
    await botao(px, 'right', 'b-button', 0);
    await px.waitForFunction(() => !window.Orvalho.xr.sessao.ativa(), null, { timeout: 8000 }).catch(() => {});
    await px.waitForTimeout(400);
    e = await vis(px); j = await jogo(px);
    const tela = await px.evaluate(() => ({ card: !document.getElementById('visita').hidden, etapa: document.getElementById('visita-etapa').textContent }));
    const sessaoAinda = await px.evaluate(() => window.Orvalho.xr.sessao.ativa());
    ok(!sessaoAinda && e.ativa && e.i === 1 && tela.card && !j.benben && j.cena === 'solta', `segurar B sai do VR; a visita segue na tela (${tela.etapa}; sessão ${sessaoAinda}, card ${tela.card}, Benben ${j.benben}, câmera ${j.cena})`);
    ok(await salvoTxt(px) === JSON.stringify(SALVO), 'ponto salvo intacto ao sair do VR na visita');
    await px.click('#hud-vr');
    await px.waitForFunction(() => window.Orvalho.xr.sessao.ativa(), null, { timeout: 20000 }).catch(() => {});
    await quadrosXR(px, 30);
    g = await guia(px);
    ok(g && g.iniciado && (await vis(px)).i === 1, 'botão de VR do HUD retoma a visita no headset, na mesma etapa');
    await px.evaluate(n => window.Orvalho.visita.irPara(n - 1), N); await pontoVR(px, N - 1); await quadrosXR(px, 30);
    await clicarBotaoVR(px, 'menu');
    await px.waitForFunction(() => !window.Orvalho.xr.sessao.ativa() && !document.getElementById('inicio').hidden, null, { timeout: 10000 }).catch(() => {});
    const quadrosMenu = await px.evaluate(() => { const d = window.Orvalho.jogo._debug(), f0 = d.renderer.info.render.frame; return new Promise(r => setTimeout(() => r(d.renderer.info.render.frame - f0), 800)); });
    ok(quadrosMenu <= 1, `no menu o laço do jogo para (${quadrosMenu} quadros em 0,8 s)`);
    const fimVR = await px.evaluate(() => ({ sessao: window.Orvalho.xr.sessao.ativa(), inicio: !document.getElementById('inicio').hidden, visita: window.Orvalho.visita.ativa(), jogo: window.Orvalho.jogo.ativo() }));
    ok(!fimVR.sessao && fimVR.inicio && !fimVR.visita && !fimVR.jogo, '"Menu inicial" no card do VR: sai do VR e volta à tela inicial');
    const grav = await px.evaluate(() => window.__gravacoes), agora = await salvoTxt(px);
    ok(await salvoTxt(px) === JSON.stringify(SALVO), 'ponto salvo intacto (VR)' + (grav.length ? ' · ' + agora + ' · gravado por: ' + grav.join(' | ') : ''));
    }
  } catch (err) {
    falhas.push('exceção: ' + err.message); console.error(err);
  } finally {
    const criticos = erros.filter(x => !/WebGL|GPU stall|favicon/i.test(x));
    titulo('Console');
    ok(!criticos.length, criticos.length ? `erros no console: ${criticos.slice(0, 5).join(' | ')}` : 'sem erros no console');
    rel.falhas = falhas; rel.erros = criticos; rel.segundos = Math.round((Date.now() - t0) / 1000);
    fs.writeFileSync(path.join(SAIDA, 'relatorio-visita.json'), JSON.stringify(rel, null, 2));
    console.log(`\n${falhas.length ? '✘ ' + falhas.length + ' falha(s)' : '✔ visita guiada: tudo certo'} · ${rel.segundos} s · relatório em testes/relatorio-visita.json`);
    await browser.close(); srv.close();
    process.exit(falhas.length ? 1 : 0);
  }
})();
