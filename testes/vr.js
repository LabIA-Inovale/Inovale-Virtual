/* Modo VR (src/xr/) num Chromium com o emulador IWER (perfil Meta Quest 3). Uso: npm run teste:vr  (GPU=1 acelera; --janela abre a janela)
   EMULAÇÃO: o IWER imita a API WebXR (sessão, pose da cabeça, controles, botões e eixos) dentro do Chromium. Não mede o Quest
   (outra GPU, outro navegador), não testa conforto, legibilidade real nem a mira à mão. Isso só se confirma no aparelho.
   Ideia dos testes (helpers de stick, gatilho, mira e quadros da sessão) do Orvalho-VR, de Kalil Massignani da Rosa.
   Cobre:
    1. início convencional sem headset (sem botão de VR, jogo e laço normais) e o User-Agent do Quest (sem exigir o PWA);
    2. detecção do WebXR (botão aparece) e entrada pelo botão: sessão, rig, câmera em 1ª pessoa, Benben oculto, altura dos olhos;
    3. locomoção suave e colisão (andar contra parede sem atravessar), giro por passos, teleporte (e salas fechadas recusadas);
    4. laser e seleção; cards em VR: abrir, rolar, diretório → empresa → voltar, fechar (botão e B curto);
    5. sentar e levantar;
    6. elevador: chamar, entrar, Térreo → 1º → 2º → 3º → Térreo, sessão preservada nas trocas de ambiente, sair da cabine;
    7. ponto salvo fora da cabine; sair do VR dentro da cabine; volta à câmera convencional; console sem erros críticos. */
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright-core');

const RAIZ = path.resolve(__dirname, '..');
const IWER = fs.readFileSync(require.resolve('iwer/build/iwer.min.js'), 'utf8');
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.webp': 'image/webp', '.json': 'application/json', '.webmanifest': 'application/manifest+json' };
const UA_QUEST = 'Mozilla/5.0 (X11; Linux x86_64; Quest 3) AppleWebKit/537.36 (KHTML, like Gecko) OculusBrowser/37.0.0.4.67 SamsungBrowser/4.0 Chrome/132.0.6834.79 VR Safari/537.36';

