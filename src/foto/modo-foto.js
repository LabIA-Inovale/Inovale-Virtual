/* Modo foto: "Selfie com o Benben" (09/12/2026).
   Entrada: só dentro da exploração livre, pelo botão de câmera do HUD (não fica no menu inicial).
   - O @username flutua sobre a cabeça do Benben, como o nome dos NPCs (um sprite na cena: sai na foto), acima do chapéu.
   - "Acessórios" abre a personalização do Benben (src/personalizar.js) sem sair do modo; "Cenário" leva o Benben a um
     dos lugares da visita guiada (src/dados/visita-guiada.js) ou de volta ao ponto onde o modo foi aberto.
   - O jogo segue rodando (O.jogo.foto): o Benben fica parado, vira para a câmera, olha para ela e faz a pose escolhida;
     a câmera de selfie orbita em volta dele, sem atravessar paredes (a mesma varredura da câmera de sempre).
   - Visor 9:16 no centro da tela, com a moldura da campanha desenhada por cima (src/foto/composicao.js): o que se vê é o
     que sai. Fora do visor, a cena escurece e ficam os controles.
   - Captura: a cena é desenhada de novo, só a área do visor (camera.setViewOffset), direto em 1080 × 1920; a moldura é
     composta num canvas 2D e vira um PNG. Tudo no navegador, sem servidor.
   - Prévia: baixar, compartilhar (se o aparelho oferecer o compartilhamento de arquivos), tirar outra, voltar.
   - VR: o modo foto não abre dentro da sessão imersiva (aviso). Na visita guiada, também não (o Benben não está na cena).
   Controles: arrastar gira em volta do Benben (horizontal) e sobe/desce a câmera (vertical); roda do mouse, pinça ou
   +/− aproximam; "Enquadrar" alterna enquadramentos prontos; "Trocar pose"; "Moldura" liga/desliga as bolhas e o filete.
   Teclado: espaço/Enter fotografa, setas giram, + e − aproximam, P troca a pose, Esc sai.
   API: O.foto = { abrir(), sair(), ativo(), disparar() → Promise, irCenario(id), estado() } */
