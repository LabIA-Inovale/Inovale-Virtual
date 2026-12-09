/* Visita guiada em VR. Criado por src/xr/sessao.js em toda sessão; só age com a visita ativa (O.visita.ativa()), e aí substitui a
   locomoção, o teleporte, o pulo, o laser dos pontos de interação e o elevador. A cabeça continua rastreada 1:1.
   - Controles: gatilho de qualquer mão avança (um aperto = uma etapa: só a borda conta e nada vale durante a transição nem logo
     depois dela); A (direito) ou X (esquerdo) volta; B curto também volta; segurar B 1,5 s sai do VR (o mesmo de sempre).
     O laser aparece só ao apontar para o card: apontado para um botão, o gatilho aperta aquele botão (Voltar, Encerrar, Continuar
     e, no fim, Repetir, Exploração livre, Menu inicial). O stick direito gira por passos de 30° (opcional, para quem está sentado);
     nenhum giro é automático.
   - Transição: vinheta que fecha + fade para o preto; o próximo ponto é montado com a vista coberta; o mundo é girado para a
     orientação do ponto ficar à frente da pessoa (a cabeça não é girada); vinheta e fade abrem. Sem deslocamento de câmera.
   - Card: no mundo (não preso à cabeça), ~1,2 m à frente e abaixo da linha dos olhos, inclinado para quem olha; desliza para a frente
     só se a pessoa ficar mais de ~1,2 s olhando para outro lado. Mesmo texto do card da tela (O.visita.estado()).
   - Altura da vista: em pé, a real; sentado, a vista sobe até OLHOS_MIN acima do piso (medida ~1 s depois de entrar e a cada
     recentralização do sistema). No espaço de referência 'local' a sessão já soma a altura de olhos.
   API: O.visita.criarVR(kit) → { ativa(), passo(dt, guiada), depois(dt), chegou(), cobrir(tr, aoCobrir, aoFim), redesenhar(), desativar(),
        medirPostura(), estado(), dispose() }
   kit: { renderer, camera, rig, botoes, aviso, maos, cena, loc, raio, painel, elevador } (da sessão) */