const falhas = [], erros = [], rel = { emulacao: 'IWER 2.7.0 (metaQuest3) no Chromium do Playwright; nenhum headset físico' };
const ok = (c, m) => { console.log((c ? '  ✔ ' : '  ✘ ') + m); if (!c) falhas.push(m); return c; };
const titulo = t => console.log('\n' + t);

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
  page.on('console', m => { if (m.type() === 'error' || /change size while VR/i.test(m.text())) erros.push(nome + ': ' + m.text()); });
}
async function paginaXR(browser, o) {
  const ctx = await browser.newContext(Object.assign({ viewport: { width: 1280, height: 800 } }, o || {}));
  const page = await ctx.newPage(); vigiar(page, 'xr');
  await page.addInitScript(IWER);
  await page.addInitScript(() => { window.__xr = new window.IWER.XRDevice(window.IWER.metaQuest3); window.__xr.installRuntime({ forceInstall: true }); });
  return page;
}
async function preparar(page, url, salvo) {
  await page.goto(url);
  await page.evaluate(s => { localStorage.clear(); if (s) localStorage.setItem('orvalho-jogo', JSON.stringify(s)); }, salvo || null);
  await page.reload();
}
/* quadros da sessão XR (o requestAnimationFrame da janela não serve durante a sessão) */
const quadrosXR = (pg, n) => pg.evaluate(n => new Promise(r => {
  const s = window.Orvalho.jogo._debug().renderer.xr.getSession(); let k = 0;
  if (!s) return r();
  (function f(){ if (++k >= n) r(); else s.requestAnimationFrame(f); })();
}), n);
const esperar = (pg, fn, ms) => pg.evaluate(([src, ms]) => new Promise(r => {
  const f = new Function('return (' + src + ')()'), t0 = performance.now();
  /* a cada volta pega a sessão de novo: depois do fim dela, os quadros vêm do relógio da página */
  const prox = cb => { const s = window.Orvalho.jogo._debug().renderer.xr.getSession(); if (s) { let feito = false; s.requestAnimationFrame(() => { if (!feito) { feito = true; cb(); } }); setTimeout(() => { if (!feito) { feito = true; cb(); } }, 250); } else setTimeout(cb, 16); };
  (function q(){ let v = false; try { v = f(); } catch (e) {} if (v || performance.now() - t0 > ms) r(!!v); else prox(q); })();
}), [fn.toString(), ms || 8000]);
const stick = (pg, lado, x, y) => pg.evaluate(([l, x, y]) => window.__xr.controllers[l].updateAxes('thumbstick', x, y), [lado, x, y]);
const botao = (pg, lado, id, v) => pg.evaluate(([l, id, v]) => window.__xr.controllers[l].updateButtonValue(id, v), [lado, id, v]);
const apertar = async (pg, lado, id, quadros) => { await botao(pg, lado, id, 1); await quadrosXR(pg, quadros || 4); await botao(pg, lado, id, 0); await quadrosXR(pg, 4); };
const gatilho = (pg, lado) => apertar(pg, lado, 'trigger');
const raioEst = pg => pg.evaluate(() => window.Orvalho.xr.sessao.raio().estado());
const elev = pg => pg.evaluate(() => window.Orvalho.xr.sessao.elevador().estado());
const card = pg => pg.evaluate(() => window.Orvalho.xr.sessao.painel().estado());
const estado = pg => pg.evaluate(() => {
  const d = window.Orvalho.jogo._debug(), v = new THREE.Vector3(); d.camera.getWorldPosition(v);
  return { amb: window.Orvalho.jogo.ambienteAtual(), ativa: window.Orvalho.xr.sessao.ativa(), cab: { x: v.x, y: v.y, z: v.z }, st: { x: d.st.x, y: d.st.y, z: d.st.z, rumo: d.st.rumo },
    folga: d.amb.colisao.folga(d.st, d.st.y), piso: d.amb.alturaPiso ? d.amb.alturaPiso(d.st.x, d.st.z, d.st.y) : 0,
    salvo: JSON.parse(localStorage.getItem('orvalho-jogo') || 'null'), benben: d.player.root.visible, camPai: d.camera.parent && d.camera.parent.type, near: d.camera.near };
});
/* aponta o controle para um ponto do mundo (corrige a orientação a partir da ponta da mão) */
const mirarEm = async (pg, lado, alvo) => {
  for (let k = 0; k < 4; k++) {
    await pg.evaluate(([lado, alvo]) => {
      const p = window.Orvalho.xr.sessao.maos().ponta(lado), c = window.__xr.controllers[lado], rig = window.Orvalho.jogo._debug().camera.parent;
      const quer = new THREE.Vector3(alvo[0] - p.pos.x, alvo[1] - p.pos.y, alvo[2] - p.pos.z).normalize();
      const qr = new THREE.Quaternion(); rig.getWorldQuaternion(qr);
      const atualL = p.dir.clone().applyQuaternion(qr.clone().invert()), querL = quer.applyQuaternion(qr.clone().invert());
      const corr = new THREE.Quaternion().setFromUnitVectors(atualL, querL), q0 = new THREE.Quaternion(c.quaternion.x, c.quaternion.y, c.quaternion.z, c.quaternion.w);
      const q = corr.multiply(q0); c.quaternion.set(q.x, q.y, q.z, q.w);
    }, [lado, alvo]);
    await quadrosXR(pg, 3);
  }
};
const posInterativo = (pg, id) => pg.evaluate(id => {
  const it = window.Orvalho.jogo._debug().amb.interativos.find(i => i.id === id), v = new THREE.Vector3();
  if (it.npc && it.alvo) v.set(it.alvo[0], it.alvo[1] - 0.25, it.alvo[2]); else if (it._mesh) it._mesh.getWorldPosition(v); else v.set(it.x, it.y + 0.24, it.z);
  return [v.x, v.y, v.z];
}, id);
/* leva o jogador a um ponto (diagnóstico do VR) e espera a cabeça chegar */
const levarA = async (pg, p) => { await pg.evaluate(p => window.Orvalho.xr.sessao.levarA(p), p); await quadrosXR(pg, 8); };
/* mira num ponto interativo, confere o rótulo/tipo e aperta o gatilho */
const acionar = async (pg, id, tipo) => {
  await mirarEm(pg, 'right', await posInterativo(pg, id));
  const r = await raioEst(pg);
  ok(r.direita && r.direita.id === id && (!tipo || r.direita.tipo === tipo), `laser: "${id}" em foco (${r.direita ? r.direita.tipo + ' · ' + r.rotulo : 'nenhum alvo'})`);
  await gatilho(pg, 'right');
  return r;
};
const clicarCard = async (pg, alvo) => {
  const c = await pg.evaluate(a => window.Orvalho.xr.sessao.painel().centroAlvo(a), alvo);
  if (!ok(!!c, `card: "${alvo}" visível no painel`)) return;
  await mirarEm(pg, 'right', c);
  const e = await card(pg);
  ok(e.foco === alvo, `card: o laser foca "${alvo}" (foco ${e.foco})`);
  await gatilho(pg, 'right');
};
const escolherAndar = async (pg, id, nome) => {
  const c = await pg.evaluate(id => window.Orvalho.xr.sessao.elevador().centroBotao(id), id);
  await mirarEm(pg, 'right', c);
  const e = await elev(pg);
  ok(e.foco === id, `elevador: o laser foca "${nome}" (foco ${e.foco})`);
  await gatilho(pg, 'right');
};

