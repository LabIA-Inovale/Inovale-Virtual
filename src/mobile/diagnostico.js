/* Amostragem opcional do renderer. O jogo só fornece amostras enquanto o visitante
   mantém o diagnóstico aberto. A leitura de capacidades acontece uma vez por abertura. */
(function(O){
  var painel = document.getElementById('diag-grafico'), saida = document.getElementById('diag-valores');
  var retorno = document.getElementById('diag-retorno'), copiar = document.getElementById('diag-copiar');
  if (!painel) return;
  var frames = [], cpus = [], ultimo = 0, gpu = '';
  var nomes = { automatica: 'Automática', ultraleve: 'Ultraleve', desempenho: 'Desempenho', equilibrada: 'Equilibrada', alta: 'Alta qualidade' };
  function renderizador(){ var c = O.jogo.foto.contexto(); return c && c.renderer; }
  function capacidade(r){
    var gl = r.getContext(), ext = gl.getExtension('WEBGL_debug_renderer_info');
    var dispositivo = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
    return (r.capabilities.isWebGL2 ? 'WebGL 2' : 'WebGL 1') + ' · ' + dispositivo +
      '\nLimite de textura ' + r.capabilities.maxTextureSize + ' px · anisotropia ' +
      (r.capabilities.getMaxAnisotropy() || 1) + '× · antialiasing ' + (gl.getContextAttributes().antialias ? 'ativo' : 'indisponível');
  }
  function atualizar(){
    var r = renderizador(); if (!r || r.getContext().isContextLost()) return;
    if (!gpu) gpu = capacidade(r);
    var e = O.desempenho.estado(), info = r.info, c = r.domElement, n = frames.length, m = e.janela;
    var medias = n ? frames.reduce(function(a, b){ return a + b; }, 0) / n : 0;
    var tempos = n ? frames.slice().sort(function(a, b){ return a - b; }) : null;
    var p95 = tempos ? tempos[Math.ceil(n * 0.95) - 1] : m && m.p95;
    var p99 = tempos ? tempos[Math.ceil(n * 0.99) - 1] : m && m.p99;
    var cpu = n ? cpus.slice().sort(function(a, b){ return a - b; })[Math.ceil(n * 0.9) - 1] : m && m.cpu90;
    var fps = medias ? Math.round(1000 / medias) : m ? Math.round(m.fps) : '…';
    var dados = [
      'Perfil ' + nomes[e.perfil] + ' · detalhe ' + ['original', 'distante', 'distante reforçado'][e.nivel] + (e.meta ? ' · alvo ' + e.meta + ' FPS' : ''),
      'FPS ' + fps + (p95 ? ' · quadro p95 ' + p95.toFixed(1) + ' ms' : '') + (cpu ? ' · CPU p90 ' + cpu.toFixed(1) + ' ms' : ''),
      p99 ? 'Quadro p99 ' + p99.toFixed(1) + ' ms' : '',
      'Resolução ' + c.width + ' × ' + c.height + ' · DPR ' + r.getPixelRatio().toFixed(2) + ' / ' + (window.devicePixelRatio || 1).toFixed(2),
      'Draw calls ' + info.render.calls + ' · triângulos ' + info.render.triangles.toLocaleString('pt-BR'),
      'Geometrias ' + info.memory.geometries + ' · texturas ' + info.memory.textures,
      'Ambiente ' + O.jogo.ambienteAtual(),
      gpu
    ];
    if (navigator.deviceMemory) dados.push('Memória informada pelo navegador ' + navigator.deviceMemory + ' GB');
    var heap = performance.memory;
    if (heap && heap.usedJSHeapSize) dados.push('Heap JS ' + Math.round(heap.usedJSHeapSize / 1048576) + ' MB');
    saida.textContent = dados.filter(Boolean).join('\n');
  }
  painel.addEventListener('toggle', function(){
    gpu = ''; retorno.textContent = ''; frames.length = cpus.length = 0; ultimo = 0;
    if (painel.open) atualizar();
  });
  function copiarSelecao(){
    var campo = document.createElement('textarea');
    campo.value = saida.textContent; campo.readOnly = true; campo.style.position = 'fixed';
    painel.appendChild(campo); campo.select();
    try {
      if (document.execCommand('copy')) { campo.remove(); retorno.textContent = 'Diagnóstico copiado.'; return; }
    } catch (e) {}
    campo.remove();
    var faixa = document.createRange(); faixa.selectNodeContents(saida);
    var selecao = window.getSelection(); selecao.removeAllRanges(); selecao.addRange(faixa);
    retorno.textContent = 'Texto selecionado para copiar.';
  }
  copiar.addEventListener('click', function(){
    atualizar();
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(saida.textContent).then(function(){ retorno.textContent = 'Diagnóstico copiado.'; }, copiarSelecao);
    } else copiarSelecao();
  });
  /* ---------- painel de desempenho: ?debug=performance (11/12/2026) ----------
     Mostrador fixo no canto da tela, durante o jogo, para medir no aparelho real (ex.: o notebook Avell): quadros (média,
     1% mais lentos, percentis), CPU do laço, GPU (consulta de tempo do WebGL 2, quando o navegador oferece), chamadas de
     desenho, triângulos, memória do renderer e estimativa de memória de vídeo, perfil e ajustes automáticos, NPCs
     atualizados/fora da vista/em LOD, lotes e células ocultas por parede. "Copiar" leva o texto (e o histórico do ajuste).
     Fora desse endereço, nada disto existe: nenhum custo para o visitante. */
  var DEBUG = /(^|[?&])debug=performance(&|$)/.test(location.search);
  var hud = null, hudTexto = null, hudGrafico = null, hudTempos = [], hudCpu = [], hudGpu = [], hudUlt = 0, hudGpuInfo = '';
  function vramEstimada(r, cena){
    var buffers = new Set(), texs = new Set(), geo = 0, tex = 0;
    cena.traverse(function(o){
      if (o.geometry && (o.visible !== false)) {
        var g = o.geometry;
        Object.keys(g.attributes).forEach(function(k){ var a = g.attributes[k]; if (a.array && !buffers.has(a.array)) { buffers.add(a.array); geo += a.array.byteLength; } });
        if (g.index && !buffers.has(g.index.array)) { buffers.add(g.index.array); geo += g.index.array.byteLength; }
      }
      [].concat(o.material || []).forEach(function(m){ Object.keys(m).forEach(function(k){ var v = m[k]; if (v && v.isTexture) texs.add(v); }); });
    });
    texs.forEach(function(t){
      var im = t.image; if (!im) return;
      var w = im.width || 0, h = im.height || 0, mip = t.generateMipmaps && t.minFilter !== THREE.LinearFilter && t.minFilter !== THREE.NearestFilter ? 4 / 3 : 1;
      tex += w * h * 4 * mip * (t.isCubeTexture ? 6 : 1);
    });
    var c = r.domElement, aa = r.getContext().getContextAttributes().antialias ? 4 : 0, fb = c.width * c.height * 8 * (1 + aa);
    return { geo: geo / 1048576, tex: tex / 1048576, fb: fb / 1048576 };
  }
  function pct(a, p){ if (!a.length) return 0; var s = a.slice().sort(function(x, y){ return x - y; }); return s[Math.min(s.length - 1, Math.ceil(s.length * p) - 1)]; }
  function media(a){ return a.length ? a.reduce(function(x, y){ return x + y; }, 0) / a.length : 0; }
  function criarHud(){
    hud = document.createElement('div'); hud.id = 'painel-desempenho';
    hud.style.cssText = 'position:fixed;left:8px;top:8px;z-index:9999;max-width:min(430px,calc(100vw - 16px));padding:8px 10px;border-radius:12px;' +
      'background:rgba(10,22,34,.82);color:#e9f6ff;font:600 11px/1.4 ui-monospace,Menlo,Consolas,monospace;pointer-events:auto;' +
      'box-shadow:0 4px 18px rgba(0,0,0,.35);backdrop-filter:blur(4px)';
    hudGrafico = document.createElement('canvas'); hudGrafico.width = 400; hudGrafico.height = 54;
    hudGrafico.style.cssText = 'display:block;width:100%;height:54px;margin:2px 0 6px;border-radius:6px;background:rgba(255,255,255,.06)';
    hudTexto = document.createElement('pre'); hudTexto.style.cssText = 'margin:0;white-space:pre-wrap;font:inherit';
    var barra = document.createElement('div'); barra.style.cssText = 'display:flex;gap:6px;margin-top:6px';
    function botao(rot, fn){ var b = document.createElement('button'); b.type = 'button'; b.textContent = rot;
      b.style.cssText = 'font:700 11px system-ui;padding:3px 8px;border-radius:8px;border:1px solid #7fc7ff;background:#163049;color:#e9f6ff;cursor:pointer';
      b.addEventListener('click', fn); barra.appendChild(b); return b; }
    botao('Copiar', function(){
      var e = O.desempenho.estado(), txt = hudTexto.textContent + '\nAjustes: ' + JSON.stringify(e.historico) + '\nAprendido: ' + JSON.stringify(e.aprendido);
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt);
    });
    botao('Zerar', function(){ hudTempos.length = hudCpu.length = 0; });
    var min = botao('–', function(){ var f = hudTexto.style.display === 'none'; hudTexto.style.display = hudGrafico.style.display = f ? '' : 'none'; min.textContent = f ? '–' : '+'; });
    hud.appendChild(hudGrafico); hud.appendChild(hudTexto); hud.appendChild(barra);
    document.body.appendChild(hud);
  }
  function desenharGrafico(){
    var g = hudGrafico.getContext('2d'), W = hudGrafico.width, H = hudGrafico.height, n = hudTempos.length;
    g.clearRect(0, 0, W, H);
    var escala = H / 50;   // 0–50 ms
    [16.7, 33.3].forEach(function(v, i){ g.strokeStyle = i ? 'rgba(255,120,120,.55)' : 'rgba(120,255,170,.55)'; g.beginPath(); g.moveTo(0, H - v * escala); g.lineTo(W, H - v * escala); g.stroke(); });
    function linha(a, cor){
      if (!a.length) return; var m = a.length, passo = W / 239;
      g.strokeStyle = cor; g.beginPath();
      for (var i = 0; i < m; i++) { var x = W - (m - 1 - i) * passo, y = H - Math.min(50, a[i]) * escala; if (i) g.lineTo(x, y); else g.moveTo(x, y); }
      g.stroke();
    }
    linha(hudTempos, '#ffffff'); linha(hudCpu, '#ffd36b'); linha(hudGpu, '#6fd0ff');
  }
  function atualizarHud(){
    var r = renderizador(); if (!r || r.getContext().isContextLost()) return;
    var g = O.desempenho.gpu(); hudGpu = g || []; hudGpuInfo = g ? '' : 'GPU: consulta de tempo indisponível neste navegador';
    var e = O.desempenho.estado(), info = r.info, c = r.domElement, d = O.jogo._debug ? O.jogo._debug() : null;
    var fps = hudTempos.length ? 1000 / media(hudTempos) : 0;
    var lentos = hudTempos.slice().sort(function(a, b){ return b - a; }), um = lentos.slice(0, Math.max(1, Math.ceil(lentos.length * 0.01)));
    var low = um.length ? 1000 / media(um) : 0;
    var linhas = [
      'Inovale Virtual · desempenho (?debug=performance)',
      'FPS ' + fps.toFixed(0) + ' · 1% low ' + low.toFixed(0) + ' · quadro p50 ' + pct(hudTempos, 0.5).toFixed(1) + ' p95 ' + pct(hudTempos, 0.95).toFixed(1) + ' p99 ' + pct(hudTempos, 0.99).toFixed(1) + ' ms',
      'CPU (laço) média ' + media(hudCpu).toFixed(2) + ' · p95 ' + pct(hudCpu, 0.95).toFixed(2) + ' ms' +
        (hudGpu.length ? ' · GPU média ' + media(hudGpu).toFixed(2) + ' · p95 ' + pct(hudGpu, 0.95).toFixed(2) + ' ms' : ''),
      'Chamadas ' + info.render.calls + ' · triângulos ' + info.render.triangles.toLocaleString('pt-BR') + ' · programas ' + info.programs.length,
      'Geometrias ' + info.memory.geometries + ' · texturas ' + info.memory.textures,
      'Tela ' + c.width + '×' + c.height + ' (' + (c.width * c.height / 1e6).toFixed(2) + ' Mpx) · DPR ' + r.getPixelRatio().toFixed(2) + ' (teto ' + (e.teto || 0).toFixed(2) + ', piso ' + (e.piso || 0).toFixed(2) + ') · MSAA ' + (r.getContext().getContextAttributes().antialias ? '4×' : 'não'),
      'Perfil ' + (nomes[e.perfil] || e.perfil) + ' · detalhe ' + e.nivel + (e.meta ? ' · alvo ' + e.meta + ' FPS' : '') + ' · anisotropia ' + O.desempenho.anisotropia() + '×'
    ];
    if (d && d.amb) {
      var est = d.amb.estatisticas ? d.amb.estatisticas() : null;
      if (est) linhas.push('Lotes ' + est.lotes + ' (' + est.lotesOcultos + ' atrás de paredes) · NPCs ' + est.npcs + ' (fora da vista ' + est.npcsFora + ', LOD ' + est.npcsLOD + ')');
      if (hudUlt % 4 === 0 || !hud.dataset.vram) { var v = vramEstimada(r, d.amb.grupo.parent); hud.dataset.vram = 'Memória de vídeo estimada ~' + (v.geo + v.tex + v.fb).toFixed(0) + ' MB (geometria ' + v.geo.toFixed(1) + ', texturas ' + v.tex.toFixed(1) + ', tela ' + v.fb.toFixed(1) + ')'; }
      linhas.push(hud.dataset.vram, 'Ambiente ' + O.jogo.ambienteAtual());
    }
    var heap = performance.memory; if (heap && heap.usedJSHeapSize) linhas.push('Heap JS ' + (heap.usedJSHeapSize / 1048576).toFixed(1) + ' MB');
    if (!gpu) gpu = capacidade(r);
    linhas.push(gpu.replace('\n', ' · '));
    if (hudGpuInfo) linhas.push(hudGpuInfo);
    if (e.historico.length) { var h = e.historico[e.historico.length - 1]; linhas.push('Último ajuste: ' + (h.motivo || '') + (h.para ? ' → DPR ' + h.para.toFixed(2) : h.paraNivel != null ? ' → detalhe ' + h.paraNivel : '')); }
    hudTexto.textContent = linhas.join('\n');
    desenharGrafico();
    hudUlt++;
  }
  if (DEBUG) {
    if (document.body) criarHud(); else document.addEventListener('DOMContentLoaded', criarHud);
  }
  var hudUltimo = 0;
  O.diagnostico = {
    ativo: function(){ return (painel.open || !!hud) && !document.hidden; },
    painelDesempenho: function(){ return !!hud; },
    quadro: function(ms, cpu){
      var agora = performance.now();
      if (hud) {
        if (ms > 0 && ms < 1000) { hudTempos.push(ms); hudCpu.push(cpu); if (hudTempos.length > 240) { hudTempos.shift(); hudCpu.shift(); } }
        if (agora - hudUltimo >= 250) { hudUltimo = agora; atualizarHud(); }
      }
      if (!painel.open) return;
      if (ms > 0 && ms < 1000) { frames.push(ms); cpus.push(cpu); }
      if (frames.length > 90) { frames.shift(); cpus.shift(); }
      if (agora - ultimo >= 850) { ultimo = agora; atualizar(); }
    }
  };
})(window.Orvalho);
