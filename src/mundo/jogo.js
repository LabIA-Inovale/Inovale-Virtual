/* Jogo: um renderer, uma cena, o ambiente atual, o boneco do jogador, a câmera em 3ª pessoa e a interação.
   API: O.jogo.entrar({ continuar, aoPronto, ambiente?, ponto?, visita? }) · sair() · pausar() · retomar() · temSalvo() · ativo() · painelAberto() */
(function(O){
  /* Personagem: o Benben, robô do Polo Inovale (src/boneco/benben.js), é o único personagem jogável.
     O modelo mede 2,30 u do chão ao topo da cúpula; no mundo ele tem 1,30 m (1 u do mundo = 1 m), a mesma altura do boneco
     antigo: portas, câmera, tetos e assentos continuam valendo. A escala sai do próprio modelo em init(). */
  var ALTURA = 1.30, ESCALA = ALTURA / 2.30;     // ≈ 0,565
  var ANDAR = 1.8, CORRER = 3.0;                 // m/s
  var RAIO = 0.30;                               // recalculado pelo tronco do modelo em raioDoCorpo()
  var BRACO = 0.17;                              // quanto os braços passam do tronco (recalculado em init())
  var CHAVE = 'orvalho-jogo';
  var MOVEL = !!(O.plataforma && O.plataforma.movel);

  var canvas = document.getElementById('jogo-canvas');
  var dica = document.getElementById('hud-dica'), hudSala = document.getElementById('hud-sala');
  var renderer = null, scene, camera, cam3, amb, player, inter, clock;
  var reflexos = null, contextoPerdido = false, retomarContexto = false;
  var limiteBuffer = 4096, maxAnisotropia = 1, texturasCenario = [], texturasBenben = [];
  var running = false, ativo = false, t = 0;
  /* modo VR (src/xr/, porte do Orvalho-VR de Kalil Massignani da Rosa): ligado, a cabeça rastreada move o jogador, a câmera em
     3ª pessoa fica parada e o Benben some (a vista é a de primeira pessoa). O resto (piso, colisão, portas, NPCs, save) é o mesmo. */
  var vr = null, vrOlho = new THREE.Vector3(), vrAntes = { x: 0, z: 0 }, NEAR = 0.12, NEAR_VR = 0.05;
  /* visita guiada (src/visita/): o visitante é levado de ponto em ponto e só observa. Ligada, não há andar, pulo, interação
     nem autosave (o ponto da exploração livre fica intacto); fora do VR a câmera é a do roteiro (visita.camera), em 1ª pessoa.
     h = { camera(dt, camera, st), girar(dx, dy) } */
  var visita = null, FOV = 55;
  var foto = null, fotoPrecisaDesenhar = false;   // modo foto (src/foto/modo-foto.js): câmera de selfie, Benben parado e posando
  /* y é a altura do piso atual (0 no térreo, 4,2 m no 1º andar e valores intermediários na escada). */
  var st = { x: 0, y: 0, z: 0, rumo: 0, vx: 0, vz: 0, jy: 0, vy: 0, raio: RAIO };
  /* pulo: jy = altura acima do piso (o piso continua vindo de alturaPiso), vy = velocidade vertical.
     A colisão é em x/z e vale em toda a altura do pavimento: no ar o boneco segue barrado por paredes, vidros e muretas. */
  var GRAV = 15, PULO = 0.42, VPULO = Math.sqrt(2 * GRAV * PULO), PREP = 0.09;
  var pulo = { fase: 0, t: 0, pouso: 0 }; // fase: 0 no chão · 1 agachando · 2 no ar
  var keys = {}, frente = new THREE.Vector3(), alvoOlhar = new THREE.Vector3();
  /* entrada analógica (controles de toque, src/mobile/toque.js): x = direita, z = frente, de -1 a 1, já com a zona morta
     aplicada. Passa pelo mesmo passo() do teclado: mesma física, colisão e velocidades (a intensidade só reduz). */
  var toque = { x: 0, z: 0, correr: false };
  function soltarEntrada(){ keys = {}; toque.x = toque.z = 0; toque.correr = false; }
  var salvoEm = 0, mexeu = false, dicaTimer = 0;

  function init(){
    /* antisserrilhado conforme o perfil (Ultraleve: sem; Automática: o que a medição da visita anterior mostrou) */
    try { renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: O.desempenho.antialias(), powerPreference: 'high-performance' }); }
    catch (e) { console.error('[Orvalho] WebGL indisponível', e); return false; }
    var gl = renderer.getContext(), lados = gl.getParameter(gl.MAX_VIEWPORT_DIMS);
    limiteBuffer = Math.min(gl.getParameter(gl.MAX_RENDERBUFFER_SIZE), gl.getParameter(gl.MAX_TEXTURE_SIZE), lados[0], lados[1]);
    maxAnisotropia = renderer.capabilities.getMaxAnisotropy() || 1;
    O.desempenho.limiteAnisotropia(maxAnisotropia);
    O.desempenho.instalarGPU(renderer);
    renderer.outputEncoding = THREE.sRGBEncoding; // sem tone mapping, como o kit (com ACES as cores lavavam)
    renderer.xr.enabled = true;                   // só age com uma sessão WebXR ativa (src/xr/sessao.js); fora dela nada muda
    scene = new THREE.Scene();
    scene.matrixAutoUpdate = false;   // raiz fixa; não força matrizes dos lotes estáticos
    camera = new THREE.PerspectiveCamera(55, 1, NEAR, 240);
    try { prepararReflexos(); }
    catch (e) { renderer.dispose(); renderer = null; console.error('[Orvalho] Não foi possível preparar o 3D', e); return false; }
    var key = new THREE.DirectionalLight(0xffffff, 0.35); key.position.set(-2, 3.5, 4); scene.add(key);
    if (O.feedback) O.feedback.preparar(scene);   // brilhos e ondulações das reações (src/mundo/feedback.js)
    clock = new THREE.Clock();
    cam3 = O.criarCameraTerceira(camera, { altura: 1.30 * ALTURA / 1.70 + 0.05, dist: 2.9, distMin: 1.6, distMax: 4.4 });
    player = O.criarBenBen({ sombra: true, passo: 0.62 });   // passinhos curtos de robô
    /* Desempenho (11/12/2026): o corpo do Benben (tronco, braços, mãos, chapéu e óculos) vira poucas malhas com ossos
       (src/mundo/lotes.js, assarBoneco; benben.js não muda): ~50 → ~10 chamadas de desenho por quadro, mesma imagem.
       A cúpula (arco de brilho), o rosto, a logo e os LEDs continuam como são. Refeito quando os acessórios mudam. */
    var corpoAssado = null;
    function assarJogador(){
      if (corpoAssado) { corpoAssado.desfazer(); corpoAssado = null; }
      if (O.lotes && O.lotes.assarBoneco) corpoAssado = O.lotes.assarBoneco(player.root, { folga: 0.8 });
    }
    assarJogador();
    if (O.acessorios) O.acessorios.aoMudar(function(){ assarJogador(); });
    texturasBenben = texturasDeDetalhe(player.root);
    ESCALA = ALTURA / player.alturaTotal();
    BRACO = (player.larguraBracos() - player.raioTronco()) * ESCALA;
    player.root.scale.setScalar(ESCALA);
    cam3.seguir(player.root, ALTURA, player.raioTronco() * ESCALA);
    if (window.ResizeObserver) new ResizeObserver(size).observe(canvas);
    ligarControles();
    canvas.addEventListener('webglcontextlost', perderContexto);
    canvas.addEventListener('webglcontextrestored', restaurarContexto);
    return true;
  }
  function prepararReflexos(){
    if (reflexos) reflexos.dispose();
    reflexos = O.estudio(renderer, { quente: true, alvo: true });
    scene.environment = reflexos.texture;
  }
  function perderContexto(e){
    e.preventDefault();
    contextoPerdido = true; retomarContexto = ativo && !!running;
    if (ativo) document.getElementById('jogo-contexto-perdido').hidden = false;
    if (renderer.xr.getSession()) renderer.xr.getSession().end().catch(function(){});
    soltarEntrada(); running = false; renderer.setAnimationLoop(null);
    O.desempenho.interromper();
  }
  function restaurarContexto(){
    try {
      prepararReflexos();
      O.desempenho.instalarGPU(renderer);   // as consultas de tempo do contexto perdido não valem mais
      contextoPerdido = false; size();
      document.getElementById('jogo-contexto-perdido').hidden = true;
      if (ativo && retomarContexto && !document.hidden) iniciar();
      else if (ativo && retomarContexto) running = 'oculto';
    } catch (e) { console.error('[Orvalho] Falha ao restaurar o 3D', e); }
  }
  function carregarAmbiente(id){
    if (amb && amb.def.id === id) return;
    if (amb) { scene.remove(amb.grupo); amb.dispose(); scene.remove(inter.grupo); inter.dispose(); }
    var def = O.ambientes.lista[id];
    amb = O.montarAmbiente(def); scene.add(amb.grupo);
    texturasCenario = texturasDeDetalhe(amb.grupo);
    filtrarDetalhes();
    inter = O.criarInteracao({ camera: camera, canvas: canvas, itens: amb.interativos, conteudo: O.conteudo[id],
      aoAbrir: function(it){ soltarEntrada(); if (it && it.npc && it.alvo) conversar(it); somAbrir(it); }, aoFechar: function(){ encerrarConversa(); somEvento('fechar-card'); },
      aoAcao: function(acao){
        if (acao && acao.ambiente) irPara(acao.ambiente);
        else if (acao && acao.elevador && O.elevador) abrirElevador();
      },
      aoAssento: function(a){ sentar(a); } });
    cam3.configurar(def.camera);   // cada ambiente diz quanto a câmera pode olhar para cima e se afastar
    scene.add(inter.grupo);
    hudSala.textContent = def.nome.replace('Laboratório', 'Lab');
    if (!player.root.parent) scene.add(player.root);
  }
  /* Desempenho (11/12/2026): atrás do véu, além de compilar os shaders, desenha a cena inteira uma vez (sem recorte pela
     câmera, num recorte de tela de 1 pixel) para que geometrias e texturas subam para a GPU agora, e não no primeiro
     quadro em que cada parte do prédio aparece (eram os soluços ao virar a câmera ou chegar a outra área).
     Em VR só compila: quem cuida da tela é a sessão. */
  var _recorte = new THREE.Vector4();
  function aquecer(){
    renderer.compile(scene, camera);
    if (vr || renderer.xr.isPresenting) return;
    var soltos = [];
    scene.traverse(function(o){ if ((o.isMesh || o.isSprite || o.isLine || o.isPoints) && o.frustumCulled) { o.frustumCulled = false; soltos.push(o); } });
    var tinha = renderer.getScissorTest(); renderer.getScissor(_recorte);
    renderer.setScissorTest(true); renderer.setScissor(0, 0, 1, 1);
    try { renderer.render(scene, camera); }
    finally {
      renderer.setScissor(_recorte); renderer.setScissorTest(tinha);
      soltos.forEach(function(o){ o.frustumCulled = true; });
    }
  }
  function texturasDeDetalhe(grupo){
    var texturas = new Set();
    grupo.traverse(function(obj){
      var mat = obj.material;
      if (Array.isArray(mat)) mat.forEach(incluir); else incluir(mat);
    });
    function incluir(mat){ if (mat && mat.map && mat.map.userData.nitidez) texturas.add(mat.map); }
    return Array.from(texturas);
  }
  function filtrarDetalhes(captura){
    var imersivo = vr || renderer.xr.isPresenting;
    var grau = imersivo ? 0 : captura ? maxAnisotropia : O.desempenho.anisotropia();
    /* troca só o parâmetro de filtro da textura já enviada (antes: needsUpdate, que reenviava a imagem inteira e travava
       um quadro a cada ajuste automático); a que ainda não subiu leva o valor novo quando subir */
    var gl = renderer.getContext(), ext = renderer.extensions.get('EXT_texture_filter_anisotropic');
    function aplicar(tx){
      var valor = Math.min(maxAnisotropia, Math.max(tx.userData.nitidez, grau));
      if (tx.anisotropy === valor) return;
      tx.anisotropy = valor;
      var p = renderer.properties.get(tx);
      if (!p.__webglTexture) return;
      if (ext && !tx.isCubeTexture && tx.magFilter !== THREE.NearestFilter &&
          (tx.minFilter === THREE.LinearMipmapLinearFilter || tx.minFilter === THREE.NearestMipmapLinearFilter)) {
        renderer.state.bindTexture(gl.TEXTURE_2D, p.__webglTexture);
        gl.texParameterf(gl.TEXTURE_2D, ext.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(valor, maxAnisotropia));
        p.__currentAnisotropy = valor;
      } else tx.needsUpdate = true;
    }
    texturasCenario.forEach(aplicar); texturasBenben.forEach(aplicar);
  }
  var tamanhoJogo = new THREE.Vector2(), tamanhoPendente = false;
  function size(dprSolicitado){
    /* em VR o tamanho é o do headset: a página muda de layout ao entrar (body.em-vr) e o ResizeObserver chamaria setSize, que a
       r149 recusa ("Can't change size while VR device is presenting"). Ao sair, vr.desligar() chama size() de novo. */
    if (!renderer || renderer.xr.isPresenting) return;
    if (MOVEL && O.perfilUI && O.perfilUI.aberto()) { tamanhoPendente = true; return; }
    tamanhoPendente = false;
    var w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
    var dpr = O.desempenho.densidade(w, h, limiteBuffer, dprSolicitado);
    renderer.getSize(tamanhoJogo);
    if (tamanhoJogo.x !== w || tamanhoJogo.y !== h || Math.abs(renderer.getPixelRatio() - dpr) > 0.001) {
      renderer.setDrawingBufferSize(w, h, dpr);
      if (foto) fotoPrecisaDesenhar = true;
    }
    if (!foto && camera.aspect !== w / h) { camera.aspect = w / h; camera.updateProjectionMatrix(); }
  }

  /* ---------- controles: WASD/setas relativo à câmera, arrastar para girar, roda para aproximar ---------- */
  var KEYMAP = { KeyW: 'f', ArrowUp: 'f', KeyS: 't', ArrowDown: 't', KeyA: 'e', ArrowLeft: 'e', KeyD: 'd', ArrowRight: 'd', ShiftLeft: 'r', ShiftRight: 'r' };
  function ligarControles(){
    window.addEventListener('keydown', function(e){
      if (!ativo || !running || vr || visita || foto) return;   // na visita guiada e no modo foto, as teclas são deles
      if (e.target && e.target.closest && e.target.closest('.som-painel, .som-creditos')) return;   // controles de áudio: as setas são deles
      if (travado) { if (KEYMAP[e.code]) e.preventDefault(); return; }
      if (inter && inter.aberto()) { if (e.key === 'Escape') { e.preventDefault(); inter.fechar(); } return; }
      if (sentado) { // sentado: E, Enter, Espaço, Esc ou qualquer tecla de andar levanta
        if (KEYMAP[e.code] || ['KeyE', 'Enter', 'Space', 'Escape'].indexOf(e.code) >= 0) { e.preventDefault(); levantar(); }
        return;
      }
      var k = KEYMAP[e.code];
      if (k) { keys[k] = true; e.preventDefault(); esconderDica(); }
      else if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) pular(); }
      else if (e.code === 'KeyE' || e.code === 'Enter') { if (inter.atual()) { e.preventDefault(); inter.abrir(); } }
    });
    window.addEventListener('keyup', function(e){ var k = KEYMAP[e.code]; if (k) keys[k] = false; });
    window.addEventListener('blur', soltarEntrada);
    var drag = null;
    function dedoDoToque(e){ return e.pointerType === 'touch' && O.plataforma && O.plataforma.modoToque(); }
    canvas.addEventListener('pointerdown', function(e){ if (vr || dedoDoToque(e)) return; drag = { x: e.clientX, y: e.clientY }; canvas.setPointerCapture(e.pointerId); canvas.classList.add('girando'); canvas.focus(); });
    canvas.addEventListener('pointermove', function(e){
      if (!drag || !running) return;
      if (visita) { if (visita.girar) visita.girar(e.clientX - drag.x, e.clientY - drag.y); }
      else cam3.girar(e.clientX - drag.x, e.clientY - drag.y);
      drag.x = e.clientX; drag.y = e.clientY; esconderDica();
    });
    function soltar(){ drag = null; canvas.classList.remove('girando'); }
    canvas.addEventListener('pointerup', soltar); canvas.addEventListener('pointercancel', soltar);
    canvas.addEventListener('wheel', function(e){ if (!running || vr || visita || foto) return; e.preventDefault(); cam3.zoom(e.deltaY); }, { passive: false });
    canvas.addEventListener('contextmenu', function(e){ e.preventDefault(); });
    document.addEventListener('visibilitychange', function(){
      if (!ativo || vr) return;   // em VR quem manda é a sessão: parar o desenho congelaria a imagem no headset
      if (document.hidden) { if (running) { parar(); running = 'oculto'; } salvar(); }
      else if (running === 'oculto') { running = false; iniciar(); }
    });
    window.addEventListener('pagehide', function(){ if (ativo) salvar(); });
  }
  function esconderDica(){ if (!dica.classList.contains('some')) { clearTimeout(dicaTimer); dicaTimer = setTimeout(function(){ dica.classList.add('some'); }, 2500); } }

  /* ---------- passo do jogo ---------- */
  function angDif(a, b){ var d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; }
  function passo(dt){
    /* entrada → direção no chão relativa à câmera */
    var ix = (keys.d ? 1 : 0) - (keys.e ? 1 : 0), iz = (keys.f ? 1 : 0) - (keys.t ? 1 : 0), intensidade = 1, corre = keys.r;
    /* sem tecla de direção, vale o joystick: a direção vem dele e a velocidade é proporcional à inclinação (no máximo 1,
       então a diagonal não ganha velocidade); correr usa o mesmo CORRER do Shift */
    if (!ix && !iz && (toque.x || toque.z)) { ix = toque.x; iz = toque.z; intensidade = Math.min(1, Math.hypot(ix, iz)); corre = corre || toque.correr; }
    cam3.frente(frente);
    var mx = frente.x * iz - frente.z * ix, mz = frente.z * iz + frente.x * ix, ml = Math.hypot(mx, mz);
    var vmax = (corre ? CORRER : ANDAR) * intensidade;
    var tx = ml ? mx / ml * vmax : 0, tz = ml ? mz / ml * vmax : 0;
    var k = 1 - Math.exp(-dt * (ml ? 9 : 12));
    st.vx += (tx - st.vx) * k; st.vz += (tz - st.vz) * k;
    /* anda e resolve colisão (o boneco escorrega pelas bordas) */
    var p = { x: st.x + st.vx * dt, z: st.z + st.vz * dt };
    var piso = amb.alturaPiso ? amb.alturaPiso(p.x, p.z, st.y) : 0;
    /* null significa que não existe piso nesta altura (borda do mezanino/vazio). */
    if (piso == null) { p.x = st.x; p.z = st.z; piso = st.y; st.vx = st.vz = 0; }
    amb.colisao.resolver(p, RAIO, piso);
    var pisoResolvido = amb.alturaPiso ? amb.alturaPiso(p.x, p.z, piso) : 0;
    if (pisoResolvido == null) { p.x = st.x; p.z = st.z; pisoResolvido = st.y; st.vx = st.vz = 0; }
    var vReal = Math.hypot(p.x - st.x, p.z - st.z) / Math.max(dt, 1e-4);
    st.x = p.x; st.z = p.z;
    somContato(Math.hypot(st.vx, st.vz), vReal, dt);
    /* acompanha a rampa dos degraus sem saltos; ao parar, termina exatamente apoiado no piso. */
    st.y += (pisoResolvido - st.y) * (1 - Math.exp(-dt * 18));
    if (Math.abs(st.y - pisoResolvido) < 0.002) st.y = pisoResolvido;
    fisicaPulo(dt);
    /* vira para onde está andando */
    var rumoAntes = st.rumo, sp = Math.hypot(st.vx, st.vz);
    if (sp > 0.15) st.rumo += angDif(st.rumo, Math.atan2(st.vx, st.vz)) * (1 - Math.exp(-dt * 11));
    var curva = angDif(rumoAntes, st.rumo) / Math.max(dt, 1e-4);
    player.root.position.set(st.x, st.y + st.jy, st.z);
    player.root.rotation.y = st.rumo;
    player.andar(pulo.fase === 2 ? 0 : Math.min(sp, vReal + 0.3), curva);   // no ar, sem os pulinhos de andar
    /* apertado entre móveis: os braços encostam no corpo */
    var folga = amb.colisao.folga(st, st.y);
    player.apertar((RAIO + BRACO - folga) / BRACO);
    if (sp > 0.05) mexeu = true;
  }
  var proximoDesenho = 0, cpuAnterior = 0;
  function loop(agora){
    if (!running) return;
    var limite = !vr && !renderer.xr.isPresenting && O.desempenho.meta();
    if (limite) {
      var passoFrame = 1000 / limite;
      if (proximoDesenho && agora + 1 < proximoDesenho) return;
      if (!proximoDesenho || agora > proximoDesenho + passoFrame) proximoDesenho = agora;
      proximoDesenho += passoFrame;
    } else proximoDesenho = 0;
    if (tamanhoPendente && (!O.perfilUI || !O.perfilUI.aberto())) size();
    var intervalo = clock.getDelta(), dt = Math.min(intervalo, 0.05);
    var medir = amostrarDesempenho(), diag = O.diagnostico && O.diagnostico.ativo();
    var inicioCPU = medir || diag ? performance.now() : 0;
    if (medir) O.desempenho.amostrar(intervalo * 1000, cpuAnterior);
    else O.desempenho.interromper();
    if (foto && foto.suspenso && foto.suspenso()) {
      if (fotoPrecisaDesenhar) {
        foto.reprojetar(camera);
        renderer.render(scene, camera);
        fotoPrecisaDesenhar = false;
      }
      somQuadro(dt, true);
      return;
    }
    t += dt;
    if (vr) {   // VR: a cabeça rastreada é o jogador (mesma colisão e mesmo piso do computador); o Benben fica oculto
      vrAntes.x = st.x; vrAntes.z = st.z;
      vr.passo(dt, amb, st, RAIO);
      if (Math.hypot(st.x - vrAntes.x, st.z - vrAntes.z) > 0.01) mexeu = true;
      player.root.position.set(st.x, st.y, st.z); player.root.rotation.y = st.rumo; player.andar(0, 0);
    }
    else if (sentado || travado || visita || foto) { player.andar(0, 0); st.vx = st.vz = 0; }
    else if (!(inter && inter.aberto())) passo(dt);
    else { player.andar(0, 0); st.vx = st.vz = 0; fisicaPulo(dt); player.root.position.y = st.y + st.jy; } // painel aberto no ar: termina a queda
    player.root.updateMatrixWorld(true);
    var it = sentado || travado || visita || foto ? null : inter.atualizar(t, st, { x: Math.sin(st.rumo), z: Math.cos(st.rumo) });
    if (it) { var ao = it.alvo || [it.x, it.y, it.z]; alvoOlhar.set(ao[0], ao[1], ao[2]); player.olharPara(alvoOlhar); } else if (!foto) player.soltarOlhar();
    if (foto && foto.antes) foto.antes(t, dt, player, camera);   // olhar para a câmera e virar o corpo
    if (pulo.fase === 2) player.erguer(0.5, 0.5);   // bracinhos sobem no ar
    gelatinaPulo(dt);
    if (sentado) avisoLevantar();
    player.update(t, dt);
    if (foto && foto.depois) foto.depois(t, dt, player);       // pose da selfie, por cima da animação
    /* a câmera sobe só metade do pulo (e com a suavização dela): acompanha sem solavanco. Em VR quem posiciona a câmera é a
       sessão (rig): o ambiente recebe a posição da cabeça no mundo. */
    if (vr) { vr.olho(vrOlho); amb.atualizar(t, vrOlho, st, null, dt); if (vr.antesDeDesenhar) vr.antesDeDesenhar(dt); }
    else {
      amb.atualizar(t, camera.position, st, posicionarCamera, dt);
      amb.detalhes(camera, O.desempenho.nivel());
    }
    var medirGPU = inicioCPU && !vr && !renderer.xr.isPresenting;   // tempo de GPU: só fora do VR, quando o ajuste ou o painel medem
    if (medirGPU) O.desempenho.antesDoDesenho();
    renderer.render(scene, camera); fotoPrecisaDesenhar = false;
    if (medirGPU) O.desempenho.depoisDoDesenho();
    if (vr && vr.depoisDeDesenhar) vr.depoisDeDesenhar(dt);
    somQuadro(dt);
    if (mexeu && t - salvoEm > 1.5) salvar();
    if (inicioCPU) {
      cpuAnterior = performance.now() - inicioCPU;
      if (diag) O.diagnostico.quadro(intervalo * 1000, cpuAnterior);
    }
  }
  function amostrarDesempenho(){
    return !!(ativo && running && !vr && !renderer.xr.isPresenting && !document.hidden && veu.hidden && !travado &&
      !(inter && inter.aberto()) && !(O.perfilUI && O.perfilUI.aberto()) && !(foto && foto.suspenso && foto.suspenso()));
  }
  /* ---------- pulo ---------- */
  var camAlvo = { x: 0, y: 0, z: 0 };
  function posicionarCamera(dt){
    if (visita && visita.camera) { visita.camera(dt, camera, st); return; }
    if (foto && foto.camera) { foto.camera(dt, camera, st, amb); return; }
    camAlvo.x = st.x; camAlvo.z = st.z; camAlvo.y = st.y + st.jy * 0.45;
    if (conversa) cameraConversa(dt); else cam3.atualizar(camAlvo, dt, amb.colisaoCamera);
  }
  function pular(){
    if (pulo.fase !== 0 || sentado || travado || conversa || (inter && inter.aberto())) return;   // só do chão: sem pulo duplo
    if (amb.alturaPiso && Math.abs(st.y - (amb.alturaPiso(st.x, st.z, st.y) || st.y)) > 0.05) return; // em transição de piso
    pulo.fase = 1; pulo.t = 0; mexeu = true;
  }
  function fisicaPulo(dt){
    if (pulo.fase === 1) { pulo.t += dt; if (pulo.t >= PREP) { pulo.fase = 2; st.vy = VPULO; somEvento('pulo'); } return; }
    if (pulo.fase !== 2) return;
    st.vy -= GRAV * dt; st.jy += st.vy * dt;
    /* teto: a cabeça (1,3 m) não passa do forro, da laje ou do teto dos nichos */
    var teto = amb.limites && amb.limites.tetoEm ? amb.limites.tetoEm(st.x, st.z, st.y) : 99, folgaTeto = teto - (st.y + ALTURA + 0.05);
    if (st.jy > folgaTeto) { st.jy = Math.max(0, folgaTeto); if (st.vy > 0) st.vy = 0; }
    if (st.jy <= 0) { somEvento('pouso', { forca: Math.min(1, 0.5 + Math.abs(st.vy) / VPULO * 0.5) }); st.jy = 0; st.vy = 0; pulo.fase = 0; pulo.pouso = 1; }   // pousou: a gelatina achata
  }
  /* gelatina: agacha antes, estica subindo, arredonda no alto, achata ao pousar e balança de volta (só a escala do mundo;
     o kit do avatar não muda) */
  var sqY = 0, sqV = 0;
  function gelatinaPulo(dt){
    var alvo = 0;
    if (pulo.fase === 1) alvo = -0.2;
    else if (pulo.fase === 2) alvo = Math.max(-0.05, Math.min(0.13, st.vy * 0.04));
    if (pulo.pouso) { sqV -= 3.2 * pulo.pouso; pulo.pouso = 0; }       // impacto: achata
    var mola = 170, amort = 11;                                        // mola amortecida: volta à forma com um balanço
    sqV += ((alvo - sqY) * mola - sqV * amort) * Math.min(dt, 0.033); sqY += sqV * Math.min(dt, 0.033);
    sqY = Math.max(-0.28, Math.min(0.2, sqY));
    var sy = 1 + sqY, sx = 1 / Math.sqrt(sy);                          // preserva o volume
    player.root.scale.set(ESCALA * sx, ESCALA * sy, ESCALA * sx);
  }
  function soltarPulo(){ st.jy = 0; st.vy = 0; pulo.fase = 0; sqY = 0; sqV = 0; player.root.scale.setScalar(ESCALA); }

  /* um laço só, por setAnimationLoop: fora do VR é o mesmo requestAnimationFrame da janela; numa sessão WebXR o three passa a
     usar o da sessão (o da janela não serve ao headset). Nunca há dois laços desenhando ao mesmo tempo. */
  function iniciar(){ if (running || contextoPerdido) return; running = true; proximoDesenho = cpuAnterior = 0; clock.getDelta(); renderer.setAnimationLoop(loop); }
  function parar(){
    soltarEntrada();
    if (vr) return;   // em VR o desenho nunca para (imagem congelada no headset enjoa); quem trava o controle é o próprio fluxo
    running = false; renderer.setAnimationLoop(null);
    O.desempenho.interromper();
  }

  /* colisor = tronco do Benben na escala do mundo (0,562 u × 0,565 × 0,96 ≈ 0,305 m) */
  function raioDoCorpo(){
    RAIO = +(player.raioTronco() * ESCALA * 0.96).toFixed(3); st.raio = RAIO;   // móveis empurráveis (puffs) leem o raio do jogador
    if (amb) { var p = { x: st.x, z: st.z }; amb.colisao.resolver(p, RAIO, st.y); st.x = p.x; st.z = p.z; }
  }

  /* ---------- sentar e levantar (assentos definidos no catálogo de móveis; reutilizável em bancos e sofás) ---------- */
  var sentado = null, camAntes = null, avisoEl = document.getElementById('aviso'), vTmp = new THREE.Vector3();
  function sentar(a){
    if (sentado) return;
    sentado = a; inter.limpar(); soltarEntrada(); soltarPulo();
    st.x = a.x; st.z = a.z; st.rumo = a.rumo; st.vx = st.vz = 0;
    st.y = amb.alturaPiso ? (amb.alturaPiso(a.x, a.z, st.y) || 0) : 0;
    player.root.position.set(a.x, st.y + a.altura - 0.06, a.z); player.root.rotation.y = a.rumo;  // tronco apoiado no assento
    player.sentar(true); somEvento('sentar');
    var c = cam3.estado; camAntes = { dist: c.dist, pitch: c.pitch };
    c.dist = Math.min(c.dist, 2.7); c.pitch = 0.38;
    c.yaw = Math.atan2(a.saida.x - a.x, a.saida.z - a.z);                                   // câmera do lado aberto do assento, olhando para o boneco
    avisoEl.querySelector('span').textContent = 'Levantar'; avisoEl.hidden = false;
  }
  function levantar(){
    if (!sentado) return;
    var a = sentado; sentado = null;
    player.sentar(false); player.root.position.y = st.y; somEvento('levantar');
    /* sai pelo ponto de saída do assento; se estiver ocupado, a colisão empurra para o lugar livre mais perto */
    var p = { x: a.saida.x, z: a.saida.z }; amb.colisao.resolver(p, RAIO, st.y);
    st.x = p.x; st.z = p.z; st.rumo = Math.atan2(a.saida.x - a.x, a.saida.z - a.z);
    player.root.position.set(st.x, st.y, st.z); player.root.rotation.y = st.rumo;
    if (camAntes) { cam3.estado.dist = camAntes.dist; cam3.estado.pitch = camAntes.pitch; }
    avisoEl.hidden = true;
  }
  function avisoLevantar(){
    vTmp.set(st.x, 1.75, st.z).project(camera);
    var r = canvas.getBoundingClientRect();
    avisoEl.style.left = ((Math.max(-0.88, Math.min(0.88, vTmp.x)) + 1) / 2 * r.width) + 'px';
    avisoEl.style.top = ((1 - Math.max(-0.75, Math.min(0.82, vTmp.y))) / 2 * r.height) + 'px';
    avisoEl.style.visibility = 'visible';
  }

  /* põe o boneco num ponto { x, z, rumo, camYaw } (ou na posição salva) e a câmera atrás dele */
  function posicionar(ponto, salvo){
    soltarPulo();
    st.x = ponto.x; st.z = ponto.z; st.y = isFinite(ponto.y) ? ponto.y : 0; st.rumo = ponto.rumo || 0; st.vx = st.vz = 0;
    var p = { x: st.x, z: st.z }; amb.colisao.resolver(p, RAIO, st.y); st.x = p.x; st.z = p.z;
    var piso = amb.alturaPiso ? amb.alturaPiso(st.x, st.z, st.y) : 0; st.y = piso == null ? 0 : piso;
    cam3.atras(st.rumo);
    if (salvo) cam3.restaurar(salvo); else if (ponto.camYaw != null) cam3.restaurar({ yaw: ponto.camYaw });
    player.root.position.set(st.x, st.y, st.z); player.root.rotation.y = st.rumo;
  }
  /* troca de ambiente sem sair do jogo: o mesmo boneco (mesma configuração), véu enquanto a cena monta.
     ponto (opcional): onde chegar, em vez de chegadas[de]/entrada (ex.: diante do elevador no andar escolhido);
     aoChegar (opcional): chamado com a cena nova pronta (ex.: abrir as portas do elevador no destino).
     orbita (opcional): intenção de câmera transportada pelo elevador. */
  var veu = document.getElementById('veu');
  function irPara(id, ponto, aoChegar, orbita){
    if (!O.ambientes.lista[id] || (amb && amb.def.id === id)) return;
    var de = amb ? amb.def.id : null, txt = veu.querySelector('p');
    if (inter) inter.fechar();
    if (sentado) levantar();
    txt.textContent = 'Indo para ' + O.ambientes.lista[id].nome + '…'; veu.hidden = false; veu.classList.remove('some');
    parar();
    requestAnimationFrame(function(){ requestAnimationFrame(function(){
      carregarAmbiente(id);
      var def = amb.def, chegada = ponto || (def.chegadas && def.chegadas[de]) || def.entrada;
      posicionar(chegada, orbita);
      player.update(t, 0); cam3.atualizar(st, 0, amb.colisaoCamera);
      aquecer(); renderer.render(scene, camera);
      salvar(); iniciar(); canvas.focus();
      if (aoChegar) aoChegar();
      veu.classList.add('some'); setTimeout(function(){ veu.hidden = true; txt.textContent = 'Entrando no Inovale Virtual…'; }, 520);
    }); });
  }

  /* ---------- conversa com um NPC: o boneco se vira para a pessoa e a câmera enquadra os dois por cima do ombro ----------
     O ponto de atendimento (it.x, it.z) fica onde o jogador alcança; it.alvo é onde a pessoa está (ex.: atrás do balcão). */
  var conversa = null, camPos = new THREE.Vector3(), camOrigem = new THREE.Vector3(), camOlhar = new THREE.Vector3(), olharS = new THREE.Vector3();
  function conversar(it){
    var a = it.alvo;
    st.rumo = Math.atan2(a[0] - st.x, a[2] - st.z); player.root.rotation.y = st.rumo;
    conversa = { alvo: new THREE.Vector3(a[0], a[1], a[2]) };
    olharS.copy(camera.position).add(new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion));
  }
  function encerrarConversa(){ if (!conversa) return; conversa = null; cam3.continuarDe(camera.position); }
  function cameraConversa(dt){
    var a = conversa.alvo, dx = a.x - st.x, dz = a.z - st.z, d = Math.hypot(dx, dz) || 1, ux = dx / d, uz = dz / d;
    /* atrás do jogador e para o lado, acima da cabeça dele: os dois rostos ficam separados na tela.
       A distância respeita paredes e vidros (nunca enquadra do outro lado de uma divisória). */
    var ox = -ux * 1.6 + uz * 1.15, oz = -uz * 1.6 - ux * 1.15;
    camOrigem.set(st.x, st.y + 1.05, st.z);
    camPos.set(st.x + ox, st.y + 1.85, st.z + oz);
    camOlhar.set(a.x - ux * 0.25, a.y - 0.4, a.z - uz * 0.25);
    var k = 1 - Math.exp(-(dt || 0) * 6);
    cam3.enquadrar(camOrigem, camPos, amb.colisaoCamera, dt); olharS.lerp(camOlhar, dt ? k : 1);
    camera.lookAt(olharS);
  }

  /* elevador: preserva aparência, câmera e estado. A cena continua desenhando (portas abrindo e fechando); só o controle
     do boneco fica travado. Cada ambiente declara as paradas dele (def.elevador.paradas: piso, y, z, chegada). Térreo e
     1º andar estão no Hall (mesmo ambiente, muda só a cota); o 3º andar é outro ambiente: troca durante a viagem. */
  var travado = false, fecharPortas = 0;
  function paradaDe(def, piso){ var e = def && def.elevador; return e ? (e.paradas || []).filter(function(p){ return p.piso === piso; })[0] : null; }
  function ambienteDoPiso(piso){ var ids = Object.keys(O.ambientes.lista); for (var i = 0; i < ids.length; i++) if (paradaDe(O.ambientes.lista[ids[i]], piso)) return ids[i]; return null; }
  function chegadaElevador(def, pa){ return pa.chegada || { x: def.elevador.x, y: pa.y, z: pa.z - 1.3, rumo: Math.PI }; }
  function pisoElevador(){   // parada do ambiente atual mais próxima da cota do boneco
    var ps = (amb && amb.def.elevador && amb.def.elevador.paradas) || [];
    return ps.reduce(function(m, p){ return !m || Math.abs(p.y - st.y) < Math.abs(m.y - st.y) ? p : m; }, null);
  }
  function agendarFecharElevador(piso){
    clearTimeout(fecharPortas);
    fecharPortas = setTimeout(function(){ if (amb && amb.elevador && !travado) amb.elevador.porta(piso, false); }, 1800);
  }
  function abrirElevador(){
    if (!amb || !amb.elevador || travado || !pisoElevador()) return;
    if (sentado) levantar();
    soltarEntrada(); travado = true; if (!running) iniciar();
    if (O.somMundo) O.somMundo.elevador('botao');
    var atual = pisoElevador().piso;
    clearTimeout(fecharPortas);
    O.elevador.abrir(atual, {
      portas: function(piso, aberta){ if (amb.elevador) amb.elevador.porta(piso, aberta); },
      mover: function(piso){
        var pa = paradaDe(amb.def, piso), orbita = Object.assign({}, cam3.estado);
        if (pa) {   // mesmo ambiente: só muda a cota
          posicionar(chegadaElevador(amb.def, pa), orbita);
          player.update(t, 0); cam3.atualizar(st, 0, amb.colisaoCamera); salvar();
          return;
        }
        var id = ambienteDoPiso(piso); if (!id) return;
        var def = O.ambientes.lista[id];
        irPara(id, chegadaElevador(def, paradaDe(def, piso)), function(){
          if (amb.elevador) amb.elevador.porta(piso, true);   // no destino, as portas abrem com o boneco já na frente
          agendarFecharElevador(piso);
        }, orbita);
      },
      fim: function(){
        travado = false; soltarEntrada(); canvas.focus();
        var p = pisoElevador(); if (p) agendarFecharElevador(p.piso);
      }
    });
  }

  /* ---------- salvar a exploração (onde parou) ---------- */
  function salvar(){
    if (!amb || visita || !ativo) return;   // a visita guiada nunca grava (o ponto da exploração livre continua o mesmo); fora do jogo, nada
    salvoEm = t; mexeu = false;
    var c = cam3.estado;
    if (sentado) { var sx = st.x, sz = st.z; st.x = sentado.saida.x; st.z = sentado.saida.z; }  // salva o lugar de pé, não o assento
    /* em VR, dentro da cabine do elevador ou sentado (fora da colisão): salva o lugar seguro que a sessão indicar */
    var seguro = vr && vr.pontoSeguro ? vr.pontoSeguro() : null, guardado = null;
    if (seguro) { guardado = { x: st.x, y: st.y, z: st.z, rumo: st.rumo }; st.x = seguro.x; st.y = seguro.y; st.z = seguro.z; if (seguro.rumo != null) st.rumo = seguro.rumo; }
    try { localStorage.setItem(CHAVE, JSON.stringify({ amb: amb.def.id, x: +st.x.toFixed(3), y: +st.y.toFixed(3), z: +st.z.toFixed(3), rumo: +st.rumo.toFixed(3), yaw: +c.yaw.toFixed(3), pitch: +c.pitch.toFixed(3), dist: +c.dist.toFixed(2) })); } catch (e) {}
    if (sentado) { st.x = sx; st.z = sz; }
    if (guardado) { st.x = guardado.x; st.y = guardado.y; st.z = guardado.z; st.rumo = guardado.rumo; }
  }
  /* saves de um ambiente que mudou de lugar (ex.: o Lab avulso, hoje dentro do 3º andar) passam pela migração dele */
  function lerSalvo(){
    try {
      var s = JSON.parse(localStorage.getItem(CHAVE)), mig = O.ambientes.migracoes || {};
      if (s && mig[s.amb] && isFinite(s.x) && isFinite(s.z)) s = mig[s.amb](s);
      if (s && O.ambientes.lista[s.amb] && isFinite(s.x) && isFinite(s.z)) return s;
    } catch (e) {}
    return null;
  }

  /* ---------- identidade sonora (src/audio/) e feedback visual: só avisos; o som decide o que tocar ----------
     Passos: um a cada pisada da animação (fase dos passinhos do Benben), só com deslocamento real (parado, encostado na parede ou
     no ar não toca). Contato: só o início do bloqueio (empurrar sem sair do lugar), com espera. VR: passos pela distância
     andada (sem teleporte), mais baixos. */
  var somAlvo = { pos: new THREE.Vector3(), piso: 0 }, passoAnt = 0, vRealS = 0, bloqueado = false, vrPasso = 0, vrUlt = null;
  function somEvento(nome, d){ if (O.somMundo) O.somMundo.evento(nome, d); }
  function somAbrir(it){
    if (it && it.npc && amb && amb.npcs && amb.npcs.reagir(it.npc, 'interacao', st)) return;   // a reação da pessoa já tem som e brilho
    somEvento('abrir-card');
  }
  function somContato(desejada, real, dt){
    vRealS += (real - vRealS) * Math.min(1, dt * 12);
    if (!bloqueado && desejada > 1.0 && real < desejada * 0.3) { bloqueado = true; somEvento('contato', { x: st.x, y: st.y, z: st.z, forca: desejada / CORRER }); }
    else if (bloqueado && (real > desejada * 0.7 || desejada < 0.3)) bloqueado = false;
  }
  function somQuadro(dt, soAmbiente){
    if (!soAmbiente && O.feedback) O.feedback.quadro(dt, camera, !!vr);
    if (!O.som) return;
    if (O.somMundo) O.somMundo.contexto(amb, st);
    somAlvo.pos.set(st.x, st.y + 1.0, st.z); somAlvo.piso = st.y;
    O.som.quadro(dt, camera, somAlvo);
    if (soAmbiente) return;
    if (vr) {   // VR: um passo a cada ~0,7 m de locomoção suave; saltos (teleporte, elevador, troca de lugar) não contam
      var d = vrUlt ? Math.hypot(st.x - vrUlt.x, st.z - vrUlt.z) : 0;
      if (!vrUlt) vrUlt = { x: st.x, z: st.z };
      if (d < 0.35) vrPasso += d; vrUlt.x = st.x; vrUlt.z = st.z;
      if (vrPasso > 0.7) { vrPasso = 0; somEvento('passo', { forca: 0.6 }); }
      return;
    }
    vrUlt = null;
    var np = player.passos ? player.passos() : 0;
    if (np > passoAnt && vRealS > 0.45 && pulo.fase === 0 && !sentado && !travado && !visita && !(inter && inter.aberto())) somEvento('passo', { corre: vRealS > 2.3, forca: Math.min(1, 0.55 + vRealS / CORRER * 0.45) });
    passoAnt = np;
  }

  O.jogo = {
    entrar: function(o){
      if ((!renderer && !init()) || contextoPerdido) return false;
      var salvo = o.continuar ? lerSalvo() : null;
      visita = o.visita || null;   // visita guiada: já começa no 1º ponto do roteiro, sem o Benben à vista
      carregarAmbiente(salvo ? salvo.amb : (o.ambiente || O.ambientes.inicial || 'lab-ia'));
      raioDoCorpo();
      posicionar(salvo || o.ponto || amb.entrada, salvo);
      ativo = true; soltarEntrada();
      clearTimeout(dicaTimer);
      if (visita) { dica.classList.add('some'); player.root.visible = false; inter.grupo.visible = false; if (!vr && visita.fov) { camera.fov = visita.fov; camera.updateProjectionMatrix(); } }
      else { dica.classList.remove('some'); dicaTimer = setTimeout(function(){ dica.classList.add('some'); }, 12000); }
      size();
      player.update(t, 0);
      if (visita) posicionarCamera(0); else cam3.atualizar(st, 0, amb.colisaoCamera);
      aquecer();   // compila os shaders e sobe geometrias e texturas atrás do véu
      renderer.render(scene, camera);
      iniciar();
      canvas.focus();
      requestAnimationFrame(function(){ requestAnimationFrame(function(){ if (o.aoPronto) o.aoPronto(); setTimeout(function(){ player.wave(1400); }, 500); }); });
      return true;
    },
    sair: function(){ if (!ativo) return; if (sentado) levantar(); salvar(); parar(); ativo = false; if (inter) inter.fechar(); document.getElementById('aviso').hidden = true; },
    pausar: function(){ if (inter) inter.fechar(); parar(); },
    retomar: function(){ if (!ativo) return; iniciar(); canvas.focus(); setTimeout(function(){ player.wave(1200); }, 250); },
    temSalvo: function(){ return !!lerSalvo(); },
    ativo: function(){ return ativo; },
    painelAberto: function(){ return !!(inter && inter.aberto()); },
    sentado: function(){ return !!sentado; },
    irPara: irPara,
    usarElevador: abrirElevador,
    /* reação de uma pessoa ao Benben (o laser do VR usa; na tela, abrir a conversa já chama) */
    reagirNPC: function(nome){ return !!(amb && amb.npcs && amb.npcs.reagir(nome, 'interacao', st)); },
    ambienteAtual: function(){ return amb ? amb.def.id : null; },
    /* ---------- camada de toque (src/mobile/toque.js): as mesmas ações do teclado e do mouse ---------- */
    mover: function(x, z, correr){ toque.x = x || 0; toque.z = z || 0; toque.correr = !!correr; },
    soltar: soltarEntrada,
    /* a mesma ação de E/Enter: levanta se estiver sentado; senão abre o que estiver em foco (mesma validação de alcance e frente) */
    interagir: function(){
      if (!ativo || !running || travado || visita || (inter && inter.aberto())) return false;
      if (sentado) { levantar(); return true; }
      if (inter && inter.atual()) { inter.abrir(); return true; }
      return false;
    },
    pular: function(){ if (ativo && running && !travado && !visita) pular(); },
    girarCamera: function(dx, dy){ if (!running) return; if (visita) { if (visita.girar) visita.girar(dx, dy); } else if (cam3) cam3.girar(dx, dy); },
    zoomCamera: function(d){ if (running && cam3 && !visita) cam3.zoom(d); },
    /* o que o botão de interação mostra agora: null, ou { rotulo, levantar } */
    interacao: function(){
      if (!ativo || !running || travado || visita || foto || (inter && inter.aberto())) return null;
      if (sentado) return { rotulo: 'Levantar', levantar: true };
      var it = inter && inter.atual(); return it ? { rotulo: it.rotulo || 'Interagir', levantar: false } : null;
    },
    /* o Benben está sob controle do jogador (sem painel, elevador ou pausa) */
    livre: function(){ return !!(ativo && running === true && !travado && !foto && !(inter && inter.aberto())); },
    amostrarDesempenho: amostrarDesempenho,
    qualidadeAlterada: function(){ if (renderer) { size(); filtrarDetalhes(); } },
    /* Pixels por ponto do renderer em tela. O framebuffer WebXR é controlado pela sessão. */
    resolucao: function(dpr){
      if (!renderer) return null;
      if (Number.isFinite(dpr)) size(dpr);
      return renderer.getPixelRatio();
    },
    /* ---------- visita guiada (src/visita/visita.js) ----------
       Liga e desliga o modo, leva o jogador de ponto em ponto (sob a cortina ou o véu do VR) e, ao fim, devolve a exploração
       livre no ponto salvo. Nada aqui grava no localStorage. */
    /* modo foto (src/foto/): h = { antes(t, dt, player, camera), depois(t, dt, player), camera(dt, camera, st, amb) }.
       O jogador fica parado; ao desligar, a câmera de sempre volta atrás do Benben. Nada é gravado de diferente. */
    foto: {
      ligar: function(h){
        if (!ativo || vr || visita) return false;
        if (sentado) levantar();
        if (inter) inter.fechar();
        soltarPulo(); soltarEntrada(); st.vx = st.vz = 0;
        foto = h; player.root.visible = true;
        if (inter) inter.grupo.visible = false;
        document.getElementById('aviso').hidden = true;
        if (!running) iniciar();
        return true;
      },
      desligar: function(paraHall){
        if (!foto) return;
        foto = null;
        if (inter) inter.grupo.visible = true;
        player.soltarOlhar(); player.root.rotation.y = st.rumo;
        camera.fov = FOV; camera.clearViewOffset(); camera.updateProjectionMatrix(); size();   // o modo foto muda o aspecto da projeção
        if (paraHall) {
          var hall = O.ambientes.lista['hall-inovale'];
          soltarEntrada();
          if (amb.def.id !== hall.id) { irPara(hall.id, hall.entrada); return; }
          posicionar(hall.entrada);
          player.update(t, 0);
        }
        cam3.atualizar(st, 0, amb.colisaoCamera);
        if (paraHall) salvar();
        if (canvas) canvas.focus();
      },
      ativa: function(){ return !!foto; },
      redesenhar: function(){ fotoPrecisaDesenhar = true; },
      filtrar: function(captura){
        if (captura) amb.detalhes(camera, 0);
        filtrarDetalhes(captura);
      },
      /* Cenário da selfie: no mesmo ambiente na hora; em outro, pela troca de ambiente com véu. */
      levar: function(id, ponto, aoChegar){
        if (!foto || !O.ambientes.lista[id]) return false;
        /* ponto.vista + ponto.avanco: o ponto é um mirante (ex.: da visita guiada); o Benben anda até `avanco` m na direção
           da vista (menos, se houver parede) e fica de costas para ela, então a câmera, na frente dele, volta ao mirante */
        function avancar(){
          if (!ponto.avanco) return;
          var dx = Math.sin(ponto.vista), dz = Math.cos(ponto.vista), o = new THREE.Vector3(st.x, st.y + 0.7, st.z);
          var f = amb.colisaoCamera && amb.colisaoCamera.varrer ? amb.colisaoCamera.varrer(o, new THREE.Vector3(o.x + dx * ponto.avanco, o.y, o.z + dz * ponto.avanco), 0.45) : 1;
          var k = Math.max(0, ponto.avanco * f - 0.7);
          posicionar({ x: st.x + dx * k, y: st.y, z: st.z + dz * k, rumo: ponto.rumo });
        }
        function pronto(){ avancar(); player.update(t, 0); salvar(); if (inter) inter.grupo.visible = false; player.root.visible = true; if (aoChegar) aoChegar(); }
        if (amb && amb.def.id === id) { posicionar(ponto); pronto(); }
        else irPara(id, ponto, pronto);
        return true;
      },
      ambiente: function(){ return amb ? amb.def.id : null; },
      contexto: function(){ return renderer ? { renderer: renderer, scene: scene, camera: camera, player: player, st: st, amb: amb, t: t } : null; }
    },
    visita: {
      ligar: function(h){
        if (sentado) levantar();
        if (inter) { inter.fechar(); inter.limpar(); }
        soltarPulo(); soltarEntrada(); st.vx = st.vz = 0;
        visita = h; player.root.visible = false;
        if (inter) inter.grupo.visible = false;   // sem as bolhas dos pontos de interação: na visita só se observa
        document.getElementById('aviso').hidden = true; dica.classList.add('some');
        if (!vr && h.fov) { camera.fov = h.fov; camera.updateProjectionMatrix(); }
        if (ativo && !running) iniciar();
      },
      desligar: function(){
        if (!visita) return;
        visita = null;
        if (inter) inter.grupo.visible = true;
        if (vr) return;   // em VR o Benben segue oculto (1ª pessoa)
        player.root.visible = true;
        camera.fov = FOV; camera.updateProjectionMatrix();
        cam3.atras(st.rumo); player.update(t, 0); cam3.atualizar(st, 0, amb.colisaoCamera);
      },
      ativa: function(){ return !!visita; },
      /* monta o ambiente (se for outro) e põe o jogador no ponto { x, y, z, rumo }; síncrono, para rodar com a vista coberta */
      levar: function(id, ponto){
        if (!renderer || !O.ambientes.lista[id]) return false;
        if (inter) inter.fechar();
        if (sentado) levantar();
        clearTimeout(fecharPortas);
        if (!amb || amb.def.id !== id) carregarAmbiente(id);
        inter.grupo.visible = false;
        posicionar(ponto, null);
        player.root.visible = false;
        player.update(t, 0);
        aquecer();
        return true;
      },
      /* fim da visita → exploração livre: o ponto salvo (ou a entrada do prédio), com a câmera de antes */
      explorar: function(){
        if (!renderer) return false;
        var s = lerSalvo(), id = s ? s.amb : (O.ambientes.inicial || 'lab-ia');
        if (!amb || amb.def.id !== id) carregarAmbiente(id);
        posicionar(s || amb.entrada, s);
        player.update(t, 0);
        if (vr) player.root.visible = false; else cam3.atualizar(st, 0, amb.colisaoCamera);
        aquecer();
        return true;
      }
    },
    /* ---------- modo VR (src/xr/sessao.js) ----------
       h = { passo(dt, amb, st, raio), olho(v3), antesDeDesenhar(dt)?, depoisDeDesenhar(dt)?, pontoSeguro()? } */
    vr: {
      contexto: function(){ return renderer ? { renderer: renderer, scene: scene, camera: camera, st: st, amb: amb, player: player, raio: RAIO, altura: ALTURA } : null; },
      ligar: function(h){
        if (sentado) levantar();
        if (inter) inter.fechar();
        soltarPulo(); soltarEntrada(); st.vx = st.vz = 0; travado = false;
        vr = h; player.root.visible = false;
        amb.detalhes(camera, 0);
        filtrarDetalhes();
        camera.near = NEAR_VR; camera.updateProjectionMatrix();   // as mãos chegam perto dos olhos
        document.getElementById('aviso').hidden = true;
        if (!running) iniciar();
      },
      /* fim da sessão: o Benben volta onde a cabeça estava (num lugar válido), virado para onde a pessoa olhava, e a câmera em
         3ª pessoa volta atrás dele, sem salto (a correção da câmera do PR #21 continua valendo) */
      desligar: function(){
        if (!vr) return;
        vr = null; player.root.visible = true; soltarEntrada(); soltarPulo();
        var p = { x: st.x, z: st.z }; amb.colisao.resolver(p, RAIO, st.y); st.x = p.x; st.z = p.z;
        var piso = amb.alturaPiso ? amb.alturaPiso(st.x, st.z, st.y) : 0; if (piso != null) st.y = piso;
        player.root.position.set(st.x, st.y, st.z); player.root.rotation.y = st.rumo;
        camera.fov = 55; camera.zoom = 1; camera.near = NEAR; camera.updateProjectionMatrix(); size();   // a sessão troca a projeção
        filtrarDetalhes();
        cam3.atras(st.rumo); player.update(t, 0); cam3.atualizar(st, 0, amb.colisaoCamera);
        salvar(); canvas.focus();
      },
      ativo: function(){ return !!vr; },
      /* troca de ambiente dentro da sessão (com a vista escura): sem parar() nem requestAnimationFrame duplo, que não rodam numa
         sessão imersiva. Monta o ambiente novo, põe o jogador no ponto (ou na chegada) e compila os shaders de uma vez. */
      irPara: function(id, ponto){
        if (!vr || !O.ambientes.lista[id] || (amb && amb.def.id === id)) return false;
        var de = amb ? amb.def.id : null;
        if (inter) inter.fechar();
        carregarAmbiente(id);
        var def = amb.def, chegada = ponto || (def.chegadas && def.chegadas[de]) || def.entrada;
        posicionar(chegada, null);
        player.root.visible = false;
        renderer.compile(scene, camera);
        salvar();
        console.info('[Orvalho VR] ambiente: ' + de + ' → ' + id);
        return true;
      },
      /* elevador: as mesmas paradas que o painel do computador usa (def.elevador.paradas de cada ambiente) */
      elevador: {
        /* parada do pavimento piso (0–3): { id do ambiente, def, parada } ou null */
        parada: function(piso){ var id = amb && paradaDe(amb.def, piso) ? amb.def.id : ambienteDoPiso(piso); if (!id) return null; var def = O.ambientes.lista[id]; return { id: id, def: def, parada: paradaDe(def, piso) }; },
        /* onde o jogador fica ao sair da cabine naquele pavimento */
        chegada: function(piso){ var r = this.parada(piso); return r ? chegadaElevador(r.def, r.parada) : null; },
        /* pavimento da parada mais próxima do jogador no ambiente atual (ou null) */
        atual: function(){ var p = pisoElevador(); return p ? p.piso : null; }
      }
    },
    /* para testes e depuração */
    _debug: function(){ return { raio: RAIO, escala: ESCALA, st: st, cam: cam3 && cam3.estado, player: player, amb: amb, inter: inter, renderer: renderer, camera: camera, keys: keys, info: renderer && renderer.info, toque: toque }; }
  };
})(window.Orvalho);
