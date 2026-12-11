/* Benchmark de desempenho do Inovale Virtual (só desenvolvimento).
   Mede, num Chromium com a GPU da máquina (ANGLE), um percurso fixo pelos pontos da visita guiada em exploração livre (o Benben
   visível, NPCs, portas e som ligados): em cada ponto a câmera dá uma volta completa ao redor do Benben.

   Por quadro: intervalo entre quadros, CPU do laço (tempo dentro dos callbacks de requestAnimationFrame), tempo de GPU do
   render (EXT_disjoint_timer_query_webgl2, quando a GPU fornece), chamadas de desenho e triângulos.
   Por ambiente: memória do renderer (geometrias, texturas, programas), estimativa de memória de vídeo, heap JS depois de GC,
   inventário da cena. Também: entrada no jogo, trocas de ambiente (maior bloqueio da página), trocas repetidas (vazamento),
   perfil de CPU e amostragem de alocações no laço.

   O Chromium headless entrega no máximo ~60 quadros/s (o requestAnimationFrame segue a tela virtual). Por isso a medida de
   capacidade é o CUSTO do quadro: max(CPU, GPU) em ms. 16,7 ms = 60 fps; 8,3 ms = 120 fps.

   Uso:
     node testes/benchmark.js --rotulo=antes [--raiz=/outra/copia] [--qualidade=alta|automatica|...] [--dpr=1.25]
                              [--largura=1536 --altura=864] [--cpu=4] [--rapido] [--saida=arquivo.json]
   --raiz: serve outra cópia do jogo (ex.: a main exportada) para comparar nas mesmas condições.
   --cpu: desacelera a CPU (CDP) para simular um processador mais fraco. */
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright-core');
const { chromiumPath } = require('./navegador');

const arg = (n, d) => { const a = process.argv.find(x => x.startsWith('--' + n + '=')); return a ? a.split('=').slice(1).join('=') : (process.argv.includes('--' + n) ? true : d); };
const RAIZ = path.resolve(arg('raiz', path.join(__dirname, '..')));
const ROTULO = arg('rotulo', 'medicao'), QUALIDADE = arg('qualidade', 'alta'), DPR = +arg('dpr', 1.25);
const LARG = +arg('largura', 1536), ALT = +arg('altura', 864), CPU = +arg('cpu', 1), RAPIDO = !!arg('rapido', false);
const SAIDA = arg('saida', path.join(__dirname, `benchmark-${ROTULO}.json`));
const QUADROS = RAPIDO ? 120 : 240, AQUECER = RAPIDO ? 600 : 1200;
const TIPOS = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json',
  '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav' };

