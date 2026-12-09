/* Motor de áudio do Orvalho (09/12/2026): o gerenciador central. Um só AudioContext, um só tocador de música (musica.js),
   para o computador, o celular, a visita guiada e o VR. Ninguém mais cria contexto ou <audio>.
   Grafo: fonte → [panner] → barramento (musica · efeitos · ambiente) → mestre → limitador → saída.
   - Política de reprodução automática: o contexto nasce e retoma no primeiro gesto (toque, clique ou tecla). Antes disso nada
     toca e nada é baixado.
   - Preferências: localStorage['orvalho-audio'] = { ligado, musica, efeitos, ambiente } (0–1). Chave própria: o ponto salvo
     da exploração (orvalho-jogo) e as opções do VR (orvalho-vr) não são tocados.
   - Desligar: o mestre vai a zero na hora (rampa de 15 ms) e a música pausa; nenhum efeito novo é criado.
   - Efeitos: arquivos curtos (assets/audio/sfx, decodificados uma vez) ou sintetizados (sintese.js). Variação de tom e de
     volume a cada disparo, limite de vozes e intervalo mínimo por som (nada dispara em rajada).
   - Espacial: PannerNode (HRTF no computador e no VR; equalpower no celular), distância inversa. O ouvinte segue a câmera
     (no VR, a cabeça) e fica entre a câmera e o Benben em 3ª pessoa. Sons de outro pavimento não tocam.
   - Erros: arquivo que falha fica marcado e é ignorado (sem repetir a requisição); sem rede, o jogo segue com os sons
     sintetizados. Por file:// o navegador bloqueia fetch: só os sintetizados tocam.
   API: O.som = { ligado(), alternar(v?), prefs(), definir(chave, v), aoMudar(fn), desbloqueado(), contexto(),
        tocar(nome, o), ui(nome), quadro(dt, camera, alvo), ouvinte(), estado() } */
