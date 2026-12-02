/* Desempenho no celular e no tablet: ajusta só a resolução de desenho (pixels por ponto) pelo tempo real de cada quadro.
   Não mexe em objetos, móveis, pessoas, luzes, física ou colisão; no computador não faz nada.
   - começa em 1,5 pixel por ponto (jogo.js, DPR_MAX), ou menos se a tela tiver menos;
   - a cada janela de ~1,5 s de jogo: abaixo de 40 quadros/s desce 0,25 (até 1); acima de 56 por 3 janelas seguidas sobe 0,25
     (até 2 ou a densidade da tela). Um degrau que já derrubou o desempenho vira teto (sem ficar oscilando);
   - também acompanha o aquecimento: se o aparelho reduzir o clock numa sessão longa, os quadros ficam mais lentos e a
     resolução desce; o jogo continua pausado em segundo plano (jogo.js para o laço quando a página fica oculta). */
(function(O){
  var P = O.plataforma; if (!P || !P.movel) return;
  var JANELA = 90, BAIXO = 40, ALTO = 56, PASSO = 0.25, MIN = 1;
  var amostras = [], ultimo = 0, bons = 0, teto = Math.min(window.devicePixelRatio || 1, 2), historico = [], subiuDe = null, espera = 0;

  function quadro(agora){
    requestAnimationFrame(quadro);
    if (!O.jogo || !O.jogo.livre || !O.jogo.livre() || document.hidden) { ultimo = 0; return; }
    if (ultimo) { var dt = agora - ultimo; if (dt > 0 && dt < 250) amostras.push(dt); }   // pausas longas (troca de app) não contam
    ultimo = agora;
    if (amostras.length < JANELA) return;
    var media = amostras.reduce(function(a, b){ return a + b; }, 0) / amostras.length, fps = 1000 / media;
    amostras = [];
    var dpr = O.jogo.resolucao(); if (dpr == null) return;
    if (espera > 0) { espera--; return; }
    if (fps < BAIXO && dpr > MIN + 0.01) {
      if (subiuDe != null && Math.abs(dpr - subiuDe - PASSO) < 0.01) teto = subiuDe;   // o último aumento não coube: ele vira o teto
      ajustar(Math.max(MIN, dpr - PASSO), fps); bons = 0;
    } else if (fps > ALTO) {
      if (++bons >= 3 && dpr + PASSO <= teto + 0.01) { subiuDe = dpr; ajustar(dpr + PASSO, fps); bons = 0; }
    } else bons = 0;
  }
  function ajustar(novo, fps){
    var antes = O.jogo.resolucao(), real = O.jogo.resolucao(novo);
    historico.push({ t: Math.round(performance.now()), de: antes, para: real, fps: Math.round(fps) }); if (historico.length > 20) historico.shift();
    espera = 1;   // uma janela para o novo tamanho assentar antes de medir de novo
  }
  requestAnimationFrame(quadro);

  O.desempenho = { estado: function(){ return { dpr: O.jogo && O.jogo.resolucao(), teto: teto, historico: historico.slice() }; } };
})(window.Orvalho);