function servidor() {
  return new Promise(res => {
    const s = http.createServer((req, rsp) => {
      const f = path.join(RAIZ, decodeURIComponent(req.url.split('?')[0]).replace(/^\/$/, '/index.html'));
      if (!f.startsWith(RAIZ) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { rsp.writeHead(404); return rsp.end(); }
      rsp.writeHead(200, { 'Content-Type': TIPOS[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(rsp);
    }).listen(0, '127.0.0.1', () => res(s));
  });
}

/* ---------- dentro da página, antes de qualquer script ---------- */
function instrumentar(qualidade) {
  try {
    localStorage.setItem('orvalho-perfil', JSON.stringify({ nome: 'Teste', perguntado: true }));
    localStorage.setItem('orvalho-qualidade', qualidade);
    localStorage.setItem('orvalho-som-mudo', '1');
  } catch (e) {}
  const raf = window.requestAnimationFrame.bind(window);
  const B = window.__bench = { gravando: false, quadros: [], maiorCallback: 0, ultimoT: 0, desenhou: null, pendentes: [], gl: null, ext: null, doJogo: [], lidos: -1 };
  window.requestAnimationFrame = function (cb) {
    return raf(function (t) {
      const s = performance.now();
      try { cb(t); } finally {
        const d = performance.now() - s;
        if (d > B.maiorCallback) B.maiorCallback = d;
        if (B.desenhou) {   // este callback desenhou o quadro do jogo
          const q = B.desenhou; B.desenhou = null;
          q.cpu = d; q.dt = B.ultimoT ? t - B.ultimoT : 0; B.ultimoT = t;
          if (B.gravando) B.quadros.push(q);
        }
        coletarGPU();
      }
    });
  };
  function coletarGPU() {
    const gl = B.gl, ext = B.ext; if (!gl || !ext) return;
    /* o jogo (desde 11/12/2026) mede a GPU do próprio render para o ajuste automático: só cabe uma consulta de tempo
       aberta por vez, então nos quadros em que a dele está aberta o tempo vem de Orvalho.desempenho.gpu(), na ordem */
    const D = window.Orvalho && Orvalho.desempenho && Orvalho.desempenho.gpu && Orvalho.desempenho.gpu();
    if (D && D.total != null) {
      if (B.lidos < 0) B.lidos = D.total;
      while (B.lidos < D.total) { const v = D[D.length - (D.total - B.lidos)]; const reg = B.doJogo.shift(); if (reg) reg.gpu = v; B.lidos++; }
      while (B.doJogo.length > 12) B.doJogo.shift();
    }
    if (gl.getParameter(ext.GPU_DISJOINT_EXT)) { B.pendentes.forEach(p => { gl.deleteQuery(p.q); p.reg.gpu = null; }); B.pendentes = []; return; }
    while (B.pendentes.length && gl.getQueryParameter(B.pendentes[0].q, gl.QUERY_RESULT_AVAILABLE)) {
      const p = B.pendentes.shift(); p.reg.gpu = gl.getQueryParameter(p.q, gl.QUERY_RESULT) / 1e6; gl.deleteQuery(p.q);
    }
  }
  B.instalar = function () {
    const r = Orvalho.jogo._debug().renderer; if (!r || r.__bench) return;
    r.__bench = true;
    const gl = B.gl = r.getContext(); B.ext = gl.getExtension('EXT_disjoint_timer_query_webgl2');
    const render = r.render.bind(r);
    r.render = function (s, c) {
      let q = null;
      const doJogo = !!(B.ext && gl.getQuery(B.ext.TIME_ELAPSED_EXT, gl.CURRENT_QUERY));
      if (B.ext && !doJogo && B.pendentes.length < 30 && !r.xr.isPresenting) { q = gl.createQuery(); gl.beginQuery(B.ext.TIME_ELAPSED_EXT, q); }
      render(s, c);
      if (q) gl.endQuery(B.ext.TIME_ELAPSED_EXT);
      const reg = { calls: r.info.render.calls, tris: r.info.render.triangles, gpu: undefined };
      if (q) B.pendentes.push({ q, reg });
      else if (doJogo) B.doJogo.push(reg);
      B.desenhou = reg;
    };
  };
}

/* ---------- utilidades na página ---------- */
function inventario() {
  const d = Orvalho.jogo._debug(), r = d.renderer, cena = d.amb.grupo.parent;
  const geos = new Set(), mats = new Set(), texs = new Set();
  let malhas = 0, visiveis = 0, triCena = 0, instancias = 0, transparentes = 0, contornos = 0;
  cena.traverse(o => {
    if (!o.isMesh && !o.isSprite && !o.isLine && !o.isPoints) return;
    malhas++;
    let vis = true; for (let p = o; p; p = p.parent) if (!p.visible) { vis = false; break; }
    if (vis) visiveis++;
    if (o.geometry) {
      geos.add(o.geometry);
      const g = o.geometry, n = g.index ? g.index.count / 3 : (g.attributes.position ? g.attributes.position.count / 3 : 0);
      const k = o.isInstancedMesh ? o.count : 1; if (vis) triCena += n * k; if (o.isInstancedMesh) instancias += o.count;
    }
    [].concat(o.material || []).forEach(m => {
      mats.add(m); if (m.transparent) transparentes++;
      if (m.side === THREE.BackSide && m.type === 'MeshBasicMaterial') contornos++;
      Object.keys(m).forEach(k => { const v = m[k]; if (v && v.isTexture) texs.add(v); });
    });
  });
  /* conta cada buffer uma vez: geometrias diferentes podem dividir os mesmos atributos (ex.: o contorno dos lotes) */
  let bytesGeo = 0; const buffers = new Set();
  const somar = a => { if (a && a.array && !buffers.has(a.array)) { buffers.add(a.array); bytesGeo += a.array.byteLength; } };
  geos.forEach(g => {
    Object.values(g.attributes).forEach(somar);
    if (g.index) somar(g.index);
    if (g.morphAttributes) Object.values(g.morphAttributes).forEach(l => l.forEach(somar));
  });
  let bytesTex = 0;
  const todasTex = new Set(texs); if (cena.environment) todasTex.add(cena.environment);
  todasTex.forEach(t => {
    const im = t.image; if (!im) return;
    const w = im.width || (im.image && im.image.width) || 0, h = im.height || (im.image && im.image.height) || 0;
    const mip = t.generateMipmaps && t.minFilter !== THREE.LinearFilter && t.minFilter !== THREE.NearestFilter ? 4 / 3 : 1;
    bytesTex += w * h * 4 * mip * (t.isCubeTexture ? 6 : 1);
  });
  /* framebuffer: cor + profundidade; com MSAA, mais a cópia multiamostrada */
  const c = r.domElement, gl = r.getContext(), aa = gl.getContextAttributes().antialias ? 4 : 0;
  const bytesFB = c.width * c.height * 8 * (1 + aa);
  const npcs = d.amb.npcs ? d.amb.npcs.lista().length : 0;
  let malhasNpc = 0; if (d.amb.npcs) d.amb.npcs.grupo.traverse(o => { if (o.isMesh) malhasNpc++; });
  return {
    ambiente: d.amb.def.id, malhas, visiveis, triangulosCena: Math.round(triCena), instancias, transparentes, contornos,
    geometriasUnicas: geos.size, materiaisUnicos: mats.size, texturasUnicas: texs.size, npcs, malhasNpc,
    programas: r.info.programs ? r.info.programs.length : null,
    memoria: { geometrias: r.info.memory.geometries, texturas: r.info.memory.textures },
    vramMB: { geometria: +(bytesGeo / 1048576).toFixed(1), texturas: +(bytesTex / 1048576).toFixed(1), framebuffer: +(bytesFB / 1048576).toFixed(1),
      total: +((bytesGeo + bytesTex + bytesFB) / 1048576).toFixed(1) },
    canvas: [c.width, c.height], dpr: r.getPixelRatio(), antialias: !!aa
  };
}

function estatisticas(qs) {
  const ord = (a) => a.slice().sort((x, y) => x - y), pct = (a, p) => a.length ? a[Math.min(a.length - 1, Math.ceil(a.length * p) - 1)] : null;
  const dts = qs.map(q => q.dt).filter(x => x > 0), cpus = qs.map(q => q.cpu), gpus = qs.map(q => q.gpu).filter(x => x != null && x > 0);
  const custo = qs.map(q => Math.max(q.cpu, q.gpu || 0));
  const sd = ord(dts), sc = ord(cpus), sg = ord(gpus), sk = ord(custo);
  const media = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null;
  const fps = dts.length ? 1000 / media(dts) : null;
  /* 1% low: fps médio do 1% de quadros mais lentos */
  const piores = sd.slice(Math.floor(sd.length * 0.99));
  const r1 = x => x == null ? null : +x.toFixed(2);
  return {
    quadros: qs.length, fps: r1(fps), fps1Low: piores.length ? r1(1000 / media(piores)) : null,
    intervalo: { p50: r1(pct(sd, 0.5)), p95: r1(pct(sd, 0.95)), p99: r1(pct(sd, 0.99)), max: r1(sd[sd.length - 1]) },
    cpu: { media: r1(media(cpus)), p50: r1(pct(sc, 0.5)), p95: r1(pct(sc, 0.95)), p99: r1(pct(sc, 0.99)), max: r1(sc[sc.length - 1]) },
    gpu: gpus.length ? { media: r1(media(gpus)), p50: r1(pct(sg, 0.5)), p95: r1(pct(sg, 0.95)), p99: r1(pct(sg, 0.99)), max: r1(sg[sg.length - 1]), amostras: gpus.length } : null,
    custo: { media: r1(media(custo)), p50: r1(pct(sk, 0.5)), p95: r1(pct(sk, 0.95)), p99: r1(pct(sk, 0.99)) },
    fpsCapacidade: r1(1000 / media(custo)),
    lentos: { acima33ms: dts.filter(x => x > 33.4).length, acima50ms: dts.filter(x => x > 50).length },
    calls: { media: Math.round(media(qs.map(q => q.calls))), max: Math.max(...qs.map(q => q.calls)) },
    triangulos: { media: Math.round(media(qs.map(q => q.tris))), max: Math.max(...qs.map(q => q.tris)) }
  };
}

async function principal() {
  const srv = await servidor(), url = `http://127.0.0.1:${srv.address().port}/index.html`;
  const browser = await chromium.launch({ executablePath: chromiumPath(), headless: true,
    args: ['--use-gl=angle', '--use-angle=' + ({ win32: 'd3d11', darwin: 'metal', linux: 'gl' }[process.platform] || 'default'), '--ignore-gpu-blocklist', '--enable-gpu', '--enable-precise-memory-info', '--js-flags=--expose-gc'] });
  const ctx = await browser.newContext({ viewport: { width: LARG, height: ALT }, deviceScaleFactor: DPR });
  await ctx.addInitScript(instrumentar, QUALIDADE);
  const page = await ctx.newPage();
  const erros = []; page.on('pageerror', e => erros.push(e.message)); page.on('console', m => { if (m.type() === 'error') erros.push(m.text()); });
  const cdp = await ctx.newCDPSession(page);
  if (CPU > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: CPU });
  const rel = { rotulo: ROTULO, data: new Date().toISOString(), raiz: RAIZ, condicoes: { viewport: [LARG, ALT], dpr: DPR, qualidade: QUALIDADE, cpuLenta: CPU, quadrosPorPonto: QUADROS }, pontos: [], ambientes: {}, transicoes: [] };
  const log = (...a) => console.log(...a);

  await page.goto(url);
  await page.waitForFunction(() => window.Orvalho && Orvalho.jogo && document.getElementById('btn-entrar'));
  rel.gpu = await page.evaluate(() => { const c = document.createElement('canvas').getContext('webgl2'), e = c.getExtension('WEBGL_debug_renderer_info'); return e ? c.getParameter(e.UNMASKED_RENDERER_WEBGL) : '?'; });
  log(`[benchmark] ${ROTULO} · ${rel.gpu} · ${LARG}×${ALT} @${DPR} · qualidade ${QUALIDADE}${CPU > 1 ? ' · CPU ' + CPU + '× mais lenta' : ''}`);

  /* ---------- entrada no jogo ---------- */
  const t0 = Date.now();
  await page.evaluate(() => { window.__bench.maiorCallback = 0; document.getElementById('btn-entrar').click(); });
  await page.waitForFunction(() => Orvalho.jogo.ativo() && document.getElementById('veu').hidden, null, { timeout: 60000 });
  rel.entrada = { ms: Date.now() - t0, maiorBloqueio_ms: +(await page.evaluate(() => window.__bench.maiorCallback)).toFixed(1) };
  await page.evaluate(() => window.__bench.instalar());
  log(`entrada: ${rel.entrada.ms} ms até o véu sumir · maior bloqueio ${rel.entrada.maiorBloqueio_ms} ms`);

  const pontos = await page.evaluate(() => Orvalho.visitaGuiada.pontos.map(p => ({ id: p.id, ambiente: p.ambiente, x: p.posicao.x, y: p.posicao.y, z: p.posicao.z, rumo: p.rumo })));

  async function irPara(amb, p) {
    const atual = await page.evaluate(() => Orvalho.jogo.ambienteAtual());
    if (atual === amb) return null;
    await page.evaluate(() => { window.__bench.maiorCallback = 0; });
    const ini = Date.now();
    await page.evaluate(([a, p]) => Orvalho.jogo.irPara(a, { x: p.x, y: p.y, z: p.z, rumo: p.rumo * Math.PI / 180 }), [amb, p]);
    await page.waitForFunction(a => Orvalho.jogo.ambienteAtual() === a && document.getElementById('veu').hidden, amb, { timeout: 60000 });
    const ms = Date.now() - ini, bloqueio = await page.evaluate(() => window.__bench.maiorCallback);
    /* travadas logo depois de chegar (shaders e texturas vistos pela 1ª vez) */
    await page.evaluate(() => { const B = window.__bench; B.quadros = []; B.gravando = true; });
    await page.evaluate(() => new Promise(r => { const y0 = Orvalho.jogo._debug().cam.yaw, t0 = performance.now(); (function f(){ const k = (performance.now() - t0) / 3000; Orvalho.jogo._debug().cam.yaw = y0 + k * Math.PI * 2; if (k < 1) requestAnimationFrame(f); else r(); })(); }));
    const qs = await page.evaluate(() => { const B = window.__bench; B.gravando = false; return B.quadros; });
    const tr = { de: atual, para: amb, ms, maiorBloqueio_ms: +bloqueio.toFixed(1), voltaInicial: { maiorIntervalo_ms: +Math.max(...qs.map(q => q.dt)).toFixed(1), acima50ms: qs.filter(q => q.dt > 50).length } };
    rel.transicoes.push(tr);
    log(`troca ${atual} → ${amb}: ${ms} ms · bloqueio ${tr.maiorBloqueio_ms} ms · maior quadro na 1ª volta ${tr.voltaInicial.maiorIntervalo_ms} ms`);
    return tr;
  }

  async function medirAmbiente(amb) {
    if (rel.ambientes[amb]) return;
    await cdp.send('HeapProfiler.collectGarbage');
    const inv = await page.evaluate(inventario);
    const heap = (await cdp.send('Runtime.getHeapUsage')).usedSize;
    inv.heapJS_MB = +(heap / 1048576).toFixed(1);
    rel.ambientes[amb] = inv;
    log(`  ${amb}: ${inv.malhas} objetos (${inv.visiveis} visíveis), ${(inv.triangulosCena / 1e6).toFixed(2)} M triângulos na cena, ${inv.materiaisUnicos} materiais, ${inv.geometriasUnicas} geometrias, ${inv.programas} programas, ${inv.npcs} NPCs (${inv.malhasNpc} malhas), VRAM ~${inv.vramMB.total} MB, heap ${inv.heapJS_MB} MB`);
  }

  async function orbitar(p) {
    await page.evaluate(p => {
      const d = Orvalho.jogo._debug(), st = d.st;
      st.x = p.x; st.z = p.z; st.y = p.y; st.vx = st.vz = 0; st.rumo = p.rumo * Math.PI / 180;
      d.cam.yaw = st.rumo + Math.PI;
    }, p);
    await page.waitForTimeout(AQUECER);
    await page.evaluate(n => { const B = window.__bench; B.quadros = []; B.gravando = true; B.alvo = n; }, QUADROS);
    await page.evaluate(n => new Promise(r => {
      const d = Orvalho.jogo._debug(), y0 = d.cam.yaw; let i = 0;
      (function f(){ d.cam.yaw = y0 + (i++ / n) * Math.PI * 2; if (window.__bench.quadros.length < n) requestAnimationFrame(f); else r(); })();
    }), QUADROS);
    await page.waitForTimeout(150);   // últimas consultas de GPU
    return await page.evaluate(() => { const B = window.__bench; B.gravando = false; return B.quadros; });
  }

  /* ---------- percurso: pontos da visita em exploração livre ---------- */
  const todos = [];
  for (const p of pontos) {
    await irPara(p.ambiente, p);
    await medirAmbiente(p.ambiente);
    const qs = await orbitar(p);
    todos.push(...qs);
    const e = estatisticas(qs);
    rel.pontos.push(Object.assign({ id: p.id, ambiente: p.ambiente }, e));
    log(`${p.id.padEnd(20)} fps ${String(e.fps).padStart(5)} · 1%low ${String(e.fps1Low).padStart(5)} · CPU ${e.cpu.media} ms (p99 ${e.cpu.p99}) · GPU ${e.gpu ? e.gpu.media + ' ms (p99 ' + e.gpu.p99 + ')' : '—'} · custo ${e.custo.media} ms ≈ ${e.fpsCapacidade} fps · ${e.calls.media} calls · ${(e.triangulos.media / 1e6).toFixed(2)} M tri`);
    if (RAPIDO && rel.pontos.length >= 6) break;
  }
  rel.geral = estatisticas(todos);
  const porAmb = {};
  rel.pontos.forEach(p => { (porAmb[p.ambiente] = porAmb[p.ambiente] || []).push(p); });

  /* ---------- andar: colisão, NPCs e passos com o Benben em movimento (Hall, perto da recepção) ---------- */
  await irPara('hall-inovale', pontos.find(p => p.id === 'hall'));
  await page.evaluate(() => { const st = Orvalho.jogo._debug().st; st.x = 24.5; st.z = 3.2; st.y = 0; Orvalho.jogo._debug().cam.yaw = Math.PI; });
  await page.waitForTimeout(600);
  await page.evaluate(() => { const B = window.__bench; B.quadros = []; B.gravando = true; });
  for (const [x, z, ms] of [[0, 1, 1500], [1, 0.3, 1500], [0, -1, 1500], [-1, -0.2, 1500]]) { await page.evaluate(([x, z]) => Orvalho.jogo.mover(x, z, true), [x, z]); await page.waitForTimeout(ms); }
  await page.evaluate(() => Orvalho.jogo.mover(0, 0, false));
  rel.andando = estatisticas(await page.evaluate(() => { const B = window.__bench; B.gravando = false; return B.quadros; }));
  log(`andando no Hall: fps ${rel.andando.fps} · CPU ${rel.andando.cpu.media} ms (p99 ${rel.andando.cpu.p99}) · GPU ${rel.andando.gpu ? rel.andando.gpu.media : '—'} ms · ${rel.andando.calls.media} calls`);

  /* ---------- perfil de CPU e alocações (Hall, ponto do hall, uma volta) ---------- */
  await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 200 });
  await cdp.send('HeapProfiler.enable');
  await cdp.send('HeapProfiler.startSampling', { samplingInterval: 2048, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true });
  await cdp.send('Profiler.start');
  const tPerfil = Date.now();
  await orbitar(pontos.find(p => p.id === 'hall'));
  const segPerfil = (Date.now() - tPerfil) / 1000;
  const { profile } = await cdp.send('Profiler.stop');
  const { profile: aloc } = await cdp.send('HeapProfiler.stopSampling');
  const self = {}; const dtAmostra = {};
  profile.samples.forEach((id, i) => { dtAmostra[id] = (dtAmostra[id] || 0) + (profile.timeDeltas[i] || 0); });
  profile.nodes.forEach(n => { const f = n.callFrame, k = `${f.functionName || '(anônima)'} ${path.basename(f.url || '')}:${f.lineNumber + 1}:${f.columnNumber + 1}`; self[k] = (self[k] || 0) + (dtAmostra[n.id] || 0); });
  const totalAmostras = Object.values(self).reduce((a, b) => a + b, 0);
  rel.perfilCPU = Object.entries(self).filter(([k]) => !/^\((idle|program|garbage collector)\)/.test(k) || true).sort((a, b) => b[1] - a[1]).slice(0, 30)
    .map(([k, us]) => ({ funcao: k, ms: +(us / 1000).toFixed(1), pct: +(100 * us / totalAmostras).toFixed(1) }));
  let totalAloc = 0; const porFunc = {};
  (function walk(n){ const f = n.callFrame, k = `${f.functionName || '(anônima)'} ${path.basename(f.url || '')}:${f.lineNumber + 1}:${f.columnNumber + 1}`; porFunc[k] = (porFunc[k] || 0) + n.selfSize; totalAloc += n.selfSize; (n.children || []).forEach(walk); })(aloc.head);
  rel.alocacoes = { kBporSegundo: +(totalAloc / 1024 / segPerfil).toFixed(1), principais: Object.entries(porFunc).sort((a, b) => b[1] - a[1]).slice(0, 15).map(([k, b]) => ({ funcao: k, kB: +(b / 1024).toFixed(1) })) };
  log(`alocações no laço: ~${rel.alocacoes.kBporSegundo} kB/s`);

  /* ---------- trocas repetidas: vazamento ---------- */
  const ciclo = ['terceiro-andar', 'segundo-andar', 'hall-inovale'];
  const mem = async () => { await cdp.send('HeapProfiler.collectGarbage'); const h = (await cdp.send('Runtime.getHeapUsage')).usedSize; const m = await page.evaluate(() => { const r = Orvalho.jogo._debug().renderer; return { geo: r.info.memory.geometries, tex: r.info.memory.textures, prog: r.info.programs.length }; }); return Object.assign(m, { heapMB: +(h / 1048576).toFixed(1) }); };
  rel.vazamento = { antes: await mem() };
  for (let i = 0; i < (RAPIDO ? 1 : 3); i++) for (const a of ciclo) {
    const p = pontos.find(q => q.ambiente === a);
    await page.evaluate(([a, p]) => Orvalho.jogo.irPara(a, { x: p.x, y: p.y, z: p.z, rumo: 0 }), [a, p]);
    await page.waitForFunction(a => Orvalho.jogo.ambienteAtual() === a && document.getElementById('veu').hidden, a, { timeout: 60000 });
    await page.waitForTimeout(400);
  }
  rel.vazamento.depois = await mem();
  log(`trocas repetidas: antes ${JSON.stringify(rel.vazamento.antes)} · depois ${JSON.stringify(rel.vazamento.depois)}`);

  rel.desempenhoAuto = await page.evaluate(() => Orvalho.desempenho && Orvalho.desempenho.estado && Orvalho.desempenho.estado());
  rel.errosConsole = erros;
  log(`\nGERAL: fps ${rel.geral.fps} · 1%low ${rel.geral.fps1Low} · CPU ${rel.geral.cpu.media} ms (p99 ${rel.geral.cpu.p99}) · GPU ${rel.geral.gpu ? rel.geral.gpu.media + ' ms (p99 ' + rel.geral.gpu.p99 + ')' : '—'} · custo ${rel.geral.custo.media} ms ≈ ${rel.geral.fpsCapacidade} fps · ${rel.geral.calls.media} calls (máx ${rel.geral.calls.max}) · ${(rel.geral.triangulos.media / 1e6).toFixed(2)} M tri (máx ${(rel.geral.triangulos.max / 1e6).toFixed(2)})`);
  log(`erros de console: ${erros.length}${erros.length ? ' · ' + erros.slice(0, 3).join(' | ') : ''}`);
  fs.writeFileSync(SAIDA, JSON.stringify(rel, null, 1));
  log(`relatório: ${SAIDA}`);
  await browser.close(); srv.close();
}

module.exports = { instrumentar, inventario, estatisticas, servidor };
if (require.main === module) principal().catch(e => { console.error(e); process.exit(1); });
