/* Controles de toque (celular, tablet e computador híbrido quando usado pelo toque).
   Uma camada sobre o jogo: não move o boneco nem a câmera por conta própria. Cada controle chama a mesma ação do teclado
   e do mouse (O.jogo.mover → passo() com física e colisão; girarCamera/zoomCamera → câmera com os limites dela;
   interagir → a mesma validação de alcance e frente do E; pular → o mesmo pulo do Espaço).

   - joystick (esquerda, embaixo): analógico em 360°, zona morta, intensidade proporcional à inclinação (máx. 1: a diagonal
     não ganha velocidade); a base vai para onde o dedo encosta e volta ao lugar ao soltar.
   - câmera (resto da tela): um dedo gira (horizontal e vertical, nos limites da câmera); dois dedos aproximam/afastam.
   - botões: interagir (aparece com o rótulo da ação disponível), correr (liga/desliga; desliga ao soltar o joystick) e pular.
   Multitoque por Pointer Events: cada dedo tem o seu pointerId e o seu papel. Soltar, cancelar, perder a captura, trocar de
   app, perder o foco, girar a tela ou abrir um painel solta tudo: nenhum comando fica acionado sem dedo na tela. */
(function(O){
  var P = O.plataforma; if (!P) return;
  var camada = document.getElementById('toque'); if (!camada) return;
  var zonaMover = document.getElementById('toque-mover'), base = document.getElementById('toque-base'), pino = document.getElementById('toque-pino');
  var zonaCam = document.getElementById('toque-camera');
  var btInter = document.getElementById('toque-interagir'), btInterTxt = btInter.querySelector('span');
  var btCorrer = document.getElementById('toque-correr'), btPular = document.getElementById('toque-pular');
  var girarEl = document.getElementById('girar-aparelho'), dicaToque = document.getElementById('hud-dica-toque');
  var jogoEl = document.getElementById('jogo'), canvas = document.getElementById('jogo-canvas');

  var ZONA_MORTA = 0.14;          // fração do raio do joystick sem efeito (evita andar com o dedo só apoiado)
  var SENS_X = 1.15, SENS_Y = 0.95; // sobre a sensibilidade do mouse (cam3.girar): a tela do celular é menor que a do monitor
  var PINCA = 2.2;                // pixels de pinça → unidades da roda do mouse (cam3.zoom)

  var mover = null;               // { id, cx, cy, raio, x, z, levantou }
  var cams = {};                  // pointerId → { x, y } dos dedos na área da câmera
  var correr = false, bloqueado = true, ultimoBotao = 0, dicaTimer = 0, pinca = 0, ativoAntes = false;

  /* ---------- joystick ---------- */
  function raioBase(){ return base.offsetWidth / 2 || 64; }
  function posRepouso(){ base.style.transform = ''; base.classList.remove('ativo'); pino.style.transform = ''; }
  function iniciarMover(e){
    if (bloqueado || mover) return;
    e.preventDefault();
    var r = zonaMover.getBoundingClientRect(), raio = raioBase(), m = raio + 6;
    /* a base vai para onde o dedo encostou, sem sair da área do joystick */
    var cx = Math.max(r.left + m, Math.min(r.right - m, e.clientX)), cy = Math.max(r.top + m, Math.min(r.bottom - m, e.clientY));
    /* centro de repouso pelo layout (offset*), que não sofre a transição do transform */
    var bx = r.left + base.offsetLeft + raio, by = r.top + base.offsetTop + raio;
    base.style.transform = 'translate(' + (cx - bx) + 'px,' + (cy - by) + 'px)'; base.classList.add('ativo');
    mover = { id: e.pointerId, cx: cx, cy: cy, raio: raio, x: 0, z: 0, levantou: false };
    try { zonaMover.setPointerCapture(e.pointerId); } catch (err) {}
    moverPara(e.clientX, e.clientY);
    esconderDica();
  }
  function moverPara(px, py){
    var dx = px - mover.cx, dy = py - mover.cy, d = Math.hypot(dx, dy), lim = Math.min(d, mover.raio);
    var kx = d ? dx / d * lim : 0, ky = d ? dy / d * lim : 0;
    pino.style.transform = 'translate(' + kx + 'px,' + ky + 'px)';
    var n = lim / mover.raio, f = n <= ZONA_MORTA ? 0 : Math.min(1, (n - ZONA_MORTA) / (1 - ZONA_MORTA));
    mover.x = d ? dx / d * f : 0; mover.z = d ? -dy / d * f : 0;
    /* sentado: inclinar o joystick levanta, como qualquer tecla de andar no computador */
    if (f > 0 && O.jogo.sentado() && !mover.levantou) { mover.levantou = true; O.jogo.interagir(); }
    O.jogo.mover(mover.x, mover.z, correr);
  }
  function soltarMover(){
    if (!mover) return;
    try { if (zonaMover.hasPointerCapture(mover.id)) zonaMover.releasePointerCapture(mover.id); } catch (err) {}
    mover = null; posRepouso();
    definirCorrer(false);           // correr não fica ligado sem o dedo no joystick
    O.jogo.mover(0, 0, false);
  }
  zonaMover.addEventListener('pointerdown', iniciarMover);
  zonaMover.addEventListener('pointermove', function(e){ if (mover && e.pointerId === mover.id) { e.preventDefault(); moverPara(e.clientX, e.clientY); } });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function(t){
    zonaMover.addEventListener(t, function(e){ if (mover && e.pointerId === mover.id) soltarMover(); });
  });

  /* ---------- câmera: um dedo gira, dois dedos aproximam ---------- */
  function dedosCam(){ return Object.keys(cams); }
  function distPinca(){ var k = dedosCam(); if (k.length < 2) return 0; var a = cams[k[0]], b = cams[k[1]]; return Math.hypot(a.x - b.x, a.y - b.y); }
  zonaCam.addEventListener('pointerdown', function(e){
    if (bloqueado || dedosCam().length >= 2) return;
    e.preventDefault();
    cams[e.pointerId] = { x: e.clientX, y: e.clientY };
    try { zonaCam.setPointerCapture(e.pointerId); } catch (err) {}
    pinca = distPinca();
    esconderDica();
  });
  zonaCam.addEventListener('pointermove', function(e){
    var c = cams[e.pointerId]; if (!c) return;
    e.preventDefault();
    var dx = e.clientX - c.x, dy = e.clientY - c.y; c.x = e.clientX; c.y = e.clientY;
    if (dedosCam().length >= 2) { var d = distPinca(); if (pinca) O.jogo.zoomCamera(-(d - pinca) * PINCA); pinca = d; }
    else O.jogo.girarCamera(dx * SENS_X, dy * SENS_Y);
  });
  function soltarCam(id){
    if (!cams[id]) return;
    try { if (zonaCam.hasPointerCapture(+id)) zonaCam.releasePointerCapture(+id); } catch (err) {}
    delete cams[id]; pinca = distPinca();
  }
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function(t){ zonaCam.addEventListener(t, function(e){ soltarCam(e.pointerId); }); });

  /* ---------- botões: agem no pointerdown (resposta imediata e funciona com outros dedos na tela);
     o click que vem depois é ignorado, mas continua valendo para teclado e leitores de tela ---------- */
  /* o click sintético do fim do toque cai no que a ação acabou de abrir (ex.: o fundo do painel, que fecha ao ser
     clicado). Ele chega logo depois de o MESMO dedo sair da tela: só esse é engolido. Com outros dedos na tela o navegador
     não gera click, e a janela curta não atrapalha o próximo toque (ex.: no X do painel). */
  function engolirClique(e0){
    var id = e0.pointerId;
    function solto(e){
      if (e.pointerId !== id) return;
      document.removeEventListener('pointerup', solto, true); document.removeEventListener('pointercancel', solto, true);
      if (e.type === 'pointercancel') return;
      var ate = performance.now() + 120;
      function f(ev){ document.removeEventListener('click', f, true); if (performance.now() < ate) { ev.stopPropagation(); ev.preventDefault(); } }
      document.addEventListener('click', f, true);
      setTimeout(function(){ document.removeEventListener('click', f, true); }, 160);
    }
    document.addEventListener('pointerup', solto, true); document.addEventListener('pointercancel', solto, true);
  }
  function botao(el, acao){
    el.addEventListener('pointerdown', function(e){
      if (bloqueado) return;
      e.preventDefault(); ultimoBotao = performance.now(); el.classList.add('apertado');
      if (e.pointerType === 'touch') engolirClique(e);
      acao();
    });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(function(t){ el.addEventListener(t, function(){ el.classList.remove('apertado'); }); });
    el.addEventListener('click', function(){ if (performance.now() - ultimoBotao > 700 && !bloqueado) acao(); });
    el.addEventListener('contextmenu', function(e){ e.preventDefault(); });
  }
  function definirCorrer(v){
    correr = !!v; btCorrer.classList.toggle('ligado', correr); btCorrer.setAttribute('aria-pressed', correr ? 'true' : 'false');
    if (mover) O.jogo.mover(mover.x, mover.z, correr);
  }
  botao(btCorrer, function(){ definirCorrer(!correr); });
  botao(btPular, function(){ O.jogo.pular(); });
  botao(btInter, function(){ O.jogo.interagir(); esconderDica(); });

  /* ---------- soltar tudo ---------- */
  function soltarTudo(){
    soltarMover();
    dedosCam().forEach(soltarCam); cams = {}; pinca = 0;
    definirCorrer(false);
    [btCorrer, btPular, btInter].forEach(function(b){ b.classList.remove('apertado'); });
    if (O.jogo && O.jogo.soltar) O.jogo.soltar();
  }
  window.addEventListener('blur', soltarTudo);
  window.addEventListener('pagehide', soltarTudo);
  document.addEventListener('visibilitychange', function(){ if (document.hidden) soltarTudo(); });
  window.addEventListener('orientationchange', soltarTudo);
  if (screen.orientation && screen.orientation.addEventListener) screen.orientation.addEventListener('change', soltarTudo);
  P.aoTrocarModo = function(){ soltarTudo(); textos(); };

  /* ---------- computador híbrido: o primeiro toque liga os controles de toque; o teclado volta ao modo de mesa ---------- */
  if (P.hibrido) {
    document.addEventListener('pointerdown', function(e){ if (e.pointerType === 'touch' && !P.modoToque() && O.jogo.ativo()) P.usarToque(true); }, true);
    document.addEventListener('keydown', function(e){ if (P.modoToque() && /^(Key[WASDE]|Arrow|Space|Shift)/.test(e.code)) P.usarToque(false); }, true);
  }

  /* ---------- textos que dependem do modo (rótulos acessíveis; os textos visíveis usam .so-mesa/.so-toque no HTML) ---------- */
  var ROTULOS = [
    [canvas, 'aria-label', 'Cena 3D. Use W, A, S, D para andar e arraste para girar a câmera.', 'Cena 3D. Use o joystick para andar e arraste o dedo para girar a câmera.'],
    [document.getElementById('painel-x'), 'title', 'Fechar (Esc)', 'Fechar'],
    [document.getElementById('avatar-btn'), 'aria-label', 'Benben, o robô do Polo Inovale. Clique para ele acenar', 'Benben, o robô do Polo Inovale. Toque para ele acenar']
  ];
  function textos(){ var t = P.modoToque(); ROTULOS.forEach(function(r){ if (r[0]) r[0].setAttribute(r[1], t ? r[3] : r[2]); }); }
  textos();

  function esconderDica(){ if (dicaToque && !dicaToque.classList.contains('some')) { clearTimeout(dicaTimer); dicaTimer = setTimeout(function(){ dicaToque.classList.add('some'); }, 1800); } }

  /* ---------- estado a cada quadro: some com painéis, elevador e véu; botão de interação; girar o aparelho ---------- */
  var mqRetrato = window.matchMedia ? window.matchMedia('(orientation: portrait)') : null;
  function veuAberto(){ var v = document.getElementById('veu'); return v && !v.hidden && !v.classList.contains('some'); }
  function quadro(){
    requestAnimationFrame(quadro);
    var ativo = !!(O.jogo && O.jogo.ativo()) && !jogoEl.hidden;
    if (ativo && !ativoAntes) aoEntrar();
    ativoAntes = ativo;
    if (!P.modoToque()) { if (!bloqueado) { bloqueado = true; soltarTudo(); } if (!girarEl.hidden) girarEl.hidden = true; return; }
    var retrato = ativo && !!(mqRetrato && mqRetrato.matches);
    if (girarEl.hidden === retrato) girarEl.hidden = !retrato;
    var livre = ativo && !retrato && O.jogo.livre() && !(O.elevador && O.elevador.aberto()) && !veuAberto();
    if (livre === bloqueado) { bloqueado = !livre; camada.classList.toggle('bloqueado', bloqueado); if (bloqueado) soltarTudo(); }
    var it = livre ? O.jogo.interacao() : null;
    if (it) { if (btInterTxt.textContent !== it.rotulo) btInterTxt.textContent = it.rotulo; btInter.classList.toggle('levantar', it.levantar); }
    if (btInter.hidden === !!it) btInter.hidden = !it;
  }
  function aoEntrar(){
    if (dicaToque) { dicaToque.classList.remove('some'); clearTimeout(dicaTimer); dicaTimer = setTimeout(function(){ dicaToque.classList.add('some'); }, 9000); }
    travarHorizontal();
  }
  /* ---------- tela cheia no app instalado (celular/tablet) ----------
     O standalone mantém a barra de status e a de navegação do Android (pintadas com o theme_color) e não usa a área da
     câmera. O manifest pede "fullscreen" (display_override), mas o Chrome só aplica isso quando atualiza o app instalado;
     por isso o app também pede a tela cheia com a Fullscreen API, sem a navegação, no primeiro toque (a API exige um gesto:
     no toque, quem conta é o pointerup). Se o sistema tirar a tela cheia (gesto de voltar, troca de app), o próximo toque
     pede de novo. Com a tela cheia, a horizontal pode ser travada (screen.orientation.lock só funciona assim). */
  function travarHorizontal(){
    if (!(P.movel && P.instalado && screen.orientation && screen.orientation.lock)) return;
    try { screen.orientation.lock('landscape').catch(function(){}); } catch (e) {}
  }
  function telaCheia(e){
    if (!P.movel || !P.instalado || !e.isTrusted || document.fullscreenElement ||
        !document.fullscreenEnabled || !document.documentElement.requestFullscreen) return;
    // Pedir tela cheia no gesto que abre o perfil pode interromper o teclado nativo.
    if (O.perfilUI && O.perfilUI.aberto()) return;
    var alvo = e.target && e.target.closest ? e.target : null;
    if (alvo && alvo.closest('#home-perfil-btn, #foto-nome')) return;
    if (alvo && O.perfil && !O.perfil.definido() && alvo.closest('.home .actions button:not(#btn-personalizar)')) return;
    try { document.documentElement.requestFullscreen({ navigationUI: 'hide' }).then(travarHorizontal, function(){}); } catch (e) {}
  }
  document.addEventListener('pointerup', telaCheia, true);
  document.addEventListener('click', telaCheia, true);
  camada.classList.add('bloqueado');
  requestAnimationFrame(quadro);

  /* para testes */
  O.toque = { estado: function(){ return { bloqueado: bloqueado, correr: correr, mover: mover && { x: +mover.x.toFixed(3), z: +mover.z.toFixed(3) }, dedosCamera: dedosCam().length }; }, soltarTudo: soltarTudo };
})(window.Orvalho);
