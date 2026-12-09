/* Trilha sonora do Orvalho (09/12/2026): o único tocador de música. Dois decks (<audio>) ligados ao barramento "musica" do
   motor, para o crossfade; nenhum outro módulo cria <audio>.
   - Começa no primeiro gesto (política de reprodução automática), se o som estiver ligado.
   - Ordem aleatória por "saco": todas as faixas tocam antes de repetir, e a primeira de um saco novo nunca é a última do anterior.
   - Sob demanda: só a faixa atual é baixada; a próxima é preparada ~25 s antes do fim (preload) e entra com crossfade de
     potência constante (6 s; 2,5 s ao pular).
   - Continuidade: trocar de andar, abrir card, usar o elevador, entrar/sair do VR ou começar a visita não reinicia a faixa.
     A visita guiada só muda o saco (faixas mais calmas, a partir da próxima) e baixa a trilha um pouco.
   - Erros: faixa que falha (rede, 404, decodificação) é marcada e pulada; sem nenhuma disponível, para em silêncio.
   - Por file:// o navegador não deixa o Web Audio ler o <audio>: o volume vai direto no elemento (mesmo resultado).
   API: O.somMusica = { gesto(), ligado(v), oculta(v), pular(), modo('livre'|'visita'), atual(), estado(), aoMudar(fn) } */