(function(O){
  var CHAVE = 'orvalho-audio';
  var PADRAO = { ligado: true, musica: 0.35, efeitos: 0.65, ambiente: 0.25 };
  /* ganho de cada barramento = REF × v^1,5 (curva perceptual). Mixagem: trilha a −20 LUFS → ≈ −27 LUFS no padrão; efeitos com
     pico ≈ −7 dBFS; ambiente bem baixo. O limitador do mestre segura os picos com tudo no máximo. */
  var REF = { musica: 2.1, efeitos: 1.0, ambiente: 1.4 };
  var MOVEL = !!(O.plataforma && O.plataforma.movel);
  var DADOS = O.audioDados || { efeitos: {} };

  var prefs = ler(), ouvintes = [];
  var ctx = null, mestre = null, barra = {}, limitador = null, desbloq = false, fileProto = location.protocol === 'file:';
  var buffers = {}, pendentes = {}, falhos = {}, vozes = [], ultimo = {}, MAX_VOZES = MOVEL ? 18 : 28;
  var ouv = { x: 0, y: 0, z: 0, piso: 0, ok: false }, tmpF = null, tmpU = null, tmpP = null;

  function ler(){
    try { var s = JSON.parse(localStorage.getItem(CHAVE)); if (s && typeof s === 'object') return normal(Object.assign({}, PADRAO, s)); } catch (e) {}
    return Object.assign({}, PADRAO);
  }
  function normal(p){ ['musica', 'efeitos', 'ambiente'].forEach(function(k){ var v = +p[k]; p[k] = isFinite(v) ? Math.max(0, Math.min(1, v)) : PADRAO[k]; }); p.ligado = p.ligado !== false; return p; }
  function gravar(){ try { localStorage.setItem(CHAVE, JSON.stringify({ ligado: prefs.ligado, musica: +prefs.musica.toFixed(2), efeitos: +prefs.efeitos.toFixed(2), ambiente: +prefs.ambiente.toFixed(2) })); } catch (e) {} }
  function avisar(){ ouvintes.forEach(function(f){ try { f(prefs); } catch (e) { console.warn('[Orvalho som]', e); } }); }
  function ganhoDe(k){ return REF[k] * Math.pow(prefs[k], 1.5); }

  /* ---------- contexto e barramentos ---------- */
  function criar(){
    if (ctx) return ctx;
    var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
    try { ctx = new AC({ latencyHint: 'interactive' }); } catch (e) { try { ctx = new AC(); } catch (x) { return null; } }
    limitador = ctx.createDynamicsCompressor();
    limitador.threshold.value = -4; limitador.knee.value = 2; limitador.ratio.value = 16; limitador.attack.value = 0.003; limitador.release.value = 0.2;
    mestre = ctx.createGain(); mestre.gain.value = prefs.ligado ? 1 : 0;
    mestre.connect(limitador); limitador.connect(ctx.destination);
    ['musica', 'efeitos', 'ambiente'].forEach(function(k){ var g = ctx.createGain(); g.gain.value = ganhoDe(k); g.connect(mestre); barra[k] = g; });
    return ctx;
  }
  function aplicarGanhos(rapido){
    if (!ctx) return;
    var t = ctx.currentTime, tc = rapido ? 0.005 : 0.05;
    mestre.gain.cancelScheduledValues(t); mestre.gain.setTargetAtTime(prefs.ligado ? 1 : 0, t, prefs.ligado ? 0.06 : tc);
    ['musica', 'efeitos', 'ambiente'].forEach(function(k){ barra[k].gain.setTargetAtTime(ganhoDe(k), t, 0.05); });
  }
  /* primeiro gesto: cria/retoma o contexto e começa a trilha (se o som estiver ligado) */
  function desbloquear(){
    if (!criar()) return;
    if (ctx.state !== 'running' && !(document.hidden && !vrAtivo())) { var p = ctx.resume(); if (p && p.catch) p.catch(function(){}); }
    if (!desbloq) {
      desbloq = true;
      setTimeout(precarregarEssenciais, 400);   // depois do gesto, sem disputar com ele
      if (O.som.aoDesbloquear) O.som.aoDesbloquear.forEach(function(f){ try { f(); } catch (e) { console.warn('[Orvalho som]', e); } });
    }
    if (O.somMusica) O.somMusica.gesto();
  }
  ['pointerdown', 'keydown', 'touchend', 'click'].forEach(function(ev){ window.addEventListener(ev, desbloquear, { capture: true, passive: true }); });
  function vrAtivo(){ return !!(O.jogo && O.jogo.vr && O.jogo.vr.ativo && O.jogo.vr.ativo()); }
  /* aba oculta (fora do VR): o contexto suspende e a música pausa; ao voltar, retoma */
  document.addEventListener('visibilitychange', function(){
    if (!ctx || vrAtivo()) return;
    if (document.hidden) { ctx.suspend().catch(function(){}); if (O.somMusica) O.somMusica.oculta(true); }
    else { if (desbloq) ctx.resume().catch(function(){}); if (O.somMusica) O.somMusica.oculta(false); }
  });

  /* ---------- buffers: arquivo (fetch + decode, uma vez) ou síntese ---------- */
  function urlDe(nome, i){ return 'assets/audio/sfx/' + nome + (DADOS.efeitos[nome] && DADOS.efeitos[nome].n > 1 ? '-' + i : '') + '.mp3'; }
  function carregar(nome, i){
    var u = urlDe(nome, i);
    if (buffers[u] || pendentes[u] || falhos[u] || !ctx || fileProto) return;
    pendentes[u] = fetch(u).then(function(r){ if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
      .then(function(ab){ return new Promise(function(ok, erro){ var p = ctx.decodeAudioData(ab, ok, erro); if (p && p.then) p.then(ok, erro); }); })
      .then(function(b){ buffers[u] = b; delete pendentes[u]; })
      .catch(function(e){ falhos[u] = true; delete pendentes[u]; if (!falhos._avisou) { falhos._avisou = true; console.info('[Orvalho som] efeito indisponível (' + u + '): o jogo segue sem ele'); } });
  }
  function precarregarEssenciais(){
    Object.keys(DADOS.efeitos).forEach(function(n){ var e = DADOS.efeitos[n]; if (e.essencial) for (var i = 1; i <= e.n; i++) carregar(n, i); });
  }
  /* buffer pronto para tocar agora: uma variação aleatória (sem repetir a anterior) ou o sintetizado */
  var ultVar = {};
  function bufferDe(nome){
    if (nome.indexOf('s:') === 0) return O.somSintese ? O.somSintese.gerar(ctx, nome.slice(2)) : null;
    var e = DADOS.efeitos[nome]; if (!e) return null;
    var n = e.n, i = 1 + Math.floor(Math.random() * n);
    if (n > 1 && i === ultVar[nome]) i = 1 + (i % n);
    ultVar[nome] = i;
    var u = urlDe(nome, i);
    if (buffers[u]) return buffers[u];
    carregar(nome, i);   // primeiro uso: baixa agora e toca a partir da próxima vez
    for (var k = 1; k <= n; k++) { var b = buffers[urlDe(nome, k)]; if (b) return b; }   // outra variação já pronta
    return null;
  }

  /* ---------- tocar ----------
     o = { pos: {x,y,z}, piso, ganho (0–1+), tom (taxa base), varTom (±), varGanho (±), barramento, intervalo (s), atraso (s),
           ref (distância de referência), max (alcance em m), filtro (Hz de passa-baixa) } */
  function podeTocar(){ return !!(ctx && desbloq && prefs.ligado && ctx.state === 'running'); }
  function tocar(nome, o){
    o = o || {};
    if (!podeTocar()) return null;
    var agora = ctx.currentTime, chave = o.chave || nome, iv = o.intervalo == null ? 0.05 : o.intervalo;
    if (ultimo[chave] != null && agora - ultimo[chave] < iv) return null;
    var p = o.pos, alcance = o.max || 24;
    if (p) {
      if (!ouv.ok) return null;
      var piso = o.piso != null ? o.piso : p.y;
      if (piso != null && Math.abs(piso - ouv.piso) > 2.6) return null;              // outro pavimento: não toca
      var d = Math.hypot(p.x - ouv.x, (p.y || 0) - ouv.y, p.z - ouv.z);
      if (d > alcance) return null;                                                  // longe demais: nem cria a voz
    }
    var b = bufferDe(nome); if (!b) return null;
    if (vozes.length >= MAX_VOZES) { var velha = vozes.shift(); try { velha.src.stop(); } catch (e) {} }
    ultimo[chave] = agora;
    var src = ctx.createBufferSource(); src.buffer = b;
    var tom = (o.tom || 1) * (1 + (Math.random() * 2 - 1) * (o.varTom == null ? 0.04 : o.varTom));
    src.playbackRate.value = tom;
    var g = ctx.createGain(), gv = (o.ganho == null ? 1 : o.ganho) * (1 + (Math.random() * 2 - 1) * (o.varGanho == null ? 0.12 : o.varGanho));
    g.gain.value = Math.max(0, gv);
    var ult = src;
    src.connect(g); ult = g;
    if (o.filtro) { var f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.filtro; ult.connect(f); ult = f; }
    if (p) {
      var pn = ctx.createPanner();
      pn.panningModel = MOVEL ? 'equalpower' : 'HRTF'; pn.distanceModel = 'inverse';
      pn.refDistance = o.ref || 1.2; pn.maxDistance = alcance; pn.rolloffFactor = o.rolloff || 1.1;
      if (pn.positionX) { pn.positionX.value = p.x; pn.positionY.value = p.y || 0; pn.positionZ.value = p.z; } else pn.setPosition(p.x, p.y || 0, p.z);
      ult.connect(pn); ult = pn;
    }
    ult.connect(barra[o.barramento || 'efeitos']);
    var v = { src: src, nome: nome };
    vozes.push(v);
    src.onended = function(){ var i = vozes.indexOf(v); if (i >= 0) vozes.splice(i, 1); try { ult.disconnect(); } catch (e) {} };
    src.start(agora + (o.atraso || 0));
    return v;
  }
  /* interface: sem posição, sem variação de tom audível, intervalo maior (um clique = um som) */
  var UI = {
    clique: ['ui-clique', 0.55], abrir: ['ui-abrir', 0.45], fechar: ['ui-fechar', 0.4], selecao: ['ui-selecao', 0.42], navegar: ['ui-navegar', 0.45],
    voltar: ['ui-voltar', 0.5], confirmar: ['ui-confirmar', 0.38], ajuste: ['ui-ajuste', 0.5],
    'cristal-abrir': ['s:cristal-abrir', 0.55], 'cristal-fechar': ['s:cristal-fechar', 0.45], 'cristal-confirmar': ['s:cristal-confirmar', 0.5],
    'cristal-avancar': ['s:cristal-avancar', 0.5], 'cristal-voltar': ['s:cristal-voltar', 0.45], passagem: ['s:passagem', 0.55]
  };
  function ui(nome){
    var d = UI[nome]; if (!d) return null;
    var o = { ganho: d[1], varTom: 0.01, varGanho: 0.04, intervalo: 0.09, chave: 'ui:' + nome };
    /* o primeiro clique também é o que destrava o contexto: espera ele retomar (uma fração de segundo) e toca */
    if (ctx && desbloq && prefs.ligado && ctx.state === 'suspended' && !document.hidden) { ctx.resume().then(function(){ tocar(d[0], o); }, function(){}); return null; }
    return tocar(d[0], o);
  }

  /* ---------- ouvinte: segue a câmera (VR: a cabeça); em 3ª pessoa, entre a câmera e o Benben ---------- */
  function quadro(dt, camera, alvo){
    if (!ctx || !camera) return;
    if (!tmpF) { tmpF = new THREE.Vector3(); tmpU = new THREE.Vector3(); tmpP = new THREE.Vector3(); }
    var e = camera.matrixWorld.elements;
    tmpP.set(e[12], e[13], e[14]);
    tmpF.set(-e[8], -e[9], -e[10]).normalize(); tmpU.set(e[4], e[5], e[6]).normalize();
    if (alvo && !vrAtivo()) tmpP.lerp(alvo.pos, 0.55);   // 3ª pessoa: ouve um pouco mais perto do Benben
    ouv.x = tmpP.x; ouv.y = tmpP.y; ouv.z = tmpP.z; ouv.piso = alvo ? alvo.piso : tmpP.y - 1.5; ouv.ok = true;
    var L = ctx.listener, t = ctx.currentTime;
    if (L.positionX) {
      L.positionX.setTargetAtTime(tmpP.x, t, 0.015); L.positionY.setTargetAtTime(tmpP.y, t, 0.015); L.positionZ.setTargetAtTime(tmpP.z, t, 0.015);
      L.forwardX.setTargetAtTime(tmpF.x, t, 0.015); L.forwardY.setTargetAtTime(tmpF.y, t, 0.015); L.forwardZ.setTargetAtTime(tmpF.z, t, 0.015);
      L.upX.setTargetAtTime(tmpU.x, t, 0.015); L.upY.setTargetAtTime(tmpU.y, t, 0.015); L.upZ.setTargetAtTime(tmpU.z, t, 0.015);
    } else { L.setPosition(tmpP.x, tmpP.y, tmpP.z); L.setOrientation(tmpF.x, tmpF.y, tmpF.z, tmpU.x, tmpU.y, tmpU.z); }
    if (O.somMundo) O.somMundo.quadro(dt, ouv);
  }

  O.som = {
    ligado: function(){ return prefs.ligado; },
    alternar: function(v){
      prefs.ligado = v == null ? !prefs.ligado : !!v; gravar();
      if (prefs.ligado) desbloquear();
      aplicarGanhos(true);
      if (!prefs.ligado) vozes.slice().forEach(function(v){ try { v.src.stop(); } catch (e) {} });
      if (O.somMusica) O.somMusica.ligado(prefs.ligado);
      if (O.somMundo) O.somMundo.ligado(prefs.ligado);
      avisar();
      return prefs.ligado;
    },
    prefs: function(){ return Object.assign({}, prefs); },
    /* chave: musica | efeitos | ambiente; v de 0 a 1 */
    definir: function(chave, v){ if (!(chave in REF)) return; prefs[chave] = Math.max(0, Math.min(1, +v || 0)); gravar(); aplicarGanhos(); avisar(); },
    aoMudar: function(f){ ouvintes.push(f); },
    aoDesbloquear: [],
    desbloqueado: function(){ return desbloq; },
    desbloquear: desbloquear,
    contexto: function(){ return ctx; },
    barramento: function(k){ return barra[k] || null; },
    podeTocar: podeTocar,
    tocar: tocar,
    ui: ui,
    quadro: quadro,
    ouvinte: function(){ return ouv; },
    fileProto: fileProto,
    estado: function(){
      return { ligado: prefs.ligado, prefs: Object.assign({}, prefs), contexto: ctx ? ctx.state : 'nenhum', desbloqueado: desbloq, vozes: vozes.length,
        buffers: Object.keys(buffers).length, falhos: Object.keys(falhos).filter(function(k){ return k !== '_avisou'; }).length,
        ganhos: ctx ? { mestre: +mestre.gain.value.toFixed(3), musica: +barra.musica.gain.value.toFixed(3), efeitos: +barra.efeitos.gain.value.toFixed(3), ambiente: +barra.ambiente.gain.value.toFixed(3) } : null,
        musica: O.somMusica ? O.somMusica.estado() : null, mundo: O.somMundo ? O.somMundo.estado() : null };
    }
  };
})(window.Orvalho);