(function(O){
  var $ = function(id){ return document.getElementById(id); };
  var raiz = $('foto'); if (!raiz) return;
  var quadro = $('foto-quadro'), moldura = $('foto-moldura'), palco = $('foto-palco'), flash = $('foto-flash');
  var bPose = $('foto-pose'), bPoseNome = $('foto-pose-nome'), bEnq = $('foto-enq'), bEnqNome = $('foto-enq-nome'), bDeco = $('foto-deco');
  var bMais = $('foto-mais'), bMenos = $('foto-menos'), bDisparar = $('foto-disparar'), bSair = $('foto-sair'), bNome = $('foto-nome');
  var previa = $('foto-previa'), img = $('foto-img'), bBaixar = $('foto-baixar'), bComp = $('foto-compartilhar'), bOutra = $('foto-outra'), bVoltar = $('foto-voltar');
  var avisoEl = $('foto-aviso'), bAcess = $('foto-acess'), bCena = $('foto-cena'), bCenaNome = $('foto-cena-nome'), cenasEl = $('foto-cenas'), cenasLista = $('foto-cenas-lista');
  var ARTE = O.fotoArte, POSES = O.fotoPoses;
  /* ---------- câmera de selfie: limites ----------
     FOV_QUADRO: campo de visão vertical dentro do visor (graus), retrato sem distorcer. FOV_MAX: o máximo que ele abre quando
     uma parede encurta a distância. Ângulo vertical e distância têm limites; piso e teto também (ver posicionar()). */
  var FOV_QUADRO = 40, FOV_MAX = 66, P_MIN = -0.04, P_MAX = 0.72, D_MIN = 1.6, D_MAX = 7.5;
  /* enquadramentos prontos: yaw (em volta do Benben, 0 = de frente), pitch (altura da câmera), k (distância em relação ao
     retrato, que cabe o Benben inteiro, o chapéu e o nome na faixa livre do 9:16) e foco (onde a câmera mira, em fração da
     altura do conjunto) */
  var ENQ = [
    { nome: 'Retrato', yaw: 0, pitch: 0.1, k: 1, foco: 0.5 },
    { nome: 'Perto', yaw: 0.16, pitch: 0.06, k: 0.66, foco: 0.66 },
    { nome: 'Com o cenário', yaw: 0.45, pitch: 0.14, k: 1.6, foco: 0.5 },
    { nome: 'Do alto', yaw: -0.3, pitch: 0.5, k: 1.05, foco: 0.42 }
  ];
  var ativo = false, pedidoFoto = null, enq = 0, pose = 0, poseAnt = 0, poseK = 1, deco = true;
  var alvo = { yaw: 0, pitch: 0.1, dist: 3, alt: 0.72 }, cam = { yaw: 0, pitch: 0.1, dist: 3, alt: 0.72 }, rumoBase = 0, primeiro = true;
  var limiteS = 1, desvio = 0, desvioAlvo = 0, subida = 0, subidaAlvo = 0, fqAtual = FOV_QUADRO, vista = null;
  var buscaT = 0, candidato = 0, melhor = 0, melhorNota = 0, ajusteManual = 0;
  var url = null, blob = null, nomeArq = '', distReal = 0, etiqueta = null, origem = null, cena = 'aqui';
  var trocandoCena = false, sairAoChegar = false;
  /* cenários: os lugares da visita guiada (pontos já liberados: nada em áreas fechadas nem no interior das salas do 2º andar).
     O Benben anda alguns metros na direção da vista e fica de costas para ela; a câmera, na frente dele, volta ao mirante
     e enquadra o mesmo fundo que a visita mostra (O.jogo.foto.levar). */
  var AJUSTE = { 'recepcao-segundo': { virado: true }, encerramento: { nome: 'Área externa' } };
  var CENAS_IDS = ['encerramento', 'entrada', 'hall', 'palco', 'cafe', 'administrativo', 'incubadora', 'recepcao-segundo', 'corredor-terceiro', 'treinamento', 'lab-ia'];
  var CENAS = ((O.visitaGuiada && O.visitaGuiada.pontos) || []).filter(function(p){ return CENAS_IDS.indexOf(p.id) >= 0; }).sort(function(a, b){ return CENAS_IDS.indexOf(a.id) - CENAS_IDS.indexOf(b.id); }).map(function(p){
    var vista = (p.rumo || 0) * Math.PI / 180, aj = AJUSTE[p.id] || {};
    /* virado: salas pequenas; o Benben fica no mirante olhando para dentro e a câmera vai para o lado aberto da sala */
    var ponto = { x: p.posicao.x, y: p.posicao.y, z: p.posicao.z, rumo: aj.virado ? vista : vista + Math.PI };
    if (!aj.virado) { ponto.vista = vista; ponto.avanco = aj.avanco || 3.4; }
    return { id: p.id, nome: aj.nome || p.titulo, piso: p.pavimento, ambiente: p.ambiente, externo: p.externo, ponto: ponto };
  });
  var vT = new THREE.Vector3(), vC = new THREE.Vector3(), vOlho = new THREE.Vector3(), vBase = new THREE.Vector3(), vTeste = new THREE.Vector3();

  function clamp(v, a, b){ return Math.max(a, Math.min(b, v)); }
  function som(n){ if (O.som) O.som.ui(n); }
  function aviso(t){ if (!avisoEl) return; avisoEl.textContent = t; avisoEl.hidden = false; clearTimeout(aviso.t); aviso.t = setTimeout(function(){ avisoEl.hidden = true; }, 3200); }
  function emVR(){ return document.body.classList.contains('em-vr') || !!(O.jogo.vr && O.jogo.vr.ativo && O.jogo.vr.ativo()); }

  /* ---------- visor: 9:16, o maior possível; controles nas laterais (paisagem) ou embaixo (retrato) ---------- */
  var movel = O.plataforma && O.plataforma.movel, visorPendente = false;
  var paisagemCompacta = movel && window.matchMedia('(orientation:landscape) and (max-height:520px)');
  function medir(){
    if (movel && O.perfilUI && O.perfilUI.aberto()) { visorPendente = true; return; }
    visorPendente = false;
    var vw = window.innerWidth, vh = window.innerHeight, retrato = vw / vh < 0.95, w, h;
    raiz.classList.toggle('retrato', retrato);
    if (paisagemCompacta && paisagemCompacta.matches){
      var css = getComputedStyle(palco);
      var altura = palco.clientHeight - parseFloat(css.paddingTop) - parseFloat(css.paddingBottom);
      var largura = palco.clientWidth - parseFloat(css.paddingLeft) - parseFloat(css.paddingRight)
        - palco.querySelector('.foto-esq').offsetWidth - palco.querySelector('.foto-dir').offsetWidth - 2 * parseFloat(css.columnGap);
      h = Math.min(altura, largura * 16 / 9); w = h * 9 / 16;
    }
    else if (!retrato) { h = vh - (vh < 500 ? 20 : 64); w = h * 9 / 16; var lado = vh < 500 ? 120 : 210; if (w > vw - 2 * lado) { w = vw - 2 * lado; h = w * 16 / 9; } }
    else { w = vw - 28; h = w * 16 / 9; var maxH = vh - 210; if (h > maxH) { h = maxH; w = h * 9 / 16; } }
    w = Math.max(90, Math.round(w)); h = Math.round(w * 16 / 9);
    quadro.style.width = w + 'px'; quadro.style.height = h + 'px';
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    moldura.width = Math.round(w * dpr); moldura.height = Math.round(h * dpr);
    desenharMoldura();
    medirVista();
  }
  /* A câmera tem o centro óptico no centro do visor (não no centro da tela: no retrato o visor fica acima dos controles).
     Um "quadro virtual" centrado no visor contém a tela inteira; a tela é uma janela dele (setViewOffset) e a foto é outra
     janela, exatamente a do visor. Por isso a imagem exportada é a mesma projeção da prévia. */
  function medirVista(){
    var c = O.jogo.foto.contexto(); if (!c) return;
    var cv = c.renderer.domElement, cr = cv.getBoundingClientRect(), qr = quadro.getBoundingClientRect();
    if (!cr.width || !cr.height || !qr.width) return;
    var x0 = qr.left - cr.left, y0 = qr.top - cr.top, cx = x0 + qr.width / 2, cy = y0 + qr.height / 2;
    var FW = 2 * Math.max(cx, cr.width - cx), FH = 2 * Math.max(cy, cr.height - cy);
    vista = { FW: FW, FH: FH, ox: FW / 2 - cx, oy: FH / 2 - cy, cw: cr.width, ch: cr.height, x0: x0, y0: y0, qw: qr.width, qh: qr.height };
  }
  function projetar(camera, fq, recorte){
    if (!vista) medirVista(); if (!vista) return;
    var v = vista, anterior = camera.view;
    var fov = Math.min(150, 2 * Math.atan(Math.tan(fq * Math.PI / 360) * v.FH / v.qh) * 180 / Math.PI);
    var x = recorte ? v.ox + v.x0 : v.ox, y = recorte ? v.oy + v.y0 : v.oy;
    var w = recorte ? v.qw : v.cw, h = recorte ? v.qh : v.ch;
    if (camera.fov === fov && camera.aspect === v.FW / v.FH && anterior && anterior.enabled &&
        anterior.fullWidth === v.FW && anterior.fullHeight === v.FH &&
        anterior.offsetX === x && anterior.offsetY === y && anterior.width === w && anterior.height === h) return;
    camera.fov = fov; camera.setViewOffset(v.FW, v.FH, x, y, w, h);
  }
  /* ---------- @username sobre a cabeça (o mesmo balão dos NPCs: src/mundo/npcs.js) ---------- */
  function criarEtiqueta(nome, anisotropia){
    var c = document.createElement('canvas'); c.width = 512; c.height = 128;
    var x = c.getContext('2d');
    x.fillStyle = 'rgba(25,35,48,.82)'; x.beginPath(); x.roundRect(18, 18, 476, 92, 42); x.fill();
    x.strokeStyle = 'rgba(255,255,255,.9)'; x.lineWidth = 5; x.stroke();
    var tam = 56; x.font = '800 ' + tam + 'px Figtree, Arial';
    while (tam > 28 && x.measureText(nome).width > 430) { tam -= 2; x.font = '800 ' + tam + 'px Figtree, Arial'; }
    x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#fff'; x.fillText(nome, 256, 66);
    var tx = new THREE.CanvasTexture(c); tx.encoding = THREE.sRGBEncoding;
    tx.anisotropy = anisotropia;
    var sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, transparent: true, depthWrite: false }));
    sp.name = 'etiqueta-foto'; sp.renderOrder = 5; sp.scale.set(1.75, 0.4375, 1);
    return sp;
  }
  function tirarEtiqueta(){ if (!etiqueta) return; if (etiqueta.parent) etiqueta.parent.remove(etiqueta); etiqueta.material.map.dispose(); etiqueta.material.dispose(); etiqueta = null; }
  function porEtiqueta(){
    var c = O.jogo.foto.contexto(); if (!c) return;
    tirarEtiqueta();
    etiqueta = criarEtiqueta('@' + O.perfil.nome(), c.renderer.capabilities.getMaxAnisotropy() || 1);
    /* unidades do modelo (o root do Benben tem a escala do mundo): topo da cúpula 2,30 + o chapéu + folga */
    var extra = O.acessorios ? O.acessorios.alturaChapeu() : 0;
    etiqueta.position.set(0, 2.3 + extra + 0.36, 0);
    c.player.root.add(etiqueta);
  }
  function desenharMoldura(){
    var x = moldura.getContext('2d'); x.clearRect(0, 0, moldura.width, moldura.height);
    ARTE.desenhar(x, moldura.width, moldura.height, { nome: O.perfil.nome(), data: new Date(), decoracao: deco });
  }

  /* ---------- ganchos do jogo (chamados a cada quadro por src/mundo/jogo.js) ---------- */
  /* altura do conjunto (m acima do piso): Benben + chapéu + o nome flutuante */
  function alturaConjunto(){
    var c = O.jogo.foto.contexto(), esc = c ? c.player.root.scale.y : 0.565;
    return (2.3 + (O.acessorios ? O.acessorios.alturaChapeu() : 0) + 0.36 + 0.26) * esc;
  }
  /* raio da esfera que contém os cantos do plano próximo do visor (o mesmo critério da câmera convencional) */
  function raioCamera(camera, fq){
    var mh = camera.near * Math.tan(fq * Math.PI / 360);
    return Math.hypot(camera.near, mh * 9 / 16, mh) + 0.03;
  }
  /* ponto desejado da câmera para um yaw/pitch/dist, já dentro do piso e do teto do lugar */
  function posicionar(out, amb, yaw, pitch, dist, r){
    var dir = rumoBase + yaw, h = dist * Math.cos(pitch);
    out.set(vT.x + Math.sin(dir) * h, vT.y + dist * Math.sin(pitch), vT.z + Math.cos(dir) * h);
    var piso = vBase.y + r + 0.06, teto = amb.limites && amb.limites.tetoEm ? amb.limites.tetoEm(out.x, out.z, vBase.y) : 99;
    out.y = clamp(out.y, piso, Math.max(piso, Math.min(teto, amb.limites && amb.limites.tetoEm ? amb.limites.tetoEm(vT.x, vT.z, vBase.y) : 99) - r - 0.08));
    return out;
  }
  /* Os três raios continuam testando móveis, monitores, pessoas e vidros. A varredura convencional
     vem primeiro e limita os raios ao trecho em que uma malha ainda poderia encurtar o enquadramento. */
  var obstaculos = null, raios = new THREE.Raycaster(), vR = new THREE.Vector3(), vD = new THREE.Vector3();
  var ALTURAS_VISAO = [0.18, 0.5, 0.82];
  var ultimoPivo = new THREE.Vector3(), ultimoDestino = new THREE.Vector3();
  var ultimaDistancia, ultimaAltura, ultimoRaio, ultimaRevisao = -1, ultimaValida = false;
  function visaoLivre(pos, d, menor, H){
    for (var i = 0; i < ALTURAS_VISAO.length && menor > 0; i++) {
      vR.set(vBase.x, vBase.y + H * ALTURAS_VISAO[i], vBase.z);
      vD.subVectors(pos, vR); var l = vD.length(); if (l < 1e-4) continue; vD.multiplyScalar(1 / l);
      raios.set(vR, vD); raios.near = 0.32;
      raios.far = Math.min(l + 0.05, menor * l / d + 0.12 + 1e-6);
      if (raios.far < raios.near) continue;
      menor = Math.min(menor, d * (obstaculos.distancia(raios) - 0.12) / l);
    }
    return Math.max(0, menor);
  }
  function varrer(col, de, ate, r){
    return col ? col.varrer(de, ate, r) : 1;
  }
  function livre(col, pos, d, r, H){
    var f = varrer(col, vT, pos, r);
    var l = d * (f < 1 ? Math.max(0, f - 0.003) : 1);
    return l > 0 ? visaoLivre(pos, d, l, H) : l;
  }
  function limiteAtual(col, pos, d, r, H, mudou){
    var rev = col && col.revisao();
    if (!mudou && ultimaValida && ultimaRevisao === rev && ultimoRaio === r && ultimaAltura === H &&
        ultimoPivo.equals(vT) && ultimoDestino.equals(pos)) return ultimaDistancia;
    ultimaValida = true; ultimoPivo.copy(vT); ultimoDestino.copy(pos);
    ultimaRevisao = rev; ultimoRaio = r; ultimaAltura = H;
    ultimaDistancia = livre(col, pos, d, r, H);
    return ultimaDistancia;
  }

  /* A câmera valida o ângulo que vai desenhar. A busca por outro enquadramento só avança
     quando o gesto estabiliza, com um candidato por quadro e margem para manter o atual. */
  var ALTERNATIVAS = [
    [0, 0], [0.3, 0], [-0.3, 0], [0.6, 0], [-0.6, 0], [0.9, 0], [-0.9, 0],
    [1.25, 0], [-1.25, 0], [1.6, 0], [-1.6, 0], [0, 0.32], [0.6, 0.32], [-0.6, 0.32]
  ];
  function buscarAlternativa(col, amb, r, H, atual, dt){
    if (ajusteManual > 0) { candidato = 0; buscaT = 0.12; return; }
    buscaT -= dt;
    if (buscaT > 0 || (candidato === 0 && desvioAlvo === 0 && subidaAlvo === 0 && atual >= 0.82)) return;
    var a = ALTERNATIVAS[candidato], dv = a[0], sb = a[1];
    var peso = -Math.abs(dv) * 8 - sb * 10;
    if (candidato === 0) {
      melhor = -1;
      melhorNota = notaAlternativa(atual, -Math.abs(desvioAlvo) * 8 - subidaAlvo * 10 + 3);
    }
    if (100 + peso > melhorNota) {
      posicionar(vTeste, amb, cam.yaw + dv, clamp(cam.pitch + sb, P_MIN, P_MAX), cam.dist, r);
      var d = vTeste.distanceTo(vT);
      var livreA = ultimoDestino.equals(vTeste) ? atual : livre(col, vTeste, d, r, H) / d;
      var nota = notaAlternativa(livreA, peso);
      if (nota > melhorNota && (candidato !== 0 || livreA >= 0.91 || atual < 0.75)) {
        melhor = candidato; melhorNota = nota;
      }
    }
    candidato++;
    if (melhor === 0 || candidato === ALTERNATIVAS.length) {
      if (melhor >= 0) {
        desvioAlvo = ALTERNATIVAS[melhor][0]; subidaAlvo = ALTERNATIVAS[melhor][1];
      }
      candidato = 0; buscaT = 0.35;
    }
  }
  function notaAlternativa(f, peso){ return (f >= 0.82 ? 100 : 60 * f / 0.82) + peso; }
  function ajustarManual(tempo){
    ajusteManual = tempo; candidato = 0; desvioAlvo = subidaAlvo = 0;
  }
  /* Na abertura e em cada cenário, os volumes dão a direção inicial. A visibilidade fina
     entra nos quadros seguintes, pelo mesmo caminho da câmera durante o resto da sessão. */
  function virarParaEspaco(c){
    c.scene.updateMatrixWorld(true);
    obstaculos = O.criarObstaculosFoto(c.scene, c.player.root);
    ultimaValida = false; buscaT = 0; ajustarManual(0);
    escolherRumo(c);
  }
  function escolherRumo(c){
    var amb = c.amb, col = amb && amb.colisaoCamera, r = raioCamera(c.camera, FOV_MAX);
    c.player.root.getWorldPosition(vBase); vT.set(vBase.x, vBase.y + alvo.alt, vBase.z);
    var base = rumoBase, melhorRumo = base, melhorF = -1;
    for (var i = 0; i < 16; i++) {
      var dv = (i % 2 ? 1 : -1) * Math.ceil(i / 2) * Math.PI / 8; rumoBase = base + dv;
      posicionar(vTeste, amb, 0, alvo.pitch, alvo.dist, r);
      var f = varrer(col, vT, vTeste, r);
      if (f > melhorF) { melhorF = f; melhorRumo = rumoBase; }
      if (f >= 0.9) break;
    }
    rumoBase = melhorRumo;
  }

  var EIXOS_CAMERA = ['yaw', 'pitch', 'dist', 'alt'];
  var gancho = {
    suspenso: function(){ return !!pedidoFoto || !previa.hidden || !!(O.personalizar && O.personalizar.aberto()); },
    reprojetar: function(camera){ projetar(camera, fqAtual, false); },
    antes: function(t, dt, player, camera){
      /* o corpo acompanha a câmera (um pouco de três-quartos quando ela dá a volta) e a cabeça olha para a lente */
      player.root.rotation.y = rumoBase + (cam.yaw + desvio) * 0.8;
      camera.getWorldPosition(vOlho); player.olharPara(vOlho);
    },
    depois: function(t, dt, player){
      poseK = Math.min(1, poseK + dt / 0.35);
      if (poseK < 1) POSES.aplicar(player, poseAnt, 1, t);
      POSES.aplicar(player, pose, poseK < 1 ? poseK * poseK * (3 - 2 * poseK) : 1, t);
    },
    camera: function(dt, camera, st, amb){
      var c = O.jogo.foto.contexto(), col = amb && amb.colisaoCamera, k = primeiro ? 1 : 1 - Math.exp(-dt * 9);
      for (var i = 0; i < EIXOS_CAMERA.length; i++) {
        var n = EIXOS_CAMERA[i];
        var delta = alvo[n] - cam[n];
        cam[n] = Math.abs(delta) < 1e-5 ? alvo[n] : cam[n] + delta * k;
      }
      /* referência: a posição real do Benben na cena */
      c.player.root.getWorldPosition(vBase);
      vT.set(vBase.x, vBase.y + cam.alt, vBase.z);
      var r = raioCamera(camera, FOV_MAX), H = alturaConjunto();
      var mudou = obstaculos.atualizar(vT, D_MAX + H + 0.1);
      ajusteManual = Math.max(0, ajusteManual - dt);
      var kd = primeiro ? 1 : 1 - Math.exp(-dt * 6);
      desvio = Math.abs(desvioAlvo - desvio) < 1e-5 ? desvioAlvo : desvio + (desvioAlvo - desvio) * kd;
      subida = Math.abs(subidaAlvo - subida) < 1e-5 ? subidaAlvo : subida + (subidaAlvo - subida) * kd;
      var yaw = cam.yaw + desvio, dAnt = camera.position.distanceTo(vT);
      if (!primeiro && dAnt > 0.2) {
        /* Depois de recolher o braço, retoma o gesto a partir do último ângulo desenhado. */
        var giro = rumoBase + yaw - Math.atan2(camera.position.x - vT.x, camera.position.z - vT.z);
        giro = Math.atan2(Math.sin(giro), Math.cos(giro));
        var passoGiro = dt * 16;
        if (Math.abs(giro) > passoGiro) yaw += clamp(giro, -passoGiro, passoGiro) - giro;
      }
      posicionar(vC, amb, yaw, clamp(cam.pitch + subida, P_MIN, P_MAX), cam.dist, r);
      var d = vC.distanceTo(vT), f = limiteAtual(col, vC, d, r, H, mudou) / d;
      /* Reusa a última distância segura na recuperação, aproximando sem ultrapassar o limite atual. */
      limiteS = primeiro || f <= limiteS || f - limiteS < 1e-5 ? f : limiteS + (f - limiteS) * kd;
      vC.lerpVectors(vT, vC, limiteS);
      /* Uma quina entre os braços ou uma redução grande de alcance pede um recuo pelo braço
         anterior. Revalida esse trecho: se um obstáculo se moveu para lá, a segurança é imediata. */
      var passoRecuo = dt * 19;
      var recuoBrusco = f < 0.98 && limiteS === f && dAnt - d * f > passoRecuo;
      if (!primeiro && dAnt > passoRecuo && (recuoBrusco || varrer(col, camera.position, vC, r) < 1) &&
          varrer(col, vT, camera.position, r) === 1) {
        var dRecuo = dAnt - passoRecuo;
        vC.lerpVectors(vT, camera.position, dRecuo / dAnt);
        var lRecuo = livre(col, vC, dRecuo, r, H);
        vC.lerpVectors(vT, vC, lRecuo / dRecuo);
        limiteS = Math.min(1, lRecuo / d);
      } else buscarAlternativa(col, amb, r, H, f, dt);
      camera.position.copy(vC); camera.lookAt(vT);
      /* se ainda assim a câmera ficou mais perto, o visor abre o ângulo na mesma proporção (o Benben mantém o tamanho) */
      distReal = vC.distanceTo(vT);
      fqAtual = Math.min(FOV_MAX, 2 * Math.atan(Math.tan(FOV_QUADRO * Math.PI / 360) * cam.dist / Math.max(0.35, distReal)) * 180 / Math.PI);
      projetar(camera, fqAtual, false);
      primeiro = false;
    }
  };

  /* ---------- abrir e sair ---------- */
  /* o retrato põe o conjunto (Benben, chapéu e nome) em ~64% da altura do visor 9:16, centrado na faixa livre entre a marca
     do topo e o cartão da base */
  function aplicarEnq(i){
    enq = (i + ENQ.length) % ENQ.length; var e = ENQ[enq], H = alturaConjunto(), t = Math.tan(FOV_QUADRO * Math.PI / 360);
    var dBase = H / 0.64 / (2 * t);
    alvo.yaw = e.yaw; alvo.pitch = e.pitch; alvo.dist = clamp(dBase * e.k, D_MIN, D_MAX);
    alvo.alt = H * e.foco - 0.02 * 2 * alvo.dist * t;
    ajustarManual(0.24);
    bEnqNome.textContent = e.nome;
  }
  function restaurar(){
    var c = O.jogo.foto.contexto(); if (!c) return;
    var anterior = rumoBase;
    aplicarEnq(0); escolherRumo(c); cam.yaw += anterior - rumoBase;
    som('selecao');
  }
  function trocarPose(i){ poseAnt = pose; pose = (i + POSES.lista.length) % POSES.lista.length; poseK = 0; bPoseNome.textContent = POSES.lista[pose].nome; }
  function abrir(){
    if (ativo) return true;
    if (emVR()) { aviso('O modo foto funciona fora da realidade virtual. Saia do VR para tirar sua selfie com o Benben.'); return false; }
    if (O.jogo.visita && O.jogo.visita.ativa()) { aviso('Termine a visita guiada (ou siga para a exploração livre) para tirar sua selfie com o Benben.'); return false; }
    var c = O.jogo.foto.contexto(); if (!c || !O.jogo.ativo()) return false;
    rumoBase = c.st.rumo; primeiro = true; desvio = subida = 0;
    aplicarEnq(0); virarParaEspaco(c); Object.assign(cam, alvo);
    if (!O.jogo.foto.ligar(gancho)) return false;
    ativo = true; trocarPose(pose); poseK = 1;
    origem = { ambiente: O.jogo.foto.ambiente(), ponto: { x: c.st.x, y: c.st.y, z: c.st.z, rumo: c.st.rumo } }; cena = 'aqui'; bCenaNome.textContent = 'Onde eu estava';
    porEtiqueta(); ARTE.fontes().then(function(){ if (ativo) porEtiqueta(); });
    document.body.classList.add('em-foto');
    raiz.hidden = false; previa.hidden = true;
    atualizarNome(); medir(); primeiro = true;
    ARTE.fontes().then(desenharMoldura);
    som('abrir');
    bDisparar.focus({ preventScroll: true });
    console.info('[Orvalho foto] modo foto aberto');
    return true;
  }
  function sair(){
    if (!ativo) return;
    if (trocandoCena) { sairAoChegar = true; return; }
    sairAoChegar = false;
    var paraHall = CENAS.some(function(c){ return c.id === cena && c.externo; }) || foraDoPredio(O.jogo.foto.contexto());
    fecharPrevia(); fecharCenas(); tirarEtiqueta();
    ativo = false; obstaculos = pedidoFoto = null;
    canvasFoto = null; raiz.hidden = true; document.body.classList.remove('em-foto');
    O.jogo.foto.desligar(paraHall);
    som('fechar');
    console.info('[Orvalho foto] modo foto fechado');
  }
  function foraDoPredio(c){
    var amb = c.amb, p = c.st;
    if (amb.alturaPiso(p.x, p.z, p.y) == null) return true;
    return (amb.def.anexos || []).some(function(a){
      var r = a.r;
      return a.externo && Math.abs(p.y - (a.y || 0)) < 0.5 && p.x >= r[0] && p.x <= r[2] && p.z >= r[1] && p.z <= r[3];
    });
  }
  function atualizarNome(){ bNome.querySelector('span').textContent = '@' + O.perfil.nome(); }

  /* ---------- captura ---------- */
  var cameraFoto = new THREE.PerspectiveCamera(), tamanhoFoto = new THREE.Vector2(), canvasFoto = null;
  function capturarCena(dados){
    var c = O.jogo.foto.contexto(), r = c.renderer, pr = r.getPixelRatio();
    if (r.getContext().isContextLost()) throw new Error('O 3D está sendo recuperado');
    r.getSize(tamanhoFoto);
    cameraFoto.copy(c.camera, false);
    projetar(cameraFoto, fqAtual, true);
    if (!canvasFoto) {
      canvasFoto = document.createElement('canvas'); canvasFoto.width = ARTE.W; canvasFoto.height = ARTE.H;
    }
    try {
      // A r149 troca tamanho e densidade juntos, sem alocar nos tamanhos intermediários.
      r.setDrawingBufferSize(ARTE.W, ARTE.H, 1);
      O.jogo.foto.filtrar(true);
      r.render(c.scene, cameraFoto);
      if (r.getContext().isContextLost()) throw new Error('O 3D foi interrompido durante a captura');
      return ARTE.compor(r.domElement, dados, canvasFoto);
    } finally {
      r.setDrawingBufferSize(tamanhoFoto.x, tamanhoFoto.y, pr);
      O.jogo.foto.filtrar(false);
      O.jogo.foto.redesenhar();
    }
  }
  function disparar(){
    if (!ativo || pedidoFoto || !previa.hidden) return Promise.resolve(null);
    var pedido = {}; pedidoFoto = pedido;
    if (O.som) O.som.tocar('s:obturador', { ganho: 0.9, varTom: 0.02 });
    flash.classList.remove('ativo'); void flash.offsetWidth; flash.classList.add('ativo');
    var dados = { nome: O.perfil.nome(), data: new Date(), decoracao: deco };
    return ARTE.fontes().then(function(){
      if (pedidoFoto !== pedido) return null;
      var arte = capturarCena(dados);
      return new Promise(function(res){ arte.toBlob(res, 'image/png'); });
    }).then(function(b){
      if (pedidoFoto !== pedido) return null;
      if (!b) throw new Error('Canvas sem imagem PNG');
      nomeArq = ARTE.nomeArquivo(dados.nome, dados.data);
      blob = b; url = URL.createObjectURL(b);
      img.src = url; mostrarPrevia(); pedidoFoto = null;
      console.info('[Orvalho foto] selfie gerada: ' + nomeArq + ' (' + Math.round(b.size / 1024) + ' KB)');
      return { nome: nomeArq, bytes: b.size, largura: ARTE.W, altura: ARTE.H };
    }).catch(function(e){
      if (pedidoFoto !== pedido) return null;
      pedidoFoto = null;
      console.error('[Orvalho foto]', e); aviso('Não foi possível gerar a imagem.');
      return null;
    });
  }

  /* ---------- prévia ---------- */
  function podeCompartilhar(){
    try { return !!(navigator.share && navigator.canShare && blob && navigator.canShare({ files: [new File([blob], nomeArq, { type: 'image/png' })] })); } catch (e) { return false; }
  }
  function mostrarPrevia(){ previa.hidden = false; bComp.hidden = !podeCompartilhar(); bBaixar.focus({ preventScroll: true }); }
  function fecharPrevia(){
    previa.hidden = true; img.removeAttribute('src');
    if (url) URL.revokeObjectURL(url);
    url = blob = null; nomeArq = '';
  }
  function baixar(){
    if (!url) return;
    var a = document.createElement('a'); a.href = url; a.download = nomeArq; a.rel = 'noopener';
    document.body.appendChild(a); a.click(); setTimeout(function(){ a.remove(); }, 0);
    som('confirmar');
  }
  function compartilhar(){
    if (!podeCompartilhar()) return baixar();
    navigator.share({ files: [new File([blob], nomeArq, { type: 'image/png' })], title: 'Selfie com o ' + ARTE.PERSONAGEM,
      text: 'Tirei uma selfie com o ' + ARTE.PERSONAGEM + ' no Inovale Virtual, do Polo Inovale!' }).catch(function(){});
  }

  /* ---------- cenário ---------- */
  function montarCenas(){
    cenasLista.textContent = '';
    [{ id: 'aqui', nome: 'Onde eu estava', piso: 'Ponto onde abri o modo foto' }].concat(CENAS).forEach(function(c){
      var b = document.createElement('button'); b.type = 'button'; b.className = 'foto-cena-op'; b.dataset.id = c.id;
      b.setAttribute('role', 'option'); b.setAttribute('aria-selected', c.id === cena);
      var n = document.createElement('b'), p = document.createElement('small'); n.textContent = c.nome; p.textContent = c.piso;
      b.append(n, p); b.addEventListener('click', function(){ irCenario(c.id); });
      cenasLista.appendChild(b);
    });
  }
  function abrirCenas(){ montarCenas(); cenasEl.hidden = false; bCena.setAttribute('aria-expanded', 'true'); var s = cenasLista.querySelector('[aria-selected="true"]'); if (s) { s.focus({ preventScroll: true }); s.scrollIntoView({ block: 'nearest' }); } }
  function fecharCenas(){ if (cenasEl.hidden) return; cenasEl.hidden = true; bCena.setAttribute('aria-expanded', 'false'); }
  function irCenario(id){
    var c = id === 'aqui' ? (origem && { id: 'aqui', nome: 'Onde eu estava', ambiente: origem.ambiente, ponto: origem.ponto }) : CENAS.filter(function(x){ return x.id === id; })[0];
    if (!c || !ativo || trocandoCena) return false;
    fecharCenas(); cena = c.id; bCenaNome.textContent = c.nome;
    trocandoCena = true;
    var ok = O.jogo.foto.levar(c.ambiente, Object.assign({}, c.ponto), function(){
      trocandoCena = false;
      if (sairAoChegar) { sair(); return; }
      var ctx = O.jogo.foto.contexto(); rumoBase = ctx.st.rumo; primeiro = true; desvio = subida = 0; aplicarEnq(enq); virarParaEspaco(ctx); Object.assign(cam, alvo); medirVista();
      bDisparar.focus({ preventScroll: true });
    });
    if (!ok) trocandoCena = false;
    return ok;
  }

  /* ---------- gestos no visor ---------- */
  var ponteiros = {}, ultimo = null, pinca = 0;
  function nP(){ return Object.keys(ponteiros).length; }
  function vao(){ var p = Object.keys(ponteiros).map(function(k){ return ponteiros[k]; }); return p.length < 2 ? 0 : Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y); }
  palco.addEventListener('pointerdown', function(e){
    if (!ativo || !previa.hidden || e.target.closest('button')) return;
    ponteiros[e.pointerId] = { x: e.clientX, y: e.clientY }; ultimo = { x: e.clientX, y: e.clientY }; pinca = vao();
    try { palco.setPointerCapture(e.pointerId); } catch (er) {}
  });
  palco.addEventListener('pointermove', function(e){
    var p = ponteiros[e.pointerId]; if (!p) return;
    ajustarManual(0.18);
    p.x = e.clientX; p.y = e.clientY;
    if (nP() >= 2) { var v = vao(); if (pinca > 0 && v > 0) alvo.dist = clamp(alvo.dist * pinca / v, D_MIN, D_MAX); pinca = v; return; }
    var dx = e.clientX - ultimo.x, dy = e.clientY - ultimo.y; ultimo = { x: e.clientX, y: e.clientY };
    alvo.yaw = clamp(alvo.yaw - dx * 0.007, -2.6, 2.6);
    alvo.pitch = clamp(alvo.pitch + dy * 0.004, P_MIN, P_MAX);
  });
  function soltar(e){ delete ponteiros[e.pointerId]; pinca = vao(); var r = Object.keys(ponteiros)[0]; if (r) ultimo = { x: ponteiros[r].x, y: ponteiros[r].y }; }
  palco.addEventListener('pointerup', soltar); palco.addEventListener('pointercancel', soltar);
  palco.addEventListener('wheel', function(e){ if (!ativo) return; e.preventDefault(); ajustarManual(0.18); alvo.dist = clamp(alvo.dist * Math.exp(e.deltaY * 0.0012), D_MIN, D_MAX); }, { passive: false });

  /* ---------- botões e teclado ---------- */
  bPose.addEventListener('click', function(){ trocarPose(pose + 1); });
  bEnq.addEventListener('click', function(){ aplicarEnq(enq + 1); });
  bDeco.addEventListener('click', function(){ deco = !deco; bDeco.setAttribute('aria-pressed', deco ? 'true' : 'false'); desenharMoldura(); });
  function ajustarZoom(fator){ ajustarManual(0.18); alvo.dist = clamp(alvo.dist * fator, D_MIN, D_MAX); }
  bMais.addEventListener('click', function(){ ajustarZoom(0.84); });
  bMenos.addEventListener('click', function(){ ajustarZoom(1 / 0.84); });
  bDisparar.addEventListener('click', function(){ disparar(); });
  bSair.addEventListener('click', sair);
  bNome.addEventListener('click', function(){
    if (O.perfilUI) O.perfilUI.abrir({ aoFechar: function(){
      if (visorPendente) requestAnimationFrame(function(){ if (ativo) medir(); });
      atualizarNome(); porEtiqueta(); bDisparar.focus({ preventScroll: true });
    } });
  });
  bAcess.addEventListener('click', function(){ fecharCenas(); if (O.personalizar) O.personalizar.abrir({ aoFechar: function(){ if (ativo) { porEtiqueta(); bAcess.focus({ preventScroll: true }); } } }); });
  bCena.addEventListener('click', function(){ if (cenasEl.hidden) abrirCenas(); else fecharCenas(); });
  $('foto-cenas-x').addEventListener('click', function(){ fecharCenas(); bCena.focus({ preventScroll: true }); });
  bBaixar.addEventListener('click', baixar);
  bComp.addEventListener('click', compartilhar);
  bOutra.addEventListener('click', function(){ fecharPrevia(); bDisparar.focus({ preventScroll: true }); });
  bVoltar.addEventListener('click', sair);
  window.addEventListener('keydown', function(e){
    if (!ativo || (O.perfilUI && O.perfilUI.aberto()) || (O.personalizar && O.personalizar.aberto())) return;
    if (e.target && e.target.closest && e.target.closest('input, textarea, .som-painel')) return;
    var k = e.key;
    if (k === 'Escape') { e.preventDefault(); if (!cenasEl.hidden) { fecharCenas(); bCena.focus({ preventScroll: true }); } else if (!previa.hidden) fecharPrevia(); else sair(); return; }
    if (pedidoFoto || !previa.hidden || !cenasEl.hidden) return;
    var emBotao = e.target && e.target.closest && e.target.closest('button');
    if ((k === ' ' && !emBotao) || (k === 'Enter' && !emBotao)) { e.preventDefault(); if (!e.repeat) disparar(); }
    else if (k === 'ArrowLeft') { e.preventDefault(); ajustarManual(0.18); alvo.yaw = clamp(alvo.yaw + 0.12, -2.6, 2.6); }
    else if (k === 'ArrowRight') { e.preventDefault(); ajustarManual(0.18); alvo.yaw = clamp(alvo.yaw - 0.12, -2.6, 2.6); }
    else if (k === 'ArrowUp') { e.preventDefault(); ajustarManual(0.18); alvo.pitch = clamp(alvo.pitch + 0.06, P_MIN, P_MAX); }
    else if (k === 'ArrowDown') { e.preventDefault(); ajustarManual(0.18); alvo.pitch = clamp(alvo.pitch - 0.06, P_MIN, P_MAX); }
    else if (k === '+' || k === '=') ajustarZoom(0.88);
    else if (k === '-' || k === '_') ajustarZoom(1 / 0.88);
    else if (k === 'p' || k === 'P') trocarPose(pose + 1);
    else if (k === 'r' || k === 'R') restaurar();
  });
  window.addEventListener('resize', function(){ if (ativo) { medir(); if (!visorPendente) requestAnimationFrame(medirVista); } });
  var bRest = $('foto-restaurar'); if (bRest) bRest.addEventListener('click', restaurar);
  if (O.perfil) O.perfil.aoMudar(function(){ if (ativo) { atualizarNome(); porEtiqueta(); } });
  if (O.acessorios) O.acessorios.aoMudar(function(){ if (ativo) porEtiqueta(); });
  /* sair do jogo pelo botão Início fecha o modo */
  var casa = $('hud-casa'); if (casa) casa.addEventListener('click', function(){ if (ativo) sair(); }, true);

  /* ---------- entradas ---------- */
  var hud = $('hud-foto'); if (hud) hud.addEventListener('click', abrir);

  O.foto = {
    abrir: abrir, sair: sair, disparar: disparar, restaurar: restaurar, irCenario: irCenario, cenas: function(){ return CENAS.map(function(c){ return c.id; }); },
    ativo: function(){ return ativo; },
    estado: function(){ return { ativo: ativo, pose: POSES.lista[pose].id, enquadramento: ENQ[enq].nome, decoracao: deco, camera: Object.assign({ distReal: distReal }, cam), cenario: cena, desvio: desvio, fq: fqAtual, raio: O.jogo.foto.contexto() ? raioCamera(O.jogo.foto.contexto().camera, fqAtual) : 0, vista: vista && Object.assign({}, vista), etiqueta: etiqueta ? { y: etiqueta.position.y } : null, previa: !previa.hidden, arquivo: nomeArq || null, bytes: blob ? blob.size : 0, quadro: { w: quadro.offsetWidth, h: quadro.offsetHeight } }; }
  };
})(window.Orvalho);