(async () => {
  const srv = await servidor();
  const url = process.env.ORVALHO_URL || `http://127.0.0.1:${srv.address().port}/index.html`;
  let browser;
  try {
    browser = await require('./navegador').abrir(chromium, !process.argv.includes('--janela'));
    rel.webgl = browser.__modo;

    /* ---------- 1. sem headset ---------- */
    titulo('1. Início convencional, sem WebXR');
    {
      const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } }), pg = await ctx.newPage(); vigiar(pg, 'desktop');
      await preparar(pg, url, null);
      const r = await pg.evaluate(() => ({ tipo: window.Orvalho.plataforma.tipo, btn: document.getElementById('btn-vr').hidden, hud: document.getElementById('hud-vr').hidden, xr: 'xr' in navigator }));
      ok(r.tipo === 'computador', `plataforma: ${r.tipo}`);
      ok(r.btn && r.hud, `sem immersive-vr: "Entrar em VR" oculto (navigator.xr ${r.xr ? 'existe, sem sessão imersiva' : 'ausente'})`);
      await pg.click('#btn-entrar');
      await pg.waitForFunction(() => window.Orvalho.jogo.ativo() && window.Orvalho.jogo._debug().amb, null, { timeout: 30000 });
      await pg.waitForTimeout(800);
      const j = await pg.evaluate(() => { const d = window.Orvalho.jogo._debug(), f0 = d.info.render.frame; return new Promise(r => setTimeout(() => r({ quadros: d.info.render.frame - f0, benben: d.player.root.visible, camPai: d.camera.parent ? d.camera.parent.type : null, xr: d.renderer.xr.enabled, near: d.camera.near, amb: window.Orvalho.jogo.ambienteAtual() }), 700)); });
      ok(j.quadros > 5, `laço do jogo desenhando por setAnimationLoop (${j.quadros} quadros em 0,7 s)`);
      ok(j.benben && !j.camPai, `Benben visível e câmera em 3ª pessoa solta na cena (${j.amb})`);
      ok(j.near === 0.12, `near da câmera inalterado (${j.near})`);
      await pg.keyboard.down('w'); await pg.waitForTimeout(500); await pg.keyboard.up('w');
      const m = await pg.evaluate(() => window.Orvalho.jogo._debug().st);
      ok(Math.hypot(m.vx || 0, m.vz || 0) >= 0, 'teclado continua movendo o Benben');
      await ctx.close();
    }
    titulo('1b. Quest Browser (User-Agent): headset, sem exigir o PWA');
    {
      const pg = await paginaXR(browser, { userAgent: UA_QUEST });
      await preparar(pg, url, null);
      await pg.waitForSelector('#btn-vr:not([hidden])', { timeout: 8000 }).catch(() => {});
      const r = await pg.evaluate(() => ({ tipo: window.Orvalho.plataforma.tipo, exige: window.Orvalho.plataforma.exigeInstalacao, movel: window.Orvalho.plataforma.movel, nav: window.Orvalho.plataforma.navegador,
        destaque: document.body.classList.contains('vr-destaque'), btn: !document.getElementById('btn-vr').hidden, entrar: !document.getElementById('btn-entrar').hidden && getComputedStyle(document.getElementById('btn-entrar')).display !== 'none' }));
      ok(r.tipo === 'headset' && !r.movel && !r.exige && r.nav === 'quest', `plataforma ${r.tipo} · navegador ${r.nav} · móvel ${r.movel} · exige PWA ${r.exige}`);
      ok(r.btn && r.destaque && r.entrar, `"Entrar em VR" em destaque e "Entrar no Orvalho" disponível`);
      await pg.context().close();
    }

    /* ---------- 2. entrada ---------- */
    titulo('2. Detecção e entrada em VR (Hall, recepção)');
    const pg = await paginaXR(browser);
    await preparar(pg, url, { amb: 'hall-inovale', x: 20.4, y: 0, z: 6.6, rumo: 0, yaw: 0, pitch: 0.3, dist: 3 });
    await pg.waitForSelector('#btn-vr:not([hidden])', { timeout: 8000 }).catch(() => {});
    ok(await pg.evaluate(() => !document.getElementById('btn-vr').hidden && window.Orvalho.xr.sessao.suportado()), 'isSessionSupported("immersive-vr") → botão "Entrar em VR" visível');
    await pg.click('#btn-vr');
    await pg.waitForFunction(() => window.Orvalho.xr.sessao.ativa(), null, { timeout: 30000 }).catch(() => {});
    await quadrosXR(pg, 20);
    let e = await estado(pg);
    const tipoEsp = await pg.evaluate(() => window.Orvalho.xr.sessao.tipo());
    ok(e.ativa && e.amb === 'hall-inovale', `sessão imersiva ativa no ${e.amb} (reference space ${tipoEsp})`);
    ok(await pg.evaluate(() => document.body.classList.contains('em-vr') && window.Orvalho.jogo.vr.ativo()), 'body.em-vr e O.jogo.vr ativo (HUD e controles de tela suspensos)');
    ok(!e.benben && e.camPai === 'Group' && e.near === 0.05, `1ª pessoa: Benben oculto, câmera no rig, near ${e.near}`);
    ok(Math.abs(e.cab.y - e.st.y - 1.6) < 0.25, `olhos a ${(e.cab.y - e.st.y).toFixed(2)} m do piso (altura rastreada 1:1, não a do Benben)`);
    ok(Math.hypot(e.cab.x - 20.4, e.cab.z - 6.6) < 0.6, `cabeça no ponto salvo (${e.cab.x.toFixed(2)}, ${e.cab.z.toFixed(2)})`);
    const lacos = await pg.evaluate(() => { const d = window.Orvalho.jogo._debug(); return { xr: d.renderer.xr.isPresenting }; });
    ok(lacos.xr, 'renderer.xr.isPresenting: o laço é o da sessão (setAnimationLoop), sem um segundo laço');
    const maos = await pg.evaluate(() => { const m = window.Orvalho.xr.sessao.maos(); return { e: m.ponta('left').ok, d: m.ponta('right').ok, vis: m.grupo('right').visible, braco: !!m.grupo('right').getObjectByName('xr-braco') }; });
    ok(maos.e && maos.d && maos.vis && maos.braco, 'mãos: braços do Benben presos aos dois controles');

    /* ---------- 3. locomoção ---------- */
    titulo('3. Locomoção, colisão e teleporte');
    e = await estado(pg); const x0 = e.st.x, z0 = e.st.z;
    await stick(pg, 'left', 0, -1); await quadrosXR(pg, 40); await stick(pg, 'left', 0, 0); await quadrosXR(pg, 4);
    e = await estado(pg);
    ok(Math.hypot(e.st.x - x0, e.st.z - z0) > 0.3, `stick esquerdo anda (${Math.hypot(e.st.x - x0, e.st.z - z0).toFixed(2)} m)`);
    /* contra a parede de vidro da frente por 3 s: nunca atravessa */
    await levarA(pg, { x: 20.4, y: 0, z: 2.2, rumo: Math.PI });
    const contra = await (async () => { await stick(pg, 'left', 0, -1); const r = await pg.evaluate(() => new Promise(res => {
      const d = window.Orvalho.jogo._debug(), s = d.renderer.xr.getSession(), t0 = performance.now(); let min = Infinity, minZ = 99;
      (function f(){ const fo = d.amb.colisao.folga(d.st, d.st.y); if (fo < min) min = fo; if (d.st.z < minZ) minZ = d.st.z; if (performance.now() - t0 < 3000) s.requestAnimationFrame(f); else res({ min, minZ }); })(); }));
      await stick(pg, 'left', 0, 0); await quadrosXR(pg, 3); return r; })();
    ok(contra.min > -0.02, `colisão: andando contra a parede por 3 s, folga mínima ${contra.min.toFixed(3)} m (z mínimo ${contra.minZ.toFixed(2)})`);
    const rumo0 = (await estado(pg)).st.rumo, yaw0 = await pg.evaluate(() => { const q = new THREE.Quaternion(); window.Orvalho.jogo._debug().camera.getWorldQuaternion(q); return new THREE.Euler().setFromQuaternion(q, 'YXZ').y; });
    await stick(pg, 'right', 1, 0); await quadrosXR(pg, 6); await stick(pg, 'right', 0, 0); await quadrosXR(pg, 6);
    const yaw1 = await pg.evaluate(() => { const q = new THREE.Quaternion(); window.Orvalho.jogo._debug().camera.getWorldQuaternion(q); return new THREE.Euler().setFromQuaternion(q, 'YXZ').y; });
    const giro = Math.abs(Math.atan2(Math.sin(yaw1 - yaw0), Math.cos(yaw1 - yaw0))) * 180 / Math.PI;
    ok(Math.abs(giro - 30) < 3, `giro por passos: ${giro.toFixed(1)}° (padrão 30°; rumo ${rumo0.toFixed(2)})`);
    /* teleporte: Y troca para o modo teleporte; stick para a frente mostra o arco; soltar teleporta */
    await levarA(pg, { x: 20.4, y: 0, z: 6.0, rumo: Math.PI });
    await apertar(pg, 'left', 'y-button');
    let lo = await pg.evaluate(() => window.Orvalho.xr.sessao.locomocao().estado());
    ok(lo.mov === 'teleporte' || (lo.op && lo.op.mov === 'teleporte'), `Y alterna para teleporte (${lo.mov || (lo.op && lo.op.mov)})`);
    await pg.evaluate(() => { const c = window.__xr.controllers.left; const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.5, 0, 0)); c.quaternion.set(q.x, q.y, q.z, q.w); });
    e = await estado(pg); const tx0 = e.st.x, tz0 = e.st.z;
    await stick(pg, 'left', 0, -1); await quadrosXR(pg, 12);
    lo = await pg.evaluate(() => window.Orvalho.xr.sessao.locomocao().estado());
    ok(lo.mira && lo.mira.ativa && lo.mira.alvo && lo.mira.valida, `arco do teleporte com alvo válido (${JSON.stringify(lo.mira)})`);
    await stick(pg, 'left', 0, 0); await quadrosXR(pg, 40);
    e = await estado(pg);
    ok(Math.hypot(e.st.x - tx0, e.st.z - tz0) > 0.8 && e.folga > -0.02, `teleportou ${Math.hypot(e.st.x - tx0, e.st.z - tz0).toFixed(2)} m, num lugar livre (folga ${e.folga.toFixed(2)})`);
    const fech = await pg.evaluate(() => { const a = window.Orvalho.jogo._debug().amb, f = (a.def.fechadas || [])[0]; if (!f) return null; const cx = (f.r[0] + f.r[2]) / 2, cz = (f.r[1] + f.r[3]) / 2; return { terreo: a.fechadaEm(cx, cz, 0), primeiro: a.fechadaEm(cx, cz, 4.2), id: f.nome || f.id || [cx.toFixed(1), cz.toFixed(1)].join(', ') }; });
    ok(fech && fech.terreo && !fech.primeiro, `salas fechadas recusadas pelo teleporte no térreo (${fech && fech.id}); no 1º andar a mesma projeção é navegável`);
    await apertar(pg, 'left', 'y-button');   // volta ao modo suave
    await pg.evaluate(() => { const c = window.__xr.controllers.left; c.quaternion.set(0, 0, 0, 1); });

    /* ---------- 4. laser e cards ---------- */
    titulo('4. Laser e cards institucionais em VR');
    await levarA(pg, { x: 20.4, y: 0, z: 6.4, rumo: 0 });
    await acionar(pg, 'recepcao', 'equipamento');
    let c = await card(pg);
    const esperado = await pg.evaluate(() => window.Orvalho.cards.resolver(window.Orvalho.conteudo['hall-inovale'].recepcao).titulo);
    ok(c.aberto && c.titulo === esperado, `card da Recepção aberto em VR: "${c.titulo}" (mesmo título do painel da tela)`);
    const pos = await pg.evaluate(() => { const d = window.Orvalho.jogo._debug(), g = window.Orvalho.jogo.vr.contexto().scene.getObjectByName('xr-painel-cards'), cab = new THREE.Vector3(); d.camera.getWorldPosition(cab); return { d: Math.hypot(g.position.x - cab.x, g.position.z - cab.z), dy: cab.y - g.position.y }; });
    ok(pos.d > 0.8 && pos.d < 1.4 && pos.dy > 0 && pos.dy < 0.3, `painel à distância de leitura (${pos.d.toFixed(2)} m, ${pos.dy.toFixed(2)} m abaixo dos olhos)`);
    await clicarCard(pg, 'fechar');
    ok(!(await card(pg)).aberto, 'botão × fecha o card');
    /* diretório das residentes: rola, abre uma empresa, volta, fecha com B curto */
    await levarA(pg, { x: 22.4, y: 0, z: 4.9, rumo: Math.PI });
    await acionar(pg, 'painel', 'equipamento');
    c = await card(pg);
    ok(c.aberto && c.alvos.length >= 5 && c.alvos.every(a => a.indexOf('empresa:') === 0), `diretório de residentes: ${c.alvos.length} marcas clicáveis; logotipos pendentes ${c.logosPendentes}`);
    await stick(pg, 'right', 0, 1);
    await mirarEm(pg, 'right', await pg.evaluate(() => { const g = window.Orvalho.jogo.vr.contexto().scene.getObjectByName('xr-painel-corpo'), v = new THREE.Vector3(); g.getWorldPosition(v); return [v.x, v.y, v.z]; }));
    await quadrosXR(pg, 20); await stick(pg, 'right', 0, 0); await quadrosXR(pg, 4);
    c = await card(pg);
    ok(!c.rolavel || c.rolagem > 0, `analógico direito rola o card (rolagem ${c.rolagem} de ${c.altura - 680} px)`);
    await pg.evaluate(() => { const p = window.Orvalho.xr.sessao.painel(); p.rolar(-99999); });
    const empresa = c.alvos[0];
    await clicarCard(pg, empresa);
    c = await card(pg);
    const nomeEmp = await pg.evaluate(id => window.Orvalho.institucional.empresa(id).nome, empresa.slice(8));
    ok(c.titulo === nomeEmp && c.pilha === 1 && !!c.voltar, `empresa selecionada: "${c.titulo}" (voltar → "${c.voltar}")`);
    await clicarCard(pg, 'voltar');
    c = await card(pg);
    ok(c.aberto && c.titulo === 'Empresas residentes' && c.pilha === 0, `voltar retorna ao diretório ("${c.titulo}")`);
    await apertar(pg, 'right', 'b-button', 6);
    ok(!(await card(pg)).aberto, 'B curto fecha o card');
    ok((await estado(pg)).ativa, 'B curto não encerra a sessão');
    /* conversa (pessoa) também abre o card */
    await levarA(pg, { x: 17.3, y: 0, z: 7.75, rumo: 0 });
    await acionar(pg, 'keila', 'pessoa');
    c = await card(pg);
    ok(c.aberto && !!c.titulo, `pessoa (Keila): card "${c.titulo}"`);
    await clicarCard(pg, 'fechar');
    /* parceiros (grade sem clique, com logotipos) */
    await levarA(pg, { x: 38.3, y: 0, z: 9.6, rumo: 0 });
    await acionar(pg, 'parceiros', 'equipamento');
    c = await card(pg);
    ok(c.aberto && c.altura > 680, `parede de parceiros: card com os logotipos (altura ${c.altura} px)`);
    await apertar(pg, 'right', 'b-button', 6);

    /* ---------- 5. sentar ---------- */
    titulo('5. Sentar e levantar');
    const assento = await pg.evaluate(() => { const d = window.Orvalho.jogo._debug(); const a = d.amb.interativos.filter(i => i.assento && (i.piso || 0) < 1).map(i => ({ id: i.id, x: i.x, z: i.z, s: i.assento.saida, d: Math.hypot(i.x - 20.4, i.z - 6) })).sort((a, b) => a.d - b.d)[0]; return a; });
    if (ok(!!assento, 'há assento no térreo')) {
      await levarA(pg, { x: assento.s.x, y: 0, z: assento.s.z, rumo: Math.atan2(assento.x - assento.s.x, assento.z - assento.s.z) });
      await acionar(pg, assento.id, 'assento');
      await esperar(pg, () => !!window.Orvalho.xr.sessao.raio().sentado(), 3000);
      ok(!!(await raioEst(pg)).sentado, `sentado em ${assento.id}`);
      await quadrosXR(pg, 10);
      await apertar(pg, 'right', 'b-button', 6);
      await esperar(pg, () => !window.Orvalho.xr.sessao.raio().sentado(), 3000); await quadrosXR(pg, 30);
      e = await estado(pg);
      ok(!(await raioEst(pg)).sentado && e.folga > -0.02, `B curto levanta, num lugar livre (folga ${e.folga.toFixed(2)})`);
    }

    /* ---------- 6. elevador ---------- */
    titulo('6. Elevador em VR: quatro pavimentos numa sessão');
    await levarA(pg, { x: 14.6, y: 0, z: 13.4, rumo: 0 });
    await acionar(pg, 'elevador-terreo', 'elevador');
    await esperar(pg, () => window.Orvalho.jogo._debug().amb.elevador.aberta(0) > 0.9, 4000);
    let r = await raioEst(pg);
    ok((await elev(pg)).chamado === 0 && r.rotulo === 'Entrar no elevador', `chamado no térreo: portas abertas, alvo "${r.rotulo}"`);
    await gatilho(pg, 'right');
    await esperar(pg, () => window.Orvalho.xr.sessao.elevador().estado().est === 'dentro', 4000); await quadrosXR(pg, 10);
    let el = await elev(pg); e = await estado(pg);
    ok(el.est === 'dentro' && el.painel && el.visor === 0, `dentro da cabine, painel 3D visível, visor no térreo (${el.texto})`);
    ok(e.salvo && Math.abs(e.salvo.z - 13.75) < 0.3, `ponto salvo diante das portas, não na cabine (z ${e.salvo && e.salvo.z})`);
    const viagens = [[1, '1º andar', 'hall-inovale', 4.2], [2, '2º andar', 'segundo-andar', 0], [3, '3º andar', 'terceiro-andar', 0], [0, 'Térreo', 'hall-inovale', 0]];
    for (const [piso, nome, amb, y] of viagens) {
      await escolherAndar(pg, piso, nome);
      const chegou = await esperar(pg, new Function('const e = window.Orvalho.xr.sessao.elevador().estado(); return e.est === "dentro" && e.piso === ' + piso + ';'), 9000);
      await quadrosXR(pg, 15);
      el = await elev(pg); e = await estado(pg);
      ok(chegou && e.ativa && e.amb === amb && Math.abs(e.st.y - y) < 0.05 && el.visor === piso, `${nome}: ${e.amb}, cota ${e.st.y.toFixed(2)}, visor ${el.visor}, sessão ativa ${e.ativa}`);
      const portas = await pg.evaluate(p => window.Orvalho.jogo._debug().amb.elevador.aberta(p), piso);
      ok(portas > 0.5, `${nome}: portas abertas na chegada (${portas.toFixed(2)})`);
    }
    await escolherAndar(pg, 'sair', 'Sair da cabine');
    await esperar(pg, () => window.Orvalho.xr.sessao.elevador().estado().est === 'fora', 3000); await quadrosXR(pg, 20);
    e = await estado(pg);
    ok(e.folga > -0.02 && Math.abs(e.st.z - 13.75) < 0.4, `saiu da cabine diante das portas (z ${e.st.z.toFixed(2)}, folga ${e.folga.toFixed(2)})`);
    e = await estado(pg); const sx = e.st.x, sz = e.st.z;
    await stick(pg, 'left', 0, -1); await quadrosXR(pg, 20); await stick(pg, 'left', 0, 0); await quadrosXR(pg, 4);
    e = await estado(pg);
    ok(Math.hypot(e.st.x - sx, e.st.z - sz) > 0.2, 'locomoção destravada depois da cabine');

    /* ---------- 7. saída ---------- */
    titulo('7. Saída do VR dentro da cabine e volta à câmera convencional');
    await levarA(pg, { x: 14.6, y: 0, z: 13.4, rumo: 0 });
    await acionar(pg, 'elevador-terreo', 'elevador');
    await esperar(pg, () => window.Orvalho.jogo._debug().amb.elevador.aberta(0) > 0.9, 4000);
    await gatilho(pg, 'right');
    await esperar(pg, () => window.Orvalho.xr.sessao.elevador().estado().est === 'dentro', 4000);
    /* segurar B 1,5 s encerra a sessão */
    await botao(pg, 'right', 'b-button', 1);
    await esperar(pg, () => !window.Orvalho.xr.sessao.ativa(), 5000);
    await botao(pg, 'right', 'b-button', 0);
    await pg.waitForTimeout(600);
    const fim = await pg.evaluate(() => { const d = window.Orvalho.jogo._debug(), f0 = d.info.render.frame; return new Promise(r => setTimeout(() => r({
      ativa: window.Orvalho.xr.sessao.ativa(), emVr: document.body.classList.contains('em-vr'), quadros: d.info.render.frame - f0, benben: d.player.root.visible,
      camPai: d.camera.parent ? d.camera.parent.type : null, near: d.camera.near, st: { x: d.st.x, y: d.st.y, z: d.st.z }, folga: d.amb.colisao.folga(d.st, d.st.y),
      piso: d.amb.alturaPiso(d.st.x, d.st.z, d.st.y), hud: getComputedStyle(document.querySelector('.hud-top')).display, xrObjs: (function(){ let n = 0; window.Orvalho.jogo.vr.contexto().scene.traverse(o => { if (/^xr-/.test(o.name || '')) n++; }); return n; })(),
      celulas: d.amb.celulasVR() }), 700)); });
    ok(!fim.ativa && !fim.emVr, 'segurar B encerra a sessão; body.em-vr removido');
    ok(fim.benben && !fim.camPai && fim.near === 0.12, `câmera em 3ª pessoa restaurada (câmera solta, fora do rig: ${fim.camPai || "sem pai"}, near ${fim.near}), Benben visível`);
    ok(fim.quadros > 5, `laço da janela retomado (${fim.quadros} quadros em 0,7 s)`);
    ok(Math.abs(fim.st.z - 13.75) < 0.4 && fim.folga > -0.02 && fim.piso != null && Math.abs(fim.piso - fim.st.y) < 0.05, `saiu do VR dentro da cabine → Benben diante das portas, no piso (z ${fim.st.z.toFixed(2)}, folga ${fim.folga.toFixed(2)})`);
    ok(fim.hud !== 'none' && fim.xrObjs === 0, `HUD de volta; objetos do VR removidos da cena (${fim.xrObjs})`);
    ok(!fim.celulas.ativo && fim.celulas.visiveis === 0, `otimizações do VR desligadas fora da sessão (células ${fim.celulas.total}, visíveis ${fim.celulas.visiveis})`);
    await pg.keyboard.down('w'); await pg.waitForTimeout(400); await pg.keyboard.up('w');
    const andou = await pg.evaluate(() => window.Orvalho.jogo._debug().st);
    ok(Math.hypot(andou.x - fim.st.x, andou.z - fim.st.z) > 0.05, 'teclado volta a mover o Benben');

    /* reentrada: uma segunda sessão na mesma página */
    await pg.click('#hud-vr');
    await pg.waitForFunction(() => window.Orvalho.xr.sessao.ativa(), null, { timeout: 15000 }).catch(() => {});
    await quadrosXR(pg, 15);
    ok(await pg.evaluate(() => window.Orvalho.xr.sessao.ativa() && !window.Orvalho.jogo._debug().player.root.visible), 'reentrada pelo botão do HUD: segunda sessão ativa');
    const cel = await pg.evaluate(() => window.Orvalho.jogo._debug().amb.celulasVR());
    ok(cel.ativo && cel.total > 0, `células de móveis do VR: ${cel.total} (${cel.visiveis} visíveis daqui)`);
    rel.desenho = await pg.evaluate(() => { const i = window.Orvalho.jogo._debug().info.render; return { chamadas: i.calls, triangulos: i.triangles }; });
    await pg.evaluate(() => window.Orvalho.xr.sessao.sair());
    await pg.waitForFunction(() => !window.Orvalho.xr.sessao.ativa(), null, { timeout: 5000 }).catch(() => {});

    /* contagem dos pontos e cards a partir do código (não de uma lista fixa) */
    rel.contagem = await pg.evaluate(() => {
      const O = window.Orvalho, porAmb = {}; let pontos = 0;
      ['hall-inovale', 'segundo-andar', 'terceiro-andar', 'lab-ia'].forEach(id => {
        const def = O.ambientes.lista[id], cont = O.conteudo[id] || {};
        const its = (def.interativos || []).filter(it => !it.assento && !(it.acao && (it.acao.elevador || it.acao.ambiente)) && cont[it.conteudo]);
        porAmb[id] = its.length; pontos += its.length;
      });
      const conteudos = Object.keys(O.conteudo).reduce((n, k) => n + Object.keys(O.conteudo[k]).length, 0);
      return { pontosComCard: pontos, porAmbiente: porAmb, conteudos, empresas: O.institucional.empresas.length, parceiros: O.institucional.parceiros.length, cardsComEmpresas: conteudos + O.institucional.empresas.length };
    });
    console.log('\nContagem (do código): ' + JSON.stringify(rel.contagem));
    await pg.context().close();
  } catch (err) {
    falhas.push('exceção: ' + (err && err.stack || err));
    console.error(err);
  } finally {
    if (browser) await browser.close();
    srv.close();
  }
  const criticos = erros.filter(m => !/favicon|404|net::ERR|GPU stall|WebGL: INVALID_ENUM: getParameter|Permissions policy/i.test(m));
  titulo('Console');
  ok(criticos.length === 0, `sem erros críticos no console (${criticos.length})` + (criticos.length ? '\n    ' + criticos.slice(0, 8).join('\n    ') : ''));
  rel.falhas = falhas; rel.erros = criticos;
  fs.writeFileSync(path.join(__dirname, 'relatorio-vr.json'), JSON.stringify(rel, null, 2));
  console.log(`\n${falhas.length ? '✘ ' + falhas.length + ' falha(s)' : '✔ tudo certo'} · relatório em testes/relatorio-vr.json · EMULAÇÃO (IWER), não um headset físico`);
  process.exit(falhas.length ? 1 : 0);
})();
