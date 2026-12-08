/* Jogo: um renderer, uma cena, o ambiente atual, o boneco do jogador, a câmera em 3ª pessoa e a interação.
   API: O.jogo.entrar({ continuar, aoPronto }) · sair() · pausar() · retomar() · temSalvo() · ativo() · painelAberto() */
(function(O){
  /* Personagem: o Benben, robô do Polo Inovale (src/boneco/benben.js), é o único personagem jogável.
     O modelo mede 2,30 u do chão ao topo da cúpula; no mundo ele tem 1,30 m (1 u do mundo = 1 m), a mesma altura do boneco
     antigo: portas, câmera, tetos e assentos continuam valendo. A escala sai do próprio modelo em init(). */
  var ALTURA = 1.30, ESCALA = ALTURA / 2.30;     // ≈ 0,565
  var ANDAR = 1.8, CORRER = 3.0;                 // m/s
  var RAIO = 0.30;                               // recalculado pelo tronco do modelo em raioDoCorpo()
  var BRACO = 0.17;                              // quanto os braços passam do tronco (recalculado em init())
  var CHAVE = 'orvalho-jogo';
  /* telas de celular têm 2,5–3,5 pixels por ponto: desenhar todos multiplica o custo por pixel. No celular e no tablet o teto
     começa em 1,5 e o ajuste adaptativo (src/mobile/desempenho.js) pode mudar entre 1 e 2; no computador continua 2. */
  var MOVEL = !!(O.plataforma && O.plataforma.movel), DPR_MAX = MOVEL ? 1.5 : 2;

  var canvas = document.getElementById('jogo-canvas');
  var dica = document.getElementById('hud-dica'), hudSala = document.getElementById('hud-sala');
  var renderer = null, scene, camera, cam3, amb, player, inter, clock;
  var running = false, ativo = false, raf = 0, t = 0;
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
    try { renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, powerPreference: 'high-performance' }); }
    catch (e) { console.error('[Orvalho] WebGL indisponível', e); return false; }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, DPR_MAX));
    renderer.outputEncoding = THREE.sRGBEncoding; // sem tone mapping, como o kit (com ACES as cores lavavam)
    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(55, 1, 0.05, 240);
    scene.environment = O.estudio(renderer, { quente: true });
    var key = new THREE.DirectionalLight(0xffffff, 0.35); key.position.set(-2, 3.5, 4); scene.add(key);
    clock = new THREE.Clock();
    cam3 = O.criarCameraTerceira(camera, { altura: 1.30 * ALTURA / 1.70 + 0.05, dist: 2.9, distMin: 1.6, distMax: 4.4 });
    player = O.criarBenBen({ sombra: true, passo: 0.62 });   // passinhos curtos de robô
    ESCALA = ALTURA / player.alturaTotal();
    BRACO = (player.larguraBracos() - player.raioTronco()) * ESCALA;
    player.root.scale.setScalar(ESCALA);
    cam3.seguir(player.root);   // perto demais, a câmera esconde o Benben em vez de aparecer dentro dele
    if (window.ResizeObserver) new ResizeObserver(size).observe(canvas);
    ligarControles();
    return true;
  }
  function carregarAmbiente(id){
    if (amb && amb.def.id === id) return;
    if (amb) { scene.remove(amb.grupo); amb.dispose(); scene.remove(inter.grupo); inter.dispose(); }
    var def = O.ambientes.lista[id];
    amb = O.montarAmbiente(def); scene.add(amb.grupo);
    inter = O.criarInteracao({ camera: camera, canvas: canvas, itens: amb.interativos, conteudo: O.conteudo[id],
      aoAbrir: function(it){ soltarEntrada(); if (it && it.npc && it.alvo) conversar(it); }, aoFechar: function(){ encerrarConversa(); },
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
  function size(){
    var w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  }

  /* ---------- controles: WASD/setas relativo à câmera, arrastar para girar, roda para aproximar ---------- */
  var KEYMAP = { KeyW: 'f', ArrowUp: 'f', KeyS: 't', ArrowDown: 't', KeyA: 'e', ArrowLeft: 'e', KeyD: 'd', ArrowRight: 'd', ShiftLeft: 'r', ShiftRight: 'r' };
  function ligarControles(){
    window.addEventListener('keydown', function(e){
      if (!ativo || !running) return;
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
    canvas.addEventListener('pointerdown', function(e){ if (dedoDoToque(e)) return; drag = { x: e.clientX, y: e.clientY }; canvas.setPointerCapture(e.pointerId); canvas.classList.add('girando'); canvas.focus(); });
    canvas.addEventListener('pointermove', function(e){
      if (!drag || !running) return;
      cam3.girar(e.clientX - drag.x, e.clientY - drag.y); drag.x = e.clientX; drag.y = e.clientY; esconderDica();
    });
    function soltar(){ drag = null; canvas.classList.remove('girando'); }
    canvas.addEventListener('pointerup', soltar); canvas.addEventListener('pointercancel', soltar);
    canvas.addEventListener('wheel', function(e){ if (!running) return; e.preventDefault(); cam3.zoom(e.deltaY); }, { passive: false });
    canvas.addEventListener('contextmenu', function(e){ e.preventDefault(); });
    document.addEventListener('visibilitychange', function(){
      if (!ativo) return;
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
  function loop(){
    if (!running) return;
    var dt = Math.min(clock.getDelta(), 0.05); t += dt;
    if (sentado || travado) { player.andar(0, 0); st.vx = st.vz = 0; }
    else if (!(inter && inter.aberto())) passo(dt);
    else { player.andar(0, 0); st.vx = st.vz = 0; fisicaPulo(dt); player.root.position.y = st.y + st.jy; } // painel aberto no ar: termina a queda
    player.root.updateMatrixWorld(true);
    var it = sentado || travado ? null : inter.atualizar(t, st, { x: Math.sin(st.rumo), z: Math.cos(st.rumo) });
    if (it) { var ao = it.alvo || [it.x, it.y, it.z]; alvoOlhar.set(ao[0], ao[1], ao[2]); player.olharPara(alvoOlhar); } else player.soltarOlhar();
    if (pulo.fase === 2) player.erguer(0.5, 0.5);   // bracinhos sobem no ar
    gelatinaPulo(dt);
    if (sentado) avisoLevantar();
    player.update(t, dt);
    /* a câmera sobe só metade do pulo (e com a suavização dela): acompanha sem solavanco */
    camAlvo.x = st.x; camAlvo.z = st.z; camAlvo.vx = st.vx; camAlvo.vz = st.vz; camAlvo.y = st.y + st.jy * 0.45;
    if (conversa) cameraConversa(dt); else cam3.atualizar(camAlvo, dt, amb.colisao, amb.limites);
    amb.atualizar(t, camera.position, st);
    renderer.render(scene, camera);
    if (mexeu && t - salvoEm > 1.5) salvar();
    raf = requestAnimationFrame(loop);
  }
  /* ---------- pulo ---------- */
  var camAlvo = { x: 0, y: 0, z: 0, vx: 0, vz: 0 };
  function pular(){
    if (pulo.fase !== 0 || sentado || travado || conversa || (inter && inter.aberto())) return;   // só do chão: sem pulo duplo
    if (amb.alturaPiso && Math.abs(st.y - (amb.alturaPiso(st.x, st.z, st.y) || st.y)) > 0.05) return; // em transição de piso
    pulo.fase = 1; pulo.t = 0; mexeu = true;
  }
  function fisicaPulo(dt){
    if (pulo.fase === 1) { pulo.t += dt; if (pulo.t >= PREP) { pulo.fase = 2; st.vy = VPULO; } return; }
    if (pulo.fase !== 2) return;
    st.vy -= GRAV * dt; st.jy += st.vy * dt;
    /* teto: a cabeça (1,3 m) não passa do forro, da laje ou do teto dos nichos */
    var teto = amb.limites && amb.limites.tetoEm ? amb.limites.tetoEm(st.x, st.z, st.y) : 99, folgaTeto = teto - (st.y + ALTURA + 0.05);
    if (st.jy > folgaTeto) { st.jy = Math.max(0, folgaTeto); if (st.vy > 0) st.vy = 0; }
    if (st.jy <= 0) { st.jy = 0; st.vy = 0; pulo.fase = 0; pulo.pouso = 1; }   // pousou: a gelatina achata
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

  function iniciar(){ if (running) return; running = true; clock.getDelta(); raf = requestAnimationFrame(loop); }
  function parar(){ running = false; cancelAnimationFrame(raf); soltarEntrada(); }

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
    player.sentar(true);
    var c = cam3.estado; camAntes = { dist: c.dist, pitch: c.pitch };
    c.dist = Math.min(c.dist, 2.7); c.pitch = 0.38;
    c.yaw = Math.atan2(a.saida.x - a.x, a.saida.z - a.z);                                   // câmera do lado aberto do assento, olhando para o boneco
    avisoEl.querySelector('span').textContent = 'Levantar'; avisoEl.hidden = false;
  }
  function levantar(){
    if (!sentado) return;
    var a = sentado; sentado = null;
    player.sentar(false); player.root.position.y = st.y;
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
     aoChegar (opcional): chamado com a cena nova pronta (ex.: abrir as portas do elevador no destino). */
  var veu = document.getElementById('veu');
  function irPara(id, ponto, aoChegar){
    if (!O.ambientes.lista[id] || (amb && amb.def.id === id)) return;
    var de = amb ? amb.def.id : null, txt = veu.querySelector('p');
    if (inter) inter.fechar();
    if (sentado) levantar();
    txt.textContent = 'Indo para ' + O.ambientes.lista[id].nome + '…'; veu.hidden = false; veu.classList.remove('some');
    parar();
    requestAnimationFrame(function(){ requestAnimationFrame(function(){
      carregarAmbiente(id);
      var def = amb.def, chegada = ponto || (def.chegadas && def.chegadas[de]) || def.entrada;
      posicionar(chegada, null);
      player.update(t, 0); cam3.atualizar(st, 0, amb.colisao, amb.limites);
      renderer.compile(scene, camera); renderer.render(scene, camera);
      salvar(); iniciar(); canvas.focus();
      if (aoChegar) aoChegar();
      veu.classList.add('some'); setTimeout(function(){ veu.hidden = true; txt.textContent = 'Entrando no Orvalho…'; }, 520);
    }); });
  }

  /* ---------- conversa com um NPC: o boneco se vira para a pessoa e a câmera enquadra os dois por cima do ombro ----------
     O ponto de atendimento (it.x, it.z) fica onde o jogador alcança; it.alvo é onde a pessoa está (ex.: atrás do balcão). */
  var conversa = null, camPos = new THREE.Vector3(), camOlhar = new THREE.Vector3(), olharS = new THREE.Vector3();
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
    var ox = -ux * 1.6 + uz * 1.15, oz = -uz * 1.6 - ux * 1.15, ol = Math.hypot(ox, oz);
    var livre = Math.max(0.5, amb.colisao.raio(st.x, st.z, ox / ol, oz / ol, st.y) - 0.25), f = Math.min(1, livre / ol);
    camPos.set(st.x + ox * f, st.y + 1.85, st.z + oz * f);
    camOlhar.set(a.x - ux * 0.25, a.y - 0.4, a.z - uz * 0.25);
    var k = 1 - Math.exp(-(dt || 0) * 6);
    camera.position.lerp(camPos, dt ? k : 1); olharS.lerp(camOlhar, dt ? k : 1);
    camera.lookAt(olharS);
  }

  /* elevador: preserva aparência, câmera e estado. A cena continua desenhando (portas abrindo e fechando); só o controle
     do boneco fica travado. Cada ambiente declara as paradas dele (def.elevador.paradas: piso, y, z, chegada). Térreo e
     1º andar estão no Hall (mesmo ambiente, muda só a cota); o 3º andar é outro ambiente: troca durante a viagem. */
  var travado = false, fecharPortas = 0;
  var CAM_ELEV = { yaw: Math.PI / 2 + 0.45, pitch: 0.18, dist: 3.2 };   // de lado, ao longo do corredor: vê o boneco e as portas
  /* cada ambiente pode trocar esse enquadramento (def.elevador.camChegada): no 2º andar o lado padrão dá no vidro da SANCON */
  function camElev(def){ return (def && def.elevador && def.elevador.camChegada) || CAM_ELEV; }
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
    var atual = pisoElevador().piso;
    clearTimeout(fecharPortas);
    O.elevador.abrir(atual, {
      portas: function(piso, aberta){ if (amb.elevador) amb.elevador.porta(piso, aberta); },
      mover: function(piso){
        var pa = paradaDe(amb.def, piso);
        if (pa) {   // mesmo ambiente: só muda a cota
          posicionar(chegadaElevador(amb.def, pa), null); cam3.restaurar(camElev(amb.def));
          player.update(t, 0); cam3.atualizar(st, 0, amb.colisao, amb.limites); salvar();
          return;
        }
        var id = ambienteDoPiso(piso); if (!id) return;
        var def = O.ambientes.lista[id];
        irPara(id, chegadaElevador(def, paradaDe(def, piso)), function(){
          cam3.restaurar(camElev(amb.def)); cam3.atualizar(st, 0, amb.colisao, amb.limites);
          if (amb.elevador) amb.elevador.porta(piso, true);   // no destino, as portas abrem com o boneco já na frente
          agendarFecharElevador(piso);
        });
      },
      fim: function(){
        travado = false; soltarEntrada(); canvas.focus();
        var p = pisoElevador(); if (p) agendarFecharElevador(p.piso);
      }
    });
  }

  /* ---------- salvar a exploração (onde parou) ---------- */
  function salvar(){
    if (!amb) return;
    salvoEm = t; mexeu = false;
    var c = cam3.estado;
    if (sentado) { var sx = st.x, sz = st.z; st.x = sentado.saida.x; st.z = sentado.saida.z; }  // salva o lugar de pé, não o assento
    try { localStorage.setItem(CHAVE, JSON.stringify({ amb: amb.def.id, x: +st.x.toFixed(3), y: +st.y.toFixed(3), z: +st.z.toFixed(3), rumo: +st.rumo.toFixed(3), yaw: +c.yaw.toFixed(3), pitch: +c.pitch.toFixed(3), dist: +c.dist.toFixed(2) })); } catch (e) {}
    if (sentado) { st.x = sx; st.z = sz; }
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

  O.jogo = {
    entrar: function(o){
      if (!renderer && !init()) { alert('Seu navegador não conseguiu abrir o 3D (WebGL).'); return; }
      var salvo = o.continuar ? lerSalvo() : null;
      carregarAmbiente(salvo ? salvo.amb : (o.ambiente || O.ambientes.inicial || 'lab-ia'));
      raioDoCorpo();
      posicionar(salvo || amb.entrada, salvo);
      ativo = true; soltarEntrada();
      dica.classList.remove('some'); clearTimeout(dicaTimer); dicaTimer = setTimeout(function(){ dica.classList.add('some'); }, 12000);
      size();
      player.update(t, 0); cam3.atualizar(st, 0, amb.colisao, amb.limites);
      renderer.compile(scene, camera);   // compila os shaders atrás do véu
      renderer.render(scene, camera);
      iniciar();
      canvas.focus();
      requestAnimationFrame(function(){ requestAnimationFrame(function(){ if (o.aoPronto) o.aoPronto(); setTimeout(function(){ player.wave(1400); }, 500); }); });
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
    ambienteAtual: function(){ return amb ? amb.def.id : null; },
    /* ---------- camada de toque (src/mobile/toque.js): as mesmas ações do teclado e do mouse ---------- */
    mover: function(x, z, correr){ toque.x = x || 0; toque.z = z || 0; toque.correr = !!correr; },
    soltar: soltarEntrada,
    /* a mesma ação de E/Enter: levanta se estiver sentado; senão abre o que estiver em foco (mesma validação de alcance e frente) */
    interagir: function(){
      if (!ativo || !running || travado || (inter && inter.aberto())) return false;
      if (sentado) { levantar(); return true; }
      if (inter && inter.atual()) { inter.abrir(); return true; }
      return false;
    },
    pular: function(){ if (ativo && running && !travado) pular(); },
    girarCamera: function(dx, dy){ if (running && cam3) cam3.girar(dx, dy); },
    zoomCamera: function(d){ if (running && cam3) cam3.zoom(d); },
    /* o que o botão de interação mostra agora: null, ou { rotulo, levantar } */
    interacao: function(){
      if (!ativo || !running || travado || (inter && inter.aberto())) return null;
      if (sentado) return { rotulo: 'Levantar', levantar: true };
      var it = inter && inter.atual(); return it ? { rotulo: it.rotulo || 'Interagir', levantar: false } : null;
    },
    /* o Benben está sob controle do jogador (sem painel, elevador ou pausa) */
    livre: function(){ return !!(ativo && running === true && !travado && !(inter && inter.aberto())); },
    /* pixels por ponto do renderer (só o celular e o tablet ajustam; ver src/mobile/desempenho.js) */
    resolucao: function(dpr){
      if (!renderer) return null;
      if (dpr != null && MOVEL) { dpr = Math.max(1, Math.min(dpr, window.devicePixelRatio || 1, 2)); if (Math.abs(dpr - renderer.getPixelRatio()) > 0.01) { renderer.setPixelRatio(dpr); size(); } }
      return renderer.getPixelRatio();
    },
    /* para testes e depuração */
    _debug: function(){ return { raio: RAIO, escala: ESCALA, st: st, cam: cam3 && cam3.estado, player: player, amb: amb, inter: inter, renderer: renderer, camera: camera, keys: keys, info: renderer && renderer.info, toque: toque }; }
  };
})(window.Orvalho);