(function(O){
  O.visita = O.visita || {};
  var W = 1024, H = 600, PW = 0.74, PH = PW * H / W;          // canvas do card (px) e tamanho no mundo (m)
  var DIST = 1.2, ABAIXO = 0.34, INCLINA = -0.30;              // m à frente, m abaixo dos olhos, inclinação (rad)
  var OLHOS_MIN = 1.50, GIRO = 30 * Math.PI / 180, ESPERA = 0.4, SEGUIR = 1.2, FORA = 50 * Math.PI / 180;
  var COR = { ink: '#0c2c4a', soft: '#3c5d7a', edge: '#0b3a6e', aqua: '#0b8a95', edgeAqua: '#06606a', leaf: '#71c935', edgeLeaf: '#2b6b0d' };
  var FT = 'Nunito, "Arial Rounded MT Bold", sans-serif', FC = 'Figtree, "Segoe UI", Arial, sans-serif';

  function rr(g, x, y, w, h, r){ g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function quebrar(g, t, max){ var ps = String(t || '').split(/\s+/), ls = [], l = ''; ps.forEach(function(p){ var n = l ? l + ' ' + p : p; if (g.measureText(n).width > max && l) { ls.push(l); l = p; } else l = n; }); if (l) ls.push(l); return ls; }
  function angDif(a, b){ var d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; }
  function suave(x){ x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); }

  O.visita.criarVR = function(k){
    var V = O.visita, rig = k.rig, botoes = k.botoes, camera = k.camera, cena = k.cena;
    var descartar = [], LADOS = ['left', 'right'];
    function guarda(o){ descartar.push(o); return o; }

    /* ---------- card ---------- */
    var cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    var g = cv.getContext('2d'), tx = guarda(new THREE.CanvasTexture(cv));
    tx.encoding = THREE.sRGBEncoding; tx.generateMipmaps = true; tx.minFilter = THREE.LinearMipmapLinearFilter; tx.anisotropy = 4;
    var mat = guarda(new THREE.MeshBasicMaterial({ map: tx, transparent: true, depthWrite: false, toneMapped: false }));
    var card = new THREE.Mesh(guarda(new THREE.PlaneGeometry(PW, PH)), mat);
    card.name = 'visita-card'; card.renderOrder = 1500; card.rotation.x = INCLINA;
    var grupo = new THREE.Group(); grupo.name = 'visita-vr'; grupo.visible = false; grupo.add(card); cena.add(grupo);
    var botoesUI = [], foco = null, assinatura = '';

    function pilula(b, focado){
      var x = b.x, y = b.y, w = b.w, h = b.h, r = h / 2, borda = b.verde ? COR.edgeLeaf : COR.edge;
      rr(g, x + 7, y + 7, w, h, r); g.fillStyle = borda; g.fill();
      rr(g, x, y, w, h, r);
      var bg = g.createLinearGradient(0, y, 0, y + h);
      if (focado) { bg.addColorStop(0, '#f2ffe0'); bg.addColorStop(1, '#8fe04f'); }
      else if (b.verde) { bg.addColorStop(0, '#c9f59a'); bg.addColorStop(1, '#62bd2a'); }
      else { bg.addColorStop(0, '#ffffff'); bg.addColorStop(1, '#d6f0ff'); }
      g.fillStyle = bg; g.fill(); g.lineWidth = focado ? 9 : 6; g.strokeStyle = borda; g.stroke();
      rr(g, x + 12, y + 6, w - 24, h * 0.38, r * 0.7); g.fillStyle = 'rgba(255,255,255,.6)'; g.fill();
      g.fillStyle = COR.ink; g.font = '900 ' + (b.fonte || 34) + 'px ' + FT; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(b.rotulo, x + w / 2, y + h / 2 + 2);
    }
    function desenhar(){
      var e = V.estado(), assin = [e.i, e.modo, e.titulo, foco, e.transicao].join('|');
      if (assin === assinatura) return; assinatura = assin;
      var sair = e.modo === 'sair', fim = e.modo === 'fim';
      g.clearRect(0, 0, W, H);
      /* moldura: borda grossa, sombra dura e brilho de gota (docs/REGRAS-orvalho.md) */
      rr(g, 22, 22, W - 34, H - 34, 46); g.fillStyle = COR.edgeAqua; g.fill();
      rr(g, 10, 10, W - 34, H - 34, 46);
      var bg = g.createLinearGradient(0, 10, 0, H); bg.addColorStop(0, '#ffffff'); bg.addColorStop(0.6, '#f6fbff'); bg.addColorStop(1, '#cdf8f6');
      g.fillStyle = bg; g.fill(); g.lineWidth = 8; g.strokeStyle = COR.edgeAqua; g.stroke();
      rr(g, 30, 18, W - 74, 150, 36); g.fillStyle = 'rgba(255,255,255,.7)'; g.fill();
      var X0 = 56, LARG = W - 34 - 2 * 46 - 20;
      /* etapa, pavimento e progresso */
      g.textBaseline = 'alphabetic'; g.textAlign = 'left';
      g.fillStyle = COR.aqua; g.font = '800 26px ' + FC;
      g.fillText(('VISITA GUIADA · ETAPA ' + (e.i + 1) + ' DE ' + e.total).toUpperCase(), X0, 70);
      g.textAlign = 'right'; g.fillStyle = COR.soft; g.fillText((e.pavimento || '').toUpperCase(), X0 + LARG, 70); g.textAlign = 'left';
      rr(g, X0, 84, LARG, 12, 6); g.fillStyle = 'rgba(11,58,110,.14)'; g.fill();
      rr(g, X0, 84, Math.max(12, LARG * (e.i + 1) / e.total), 12, 6); g.fillStyle = COR.leaf; g.fill();
      /* título e texto */
      var titulo = sair ? 'Encerrar a visita guiada?' : fim ? e.texto : e.titulo;
      g.fillStyle = COR.ink; g.font = '900 52px ' + FT;
      var lt = quebrar(g, titulo, LARG).slice(0, 2), y = 158;
      lt.forEach(function(l){ g.fillText(l, X0, y); y += 58; });
      var texto = sair ? 'Continue de onde parou, explore o prédio livremente ou volte ao menu inicial.' : fim ? 'Aponte o laser para uma opção e aperte o gatilho.' : e.texto;
      g.fillStyle = sair || fim ? COR.soft : COR.ink; g.font = '500 31px ' + FC;
      var maxL = lt.length > 1 ? 4 : 5, ld = quebrar(g, texto, LARG);
      if (ld.length > maxL) { ld = ld.slice(0, maxL); ld[maxL - 1] = ld[maxL - 1].replace(/\s+\S*$/, '') + '…'; }
      y += 4; ld.forEach(function(l){ g.fillText(l, X0, y); y += 41; });
      /* botões e dica */
      var BY = H - 168, BH = 74;
      if (sair || fim) {
        botoesUI = [
          fim ? { acao: 'repetir', rotulo: 'Repetir a visita' } : { acao: 'continuar', rotulo: 'Continuar a visita', verde: true },
          { acao: 'explorar', rotulo: 'Exploração livre', verde: fim },
          { acao: 'menu', rotulo: 'Menu inicial' }
        ];
        var bw = (LARG - 2 * 22) / 3;
        botoesUI.forEach(function(b, i){ b.x = X0 + i * (bw + 22); b.y = BY; b.w = bw; b.h = BH; b.fonte = 29; });
      } else {
        botoesUI = [{ acao: 'voltar', rotulo: '◀ Voltar', x: X0, y: BY, w: 230, h: BH }, { acao: 'encerrar', rotulo: 'Encerrar', x: X0 + 252, y: BY, w: 210, h: BH, fonte: 30 },
          { acao: 'avancar', rotulo: e.i + 2 === e.total ? 'Concluir ▶' : 'Continuar ▶', x: X0 + LARG - 330, y: BY, w: 330, h: BH, verde: true }];
        if (e.i === 0) botoesUI.shift();
      }
      botoesUI.forEach(function(b){ pilula(b, foco === b.acao); });
      g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillStyle = COR.soft; g.font = '700 25px ' + FC;
      g.fillText(fim || sair ? 'A ou X: voltar · segure B: sair do VR' : 'Gatilho: continuar · A ou X: voltar · segure B: sair do VR', W / 2 - 6, H - 50);
      tx.needsUpdate = true;
    }

    /* ---------- lasers (só ao apontar para o card) ---------- */
    var geoL = guarda(new THREE.CylinderGeometry(0.0035, 0.0035, 1, 8, 1, true)); geoL.rotateX(Math.PI / 2); geoL.translate(0, 0, -0.5);
    var lasers = {};
    LADOS.forEach(function(lado){
      var m = guarda(new THREE.MeshBasicMaterial({ color: 0x5fe0ff, transparent: true, opacity: 0.7, depthWrite: false, toneMapped: false }));
      var l = new THREE.Mesh(geoL, m); l.name = 'visita-laser-' + lado; l.frustumCulled = false; l.renderOrder = 1501; l.visible = false;
      k.maos.grupo(lado).add(l); lasers[lado] = { mesh: l, mat: m, botao: null };
    });
    var ray = new THREE.Raycaster(), alvos = [card];
    function testar(lado){
      var p = k.maos.ponta(lado), L = lasers[lado];
      L.botao = null;
      if (!p.ok || !grupo.visible) { L.mesh.visible = false; return; }
      ray.set(p.pos, p.dir); ray.far = 4;
      var h = ray.intersectObjects(alvos, false)[0];
      if (!h || !h.uv) { L.mesh.visible = false; return; }
      var px = h.uv.x * W, py = (1 - h.uv.y) * H;
      for (var i = 0; i < botoesUI.length; i++) { var b = botoesUI[i]; if (px >= b.x - 8 && px <= b.x + b.w + 8 && py >= b.y - 8 && py <= b.y + b.h + 8) { L.botao = b.acao; break; } }
      L.mesh.visible = true; L.mesh.scale.set(1, 1, h.distance);
      L.mat.color.setHex(L.botao ? 0x71c935 : 0x5fe0ff); L.mat.opacity = L.botao ? 0.9 : 0.6;
    }

    /* ---------- transição: vinheta que fecha + fade (presas à vista) ---------- */
    var cvV = document.createElement('canvas'); cvV.width = cvV.height = 256;
    var gv = cvV.getContext('2d'), gr = gv.createRadialGradient(128, 128, 0, 128, 128, 128);
    gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(0.35, 'rgba(0,0,0,0)'); gr.addColorStop(0.62, 'rgba(0,0,0,1)'); gr.addColorStop(1, 'rgba(0,0,0,1)');
    gv.fillStyle = gr; gv.fillRect(0, 0, 256, 256);
    var txV = guarda(new THREE.CanvasTexture(cvV)); txV.generateMipmaps = false; txV.minFilter = THREE.LinearFilter;
    var matV = guarda(new THREE.MeshBasicMaterial({ map: txV, transparent: true, opacity: 0, depthTest: false, depthWrite: false, toneMapped: false }));
    var vinheta = new THREE.Mesh(guarda(new THREE.PlaneGeometry(1.6, 1.6)), matV);
    vinheta.name = 'visita-vinheta'; vinheta.position.z = -0.25; vinheta.renderOrder = 1990; vinheta.frustumCulled = false; vinheta.visible = false;
    var matE = guarda(new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0, side: THREE.BackSide, depthTest: false, depthWrite: false, toneMapped: false }));
    var escuro = new THREE.Mesh(guarda(new THREE.SphereGeometry(0.3, 16, 8)), matE);
    escuro.name = 'visita-escuro'; escuro.renderOrder = 1995; escuro.frustumCulled = false; escuro.visible = false;
    camera.add(vinheta); camera.add(escuro);
    var trans = null;   // { fase 1 escurecendo · 2 coberto · 3 clareando, t, esc, cla, aoCobrir, aoFim }
    function cobertura(v, e){   // v: vinheta 0–1 (fechando), e: preto 0–1
      matV.opacity = Math.min(1, v * 1.4); vinheta.scale.setScalar(1.7 - 1.1 * v); vinheta.visible = v > 0.001;
      matE.opacity = e; escuro.visible = e > 0.001;
    }
    function passoTransicao(dt){
      if (!trans) return;
      trans.t += dt;
      if (trans.fase === 1) {
        var a = trans.t / trans.esc; cobertura(suave(a / 0.7), suave((a - 0.3) / 0.7));
        if (a >= 1) { trans.fase = 2; trans.t = 0; cobertura(1, 1); }
      } else if (trans.fase === 2) {   // um quadro inteiro preto já foi desenhado: troca o ponto
        var f = trans.aoCobrir; trans.aoCobrir = null;
        try { if (f) f(); } catch (e) { console.error('[Orvalho visita VR]', e); }
        trans.fase = 3; trans.t = 0;
      } else {
        var b = trans.t / trans.cla; cobertura(1 - suave((b - 0.3) / 0.7), 1 - suave(b / 0.7));
        if (b >= 1) { cobertura(0, 0); var fim = trans.aoFim; trans = null; espera = ESPERA; if (fim) fim(); }
      }
    }

    /* ---------- altura da vista (sentado ou em pé) ---------- */
    var post = { medirEm: 0.9, amostras: [], elev: 0 };
    function passoPostura(dt){
      if (post.medirEm == null || !rig.pronto()) return;
      post.medirEm -= dt; if (post.medirEm > 0) return;
      post.amostras.push(rig.alturaRastreada());
      if (post.amostras.length < 24) return;
      var alt = post.amostras.reduce(function(a, b){ return a + b; }, 0) / post.amostras.length;
      post.elev = Math.max(0, OLHOS_MIN - alt); post.medirEm = null; rig.elevar(post.elev);
      console.info('[Orvalho visita VR] olhos a ' + alt.toFixed(2) + ' m do chão' + (post.elev ? ' · vista elevada ' + post.elev.toFixed(2) + ' m (sentado)' : ''));
    }

    /* ---------- estado ---------- */
    var iniciado = false, espera = ESPERA, reposicionar = true, tirarB = null, giroArmado = true;
    var yawCard = 0, yawAlvo = 0, foraT = 0, cab = new THREE.Vector3();
    /* ponto fora da área de navegação (área externa, além da calçada): sem colisão da cabeça ali, senão a colisão "seguraria"
       a vista no lugar quando a pessoa se mexe (o mundo andaria junto com a cabeça) */
    function ajustarFixo(){
      var c = O.jogo.vr.contexto(), sem = !!(c && c.amb && c.amb.alturaPiso && c.amb.alturaPiso(c.st.x, c.st.z, c.st.y) == null);
      rig.fixar(sem);
    }
    function iniciar(){
      ajustarFixo();
      iniciado = true; reposicionar = true; espera = ESPERA; assinatura = '';
      if (k.painel) k.painel.fechar();
      if (k.raio && k.raio.ocultar) k.raio.ocultar();
      if (!tirarB) tirarB = O.xr.sessao.aoBCurto(function(){ if (!V.ativa()) return false; V.voltar(); return true; });
      post.medirEm = 0.9; post.amostras = [];
      console.info('[Orvalho visita VR] guia ligado · gatilho continua · A/X volta · segure B para sair do VR');
    }
    function colocarCard(){
      rig.olho(cab); yawCard = yawAlvo = rig.rumo();
      grupo.position.set(cab.x + Math.sin(yawCard) * DIST, cab.y - ABAIXO, cab.z + Math.cos(yawCard) * DIST);
      grupo.rotation.set(0, yawCard + Math.PI, 0);
      grupo.visible = true; reposicionar = false; foraT = 0;
    }
    function seguirCard(dt){
      var r = rig.rumo();
      if (Math.abs(angDif(yawCard, r)) > FORA) foraT += dt; else foraT = 0;
      if (foraT > SEGUIR) { yawAlvo = r; foraT = 0; }
      var d = angDif(yawCard, yawAlvo);
      if (Math.abs(d) > 0.002) {
        yawCard += d * (1 - Math.exp(-dt * 5));
        rig.olho(cab);
        grupo.position.set(cab.x + Math.sin(yawCard) * DIST, cab.y - ABAIXO, cab.z + Math.cos(yawCard) * DIST);
        grupo.rotation.set(0, yawCard + Math.PI, 0);
      }
    }

    return {
      ativa: function(){ return !!(V.ativa && V.ativa()); },
      /* antes da cabeça: transição (sempre) e, com a visita, a altura da vista */
      passo: function(dt, guiada){
        passoTransicao(dt);
        if (!guiada || !(V.ativa && V.ativa())) return;   // a transição pode ter acabado de encerrar a visita (exploração livre)
        if (!iniciado) iniciar();
        passoPostura(dt);
      },
      /* depois das mãos: lasers, card e controles */
      depois: function(dt){
        if (!iniciado) return;
        if (reposicionar && rig.pronto() && !trans) colocarCard();
        if (grupo.visible && !trans) seguirCard(dt);
        desenhar();
        LADOS.forEach(testar);
        var f = lasers.right.botao || lasers.left.botao || null;
        if (f !== foco) { if (f) botoes.vibrar(lasers.right.botao ? 'right' : 'left', 0.2, 18); foco = f; desenhar(); }
        if (espera > 0) espera -= dt;
        var livre = !trans && espera <= 0 && !V.estado().transicao;
        /* giro por passos (stick direito), em torno da cabeça; nunca automático */
        var ex = botoes.eixos('right').x;
        if (giroArmado && Math.abs(ex) > 0.7) { rig.girar(-Math.sign(ex) * GIRO); giroArmado = false; }
        else if (!giroArmado && Math.abs(ex) < 0.3) giroArmado = true;
        if (!livre) return;
        var gR = botoes.botao('right', 'gatilho').apertou, gL = botoes.botao('left', 'gatilho').apertou;
        if (gR || gL) {
          var lado = gR ? 'right' : 'left', alvo = lasers[lado].botao;
          if (alvo) { botoes.vibrar(lado, 0.6, 45); V.acao(alvo); }
          else if (V.estado().modo === 'etapa') { botoes.vibrar(lado, 0.5, 40); V.avancar(); }
          else if (k.aviso) k.aviso.mostrar('APONTE PARA UMA OPÇÃO', 2.2);
          return;
        }
        if (botoes.botao('right', 'a').apertou || botoes.botao('left', 'x').apertou) { botoes.vibrar(null, 0.4, 35); V.voltar(); }
      },
      /* novo ponto (vista coberta): o mundo gira para a orientação do ponto ficar à frente; o card vem para a frente */
      chegou: function(){ ajustarFixo(); rig.centrar(); reposicionar = true; grupo.visible = false; assinatura = ''; },
      cobrir: function(tr, aoCobrir, aoFim){
        trans = { fase: 1, t: 0, esc: Math.max(0.15, tr.escurecer || 0.45), cla: Math.max(0.15, tr.clarear || 0.5), aoCobrir: aoCobrir, aoFim: aoFim };
        LADOS.forEach(function(l){ lasers[l].mesh.visible = false; lasers[l].botao = null; });
      },
      redesenhar: function(){ assinatura = ''; },
      /* fim da visita dentro da sessão (exploração livre): devolve a altura, o laser e a locomoção de sempre */
      desativar: function(){
        iniciado = false; grupo.visible = false; foco = null;
        LADOS.forEach(function(l){ lasers[l].mesh.visible = false; lasers[l].botao = null; });
        if (tirarB) { tirarB(); tirarB = null; }
        rig.elevar(0); rig.fixar(false); if (k.loc) k.loc.reler();
        rig.centrar();
      },
      medirPostura: function(){ post.medirEm = 0.6; post.amostras = []; reposicionar = true; },
      estado: function(){
        return { iniciado: iniciado, card: grupo.visible, foco: foco, transicao: trans ? trans.fase : 0, livre: !trans && espera <= 0, elevacao: +post.elev.toFixed(3),
          laser: { esquerda: lasers.left.mesh.visible ? lasers.left.botao || 'card' : null, direita: lasers.right.mesh.visible ? lasers.right.botao || 'card' : null },
          botoes: botoesUI.map(function(b){ return b.acao; }), cobertura: +matE.opacity.toFixed(2) };
      },
      /* centro de um botão do card no mundo (testes: apontar o controle emulado) */
      centroBotao: function(acao){
        var b = botoesUI.filter(function(x){ return x.acao === acao; })[0]; if (!b || !grupo.visible) return null;
        card.updateMatrixWorld(true);
        var v = new THREE.Vector3(((b.x + b.w / 2) / W - 0.5) * PW, (0.5 - (b.y + b.h / 2) / H) * PH, 0).applyMatrix4(card.matrixWorld);
        return { x: v.x, y: v.y, z: v.z };
      },
      dispose: function(){
        if (tirarB) { tirarB(); tirarB = null; }
        LADOS.forEach(function(l){ var m = lasers[l].mesh; if (m.parent) m.parent.remove(m); });
        cena.remove(grupo); camera.remove(vinheta); camera.remove(escuro);
        descartar.forEach(function(o){ o.dispose(); });
      }
    };
  };
})(window.Orvalho);
