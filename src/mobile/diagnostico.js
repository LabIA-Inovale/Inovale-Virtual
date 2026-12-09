/* Amostragem opcional do renderer. O jogo só fornece amostras enquanto o visitante
   mantém o diagnóstico aberto. A leitura de capacidades acontece uma vez por abertura. */
(function(O){
  var painel = document.getElementById('diag-grafico'), saida = document.getElementById('diag-valores');
  var retorno = document.getElementById('diag-retorno'), copiar = document.getElementById('diag-copiar');
  if (!painel) return;
  var frames = [], cpus = [], ultimo = 0, gpu = '';
  var nomes = { automatica: 'Automática', alta: 'Alta qualidade', desempenho: 'Desempenho' };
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
  O.diagnostico = {
    ativo: function(){ return painel.open && !document.hidden; },
    quadro: function(ms, cpu){
      if (ms > 0 && ms < 1000) { frames.push(ms); cpus.push(cpu); }
      if (frames.length > 90) { frames.shift(); cpus.shift(); }
      var agora = performance.now();
      if (agora - ultimo >= 850) { ultimo = agora; atualizar(); }
    }
  };
})(window.Orvalho);