(function(O){
  var DADOS = O.audioDados || { musicas: [] };
  var FAIXAS = DADOS.musicas.slice(), XFADE = 6, XFADE_PULO = 2.5, PREPARO = 25, VISITA_GANHO = 0.85;
  var decks = [], atual = -1, saco = [], ultimaId = null, modo = 'livre', parada = true, oculto = false, ouvintes = [];
  var falhas = {}, relogio = 0, emCross = false, tocando = null, aguardandoGesto = false, multModo = 1;

  function som(){ return O.som; }
  function ctx(){ return som() && som().contexto(); }
  function usarDireto(){ return !!(som() && som().fileProto) || !ctx(); }
  function avisar(){ var a = estado(); ouvintes.forEach(function(f){ try { f(a); } catch (e) {} }); }

  function criarDeck(){
    var el = new Audio(); el.preload = 'none'; el.loop = false;
    if (!(som() && som().fileProto)) el.crossOrigin = 'anonymous';
    var d = { el: el, faixa: null, ganho: null, v: 0, fade: null, pronto: false };
    el.addEventListener('canplay', function(){ d.pronto = true; });
    el.addEventListener('error', function(){ if (d.faixa) falhou(d); });
    el.addEventListener('ended', function(){ if (decks[atual] === d && !emCross) proxima(XFADE_PULO, true); });
    return d;
  }
  function ligarDeck(d){
    if (d.ganho || usarDireto()) return;
    try {
      var c = ctx(), s = c.createMediaElementSource(d.el), g = c.createGain();
      g.gain.value = 0; s.connect(g); g.connect(som().barramento('musica')); d.ganho = g;
    } catch (e) { console.info('[Orvalho som] trilha sem Web Audio: volume direto no elemento', e && e.message); }
  }
  function montar(){ if (!decks.length) { decks = [criarDeck(), criarDeck()]; } decks.forEach(ligarDeck); }

  /* ---------- saco aleatório ---------- */
  function elegiveis(){
    var lista = FAIXAS.filter(function(f){ return !falhas[f.id] && (modo !== 'visita' || f.visita); });
    if (!lista.length) lista = FAIXAS.filter(function(f){ return !falhas[f.id]; });
    return lista;
  }
  function encher(){
    saco = elegiveis().map(function(f){ return f.id; });
    for (var i = saco.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = saco[i]; saco[i] = saco[j]; saco[j] = t; }
    if (saco.length > 1 && saco[0] === ultimaId) saco.push(saco.shift());   // nunca a mesma em seguida
  }
  function sortear(){
    for (var k = 0; k < 2; k++) {
      if (!saco.length) encher();
      var ok = elegiveis();
      while (saco.length) { var f = faixa(saco.shift()); if (f && ok.indexOf(f) >= 0) return f; }
    }
    return null;
  }
  function faixa(id){ return FAIXAS.filter(function(f){ return f.id === id; })[0]; }

  /* ---------- volume de um deck (Web Audio: rampa de potência constante; direto: no relógio) ---------- */
  function curva(de, para, n){ var c = new Float32Array(n); for (var i = 0; i < n; i++) { var u = i / (n - 1); c[i] = para > de ? de + (para - de) * Math.sin(u * Math.PI / 2) : para + (de - para) * Math.cos(u * Math.PI / 2); } return c; }
  function fade(d, para, seg){
    para *= multModo;
    if (d.ganho) {
      var c = ctx(), t = c.currentTime, g = d.ganho.gain, de = g.value;
      g.cancelScheduledValues(t);
      if (seg <= 0.02) { g.setValueAtTime(para, t); d.v = para; return; }
      try { g.setValueCurveAtTime(curva(de, para, 32), t, seg); } catch (e) { g.setValueAtTime(de, t); g.linearRampToValueAtTime(para, t + seg); }
      d.v = para;
    } else { d.fade = { de: d.v, para: para, t0: performance.now(), dur: seg * 1000 }; }
  }
  function volumeDireto(d){
    if (d.ganho) return;
    if (d.fade) { var u = Math.min(1, (performance.now() - d.fade.t0) / Math.max(1, d.fade.dur)); d.v = d.fade.de + (d.fade.para - d.fade.de) * u; if (u >= 1) d.fade = null; }
    var p = som() ? som().prefs() : { ligado: true, musica: 0.35 };
    d.el.volume = Math.max(0, Math.min(1, d.v * (p.ligado ? Math.pow(p.musica, 1.5) * 2.1 : 0) * 0.5));
  }

  /* ---------- tocar ---------- */
  function carregarEm(d, f){
    d.faixa = f; d.pronto = false; d.el.preload = 'auto'; d.el.src = f.arquivo; d.el.load();
  }
  function play(d){
    var p = d.el.play();
    if (p && p.catch) p.catch(function(e){
      if (e && e.name === 'NotAllowedError') { aguardandoGesto = true; return; }   // retoma no próximo gesto
      if (e && e.name !== 'AbortError' && d.faixa) falhou(d);
    });
  }
  function comecar(){
    if (!FAIXAS.length || !som() || !som().ligado() || oculto) return;
    montar();
    var f = sortear(); if (!f) { parada = true; return; }
    atual = 0; var d = decks[0];
    if (d.faixa !== f) carregarEm(d, f);
    fade(d, 0, 0); play(d); fade(d, 1, 3.5);
    parada = false; tocando = f; ultimaId = f.id; avisar();
  }
  /* troca para a próxima com crossfade (seg); forcar: a atual acabou */
  function proxima(seg, forcar){
    if (parada || !decks.length) return;
    var de = decks[atual], para = decks[1 - atual];
    if (!para.faixa || para.faixa.id === (de.faixa && de.faixa.id) || falhas[para.faixa.id]) { var f = sortear(); if (!f) { parar(); return; } carregarEm(para, f); }
    emCross = true;
    fade(para, 0, 0); play(para); fade(para, 1, seg);
    fade(de, 0, seg);
    var velho = de;
    setTimeout(function(){ if (decks[atual] !== velho) { velho.el.pause(); velho.faixa = null; velho.el.removeAttribute('src'); velho.el.load(); } emCross = false; }, seg * 1000 + 150);
    atual = 1 - atual; tocando = para.faixa; ultimaId = tocando.id; avisar();
    if (forcar) emCross = false;
  }
  function falhou(d){
    var f = d.faixa; if (!f || falhas[f.id]) return;
    falhas[f.id] = true;
    console.info('[Orvalho som] faixa indisponível (' + f.arquivo + '): pulando');
    d.faixa = null;
    if (!elegiveis().length) { parar(); avisar(); return; }
    if (decks[atual] === d && !parada) { emCross = false; setTimeout(function(){ if (!parada) { var nf = sortear(); if (!nf) return parar(); carregarEm(d, nf); fade(d, 0, 0); play(d); fade(d, 1, 2); tocando = nf; ultimaId = nf.id; avisar(); } }, 800); }
  }
  function parar(){ parada = true; decks.forEach(function(d){ try { d.el.pause(); } catch (e) {} }); tocando = null; avisar(); }
  function pausar(){ decks.forEach(function(d){ try { d.el.pause(); } catch (e) {} }); }
  function retomar(){ if (parada) return comecar(); var d = decks[atual]; if (d && d.faixa) { play(d); fade(d, 1, 1.5); } }

  /* relógio (4×/s): prepara a próxima, dispara o crossfade e aplica o volume direto. Roda no menu, no jogo e no VR. */
  function tique(){
    if (parada || !decks.length) return;
    decks.forEach(volumeDireto);
    var d = decks[atual]; if (!d || !d.faixa || emCross) return;
    var dur = d.el.duration || d.faixa.duracao, resto = dur - d.el.currentTime;
    if (!isFinite(resto)) return;
    var o = decks[1 - atual];
    if (resto < PREPARO && !o.faixa) { var f = sortear(); if (f) carregarEm(o, f); }
    if (resto < XFADE + 0.3 && o.faixa && (o.pronto || resto < 1.2)) proxima(XFADE);
  }
  relogio = setInterval(tique, 250);

  O.somMusica = {
    /* gesto do usuário (o motor chama): começa, ou retoma o que o navegador bloqueou */
    gesto: function(){
      if (!som() || !som().ligado() || oculto) return;
      if (parada) comecar();
      else if (aguardandoGesto) { aguardandoGesto = false; var d = decks[atual]; if (d) play(d); }
    },
    ligado: function(v){ if (v) { if (som().desbloqueado()) retomar(); } else pausar(); avisar(); },
    oculta: function(v){ oculto = v; if (v) pausar(); else if (som() && som().ligado() && som().desbloqueado()) retomar(); },
    pular: function(){ if (parada) { comecar(); return; } proxima(XFADE_PULO); },
    /* visita guiada: trilha mais calma a partir da próxima faixa e um pouco mais baixa (sem cortar a atual) */
    modo: function(m){
      m = m === 'visita' ? 'visita' : 'livre'; if (m === modo) return;
      modo = m; saco = []; multModo = m === 'visita' ? VISITA_GANHO : 1;
      var d = decks[atual], o = decks[1 - atual];
      if (o && o.faixa && !emCross) { o.faixa = null; o.el.removeAttribute('src'); o.el.load(); }   // a próxima sai do saco novo
      if (d && d.faixa && !parada) fade(d, 1, 2.5);
    },
    atual: function(){ return tocando; },
    aoMudar: function(f){ ouvintes.push(f); },
    estado: estado
  };
  function estado(){
    var d = decks[atual];
    return { tocando: tocando ? { id: tocando.id, titulo: tocando.titulo, autor: tocando.autor } : null, parada: parada, modo: modo,
      tempo: d && d.faixa ? +d.el.currentTime.toFixed(1) : 0, decks: decks.map(function(x){ return { faixa: x.faixa ? x.faixa.id : null, tocando: !x.el.paused, v: +x.v.toFixed(2) }; }),
      falhas: Object.keys(falhas), elementos: decks.length, webAudio: decks.some(function(x){ return !!x.ganho; }) };
  }
})(window.Orvalho);
