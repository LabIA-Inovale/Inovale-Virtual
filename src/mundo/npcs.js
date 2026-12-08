/* NPCs reutilizáveis: usam exatamente o mesmo kit do avatar, em escala humana do jogo.
   A planta fornece identidade visual, posição, pose e texto; este módulo só cuida da representação.
   Complementos (sem tocar no kit): "extras" são peças presas à cabeça, ao tronco ou aos braços do boneco (cabelo, boné,
   barba, óculos, blazer, mochila, câmera, tatuagens), no mesmo material gelatina e com o mesmo contorno do kit;
   "pose" mexe nos braços depois da animação do kit (com mira: a mão vai até um ponto do mundo, como o teclado);
   "rota" faz a pessoa andar entre pontos, com paradas (posição calculada do tempo: o mesmo instante dá o mesmo quadro).

   Sentar (revisão de 07/12/2026): o tronco do kit tem ~0,60 m de profundidade. Para não atravessar o encosto nem a mesa,
   o NPC senta 8,5 cm à frente do centro da cadeira, com o assento a 0,42 m, e trabalha levemente inclinado para a frente
   (o kit recosta para trás, o que enfiava as costas no encosto). As cadeiras ocupadas ficam a ≥ 0,37 m da borda da mesa. */
(function(O){
  var ESCALA = 1.30 / 2.15, PI = Math.PI, G = O.gelatina, V3 = function(x, y, z){ return new THREE.Vector3(x, y, z); };
  /* braço do kit (mesmo perfil de boneco.js): a mão é a ponta, ~0,74 abaixo do ombro */
  var ARM_PTS = [[0,-0.86],[0.11,-0.845],[0.175,-0.8],[0.2,-0.72],[0.198,-0.56],[0.182,-0.4],[0.162,-0.24],[0.14,-0.12],[0.11,-0.045],[0.065,-0.01],[0,0]];
  var MAO = 0.74;

  function etiqueta(nome){
    var c = document.createElement('canvas'); c.width = 512; c.height = 128;
    var x = c.getContext('2d');
    x.fillStyle = 'rgba(25,35,48,.82)'; x.beginPath(); x.roundRect(18, 18, 476, 92, 42); x.fill();
    x.strokeStyle = 'rgba(255,255,255,.9)'; x.lineWidth = 5; x.stroke();
    var tam = 54; x.font = '800 ' + tam + 'px Figtree, Arial';
    while (tam > 30 && x.measureText(nome).width > 430) { tam -= 2; x.font = '800 ' + tam + 'px Figtree, Arial'; }   // nomes longos cabem no balão
    x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#fff'; x.fillText(nome, 256, 65);
    var tx = new THREE.CanvasTexture(c); tx.encoding = THREE.sRGBEncoding;
    var mt = new THREE.SpriteMaterial({ map: tx, transparent: true, depthWrite: false });
    /* coordenadas locais do kit (2,15 u de altura); acima da cabeça, sem atravessar os olhos. */
    var sp = new THREE.Sprite(mt); sp.scale.set(1.5, 0.375, 1); sp.position.y = 2.62;
    return { sprite: sp, textura: tx, material: mt };
  }

  /* ---------- materiais no estilo do kit ---------- */
  function lin(h){ return new THREE.Color(h).convertSRGBToLinear(); }
  /* paleta gelatina a partir de uma cor (ou de um trio [base, borda, luz]) */
  function pal(c){
    if (Array.isArray(c)) return G.paleta(c);
    var P = O.paleta.PRESETS[c] || O.paleta.FIXED[c]; if (P) return G.paleta(P);
    var base = lin(c), rim = base.clone().multiplyScalar(0.42), glow = base.clone().lerp(new THREE.Color(1, 1, 1), 0.45);
    return { base: base, rim: rim, glow: glow, eye: rim.clone().multiplyScalar(0.55), line: rim.clone().multiplyScalar(0.3) };
  }
  /* peça gelatina com contorno, como os acessórios do kit */
  function peca(geo, cor, esp, faixa){
    geo.computeBoundingBox(); var bb = geo.boundingBox;
    var m = G.jelly({ top: faixa ? faixa[0] : bb.max.y - (bb.max.y - bb.min.y) * 0.35, bot: faixa ? faixa[1] : bb.min.y });
    var mesh = new THREE.Mesh(geo, m), om = esp === 0 ? null : G.outline(mesh, esp == null ? 0.02 : esp);
    G.pintar(m, pal(cor), om); return mesh;
  }
  function mat(cor, o){ o = o || {}; return new THREE.MeshStandardMaterial(Object.assign({ color: lin(cor), roughness: 0.45, metalness: 0.05 }, o)); }
  function perfil(b){ return O.paleta.BODIES[b.cfg().body] || O.paleta.BODIES.jujuba; }
  function tronco(b){ return b.fig.children[0]; }   // primeiro filho do fig no kit: o tronco (a respiração mexe na escala dele)
  function raioEm(B, y){ var p = B.pts; for (var i = 1; i < p.length; i++) if (p[i][1] >= y) { var a = p[i - 1], c = p[i], k = (y - a[1]) / ((c[1] - a[1]) || 1); return a[0] + (c[0] - a[0]) * k; } return 0; }
  function suave(a, b, x){ var k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k); }
  function grade(NU, NV, f){ // malha (NU+1)×(NV+1) com f(u, v) → [x, y, z]; índices voltados para fora conferidos depois
    var pos = [], idx = [];
    for (var j = 0; j <= NV; j++) for (var i = 0; i <= NU; i++) { var p = f(i / NU, j / NV); pos.push(p[0], p[1], p[2]); }
    for (j = 0; j < NV; j++) for (i = 0; i < NU; i++) { var a = j * (NU + 1) + i, b = a + 1, c = a + NU + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
    var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    return g;
  }
  /* garante normais para fora (em relação a um centro) */
  function paraFora(g, cx, cy, cz){
    var p = g.attributes.position, n = g.attributes.normal, s = 0;
    for (var i = 0; i < p.count; i += 7) s += (p.getX(i) - cx) * n.getX(i) + (p.getY(i) - cy) * n.getY(i) + (p.getZ(i) - cz) * n.getZ(i);
    if (s < 0) { var ix = g.index.array; for (var k = 0; k < ix.length; k += 3) { var t = ix[k + 1]; ix[k + 1] = ix[k + 2]; ix[k + 2] = t; } g.index.needsUpdate = true; g.computeVertexNormals(); }
    return g;
  }
  /* emenda: vértices repetidos na costura (u = 0 e u = 1) ficam com a mesma normal */
  function costurar(g, NU, NV){
    var n = g.attributes.normal;
    for (var j = 0; j <= NV; j++) { var a = j * (NU + 1), b = a + NU, v = V3(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize(); n.setXYZ(a, v.x, v.y, v.z); n.setXYZ(b, v.x, v.y, v.z); }
    n.needsUpdate = true; return g;
  }

  /* ---------- cabelo: casca sobre a cabeça (esfera 0,5), com linha do cabelo alta na testa, mais baixa nos lados e na nuca,
     espessura que morre na borda (sem degrau de "touca"), volume discreto no alto e sulcos de pente correndo para trás ---------- */
  function cabeloGeo(o){
    var NU = 128, NV = 48, R = 0.5;
    var vol = o.volume != null ? o.volume : 0.05, frenteVol = o.frenteVol != null ? o.frenteVol : 0.05, top = o.topete ? (o.topete === true ? 1 : o.topete) : 0;
    /* ângulo polar da linha do cabelo (0 = topo) por azimute (0 = testa, π = nuca): entradas nas têmporas, costeletas curtas
       ao lado dos olhos e nuca mais baixa. A testa e os olhos ficam livres. */
    var L = o.linha || [[0, 0.98], [0.2, 0.99], [0.42, 1.1], [0.62, 1.16], [0.86, 1.36], [1.15, 1.66], [1.4, 1.74], [1.9, 1.86], [2.5, 2.0], [PI, 2.06]];
    function linha(th){ var a = Math.abs(th); for (var i = 1; i < L.length; i++) if (a <= L[i][0]) { var k = suave(L[i - 1][0], L[i][0], a); return L[i - 1][1] + (L[i][1] - L[i - 1][1]) * k; } return L[L.length - 1][1]; }
    var cores = [], cBase = lin(o.cor || '#141419'), cBri = lin(o.brilho || '#3c3c4a'), cGris = lin(o.grisalho || '#a2a5ac'), kg = o.grisalhoK || 0;
    var g = grade(NU, NV, function(u, v){
      var th = -PI + 2 * PI * u, ph = linha(th) * v;
      var d = V3(Math.sin(ph) * Math.sin(th), Math.cos(ph), Math.sin(ph) * Math.cos(th));
      var frente = Math.max(0, Math.cos(th)), f2 = frente * frente;
      /* a borda da frente é firme (cabelo penteado para cima e para trás); nos lados e na nuca, afina até a pele */
      var borda = 1 - Math.pow(v, 3 + 12 * f2);
      var e = 0.012 + vol * (1 - suave(0.5, 1.45, ph));                                   // massa no alto, lados rentes
      e += frenteVol * f2 * Math.exp(-Math.pow((ph - 0.78) / 0.34, 2));                     // volume que sobe da testa e assenta para trás
      if (top) e += 0.085 * top * Math.pow(frente, 4) * Math.exp(-Math.pow((ph - 0.86) / 0.24, 2));   // topete
      e *= borda; e += 0.004;
      var al = Math.atan2(d.x, d.y + 0.5);   // fios correndo da testa para a nuca
      var fio = Math.sin(al * 34), fio2 = Math.sin(al * 13 + 1.3);
      e += 0.0025 * fio * borda;
      var c = cBase.clone().lerp(cBri, Math.max(0, 0.55 * fio + 0.35 * fio2) * (0.4 + 0.6 * Math.cos(ph * 0.6)));
      if (kg) c.lerp(cGris, kg * suave(0.45, 0.95, Math.abs(Math.sin(th))) * suave(1.0, 1.55, ph) * (0.7 + 0.3 * fio));   // fios brancos só nas têmporas
      cores.push(c.r, c.g, c.b);
      return [d.x * (R + e), d.y * (R + e), d.z * (R + e)];
    });
    g.setAttribute('color', new THREE.Float32BufferAttribute(cores, 3));
    paraFora(g, 0, 0, 0); costurar(g, NU, NV);
    var n = g.attributes.normal; for (var i = 0; i <= NU; i++) n.setXYZ(i, 0, 1, 0);   // polo
    return g;
  }

  var EXTRAS = {
    cabelo: function(b, o){
      var g = cabeloGeo(o), m = G.jelly({ top: 0.6, bot: 0.3 }); m.vertexColors = true;
      var mesh = new THREE.Mesh(g, m), om = G.outline(mesh, 0.014);
      var C = pal(['#ffffff', '#000000', '#1c1c24']); G.pintar(m, C, om); om.color.copy(lin('#040406'));
      /* brilho de cabelo penteado, sem o reflexo de vidro do kit (que deixava o preto cinza) */
      m.clearcoat = 0.55; m.clearcoatRoughness = 0.3; m.roughness = 0.55; m.envMapIntensity = 0.35;
      b.head.add(mesh); return mesh;
    },
    /* boné para a FRENTE: copa, faixa, botão e aba curva sobre a testa, levemente inclinada para baixo (sem cobrir os olhos) */
    'bone-frente': function(b, o){
      var g = new THREE.Group(), cor = o.cor || 'azul';
      var dp = [[0, 0], [0.55, 0], [0.56, 0.02]];
      for (var i = 1; i <= 10; i++) { var a = i / 10 * PI / 2; dp.push([0.56 * Math.cos(a), 0.02 + 0.5 * Math.sin(a)]); }
      dp[dp.length - 1][0] = 0;
      var dome = peca(new THREE.LatheGeometry(dp.map(function(q){ return new THREE.Vector2(q[0], q[1]); }), 48), cor); dome.position.y = 0.15; g.add(dome);
      var band = peca(G.lathe([[0.53, -0.03], [0.572, -0.026], [0.58, 0], [0.572, 0.026], [0.53, 0.03]], 48), cor, 0.012); band.position.y = 0.17; g.add(band);
      for (i = 0; i < 6; i++) { var cs = peca(new THREE.TorusGeometry(0.535, 0.007, 4, 24, PI / 2), cor, 0); cs.rotation.set(0, i * PI / 3, PI / 2); cs.position.y = 0.17; g.add(cs); }   // costuras da copa
      var sh = new THREE.Shape(); sh.moveTo(-0.42, 0); sh.absellipse(0, 0, 0.42, 0.5, PI, 0, true);
      var aba = peca(new THREE.ExtrudeGeometry(sh, { depth: 0.022, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.01, bevelSegments: 2, curveSegments: 24 }), cor, 0.014);
      aba.rotation.x = PI / 2;   // a meia-elipse aponta para +z (a frente do rosto)
      var vg = new THREE.Group(); vg.add(aba); vg.position.set(0, 0.2, 0.4); vg.rotation.x = 0.1; g.add(vg);
      var btn = peca(new THREE.SphereGeometry(0.045, 16, 12), cor, 0.01); btn.position.y = 0.65; g.add(btn);
      b.head.add(g); return g;
    },
    /* barba cheia, contornando o queixo (abaixo dos olhos), com bigode */
    barba: function(b, o){
      var cor = [o.cor || '#f4f4f0', '#a9aeb8', '#ffffff'], g = new THREE.Group();
      /* volume que cresce do rosto (borda afinando até a pele): costeletas, bochechas e queixo cheio, abaixo dos olhos */
      var NU = 60, NV = 22, geo = grade(NU, NV, function(u, v){
        var th = (u - 0.5) * 3.0, f = Math.cos(th * 0.5);
        var ph0 = 1.92 + 0.12 * (1 - f) - 0.22 * Math.pow(Math.abs(th) / 1.5, 3), ph1 = 2.62 + 0.18 * f;
        var ph = ph0 + (ph1 - ph0) * v, borda = Math.pow(Math.sin(PI * u), 0.6) * Math.pow(Math.sin(PI * Math.min(1, v * 0.85 + 0.08)), 0.5);
        var e = 0.012 + (0.05 + 0.05 * f * f * Math.exp(-Math.pow((ph - 2.45) / 0.25, 2))) * borda;
        var r = 0.5 + e; return [r * Math.sin(ph) * Math.sin(th), r * Math.cos(ph), r * Math.sin(ph) * Math.cos(th)];
      });
      paraFora(geo, 0, 0, 0); g.add(peca(geo, cor, 0.012));
      var bi = peca(new THREE.TorusGeometry(0.12, 0.042, 10, 24, PI), cor, 0.01); bi.position.set(0, -0.19, 0.475); bi.rotation.z = PI; bi.scale.set(1.35, 0.6, 0.85); g.add(bi);   // bigode
      b.head.add(g); return g;
    },
    /* óculos de grau: armação retangular de cantos arredondados, lentes claras, ponte e hastes que contornam a cabeça */
    'oculos-grau': function(b, o){ return oculos(b, { cor: o.cor || '#22262f', w: 0.31, h: 0.25, r: 0.075, lente: 'clara' }); },
    /* óculos escuros quadrados/retangulares (não redondos) */
    'oculos-escuros': function(b, o){ return oculos(b, { cor: o.cor || '#15171c', w: 0.33, h: 0.21, r: 0.035, lente: 'escura' }); },
    blazer: function(b, o){ return blazer(b, o); },
    mochila: function(b, o){ return mochila(b, o); },
    camera: function(b, o){ return camera(b, o); },
    tatuagens: function(b, o){ return tatuagens(b, o.desenho || 'mangas', o.cor || '#1b2232', o.destaque || '#2a8c8c'); },
    tatuagem: function(b, o){ return tatuagens(b, 'coracao', o.cor || '#7f4ca5'); }
  };

  /* ---------- óculos ---------- */
  function retArred(w, h, r){ var s = new THREE.Shape(), x = -w / 2, y = -h / 2; s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h); s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s; }
  function oculos(b, o){
    var g = new THREE.Group(), cor = [o.cor, '#05060a', '#5d6474'], cx = 0.168, cy = -0.025, ry = 0.3;
    var aro = retArred(o.w, o.h, o.r), furo = retArred(o.w - 0.056, o.h - 0.056, Math.max(0.01, o.r - 0.028)); aro.holes.push(furo);
    var lenteM = o.lente === 'escura'
      ? new THREE.MeshPhysicalMaterial({ color: lin('#1b2433'), roughness: 0.08, metalness: 0.2, clearcoat: 1, transparent: true, opacity: 0.9 })
      : new THREE.MeshPhysicalMaterial({ color: lin('#e4f6ff'), roughness: 0.05, transparent: true, opacity: 0.16, depthWrite: false });
    [-1, 1].forEach(function(s){
      var L = new THREE.Group(); L.position.set(s * cx, cy, 0.522); L.rotation.y = s * ry; g.add(L);
      var fr = peca(new THREE.ExtrudeGeometry(aro, { depth: 0.022, bevelEnabled: false, curveSegments: 10 }), cor, 0.008); fr.position.z = -0.011; L.add(fr);
      var le = new THREE.Mesh(new THREE.ShapeGeometry(furo, 10), lenteM); le.renderOrder = 3; L.add(le);
      /* haste: da ponta de fora do aro, contornando a cabeça até atrás da orelha */
      var ex = s * (cx + Math.cos(ry) * o.w / 2), ez = 0.522 - Math.sin(ry) * o.w / 2;
      var cur = new THREE.CatmullRomCurve3([V3(ex, cy + 0.06, ez), V3(s * 0.43, cy + 0.06, 0.33), V3(s * 0.512, cy + 0.045, 0.14), V3(s * 0.512, cy + 0.02, 0.0)]);
      g.add(peca(new THREE.TubeGeometry(cur, 16, 0.014, 6, false), cor, 0.006));
    });
    var ix = cx - Math.cos(ry) * (o.w / 2 - 0.012), iz = 0.522 + Math.sin(ry) * (o.w / 2 - 0.012);   // ponta de dentro de cada aro
    var ponte = new THREE.CatmullRomCurve3([V3(-ix, cy + 0.04, iz), V3(0, cy + 0.065, iz + 0.012), V3(ix, cy + 0.04, iz)]);
    g.add(peca(new THREE.TubeGeometry(ponte, 8, 0.016, 6, false), cor, 0.006));
    b.head.add(g); return g;
  }

  /* ---------- blazer: casca sobre o tronco, decote em V que fecha no botão, lapelas dobradas, gola atrás, barra abrindo
     abaixo do botão e mangas sobre os braços (a mão fica de fora). A cor do boneco aparece no V: é a camisa. ---------- */
  function blazer(b, o){
    var B = perfil(b), cor = o.cor || '#232a3d', corL = o.lapela || null, T = tronco(b);
    var rmax = B.pts.reduce(function(m, q){ return Math.max(m, q[0]); }, 0), alt = B.pts[B.pts.length - 1][1];
    var yTop = 0; B.pts.forEach(function(q){ if (q[0] >= rmax * 0.58) yTop = Math.max(yTop, q[1]); });
    var yHem = alt * 0.2, yBot = alt * 0.5;   // barra e botão
    function abre(y){ return y >= yBot ? 0.03 + 0.6 * Math.pow(suave(yBot, yTop, y), 0.85) : 0.03 + 0.2 * suave(yBot, yHem, y); }
    function rr(y){ return raioEm(B, y) * 1.05 + 0.022; }
    var NU = 72, NV = 30, g = new THREE.Group();
    var casca = grade(NU, NV, function(u, v){ var y = yHem + (yTop - yHem) * v, a = abre(y), ph = a + (2 * PI - 2 * a) * u, r = rr(y); return [r * Math.sin(ph), y, r * Math.cos(ph)]; });
    paraFora(casca, 0, (yHem + yTop) / 2, 0);
    var m = peca(casca, cor, 0.02, [yTop, yHem]); m.material.side = THREE.DoubleSide; g.add(m);
    /* lapelas: faixa dobrada para fora ao longo do V, larga no peito, estreitando até a gola, com o entalhe perto do topo */
    var corLap = corL || cor;
    [-1, 1].forEach(function(s){
      var lap = grade(2, 24, function(u, v){
        var y = yBot + (yTop - 0.02 - yBot) * v, a = abre(y), larg = 0.05 + 0.3 * Math.sin(PI * Math.min(1, v * 1.12)) * (v > 0.8 ? 0.55 + 0.45 * suave(0.92, 0.8, v) : 1);
        var ph = a + larg * u, r = rr(y) + 0.028 - 0.016 * u; return [s * r * Math.sin(ph), y, r * Math.cos(ph)];
      });
      paraFora(lap, 0, (yBot + yTop) / 2, 0);
      var lm = peca(lap, corLap, 0.012, [yTop, yBot]); lm.material.side = THREE.DoubleSide; g.add(lm);
    });
    /* gola: faixa em pé atrás do pescoço, ligando as lapelas */
    var aT = abre(yTop), gola = grade(40, 3, function(u, v){ var ph = aT + 0.15 + (2 * PI - 2 * aT - 0.3) * u, r = rr(yTop) * (0.98 - 0.12 * v); return [r * Math.sin(ph), yTop - 0.02 + 0.08 * v, r * Math.cos(ph)]; });
    paraFora(gola, 0, yTop, 0); var gm = peca(gola, corLap, 0.012, [yTop + 0.06, yTop - 0.02]); gm.material.side = THREE.DoubleSide; g.add(gm);
    /* botão */
    var bt = peca(new THREE.SphereGeometry(0.03, 12, 8), '#15171d', 0.006); bt.position.set(0, yBot - 0.01, rr(yBot) + 0.012); g.add(bt);
    T.add(g);   // filho do tronco: respira junto e herda a escala z do kit
    /* mangas: perfil do braço do kit, 12% maior, do ombro até o punho */
    var mangas = [];
    [b.armL, b.armR].forEach(function(arm){
      var pts = ARM_PTS.filter(function(q){ return q[1] >= -0.6; }).map(function(q){ return [q[0] * 1.12 + 0.012, q[1]]; });
      pts.unshift([0.17, -0.6]); pts.unshift([0.15, -0.61]);
      var mg = peca(G.lathe(pts, 36), cor, 0.018, [0, -0.6]); mg.scale.z = 0.88; mg.material.side = THREE.DoubleSide; arm.add(mg);
      var punho = peca(new THREE.TorusGeometry(0.205, 0.022, 8, 28), corLap, 0.008); punho.rotation.x = PI / 2; punho.position.y = -0.6; punho.scale.y = 0.88; arm.add(punho);
      mangas.push(mg);
    });
    return g;
  }

  /* ---------- mochila: corpo arredondado encostado nas costas (sem atravessar o tronco) e alças que contornam o ombro.
     Filha do tronco (como o blazer): respira junto e herda a escala z do kit, então nada entra no corpo quando ele infla.
     O corpo fica atrás do perfil real ao longo de toda a altura (o tronco é mais largo embaixo) e inclina para acompanhar
     as costas; alças com folga de 2 cm na frente e atrás. ---------- */
  function mochila(b, o){
    var B = perfil(b), T = tronco(b), g = new THREE.Group(), cor = o.cor || '#2f3a46', det = o.detalhe || '#46596b';
    var yc = o.altura || 0.6, R = 0.19, MEIA = 0.17 + R, LX = 1.32, LZ = 0.6, FOLGA = 0.025, prof = R * LZ;
    /* reta que acompanha as costas entre a base e o topo do corpo: z(y) = -(a + k (y - yc)) */
    var y0 = yc - MEIA, y1 = yc + MEIA, k = (raioEm(B, y1) - raioEm(B, y0)) / (y1 - y0), a = 0;
    for (var i = 0; i <= 16; i++) { var y = y0 + (y1 - y0) * i / 16, rr = raioEm(B, y), xr = R * LX * 0.55; a = Math.max(a, Math.sqrt(Math.max(0, rr * rr - xr * xr)) - k * (y - yc)); }
    a += prof + FOLGA;
    var pack = new THREE.Group(); pack.position.set(0, yc, -a); pack.rotation.x = Math.atan(-k); g.add(pack);
    var corpo = peca(new THREE.CapsuleGeometry(R, 0.34, 6, 16), cor, 0.02); corpo.scale.set(LX, 1, LZ); pack.add(corpo);
    var bolso = peca(new THREE.CapsuleGeometry(0.1, 0.14, 4, 12), det, 0.012); bolso.scale.set(1.75, 1, 0.5); bolso.position.set(0, -0.13, -(prof + 0.02)); pack.add(bolso);
    var topo = peca(new THREE.TorusGeometry(0.055, 0.015, 6, 16, PI), det, 0.008); topo.position.set(0, MEIA - 0.005, 0); pack.add(topo);
    /* alças: saem do topo do corpo, passam sobre o ombro e descem pelo peito */
    var topoZ = -(a - prof * 0.4) + Math.sin(Math.atan(-k)) * MEIA, topoY = yc + MEIA * 0.92;
    [-1, 1].forEach(function(s){
      var x = 0.2, pts = [V3(s * x, topoY - 0.06, topoZ)];
      function sup(y, lado, f){ var r = raioEm(B, y); return lado * (Math.sqrt(Math.max(0.0025, r * r - x * x)) + f); }
      [0.95, 1.0].forEach(function(y){ pts.push(V3(s * x, y, sup(y, -1, 0.04))); });
      var yT = 0; B.pts.forEach(function(q){ if (q[0] >= x + 0.04) yT = Math.max(yT, q[1]); });
      pts.push(V3(s * x, yT + 0.045, 0));
      [[1.0, 1], [0.92, 1], [0.78, 1], [0.62, 1], [0.5, 1]].forEach(function(q){ pts.push(V3(s * x * (q[0] < 0.7 ? 1.06 : 1), q[0], sup(q[0], 1, 0.045))); });
      g.add(peca(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.024, 6, false), cor, 0.01));
    });
    T.add(g); return g;
  }

  /* ---------- câmera fotográfica independente: segurada pelas duas mãos (mira nos braços), na altura do queixo,
     com o rosto livre. Ciclo: segura → ergue → enquadra → dispara (flash só no disparo) → abaixa um pouco ---------- */
  function camera(b, o){
    var g = new THREE.Group(), preto = '#1a1c22';
    var corpo = peca(new THREE.BoxGeometry(0.4, 0.24, 0.16), preto, 0.012); g.add(corpo);
    var grip = peca(new THREE.BoxGeometry(0.1, 0.24, 0.22), preto, 0.01); grip.position.set(0.17, 0, 0.02); g.add(grip);
    var topo = peca(new THREE.BoxGeometry(0.16, 0.08, 0.12), preto, 0.01); topo.position.set(-0.02, 0.15, -0.01); g.add(topo);
    var lente = peca(new THREE.CylinderGeometry(0.1, 0.11, 0.2, 24), ['#2b2f38', '#0b0c10', '#7b8494'], 0.01); lente.rotation.x = PI / 2; lente.position.z = 0.17; g.add(lente);
    var anel = peca(new THREE.TorusGeometry(0.1, 0.012, 6, 24), ['#c9ccd2', '#5d6068', '#ffffff'], 0); anel.position.z = 0.24; g.add(anel);
    var vidro = new THREE.Mesh(new THREE.CircleGeometry(0.075, 24), mat('#4aa8ff', { metalness: 0.6, roughness: 0.1 })); vidro.position.z = 0.271; g.add(vidro);
    var sapata = peca(new THREE.BoxGeometry(0.11, 0.05, 0.08), ['#d9dde3', '#7a7f88', '#ffffff'], 0.008); sapata.position.set(-0.02, 0.215, 0); g.add(sapata);
    var luzM = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
    var luz = new THREE.Mesh(new THREE.SphereGeometry(0.06, 16, 12), luzM); luz.position.set(-0.02, 0.25, 0.06); g.add(luz);
    b.fig.add(g);
    var P0 = V3(0.04, 0.8, 0.56), P1 = V3(0.04, 1.42, 0.68), P2 = V3(0.04, 1.1, 0.6), P = V3(), CIC = o.ciclo || 6.5, tmp = V3();
    function lerp3(a, c, k){ return P.copy(a).lerp(c, k); }
    g.userData.pose = function(b2, t){
      var f = (t + (o.fase || 0)) % CIC, pitch = 0, flash = 0;
      if (f < 1.3) lerp3(P2, P0, suave(0, 1.0, f));                                   // segura, na altura do peito
      else if (f < 2.3) lerp3(P0, P1, suave(1.3, 2.3, f));                            // ergue até o rosto
      else if (f < 3.5) { lerp3(P1, P1, 0); P.x += 0.008 * Math.sin(f * 7); P.y += 0.006 * Math.sin(f * 5); pitch = 0.02 * Math.sin(f * 3); }   // enquadra
      else if (f < 3.75) { lerp3(P1, P1, 0); var k = (f - 3.5) / 0.25; flash = k < 0.6 ? 1 - k / 0.6 : 0; P.z -= 0.02 * Math.sin(PI * k); }        // dispara
      else if (f < 4.7) lerp3(P1, P2, suave(3.75, 4.7, f));                           // abaixa um pouco (confere a foto)
      else lerp3(P2, P2, 0);
      g.position.copy(P); g.rotation.set(-0.09 + pitch, 0, 0);
      luzM.opacity = flash * 0.9; luz.scale.setScalar(0.6 + 1.1 * flash);
      /* mãos: direita no grip, esquerda por baixo da lente */
      maoLocal(b2, b2.armR, tmp.set(P.x + 0.19, P.y - 0.02, P.z + 0.02), 1.35);
      maoLocal(b2, b2.armL, tmp.set(P.x - 0.03, P.y - 0.15, P.z + 0.16), 1.35);
    };
    return g;
  }

  /* ---------- tatuagens: decalque que acompanha a curvatura do braço (cópia do perfil do braço com textura) ---------- */
  function tatuagens(b, desenho, tinta, destaque){
    var W = 512, H = 512;
    function textura(lado){
      var c = document.createElement('canvas'); c.width = W; c.height = H; var x = c.getContext('2d');
      x.lineCap = 'round'; x.lineJoin = 'round';
      /* u: 0 = frente (+z), 0,25 = +x, 0,75 = −x · v: 0 = mão, 1 = ombro (no canvas, y = (1 − v)·H) */
      var uc = lado > 0 ? 0.16 : 0.84;
      function px(u){ return ((u % 1) + 1) % 1 * W; }
      function y(v){ return (1 - v) * H; }
      if (desenho === 'coracao') {
        x.fillStyle = tinta; var cx = px(uc), cy = y(0.72); x.beginPath(); x.moveTo(cx, cy + 22); x.bezierCurveTo(cx - 40, cy - 6, cx - 22, cy - 34, cx, cy - 14); x.bezierCurveTo(cx + 22, cy - 34, cx + 40, cy - 6, cx, cy + 22); x.fill();
      } else {
        /* faixas geométricas no alto do braço e no punho, ramo com folhas no antebraço, estrela e losangos */
        x.strokeStyle = tinta; x.fillStyle = tinta;
        [[0.86, 13], [0.81, 6], [0.3, 9]].forEach(function(f){ x.lineWidth = f[1]; x.beginPath(); x.moveTo(0, y(f[0])); x.lineTo(W, y(f[0])); x.stroke(); });
        for (var i = 0; i < 16; i++) { var xx = i * W / 16; x.beginPath(); x.moveTo(xx, y(0.81)); x.lineTo(xx + W / 32, y(0.765)); x.lineTo(xx + W / 16, y(0.81)); x.fill(); }
        var u0 = px(uc), lw = 10; x.lineWidth = lw;
        x.beginPath(); x.moveTo(u0 - 30, y(0.36)); x.bezierCurveTo(u0 + 60, y(0.48), u0 - 60, y(0.6), u0 + 10, y(0.73)); x.stroke();
        [[0.42, 1], [0.5, -1], [0.58, 1], [0.66, -1]].forEach(function(f){
          var fy = y(f[0]), fx = u0 + 18 * Math.sin(f[0] * 20);
          x.save(); x.translate(fx, fy); x.rotate(f[1] * 0.7); x.fillStyle = destaque; x.beginPath(); x.ellipse(f[1] * 30, 0, 30, 13, 0, 0, PI * 2); x.fill();
          x.lineWidth = 6; x.strokeStyle = tinta; x.stroke(); x.restore();
        });
        var sx = px(uc + (lado > 0 ? 0.2 : -0.2)), sy = y(0.62); x.beginPath();
        for (var k = 0; k < 10; k++) { var a = k * PI / 5 - PI / 2, r = k % 2 ? 14 : 34; x.lineTo(sx + Math.cos(a) * r, sy + Math.sin(a) * r); } x.closePath(); x.fillStyle = tinta; x.fill();
        [0.4, 0.5].forEach(function(v){ var dx = px(uc - (lado > 0 ? 0.18 : -0.18)), dy = y(v); x.beginPath(); x.moveTo(dx, dy - 18); x.lineTo(dx + 12, dy); x.lineTo(dx, dy + 18); x.lineTo(dx - 12, dy); x.closePath(); x.lineWidth = 6; x.stroke(); });
      }
      var tx = new THREE.CanvasTexture(c); tx.encoding = THREE.sRGBEncoding; tx.anisotropy = 4; return tx;
    }
    var out = [];
    [[b.armL, -1], [b.armR, 1]].forEach(function(par){
      if (desenho === 'coracao' && par[1] < 0) return;
      var geo = G.lathe(ARM_PTS.map(function(q){ return [q[0] * 1.012 + 0.002, q[1]]; }), 48);
      var m = new THREE.MeshStandardMaterial({ map: textura(par[1]), transparent: true, roughness: 0.4, metalness: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
      var mesh = new THREE.Mesh(geo, m); mesh.scale.z = 0.88; mesh.renderOrder = 2; par[0].add(mesh); out.push(mesh);
    });
    return out[0];
  }

  /* ---------- mira: aponta um braço para um ponto e estica (gelatina) até "max" ---------- */
  var tA = V3(), tB = V3();
  function maoLocal(b, arm, alvo, max){   // alvo nas coordenadas do fig
    tA.copy(alvo).sub(arm.position); var L = tA.length() || 1; tA.divideScalar(L);
    arm.rotation.set(Math.atan2(-tA.z, -tA.y), 0, Math.asin(Math.max(-1, Math.min(1, tA.x))));
    arm.scale.y = Math.max(0.85, Math.min(max || 1.3, L / MAO));
  }
  function maoMundo(b, arm, alvoMundo, max){ tB.copy(alvoMundo); b.fig.worldToLocal(tB); maoLocal(b, arm, tB, max); }

  /* ---------- poses (braços por cima do kit) ---------- */
  var POSES = {
    /* digitando: as duas mãos no teclado ("teclado" = [x, z] no mundo, na altura da mesa), batendo de leve */
    digitando: function(b, t, n){
      var k = n.teclado;
      [[b.armL, -1, 0], [b.armR, 1, 2.1]].forEach(function(p){
        tB.set(k.x + n.lado.x * p[1] * 0.11, k.y + 0.035 + 0.018 * Math.max(0, Math.sin(t * 9 + p[2])), k.z + n.lado.z * p[1] * 0.11);
        maoMundo(b, p[0], tB, 1.4);
      });
    },
    fotografando: function(b, t, n){ if (n.camera) n.camera(b, t); },
    apresentando: function(b, t){ var k = 0.5 + 0.5 * Math.sin(t * 0.9); b.armR.rotation.x = -0.6 - 0.7 * k; b.armR.rotation.z = 0.5 + 0.35 * k; },
    conversando: function(b, t){ var k = Math.max(0, Math.sin(t * 1.3)); b.armL.rotation.x = -0.35 - 0.55 * k; b.armL.rotation.z = -0.3 - 0.2 * k; },
    observando: function(b, t){ b.armL.rotation.x = -0.25; b.armR.rotation.x = -0.25; b.armL.rotation.z = -0.15; b.armR.rotation.z = 0.15; },
    /* sentada conversando: mãos sobre a mesa, uma delas gesticulando de vez em quando */
    'conversando-mesa': function(b, t, n){
      var k = n.teclado, g = Math.max(0, Math.sin(t * 0.8)) ;
      tB.set(k.x - n.lado.x * 0.16, k.y + 0.03, k.z - n.lado.z * 0.16); maoMundo(b, b.armL, tB, 1.35);
      tB.set(k.x + n.lado.x * 0.16, k.y + 0.03 + 0.22 * g * g, k.z + n.lado.z * 0.16 - n.frente.z * 0.05 * g); tB.x -= n.frente.x * 0.05 * g; maoMundo(b, b.armR, tB, 1.35);
    }
  };

  /* ---------- rota a pé: [x, z, pausa, rumoOlhar] — pausa > 0 é uma parada (de frente para "rumoOlhar", se houver) ---------- */
  function prepararRota(d){
    var pts = d.rota, vel = d.velocidade || 0.75, trechos = [], T = 0;
    for (var i = 0; i < pts.length; i++) {
      var a = pts[i], b = pts[(i + 1) % pts.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (a[2]) { trechos.push({ t0: T, t1: T + a[2], para: a }); T += a[2]; }
      if (L > 0.01) { trechos.push({ t0: T, t1: T + L / vel, a: a, b: b, rumo: Math.atan2(b[0] - a[0], b[1] - a[1]) }); T += L / vel; }
    }
    return { trechos: trechos, T: T, vel: vel };
  }
  function angDif(a, b){ var d = (b - a) % (PI * 2); if (d > PI) d -= PI * 2; if (d < -PI) d += PI * 2; return d; }

  O.criarNPCs = function(defs, colisao, alturaPiso){
    var FAIXA_PISO = 0.75;
    var grupo = new THREE.Group(), lista = [], filtroRotulos = null;
    (defs || []).forEach(function(d, i){
      var b = O.criarBoneco({ sombra: true, passo: 0.95 * ESCALA });
      b.set({ shape: d.shape || 'circulo', color: d.cor || 'agua', eyes: d.olhos || 'feliz', body: d.corpo || 'jujuba',
        arms: d.bracos || 'normal', blink: true, acc: d.acessorio || 'nenhum', accColor: d.corAcessorio || 'sol' }, true);
      var esc = ESCALA * (d.escala || 1), rot = d.rot || 0, fr = V3(Math.sin(rot), 0, Math.cos(rot));
      b.root.scale.setScalar(esc); b.root.rotation.y = rot;
      var px = d.x, pz = d.z, py = d.y || 0;
      if (d.sentada) {   // um pouco à frente do centro da cadeira (folga do encosto) e com o assento na altura certa
        var av = d.avanco != null ? d.avanco : 0.085; px += fr.x * av; pz += fr.z * av;
        b.sentar(true); py += d.alturaAssento || 0.42;
      }
      b.root.position.set(px, py, pz);
      var et = etiqueta(d.nome); b.root.add(et.sprite);
      var base = d.y || 0, piso = alturaPiso(px, pz, base);
      if (piso == null) piso = base;
      var raio = b.raioTronco() * esc * 0.96 * (d.robusto ? 1.1 : 1);
      colisao.nivel([piso - FAIXA_PISO, piso + FAIXA_PISO]);
      var colisor = colisao.circulo(px, pz, raio);
      colisao.nivel(null);
      var n = { boneco: b, def: d, etiqueta: et, fase: i * 1.7, anims: [], rota: d.rota && d.rota.length > 1 ? prepararRota(d) : null, rumo: rot,
        frente: fr, lado: V3(fr.z, 0, -fr.x), mira: false, colisor: colisor, piso: piso,
        apoiado: d.sentada || Math.abs(base - piso) > 0.1, impactoX: 0, impactoZ: 0 };
      /* teclado / tampo: [x, z] no mundo; sem ele, 0,46 m à frente na altura de uma mesa (0,76 m) */
      var tk = d.teclado || [px + fr.x * 0.46, pz + fr.z * 0.46];
      n.teclado = V3(tk[0], (d.y || 0) + (d.alturaMesa || 0.76), tk[1]);
      if (d.olhar) n.olhar = V3(d.olhar[0], d.olhar[1], d.olhar[2]);
      if (d.tatuagem) d.extras = (d.extras || []).concat(['tatuagem']);
      (d.extras || []).forEach(function(e){
        var nome = typeof e === 'string' ? e : e.tipo, f = EXTRAS[nome]; if (!f) return;
        var r = f(b, typeof e === 'string' ? {} : e);
        if (r && r.userData && r.userData.anim) n.anims.push(r.userData.anim);
        if (r && r.userData && r.userData.pose) n.camera = r.userData.pose;
      });
      n.mira = !!(n.camera || d.pose === 'digitando' || d.pose === 'conversando-mesa' || d.cuida);
      grupo.add(b.root); lista.push(n);
    });

    /* O colisor acompanha o NPC e usa as mesmas paredes e móveis do jogador. O passo curto limita a correção
       da colisão a um deslizamento local, inclusive quando duas pessoas se encostam num canto. */
    function deslocar(n, dx, dz, jog){
      var c = n.colisor, p = { x: c.x + dx, z: c.z + dz };
      colisao.resolver(p, c.r, n.piso, c);
      var distancia = Math.hypot(p.x - c.x, p.z - c.z), piso = alturaPiso(p.x, p.z, n.piso);
      if (distancia > Math.hypot(dx, dz) + 0.002 || piso == null || Math.abs(piso - n.piso) > 0.05 ||
          colisao.folga(p, n.piso, c) < c.r - 0.002) return 0;
      if (jog && Math.abs(jog.y - n.piso) <= FAIXA_PISO) {
        var antes = Math.hypot(c.x - jog.x, c.z - jog.z), depois = Math.hypot(p.x - jog.x, p.z - jog.z);
        if (depois < (jog.raio || 0.33) + c.r - 0.002 && depois < antes) return 0;
      }
      c.x = p.x; c.z = p.z;
      n.boneco.root.position.x = p.x; n.boneco.root.position.z = p.z;
      return distancia;
    }

    function esbarrar(n, jog, dt){
      var c = n.colisor, empurrao = 0, nx = 0, nz = 0;
      if (jog && Math.abs(jog.y - n.piso) <= FAIXA_PISO && jog.jy < 0.3 && (jog.vx || jog.vz)) {
        var dx = c.x - jog.x, dz = c.z - jog.z, d = Math.hypot(dx, dz);
        if (d > 1e-5 && d <= c.r + (jog.raio || 0.33) + 0.04) {
          nx = dx / d; nz = dz / d;
          var pressao = jog.vx * nx + jog.vz * nz;
          if (pressao > 0.05 && colisao.raio(jog.x, jog.z, nx, nz, n.piso) >= d) empurrao = Math.min(2.2, pressao * 0.85);
        }
      }
      if (!n.apoiado) return empurrao ? deslocar(n, nx * empurrao * dt, nz * empurrao * dt, jog) : 0;
      var k = 1 - Math.exp(-dt * 13);
      n.impactoX += (nx * empurrao - n.impactoX) * k;
      n.impactoZ += (nz * empurrao - n.impactoZ) * k;
      return 0;
    }

    function aplicarRobusto(b, k){   // ombros e tronco mais largos, braços um pouco mais fortes (sem caricatura)
      var T = tronco(b); T.scale.x *= 1 + 0.17 * k;   // só na largura: a profundidade fica a do kit (folga do encosto)
      b.armL.position.x -= 0.075 * k; b.armR.position.x += 0.075 * k; b.armL.scale.x = b.armL.scale.z = b.armR.scale.x = b.armR.scale.z = 1 + 0.16 * k;
    }
    var tP = V3();
    return {
      grupo: grupo,
      /* rótulos dos nomes: null = automático (perto da câmera); [] = nenhum; ['Karen', ...] = só esses */
      rotulos: function(f){ filtroRotulos = f == null ? null : f; },
      lista: function(){ return lista.map(function(n){ return { nome: n.def.nome, x: n.boneco.root.position.x, y: n.boneco.root.position.y, z: n.boneco.root.position.z }; }); },
      atualizar: function(t, dt, cam, jog){
        lista.forEach(function(n){
          var b = n.boneco, d = n.def, tt = t + n.fase, pausa = null;
          var andou = esbarrar(n, jog, dt);
          if (n.rota) {
            var r = n.rota, tc = t % r.T, tr = r.trechos[0];
            for (var k = 0; k < r.trechos.length; k++) if (tc >= r.trechos[k].t0 && tc < r.trechos[k].t1) { tr = r.trechos[k]; break; }
            var u = tr.para ? 0 : (tc - tr.t0) / (tr.t1 - tr.t0), a = tr.para || tr.a, fim = tr.para || tr.b;
            var dx = a[0] + (fim[0] - a[0]) * u - n.colisor.x, dz = a[1] + (fim[1] - a[1]) * u - n.colisor.z;
            var distancia = Math.hypot(dx, dz), alvo = tr.para ? (tr.para[3] != null ? tr.para[3] : n.rumo) : tr.rumo;
            if (!andou && distancia > 0.001) {
              var fracao = Math.min(1, (r.vel + 0.35) * dt / distancia);
              andou = deslocar(n, dx * fracao, dz * fracao, jog);
              if (distancia > 0.08) alvo = Math.atan2(dx, dz);
            }
            if (tr.para && distancia < 0.08) pausa = tr;
            n.rumo += angDif(n.rumo, alvo) * Math.min(1, dt * 6); b.root.rotation.y = n.rumo;
          }
          b.andar(dt ? andou / dt : 0, 0);
          /* cuidar das plantas nas paradas: olha para a planta e mexe nas folhas */
          var planta = null;
          if (pausa && d.cuida) { var pk = (tc - pausa.t0) / (pausa.t1 - pausa.t0); planta = tP.set(b.root.position.x + Math.sin(n.rumo) * 0.62, (d.y || 0) + 0.78, b.root.position.z + Math.cos(n.rumo) * 0.62); if (pk > 0.12 && pk < 0.9) b.olharPara(planta); else b.soltarOlhar(); }
          else if (n.olhar) b.olharPara(n.olhar);
          else if (d.cuida) b.soltarOlhar();
          b.update(tt, dt);
          if (n.mira || d.robusto) { b.armL.scale.set(1, 1, 1); b.armR.scale.set(1, 1, 1); }
          if (d.sentada) b.fig.rotation.x = 0.04;   // trabalhando: levemente para a frente, as costas longe do encosto
          if (n.apoiado) {
            /* Sentados e pessoas sobre estrados cedem com o tronco, mantendo o apoio. */
            var lado = n.impactoX * n.lado.x + n.impactoZ * n.lado.z;
            var frente = n.impactoX * n.frente.x + n.impactoZ * n.frente.z;
            b.fig.rotation.z -= lado * 0.05;
            b.fig.rotation.x += d.sentada ? Math.max(-0.03, frente * 0.05) : frente * 0.05;
          }
          if (d.robusto) aplicarRobusto(b, d.robusto === true ? 1 : d.robusto);
          if (n.mira || d.sentada || d.robusto) b.root.updateMatrixWorld(true);
          if (planta && pk > 0.18 && pk < 0.86) {
            var ag = Math.sin(tt * 2.1);
            tP.y += 0.05 * ag; maoMundo(b, b.armR, tP, 1.3);
            b.armL.rotation.x = -0.15; b.armL.rotation.z = -0.25;
          } else if (d.pose && POSES[d.pose]) POSES[d.pose](b, tt, n);
          n.anims.forEach(function(f){ f(tt); });
          if (cam) {
            var dist = cam.distanceTo(b.root.position), mostra = filtroRotulos == null ? dist < 10 : filtroRotulos.indexOf(d.nome) >= 0 && dist < 16;
            n.etiqueta.sprite.material.opacity = filtroRotulos == null ? Math.max(0, Math.min(1, (10 - dist) / 2)) : Math.max(0, Math.min(1, (16 - dist) / 2));
            n.etiqueta.sprite.visible = mostra;
          }
          if (d.acena && Math.sin(t * 0.42 + n.fase) > 0.985) b.wave(1000);
        });
      },
      dispose: function(){ lista.forEach(function(n){ n.etiqueta.textura.dispose(); n.etiqueta.material.dispose(); n.boneco.dispose(); }); }
    };
  };
})(window.Orvalho);
