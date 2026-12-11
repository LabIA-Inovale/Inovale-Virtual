/* Qualidade da renderização em tela. O ajuste mede a cadência do próprio renderer.

   Perfis (11/12/2026), no seletor "Qualidade gráfica" do menu:
     automatica  começa com um orçamento moderado de pixels (~1,6 Mpx) e sobe ou desce pela medição; guarda o último ponto
                 estável deste aparelho (orvalho-desempenho) para começar dali na próxima visita, inclusive o antisserrilhado;
     ultraleve   ≤ 0,9 Mpx e densidade ≤ 1, sem antisserrilhado, detalhe reduzido (LOD, ocultação) e filtro 1×; só desce;
     desempenho  ≤ 1,5 Mpx e densidade ≤ 1,25, detalhe a partir do nível 1, filtro 2×;
     equilibrada ≤ 2,6 Mpx e densidade ≤ 1,5, filtro 4×;
     alta        densidade máxima da tela, detalhe completo, filtro máximo, sem ajuste.
   Nada depende de identificar o aparelho: os limites vêm da área da tela e do que a medição mostra. */
(function(O){
  var CHAVE = 'orvalho-qualidade', CHAVE_APRENDIDO = 'orvalho-desempenho', PASSO = 0.25, JANELA = 2000, ASSENTAR = 1800;
  var CONF = {
    automatica:  { inicio: 1600000, pixels: 8300000, dprMax: 4,    piso: 0.85, nivel: 0, adapta: true,  sobe: true,  aa: null },
    ultraleve:   { inicio: 920000,  pixels: 920000,  dprMax: 1,    piso: 0.6,  nivel: 2, adapta: true,  sobe: false, aa: false, filtro: 1 },
    desempenho:  { inicio: 1500000, pixels: 1500000, dprMax: 1.25, piso: 0.75, nivel: 1, adapta: true,  sobe: true,  aa: true,  filtro: 2 },
    equilibrada: { inicio: 2600000, pixels: 2600000, dprMax: 1.5,  piso: 0.85, nivel: 0, adapta: true,  sobe: true,  aa: true,  filtro: 4 },
    alta:        { inicio: 8300000, pixels: 8300000, dprMax: 4,    piso: 0.85, nivel: 0, adapta: false, sobe: false, aa: true }
  };
  var perfis = Object.keys(CONF), perfil = 'automatica';
  try {
    var salvo = localStorage.getItem(CHAVE);
    if (perfis.indexOf(salvo) >= 0) perfil = salvo;
  } catch (e) {}
  /* o que a automática aprendeu neste aparelho: { dpr, nivel, aa, area, t } */
  var aprendido = null;
  try { aprendido = JSON.parse(localStorage.getItem(CHAVE_APRENDIDO) || 'null'); } catch (e) {}
  function conf(){ return CONF[perfil]; }

  var seletor = document.getElementById('qualidade-grafica');
  var densidades = {}, teto = 1, piso = 0.85, cadencia = 1000 / 60, areaAtual = 0;
  var amostras = [], duracao = 0, bons = 0, ruins = 0, espera = 0, retomada = 0, novaReducao = 0;
  var custos = [], nivel = conf().nivel, meta = 0, reverCadencia = 0;
  if (perfil === 'automatica' && aprendido && aprendido.nivel > 0) nivel = Math.min(2, aprendido.nivel);
  var intervaloSubida = 30000, filtroAuto = 8, filtroMax = 1;
  var prova = null, ultima = null, historico = [], estavelDesde = 0, semFolga = 0;

  /* Mede a cadência da janela antes de entrar na cena. A referência fica entre 30 e 60 Hz,
     inclusive quando o navegador limita a atualização para poupar energia. */
  var repouso = [], anterior = 0;
  function medirCadencia(t){
    if (document.hidden || (O.jogo && O.jogo.ativo())) return;
    if (anterior && t - anterior < 100) repouso.push(t - anterior);
    anterior = t;
    if (repouso.length < 24) { requestAnimationFrame(medirCadencia); return; }
    repouso.sort(function(a, b){ return a - b; });
    if (repouso[20] - repouso[5] < 5) cadencia = Math.max(cadencia, Math.min(1000 / 30, repouso[5]));
  }
  requestAnimationFrame(medirCadencia);

  /* Os limites seguem a área útil e a capacidade do contexto, nos mesmos termos em qualquer dispositivo. */
  function densidade(w, h, ladoMax, solicitado){
    var c = conf(), nativo = window.devicePixelRatio || 1, area = w * h;
    areaAtual = area;
    teto = Math.min(nativo, c.dprMax, ladoMax / Math.max(w, h), Math.sqrt(c.pixels / area));
    piso = Math.min(teto, c.piso);
    if (!c.adapta) return teto;
    if (Number.isFinite(solicitado)) densidades[perfil] = solicitado;
    if (densidades[perfil] == null) {
      var ini = Math.sqrt(c.inicio / area);
      /* a automática começa de onde parou da última vez nesta tela (área parecida), se houver */
      if (perfil === 'automatica' && aprendido && aprendido.area && Math.abs(aprendido.area - area) / area < 0.3 && aprendido.dpr) ini = aprendido.dpr;
      densidades[perfil] = Math.min(teto, 2, ini);
    }
    return Math.max(piso, Math.min(teto, densidades[perfil]));
  }
  /* guarda o ponto estável da automática (depois de um minuto sem ajustes, com a cena rodando) */
  function aprender(agora, sobPressao){
    if (perfil !== 'automatica' || !O.jogo) return;
    var aa = aprendido && aprendido.aa === false ? false : true, dpr = O.jogo.resolucao();
    /* sem folga nem na densidade mínima e no menor detalhe: na próxima visita, sem antisserrilhado */
    if (sobPressao && dpr <= piso + 0.01 && nivel >= 2) { if (++semFolga >= 3) aa = false; } else semFolga = 0;
    /* com antisserrilhado desligado e folga no teto por muito tempo: volta a ligar na próxima */
    if (!sobPressao && aa === false && dpr >= teto - 0.01 && nivel === 0 && agora - estavelDesde > 120000) aa = true;
    var mudouAA = aa !== (aprendido ? aprendido.aa !== false : true);
    if (agora - estavelDesde < 60000 && !mudouAA) return;
    if (!mudouAA && aprendido && Math.abs(aprendido.dpr - dpr) < 0.01 && aprendido.nivel === nivel && Math.abs(aprendido.area - areaAtual) < 1) return;
    aprendido = { dpr: +dpr.toFixed(3), nivel: nivel, aa: aa, area: areaAtual, t: Date.now() };
    try { localStorage.setItem(CHAVE_APRENDIDO, JSON.stringify(aprendido)); } catch (e) {}
  }

  /* Tempo de GPU do quadro (EXT_disjoint_timer_query_webgl2, quando o navegador oferece; 11/12/2026). O laço abre uma
     consulta antes do render e fecha depois; o resultado chega alguns quadros depois. Serve para distinguir "o jogo está
     pesado" de "o navegador/sistema está entregando quadros devagar" (economia de energia, compositor, outra aba): só o
     primeiro justifica reduzir a imagem. Também alimenta o painel ?debug=performance. */
  var T = { gl: null, ext: null, aberta: null, fila: [], ms: [], janela: [], total: 0, desde: 0 };
  function instalarGPU(renderer){
    var gl = renderer.getContext();
    T.gl = gl; T.ext = null; T.aberta = null; T.fila.length = T.ms.length = T.janela.length = 0; T.desde = performance.now();
    if (renderer.capabilities.isWebGL2) T.ext = gl.getExtension('EXT_disjoint_timer_query_webgl2');
  }
  function antesDoDesenho(){
    if (!T.ext || T.aberta || T.fila.length > 4 || T.gl.isContextLost()) return;
    var q = T.gl.createQuery(); if (!q) return;
    T.gl.beginQuery(T.ext.TIME_ELAPSED_EXT, q); T.aberta = q;
  }
  function depoisDoDesenho(){
    if (!T.ext || T.gl.isContextLost()) { T.aberta = null; T.fila.length = 0; return; }
    if (T.aberta) { T.gl.endQuery(T.ext.TIME_ELAPSED_EXT); T.fila.push(T.aberta); T.aberta = null; }
    var gl = T.gl;
    if (T.fila.length && gl.getParameter(T.ext.GPU_DISJOINT_EXT)) { T.fila.forEach(function(q){ gl.deleteQuery(q); }); T.fila.length = 0; return; }
    while (T.fila.length && gl.getQueryParameter(T.fila[0], gl.QUERY_RESULT_AVAILABLE)) {
      var q = T.fila.shift(), v = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6; gl.deleteQuery(q);
      T.ms.push(v); T.total++; if (T.ms.length > 240) T.ms.shift();
      T.janela.push(v); if (T.janela.length > 600) T.janela.shift();
    }
  }
  function reiniciarJanela(){ amostras.length = custos.length = 0; duracao = 0; T.janela.length = 0; }
  function interromper(){
    reiniciarJanela(); bons = ruins = 0; prova = null;
  }
  function definir(novo){
    if (perfis.indexOf(novo) < 0 || novo === perfil) return;
    perfil = novo;
    nivel = conf().nivel; meta = 0; reverCadencia = 0;
    if (perfil === 'automatica' && aprendido && aprendido.nivel > nivel) nivel = Math.min(2, aprendido.nivel);
    try { localStorage.setItem(CHAVE, perfil); } catch (e) {}
    if (seletor) seletor.value = perfil;
    interromper(); espera = performance.now() + ASSENTAR; retomada = novaReducao = 0;
    intervaloSubida = 30000;
    estavelDesde = performance.now();
    if (O.jogo) O.jogo.qualidadeAlterada();
  }
  if (seletor) {
    seletor.value = perfil;
    seletor.addEventListener('change', function(){ definir(seletor.value); });
  }

  function ajustar(novo, dpr, medicao, agora, motivo){
    var real = O.jogo.resolucao(novo);
    if (Math.abs(real - dpr) < 0.001) return;
    historico.push({ t: Math.round(agora), de: dpr, para: real, fps: Math.round(medicao.fps), motivo: motivo });
    if (historico.length > 20) historico.shift();
    bons = ruins = 0; espera = agora + ASSENTAR; estavelDesde = agora;
  }
  function ajustarFiltro(grau, agora){
    filtroAuto = grau;
    O.jogo.qualidadeAlterada();
    bons = ruins = 0; espera = agora + ASSENTAR;
  }
  function adiarSubida(agora){
    retomada = agora + intervaloSubida; intervaloSubida = Math.min(120000, intervaloSubida * 2);
  }
  function mudarCarga(novoNivel, novaMeta, m, agora, motivo){
    historico.push({ t: Math.round(agora), deNivel: nivel, paraNivel: novoNivel, deMeta: meta, paraMeta: novaMeta, fps: Math.round(m.fps), motivo: motivo });
    if (historico.length > 20) historico.shift();
    nivel = novoNivel; meta = novaMeta; bons = ruins = 0; espera = agora + ASSENTAR; estavelDesde = agora;
  }
  function amostrar(ms, cpu){
    if (!conf().adapta || ms <= 0) return;
    if (ms > 1000) { interromper(); return; }
    var agora = performance.now();
    if (agora < espera) return;
    amostras.push(ms); custos.push(cpu || 0); duracao += ms;
    if (duracao < JANELA) return;
    amostras.sort(function(a, b){ return a - b; });
    custos.sort(function(a, b){ return a - b; });
    var n = amostras.length, orcamento = meta ? 1000 / meta : cadencia, limiteLento = orcamento * 1.45;
    var lentos = 0;
    for (var i = n - 1; i >= 0 && amostras[i] > limiteLento; i--) lentos++;
    var gpus = T.janela.length >= Math.min(20, n * 0.5) ? T.janela.slice().sort(function(a, b){ return a - b; }) : null;
    var m = ultima = { fps: 1000 * n / duracao, p50: amostras[Math.ceil(n * 0.5) - 1],
      p90: amostras[Math.ceil(n * 0.9) - 1], p95: amostras[Math.ceil(n * 0.95) - 1],
      p99: amostras[Math.ceil(n * 0.99) - 1], cpu90: custos[Math.ceil(n * 0.9) - 1], lentos: lentos / n,
      gpu90: gpus ? gpus[Math.ceil(gpus.length * 0.9) - 1] : null };
    reiniciarJanela();
    var dpr = O.jogo.resolucao();
    var pressao = m.p50 > orcamento * 1.22 || m.lentos >= 0.23 || (m.p95 > orcamento * 2.2 && m.lentos >= 0.1);
    var h = performance.memory, memoriaSobPressao = h && h.usedJSHeapSize > 96000000 && h.usedJSHeapSize > h.jsHeapSizeLimit * 0.8;
    var margem = !memoriaSobPressao && m.p90 <= orcamento * 1.18 && m.p95 <= orcamento * 1.35;
    /* Quadros lentos, mas o jogo gasta pouco (CPU do laço + GPU do render, medidos, cabem no orçamento): quem segura a
       cadência é o navegador ou o sistema (economia de energia, compositor, outra aba). Reduzir resolução ou detalhe, ou
       travar em 30, não ajudaria, só pioraria a imagem: a janela conta como sem pressão e com margem, e o que foi reduzido
       volta aos poucos, pelos mesmos testes de sempre (11/12/2026). Sem a medição de GPU, vale a regra antiga. */
    /* a medição de GPU existe mas ainda não respondeu (começo da sessão): espera, em vez de agir às cegas */
    if (pressao && T.ext && m.gpu90 == null && !T.total && agora - T.desde < 10000) { prova = null; return; }
    var cpuJ = m.cpu90 || 0, lentosJ = m.lentos;
    var semCusto = !memoriaSobPressao && m.gpu90 != null && cpuJ + m.gpu90 < orcamento && Math.max(cpuJ, m.gpu90) < orcamento * 0.75 &&
      (pressao || !margem);
    if (semCusto) {
      var ult = historico[historico.length - 1];
      if (pressao && (!ult || ult.motivo !== 'quadros lentos sem custo do jogo')) {
        historico.push({ t: Math.round(agora), fps: Math.round(m.fps), cpu: +cpuJ.toFixed(1), gpu: +m.gpu90.toFixed(1), motivo: 'quadros lentos sem custo do jogo' });
        if (historico.length > 20) historico.shift();
      }
      pressao = false; margem = true; lentosJ = 0;
    }
    if (prova) {
      var p = prova; prova = null;
      if (p.meta) {
        if (pressao) {
          adiarSubida(agora); reverCadencia = retomada;
          mudarCarga(nivel, 30, m, agora, 'retorno à cadência estável'); return;
        }
        intervaloSubida = 30000;
      } else if (p.nivel != null) {
        if (pressao) {
          adiarSubida(agora);
          mudarCarga(p.nivel, meta, m, agora, 'detalhe sem margem'); return;
        }
      } else if (p.filtro || p.subindo) {
        if (pressao || lentosJ >= 0.1) {
          adiarSubida(agora);
          if (p.filtro) ajustarFiltro(8, agora);
          else ajustar(p.de, dpr, m, agora, 'subida sem margem');
          return;
        }
        intervaloSubida = 30000;
      } else if (pressao && m.p50 >= p.p50 * 0.92 && m.p90 >= p.p90 * 0.92 && m.lentos >= p.lentos - 0.07) {
        /* Um degrau pode ficar dentro do mesmo intervalo de atualização da tela. Confere mais
           um antes de concluir que o limite não é a densidade de pixels. */
        if (!p.segunda && dpr > piso + 0.01) {
          p.segunda = true; prova = p;
          ajustar(Math.max(piso, dpr - PASSO), dpr, m, agora, 'teste sob pressão');
        } else {
          novaReducao = agora + 45000;
          ajustar(p.de, dpr, m, agora, 'redução sem ganho');
        }
        return;
      }
    }
    ruins = pressao ? ruins + 1 : 0;
    bons = margem ? bons + 1 : 0;
    if (!estavelDesde) estavelDesde = agora;
    aprender(agora, pressao);
    var carga = ruins >= 2 || (!semCusto && m.p50 > orcamento * 1.75);
    if (carga && perfil === 'automatica' && filtroAuto > 8) {
      adiarSubida(agora); ajustarFiltro(8, agora);
    } else if (carga && nivel < 2) {
      mudarCarga(nivel + 1, meta, m, agora, 'carga sustentada na cena');
    } else if (carga && dpr > piso + 0.01 && agora >= novaReducao) {
      prova = { de: dpr, p50: m.p50, p90: m.p90, lentos: m.lentos, subindo: false };
      var passo = m.p50 > orcamento * 1.75 ? Math.max(PASSO, dpr * 0.18) : PASSO;
      ajustar(Math.max(piso, dpr - passo), dpr, m, agora, 'pressão sustentada');
    } else if (carga && !meta && cadencia < 25 && m.p50 > 23 && m.p90 > 29) {
      /* último recurso (11/12/2026: antes vinha antes da resolução): detalhe já reduzido e a resolução no piso, ou uma
         redução que não trouxe ganho. Uma cadência estável de 30 é melhor que alternar entre 30 e 60 a cada quadro. */
      reverCadencia = agora + 22000;
      mudarCarga(nivel, 30, m, agora, 'cadência de 30 fps');
    } else if (meta) {
      if (bons >= 4 && m.cpu90 < 21 && agora >= reverCadencia) {
        prova = { meta: true }; mudarCarga(nivel, 0, m, agora, 'teste da cadência original');
      }
    } else if (conf().sobe && agora >= retomada && bons >= 3) {
      var base = conf().nivel;
      if (nivel > base) {
        prova = { nivel: nivel }; mudarCarga(nivel - 1, 0, m, agora, 'margem para mais detalhes');
      } else if (dpr < teto - 0.01) {
        prova = { de: dpr, subindo: true };
        ajustar(Math.min(teto, dpr + PASSO), dpr, m, agora, 'margem sustentada');
      } else if (perfil === 'automatica' && filtroAuto < filtroMax && !O.jogo.foto.ativa()) {
        prova = { filtro: true }; ajustarFiltro(filtroMax, agora);
      }
    }
  }

  O.desempenho = {
    densidade: densidade, definir: definir, amostrar: amostrar, interromper: interromper,
    limiteAnisotropia: function(grau){ filtroMax = grau; },
    instalarGPU: instalarGPU, antesDoDesenho: antesDoDesenho, depoisDoDesenho: depoisDoDesenho,
    /* tempos de GPU dos últimos quadros medidos (ms), ou null se o navegador não oferece a medição */
    gpu: function(){ if (!T.ext) return null; var a = T.ms.slice(); a.total = T.total; return a; },
    anisotropia: function(){ var c = conf(); return perfil === 'alta' ? filtroMax : perfil === 'automatica' ? Math.min(filtroAuto, filtroMax) : Math.min(c.filtro, filtroMax); },
    /* antisserrilhado (MSAA) do contexto: decidido na criação do renderer (não muda sem recriar o contexto) */
    antialias: function(){ var c = conf(); return c.aa != null ? c.aa : !(aprendido && aprendido.aa === false); },
    perfil: function(){ return perfil; },
    nivel: function(){ return nivel; },
    meta: function(){ return meta; },
    estado: function(){ return { perfil: perfil, dpr: O.jogo && O.jogo.resolucao(), teto: teto, piso: piso, aprendido: aprendido,
      nivel: nivel, meta: meta, cadencia: cadencia, janela: ultima, historico: historico.slice() }; }
  };
})(window.Orvalho);
