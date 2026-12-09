/* Qualidade da renderização em tela. O ajuste mede a cadência do próprio renderer. */
(function(O){
  var CHAVE = 'orvalho-qualidade', PASSO = 0.25, JANELA = 2000, ASSENTAR = 1800;
  var perfis = ['automatica', 'alta', 'desempenho'], perfil = 'automatica';
  try {
    var salvo = localStorage.getItem(CHAVE);
    if (perfis.indexOf(salvo) >= 0) perfil = salvo;
  } catch (e) {}

  var seletor = document.getElementById('qualidade-grafica');
  var densidades = { automatica: null, desempenho: null }, teto = 1, piso = 0.85, cadencia = 1000 / 60;
  var amostras = [], duracao = 0, bons = 0, ruins = 0, espera = 0, retomada = 0, novaReducao = 0;
  var custos = [], nivel = perfil === 'desempenho' ? 1 : 0, meta = 0, reverCadencia = 0;
  var intervaloSubida = 30000, filtroAuto = 8, filtroMax = 1;
  var prova = null, ultima = null, historico = [];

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
    var nativo = window.devicePixelRatio || 1, area = w * h;
    teto = Math.min(nativo, ladoMax / Math.max(w, h), Math.sqrt(8300000 / area));
    if (perfil === 'desempenho') teto = Math.min(teto, 1.25, Math.sqrt(1800000 / area));
    piso = Math.min(teto, 0.85);
    if (perfil === 'alta') return teto;
    if (Number.isFinite(solicitado)) densidades[perfil] = solicitado;
    if (densidades[perfil] === null) densidades[perfil] = Math.min(teto, 2, Math.sqrt(5200000 / area));
    return Math.max(piso, Math.min(teto, densidades[perfil]));
  }

  function reiniciarJanela(){ amostras.length = custos.length = 0; duracao = 0; }
  function interromper(){
    reiniciarJanela(); bons = ruins = 0; prova = null;
  }
  function definir(novo){
    if (perfis.indexOf(novo) < 0 || novo === perfil) return;
    perfil = novo;
    nivel = perfil === 'desempenho' ? 1 : 0; meta = 0; reverCadencia = 0;
    try { localStorage.setItem(CHAVE, perfil); } catch (e) {}
    if (seletor) seletor.value = perfil;
    interromper(); espera = performance.now() + ASSENTAR; retomada = novaReducao = 0;
    intervaloSubida = 30000;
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
    bons = ruins = 0; espera = agora + ASSENTAR;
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
    nivel = novoNivel; meta = novaMeta; bons = ruins = 0; espera = agora + ASSENTAR;
  }
  function amostrar(ms, cpu){
    if (perfil === 'alta' || ms <= 0) return;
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
    var m = ultima = { fps: 1000 * n / duracao, p50: amostras[Math.ceil(n * 0.5) - 1],
      p90: amostras[Math.ceil(n * 0.9) - 1], p95: amostras[Math.ceil(n * 0.95) - 1],
      p99: amostras[Math.ceil(n * 0.99) - 1], cpu90: custos[Math.ceil(n * 0.9) - 1], lentos: lentos / n };
    reiniciarJanela();
    var dpr = O.jogo.resolucao();
    var pressao = m.p50 > orcamento * 1.22 || m.lentos >= 0.23 || (m.p95 > orcamento * 2.2 && m.lentos >= 0.1);
    var h = performance.memory, memoriaSobPressao = h && h.usedJSHeapSize > 96000000 && h.usedJSHeapSize > h.jsHeapSizeLimit * 0.8;
    var margem = !memoriaSobPressao && m.p90 <= orcamento * 1.18 && m.p95 <= orcamento * 1.35;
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
        if (pressao || m.lentos >= 0.1) {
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
    var carga = ruins >= 2 || m.p50 > orcamento * 1.75;
    if (carga && perfil === 'automatica' && filtroAuto > 8) {
      adiarSubida(agora); ajustarFiltro(8, agora);
    } else if (carga && nivel < 2) {
      mudarCarga(nivel + 1, meta, m, agora, 'carga sustentada na cena');
    } else if (carga && !meta && cadencia < 25 && m.p50 > 23 && m.p90 > 29) {
      reverCadencia = agora + 22000;
      mudarCarga(nivel, 30, m, agora, 'cadência de 30 fps');
    } else if (carga && dpr > piso + 0.01 && agora >= novaReducao) {
      prova = { de: dpr, p50: m.p50, p90: m.p90, lentos: m.lentos, subindo: false };
      var passo = m.p50 > orcamento * 1.75 ? Math.max(PASSO, dpr * 0.18) : PASSO;
      ajustar(Math.max(piso, dpr - passo), dpr, m, agora, 'pressão sustentada');
    } else if (meta) {
      if (bons >= 4 && m.cpu90 < 21 && agora >= reverCadencia) {
        prova = { meta: true }; mudarCarga(nivel, 0, m, agora, 'teste da cadência original');
      }
    } else if (agora >= retomada && bons >= 3) {
      var base = perfil === 'desempenho' ? 1 : 0;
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
    anisotropia: function(){ return perfil === 'alta' ? filtroMax : perfil === 'automatica' ? filtroAuto : 4; },
    nivel: function(){ return nivel; },
    meta: function(){ return meta; },
    estado: function(){ return { perfil: perfil, dpr: O.jogo && O.jogo.resolucao(), teto: teto,
      nivel: nivel, meta: meta, cadencia: cadencia, janela: ultima, historico: historico.slice() }; }
  };
})(window.Orvalho);
