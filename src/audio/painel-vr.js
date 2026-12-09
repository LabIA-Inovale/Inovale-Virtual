/* Painel de som no VR (09/12/2026): ligar/desligar e os três volumes sem tirar o headset.
   - Abre e fecha no GRIP ESQUERDO (botão que o VR não usava); B curto também fecha. Aparece ~0,7 m à frente, abaixo da linha
     dos olhos e um pouco à esquerda, e fica parado no mundo (nunca preso ao rosto). Fecha sozinho se a pessoa se afastar.
   - Mesmo padrão dos painéis do VR (card e elevador do Kalil): placa Aero em canvas, laser de qualquer mão, gatilho clica,
     vibração curta no foco e no clique. O gatilho sobre o painel é consumido (botoes.consumir): não aciona o mundo atrás nem
     avança a visita guiada.
   - As preferências são as mesmas da tela (O.som): mudar aqui vale fora do VR e vice-versa.
   API: O.som.criarPainelVR(ctx) → { passo(dt), aberto(), abrir(), fechar(), estado(), centroBotao(id), dispose() }
   ctx: { cena, camera, botoes, maos, aviso } */
(function(O){
  var CW = 560, CH = 640, PW = 0.40, PH = PW * CH / CW, DIST = 0.7;
  var ROT = { musica: 'MÚSICA', efeitos: 'EFEITOS', ambiente: 'AMBIENTE' };
  var BOTOES = [
    { id: 'fechar', x: 470, y: 26, w: 64, h: 64 },
    { id: 'ligar', x: 34, y: 112, w: 492, h: 78 },
    { id: 'musica-', x: 34, y: 254, w: 70, h: 64 }, { id: 'musica+', x: 456, y: 254, w: 70, h: 64 },
    { id: 'efeitos-', x: 34, y: 362, w: 70, h: 64 }, { id: 'efeitos+', x: 456, y: 362, w: 70, h: 64 },
    { id: 'ambiente-', x: 34, y: 470, w: 70, h: 64 }, { id: 'ambiente+', x: 456, y: 470, w: 70, h: 64 },
    { id: 'proxima', x: 34, y: 556, w: 492, h: 62 }
  ];
  var dicaMostrada = false;

  O.som = O.som || {};
  O.som.criarPainelVR = function(ctx){
    var botoes = ctx.botoes, maos = ctx.maos, camera = ctx.camera, descartar = [];
    function guarda(o){ descartar.push(o); return o; }
    var cv = document.createElement('canvas'); cv.width = CW; cv.height = CH;
    var g = cv.getContext('2d'), tx = guarda(new THREE.CanvasTexture(cv)); tx.encoding = THREE.sRGBEncoding; tx.generateMipmaps = false; tx.minFilter = THREE.LinearFilter;
    var painel = new THREE.Mesh(guarda(new THREE.PlaneGeometry(PW, PH)), guarda(new THREE.MeshBasicMaterial({ map: tx, transparent: true, toneMapped: false })));
    painel.name = 'xr-som-painel'; painel.visible = false; painel.renderOrder = 6; ctx.cena.add(painel);
    /* lasers próprios (curtos: só aparecem apontando para o painel) */
    var lasers = {};
    ['left', 'right'].forEach(function(l){
      var m = new THREE.Mesh(guarda(new THREE.BoxGeometry(0.004, 0.004, 1).translate(0, 0, -0.5)), guarda(new THREE.MeshBasicMaterial({ color: 0x71c935, transparent: true, opacity: 0.9, depthWrite: false })));
      m.visible = false; m.renderOrder = 7; ctx.cena.add(m); lasers[l] = { m: m, alvo: null };
    });
    var ray = new THREE.Raycaster(), foco = null, sujo = true, tirarB = null, origem = new THREE.Vector3(), tmp = new THREE.Vector3(), fwd = new THREE.Vector3();

    function rr(x, y, w, h, r){ g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
    function fonte(px){ return '800 ' + px + 'px Nunito, "Arial Rounded MT Bold", sans-serif'; }
    function pilula(b, texto, o){
      o = o || {}; var f = foco === b.id, borda = o.borda || '#2b6b0d';
      rr(b.x + 6, b.y + 6, b.w, b.h, Math.min(30, b.h / 2)); g.fillStyle = borda; g.fill();
      rr(b.x, b.y, b.w, b.h, Math.min(30, b.h / 2));
      var bb = g.createLinearGradient(0, b.y, 0, b.y + b.h);
      if (f) { bb.addColorStop(0, '#f2ffe0'); bb.addColorStop(1, '#8fe04f'); } else { bb.addColorStop(0, '#ffffff'); bb.addColorStop(1, o.fundo || '#e6f8d4'); }
      g.fillStyle = bb; g.fill(); g.lineWidth = f ? 9 : 5; g.strokeStyle = borda; g.stroke();
      rr(b.x + 10, b.y + 5, b.w - 20, b.h * 0.38, 18); g.fillStyle = 'rgba(255,255,255,.6)'; g.fill();
      g.fillStyle = '#0c2c4a'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = fonte(o.px || 34); g.fillText(texto, b.x + b.w / 2, b.y + b.h / 2 + 2);
    }
    function desenhar(){
      sujo = false;
      var p = O.som.prefs(), lig = p.ligado;
      g.clearRect(0, 0, CW, CH);
      rr(14, 14, CW - 20, CH - 20, 40); g.fillStyle = '#0d3b5c'; g.fill();
      rr(6, 6, CW - 20, CH - 20, 40); var bg = g.createLinearGradient(0, 6, 0, CH); bg.addColorStop(0, '#f4fdff'); bg.addColorStop(1, '#cfeefc');
      g.fillStyle = bg; g.fill(); g.lineWidth = 6; g.strokeStyle = '#0d3b5c'; g.stroke();
      rr(22, 12, CW - 52, 50, 26); g.fillStyle = 'rgba(255,255,255,.7)'; g.fill();
      g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillStyle = '#0c2c4a'; g.font = fonte(42); g.fillText('SOM', 40, 60);
      pilula(BOTOES[0], '×', { px: 46, borda: '#0b3a6e', fundo: '#d6f0ff' });
      pilula(BOTOES[1], lig ? 'SOM LIGADO  ·  DESLIGAR' : 'SOM DESLIGADO  ·  LIGAR', { borda: lig ? '#2b6b0d' : '#7a4b12', fundo: lig ? '#e6f8d4' : '#ffe9c9' });
      ['musica', 'efeitos', 'ambiente'].forEach(function(k, i){
        var y = 254 + i * 108, v = p[k];
        g.textAlign = 'left'; g.fillStyle = lig ? '#1f4d6e' : '#7b8b97'; g.font = fonte(24); g.fillText(ROT[k], 120, y - 14);
        g.textAlign = 'right'; g.fillText(Math.round(v * 100) + '%', 440, y - 14);
        pilula(BOTOES[2 + i * 2], '−', { px: 44, borda: '#0b3a6e', fundo: '#d6f0ff' }); pilula(BOTOES[3 + i * 2], '+', { px: 44, borda: '#0b3a6e', fundo: '#d6f0ff' });
        rr(120, y + 18, 320, 28, 14); g.fillStyle = '#0b1e2e'; g.fill();
        if (v > 0) { rr(124, y + 22, Math.max(20, 312 * v), 20, 10); var bv = g.createLinearGradient(0, y + 22, 0, y + 42); bv.addColorStop(0, lig ? '#a6f2ff' : '#9aa7b0'); bv.addColorStop(1, lig ? '#16bcc4' : '#6c7a84'); g.fillStyle = bv; g.fill(); }
      });
      var at = O.somMusica && O.somMusica.atual(), nome = at ? at.titulo : 'Trilha';
      g.font = fonte(26); var s = 'PRÓXIMA FAIXA ›  ' + nome; while (s.length > 20 && g.measureText(s).width > 450) s = s.slice(0, -2) + '…';
      pilula(BOTOES[8], s, { px: 26, borda: '#06606a', fundo: '#cdf8f6' });
      tx.needsUpdate = true;
    }
    function colocar(){
      camera.getWorldPosition(origem); camera.getWorldDirection(fwd); fwd.y = 0; if (fwd.lengthSq() < 1e-4) fwd.set(0, 0, -1); fwd.normalize();
      var dir = tmp.set(-fwd.z, 0, fwd.x);   // direita da vista
      painel.position.copy(origem).addScaledVector(fwd, DIST).addScaledVector(dir, -0.12); painel.position.y -= 0.24;
      painel.rotation.set(0, Math.atan2(-fwd.x, -fwd.z), 0); painel.rotateX(-0.28);
      painel.updateMatrixWorld(true);
    }
    function abrir(){
      sujo = true; desenhar(); colocar(); painel.visible = true;
      if (!tirarB && O.xr.sessao) tirarB = O.xr.sessao.aoBCurto(function(){ if (!painel.visible) return false; fechar(); return true; });
      if (O.som.ui) O.som.ui('abrir');
    }
    function fechar(){
      if (!painel.visible) return;
      painel.visible = false; foco = null; lasers.left.m.visible = lasers.right.m.visible = false;
      if (tirarB) { tirarB(); tirarB = null; }
      if (O.som.ui) O.som.ui('fechar');
    }
    function acao(id){
      var p = O.som.prefs();
      if (id === 'fechar') return fechar();
      if (id === 'ligar') { O.som.alternar(); if (O.som.ligado()) O.som.ui('ajuste'); }
      else if (id === 'proxima') { if (O.somMusica) O.somMusica.pular(); O.som.ui('navegar'); }
      else { var k = id.slice(0, -1), d = id.slice(-1) === '+' ? 10 : -10; O.som.definir(k, Math.max(0, Math.min(100, Math.round(p[k] * 100) + d)) / 100); O.som.ui('ajuste'); }   // ±10 pontos, em inteiros (sem erro de vírgula)
      sujo = true;
    }
    function testar(lado){
      var L = lasers[lado], pt = maos && maos.ponta(lado);
      L.alvo = null;
      if (!pt || !pt.ok) { L.m.visible = false; return null; }
      ray.set(pt.pos, pt.dir); ray.far = 3;
      var h = ray.intersectObject(painel, false)[0];
      if (!h || !h.uv) { L.m.visible = false; return null; }
      var px = h.uv.x * CW, py = (1 - h.uv.y) * CH;
      for (var i = 0; i < BOTOES.length; i++) { var b = BOTOES[i]; if (px >= b.x - 6 && px <= b.x + b.w + 6 && py >= b.y - 6 && py <= b.y + b.h + 6) { L.alvo = b.id; break; } }
      L.m.visible = true; L.m.position.copy(pt.pos); L.m.lookAt(tmp.copy(pt.pos).add(pt.dir)); L.m.scale.set(1, 1, h.distance);
      L.m.material.color.setHex(L.alvo ? 0x71c935 : 0x5fe0ff);
      return h;
    }
    function aberta(){ return painel.visible; }
    var visto = 0;
    var api = {
      passo: function(dt){
        if (!dicaMostrada && ctx.aviso) { visto += dt; if (visto > 4) { dicaMostrada = true; ctx.aviso.mostrar('GRIP ESQUERDO · SOM', 3); } }
        if (botoes.botao('left', 'grip').apertou) { if (painel.visible) fechar(); else abrir(); }
        if (!painel.visible) return;
        camera.getWorldPosition(origem);
        if (origem.distanceTo(painel.position) > 2.5) { fechar(); return; }   // afastou-se: fecha
        var hl = testar('left'), hr = testar('right'), f = lasers.right.alvo || lasers.left.alvo || null;
        if (f !== foco) { if (f) botoes.vibrar(lasers.right.alvo ? 'right' : 'left', 0.25, 18); foco = f; sujo = true; }
        ['left', 'right'].forEach(function(l){
          var b = botoes.botao(l, 'gatilho');
          if ((l === 'left' ? hl : hr) && b.apertou) {   // gatilho sobre o painel: é dele
            botoes.consumir(l, 'gatilho');
            if (lasers[l].alvo) { botoes.vibrar(l, 0.6, 45); acao(lasers[l].alvo); }
          }
        });
        if (sujo) desenhar();
      },
      aberto: aberta, abrir: abrir, fechar: fechar,
      redesenhar: function(){ sujo = true; },
      estado: function(){ return { aberto: painel.visible, foco: foco, laser: { esquerda: lasers.left.alvo, direita: lasers.right.alvo } }; },
      /* centro de um botão no mundo (testes: apontar o controle emulado) */
      centroBotao: function(id){
        var b = BOTOES.filter(function(x){ return x.id === id; })[0]; if (!b || !painel.visible) return null;
        var v = new THREE.Vector3(((b.x + b.w / 2) / CW - 0.5) * PW, (0.5 - (b.y + b.h / 2) / CH) * PH, 0).applyMatrix4(painel.matrixWorld);
        return { x: v.x, y: v.y, z: v.z };
      },
      dispose: function(){
        vivo = false;
        if (tirarB) { tirarB(); tirarB = null; }
        ctx.cena.remove(painel); ctx.cena.remove(lasers.left.m); ctx.cena.remove(lasers.right.m);
        descartar.forEach(function(o){ o.dispose(); });
      }
    };
    var vivo = true;
    O.som.aoMudar(function(){ if (vivo) sujo = true; });
    return api;
  };
})(window.Orvalho);
