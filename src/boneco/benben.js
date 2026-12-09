/* Benben: o robô do Polo Inovale, personagem único do Orvalho.
   Modelo portado de `benben-chibi.html` (a referência aprovada): a mesma receita do boneco do Orvalho (vidro-gelatina,
   contorno por casca invertida, cabeça flutuando, braços em gomo) com as peças do robô por cima: casco branco, faixa preta
   e pílula INOVALE na cintura, bateria com 4 luzes verdes no lado direito, cúpula ônix, moldura do rosto vazada com quatro
   câmeras e a faixa de luz, lidar de vidro azul e braços com as linhas 360 e o círculo interno.

   Mesma API de O.criarBoneco (o jogo e a vitrine usam qualquer um dos dois sem saber qual é):
   root · fig · head · armL · armR · set(cfg) · update(t, dt) · olhar(tx, ty) · soltarOlhar() · olharPara(v3) · erguer(L, R)
   wave(ms) · hover() · spinTo(v) · andar(v, curva) · apertar(0..1) · sentar(bool) · sentado() · tall() · raioTronco()
   alturaTotal() · larguraBracos() · dispose().
   Estrutura: root (lugar, direção e escala: quem mexe é o mundo) → fig (o robô se anima por dentro dele). */
(function(O){
  var clamp = O.clamp || function(v, a, b){ return Math.max(a, Math.min(b, v)); };
  function k60(k, dt){ return 1 - Math.pow(1 - k, dt * 60); }
  function smooth(a, b, x){ var k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); }
  function lin(h){ return new THREE.Color(h).convertSRGBToLinear(); }

  /* paletas: base / borda / luz interna (as da referência) */
  var PAL = {
    branco:  ['#f7fbff', '#7f98ab', '#ffffff'],  // casco branco do corpo e braços
    preto:   ['#14171f', '#000000', '#0a0c12'],  // linhas 360, mãos, círculos
    onix:    ['#2a2c33', '#050506', '#a8a8a8'],  // cabeça
    bateria: ['#8d949c', '#3a4148', '#eef2f6'],  // bateria (cinza claro)
    encaixe: ['#4a5057', '#16191c', '#8a939c'],  // encaixes da bateria
    lidar:   ['#1f56b8', '#06163a', '#7fdcff']   // lidar (vidro azul)
  };
  /* medidas do modelo (unidades da referência; o mundo escala o root) */
  var BODY = [[0,0],[0.4,0],[0.5,0.03],[0.545,0.12],[0.555,0.3],[0.562,0.5],[0.56,0.68],[0.53,0.84],[0.44,0.96],[0.27,1.05],[0,1.09]];
  var ARM_X = 0.66, ARM_Y = 0.86, HEAD_Y = 1.72, REST = 0.4, TOPO = HEAD_Y + 0.58;   // topo da cúpula ≈ 2,30
  var ARM_PTS = [[0,-0.86],[0.11,-0.845],[0.175,-0.8],[0.2,-0.72],[0.198,-0.56],[0.182,-0.4],[0.162,-0.24],[0.14,-0.12],[0.11,-0.045],[0.065,-0.01],[0,0]];
  var HAND = [[0,-0.94],[0.1,-0.93],[0.178,-0.895],[0.218,-0.83],[0.222,-0.75],[0.21,-0.68],[0.16,-0.645],[0,-0.635]];

  function V2(a){ return a.map(function(p){ return new THREE.Vector2(p[0], p[1]); }); }
  function lathe(points, seg){ return new THREE.LatheGeometry(new THREE.SplineCurve(V2(points)).getPoints(64), seg); }
  function interp(pts, y){
    for (var i = 1; i < pts.length; i++) if (pts[i][1] >= y) { var a = pts[i - 1], b = pts[i], k = (y - a[1]) / ((b[1] - a[1]) || 1); return a[0] + (b[0] - a[0]) * k; }
    return 0;
  }

  O.criarBenBen = function(o){
    o = o || {};
    var still = o.still != null ? o.still : O.still;
    var LED = lin('#4fdcff'), faceMat = null, texturas = [];

    /* ---------- material vidro-gelatina com a moldura do rosto (câmeras e faixa de luz desenhadas no shader) ---------- */
    function jelly(pal, p){
      p = p || {};
      var P = PAL[pal];
      var m = new THREE.MeshPhysicalMaterial({ color: lin(P[0]), roughness: 0.18, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.03 });
      var u = {
        uRim: { value: lin(P[1]) }, uGlow: { value: lin(P[2]) },
        uTop: { value: p.top }, uBot: { value: p.bot }, uArc: { value: p.arc || 0 },
        uFace: { value: p.face ? 1 : 0 }, uLed: { value: LED }, uBlink: { value: 1 }, uLook: { value: new THREE.Vector2() }
      };
      m.userData.u = u;
      m.extensions = { derivatives: true };
      m.customProgramCacheKey = function(){ return 'benben-jelly'; };
      m.onBeforeCompile = function(sh){
        for (var k in u) sh.uniforms[k] = u[k];
        sh.vertexShader = 'varying vec3 vObjPos;\nvarying vec3 vObjN;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n\tvObjPos = position;\n\tvObjN = objectNormal;');
        sh.fragmentShader = [
          'varying vec3 vObjPos;', 'varying vec3 vObjN;', 'uniform vec3 uRim;', 'uniform vec3 uGlow;', 'uniform vec3 uLed;',
          'uniform float uTop;', 'uniform float uBot;', 'uniform float uArc;', 'uniform float uFace;',
          'uniform float uBlink;', 'uniform vec2 uLook;',
          'float sdSeg(vec2 p, vec2 a, vec2 b){ vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0); return length(pa - ba * h); }',
          'float sdRBox(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }',
          'float fill(float d){ float a = fwidth(d) + 0.0015; return 1.0 - smoothstep(-a, a, d); }',
          'void lens(vec2 p, vec2 c, float r, inout vec3 col){',
          '  float d = length(p - c) - r;',
          '  float inl = fill(d);',
          '  col = mix(col, vec3(0.012, 0.03, 0.075), inl);',
          '  col = mix(col, vec3(0.06, 0.14, 0.32), fill(abs(d + r * 0.42) - r * 0.13) * inl);',
          '  col = mix(col, vec3(1.0), fill(length(p - c - vec2(-0.3, 0.34) * r) - r * 0.3) * 0.95);',
          '}', ''
        ].join('\n') + sh.fragmentShader.replace('#include <tonemapping_fragment>', [
          'vec3 nV = normalize(normal);',
          'float ndv = clamp(dot(nV, normalize(vViewPosition)), 0.0, 1.0);',
          'float low = clamp((uTop - vObjPos.y) / (uTop - uBot), 0.0, 1.0); low = low * low * (3.0 - 2.0 * low);',
          'vec3 col = gl_FragColor.rgb;',
          'col += uGlow * low * pow(ndv, 1.8) * 0.7;',
          'col = mix(col, uRim, smoothstep(0.3, 0.95, 1.0 - ndv) * 0.8);',
          'float rr = length(nV.xy);',
          'float arc = exp(-pow((rr - 0.85) / 0.035, 2.0)) * smoothstep(-0.52, -0.72, nV.y);',
          'col += vec3(1.0) * arc * uArc * 1.8;',
          'if (uFace > 0.5 && vObjN.z > 0.5 && vObjPos.y > -0.125) {',
          '  vec2 p = vObjPos.xy;',
          '  float band = sdRBox(p - vec2(0.0, -0.017), vec2(0.26, 0.024), 0.024);',
          '  col = mix(col, col * 0.18, fill(band));',
          '  lens(p, vec2(-0.19, -0.017), 0.0135, col);',
          '  lens(p, vec2(-0.078, -0.017), 0.0185, col);',
          '  lens(p, vec2(0.078, -0.017), 0.0185, col);',
          '  lens(p, vec2(0.19, -0.017), 0.0135, col);',
          '  vec2 sq = p - uLook * vec2(0.045, 0.01);',
          '  float strip = sdSeg(sq, vec2(-0.2, -0.074), vec2(0.2, -0.074)) - 0.02 * max(uBlink, 0.1);',
          '  col += uLed * exp(-max(strip, 0.0) / 0.026) * 0.5;',
          '  col = mix(col, mix(uLed, vec3(1.0), 0.55), fill(strip));',
          '}',
          'gl_FragColor.rgb = col;',
          '#include <tonemapping_fragment>'
        ].join('\n'));
      };
      if (p.face) faceMat = m;
      return m;
    }
    /* contorno escuro: casca invertida, empurrada ao longo da normal */
    function outline(mesh, thick, pal){
      var om = new THREE.MeshBasicMaterial({ color: lin(PAL[pal][1]).multiplyScalar(0.3), side: THREE.BackSide });
      om.customProgramCacheKey = function(){ return 'benben-contorno'; };
      om.onBeforeCompile = function(sh){
        sh.uniforms.uOut = { value: thick };
        sh.vertexShader = 'uniform float uOut;\n' + sh.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position + normal * uOut;');
      };
      mesh.add(new THREE.Mesh(mesh.geometry, om));
    }
    function piece(geo, pal, thick, p){
      geo.computeBoundingBox();
      var bb = geo.boundingBox;
      p = p || {};
      if (p.top == null) { p.top = bb.max.y - (bb.max.y - bb.min.y) * 0.35; p.bot = bb.min.y; }
      var mesh = new THREE.Mesh(geo, jelly(pal, p));
      outline(mesh, thick == null ? 0.022 : thick, pal);
      return mesh;
    }

    var root = new THREE.Group(); root.name = 'benben';
    var fig = new THREE.Group(); root.add(fig);

    /* ---------- corpo: jujuba de ombro mais largo; casco branco, faixa preta saltada na base ---------- */
    var prof = new THREE.SplineCurve(V2(BODY)).getPoints(96).map(function(v){ return [v.x, v.y]; });
    function rAt(y){ return interp(prof, y); }
    var torso = new THREE.Group(); torso.scale.z = 0.85; fig.add(torso);
    var upper = new THREE.Mesh(new THREE.LatheGeometry(V2(prof), 72), jelly('branco', { top: 0.75, bot: 0.05 }));
    outline(upper, 0.035, 'branco'); torso.add(upper);
    var BELT_Y = 0.085, belt = piece(new THREE.TorusGeometry(rAt(BELT_Y) + 0.014, 0.05, 16, 72), 'preto', 0.016);
    belt.rotation.x = Math.PI / 2; belt.position.y = BELT_Y; torso.add(belt);

    /* logo "INOVALE" numa pílula escura, colada na curva da cintura */
    (function(){
      var c = document.createElement('canvas'); c.width = 1024; c.height = 192;
      var x = c.getContext('2d');
      var tex = new THREE.CanvasTexture(c); tex.encoding = THREE.sRGBEncoding; tex.anisotropy = tex.userData.nitidez = 4; texturas.push(tex);
      function draw(){
        x.clearRect(0, 0, c.width, c.height);
        var w = 980, h = 150, l = (c.width - w) / 2, t = (c.height - h) / 2, r = h / 2;
        x.beginPath(); x.moveTo(l + r, t); x.arcTo(l + w, t, l + w, t + h, r); x.arcTo(l + w, t + h, l, t + h, r); x.arcTo(l, t + h, l, t, r); x.arcTo(l, t, l + w, t, r); x.closePath();
        x.fillStyle = '#1a1e26'; x.fill();
        x.lineWidth = 10; x.strokeStyle = '#05070a'; x.stroke();
        var g = x.createLinearGradient(0, t, 0, t + h * 0.5); g.addColorStop(0, 'rgba(255,255,255,.22)'); g.addColorStop(1, 'rgba(255,255,255,0)');
        x.fillStyle = g; x.fill();
        x.fillStyle = '#f3f8ff'; x.font = '900 104px Nunito, Figtree, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
        if ('letterSpacing' in x) x.letterSpacing = '14px';
        x.fillText('INOVALE', c.width / 2 + 7, c.height / 2 + 6);
        tex.needsUpdate = true;
      }
      var yC = 0.215, H = 0.135, span = 0.98;
      var geo = new THREE.CylinderGeometry(rAt(yC) + 0.006, rAt(yC) + 0.006, H, 48, 1, true, -span / 2, span);
      var logo = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
      logo.position.y = yC; torso.add(logo);
      draw();
      if (document.fonts && document.fonts.load) document.fonts.load('900 104px Nunito').then(draw, function(){});
    })();

    /* placas laterais: caixa arredondada, deitada contra a lateral do tronco */
    function slab(w, h, d, rad, bv){
      bv = bv == null ? 0.026 : bv;
      var s = new THREE.Shape(), x0 = -w / 2, y0 = -h / 2;
      s.moveTo(x0 + rad, y0); s.lineTo(x0 + w - rad, y0); s.quadraticCurveTo(x0 + w, y0, x0 + w, y0 + rad);
      s.lineTo(x0 + w, y0 + h - rad); s.quadraticCurveTo(x0 + w, y0 + h, x0 + w - rad, y0 + h);
      s.lineTo(x0 + rad, y0 + h); s.quadraticCurveTo(x0, y0 + h, x0, y0 + h - rad);
      s.lineTo(x0, y0 + rad); s.quadraticCurveTo(x0, y0, x0 + rad, y0);
      var g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelThickness: bv, bevelSize: bv, bevelSegments: 4, curveSegments: 10 });
      g.translate(0, 0, -d / 2);
      return g;
    }
    /* bateria (x positivo): dois encaixes, 4 luzes verdes no meio e um botãozinho embaixo */
    var PANEL_Y = 0.5, PANEL_H = 0.36, PANEL_X = rAt(PANEL_Y) - 0.008, leds = [], LED_VERDE = lin('#5dff6e');
    (function(){
      var g = new THREE.Group(), F = 0.044;
      g.add(piece(slab(0.32, PANEL_H, 0.036, 0.07), 'bateria', 0.018, { top: PANEL_H / 2, bot: -PANEL_H / 2 }));
      [-1, 1].forEach(function(k){
        var sock = piece(slab(0.07, 0.12, 0.004, 0.022, 0.008), 'encaixe', 0.008, { top: 0.06, bot: -0.06 });
        sock.position.set(k * 0.092, 0.025, F + 0.002); g.add(sock);
        var hole = piece(slab(0.038, 0.08, 0.002, 0.012, 0.005), 'preto', 0.004, { top: 0.04, bot: -0.04 });
        hole.position.set(k * 0.092, 0.025, F + 0.012); g.add(hole);
      });
      var ledGeo = new THREE.SphereGeometry(0.014, 14, 10);
      for (var i = 0; i < 4; i++) {
        var m = new THREE.MeshBasicMaterial({ color: LED_VERDE.clone() });
        var l = new THREE.Mesh(ledGeo, m); l.scale.z = 0.5;
        l.position.set(0, -0.025 + i * 0.036, F + 0.002);
        g.add(l); leds.push(m);
      }
      var btn = piece(new THREE.SphereGeometry(0.03, 20, 14), 'bateria', 0.007); btn.scale.set(0.75, 1.05, 0.35);
      btn.position.set(0, -0.105, F + 0.002); g.add(btn);
      g.rotation.y = Math.PI / 2; g.position.set(PANEL_X, PANEL_Y, 0); torso.add(g);
    })();

    /* ---------- cabeça: cúpula + moldura do rosto vazada + lidar ---------- */
    var head = new THREE.Group(); fig.add(head);
    var DOME = [[0,-0.075],[0.3,-0.081],[0.46,-0.0738],[0.515,-0.045],[0.538,0.0151],[0.54,0.0993],[0.525,0.2194],[0.48,0.3396],[0.4,0.4418],[0.28,0.5199],[0.15,0.562],[0,0.58]];
    var dome = new THREE.Mesh(lathe(DOME, 72), jelly('onix', { top: 0.36, bot: -0.07, arc: 0.6 }));
    dome.scale.z = 1.04; dome.position.z = -0.06; outline(dome, 0.035, 'onix'); head.add(dome);

    /* moldura do rosto: anel em forma de escudo (largo em cima, estreito no queixo), vazado no meio, curvado para trás */
    var FK = 0.9, FH = 0.09, FR = 0.032, FZ = 0.53 - FH;
    var FW = 0.45, FYS = -0.2, FT = 0.11, FW_IN = 0.075, LED_D = 0.0136;
    var S3 = [[FW, FYS], [0.45, -0.3], [0.43, -0.4], [0.37, -0.5]], S4 = [[0.37, -0.5], [0.322, -0.58], [0.2, -0.625], [0, -0.625]];
    var NS = [18, 10, 8, 22, 20];
    function V(x, y){ return new THREE.Vector2(x, y); }
    function sample(curve, n, skipFirst){ var a = curve.getSpacedPoints(n); return skipFirst ? a.slice(1) : a; }
    function polyNormals(pts, closed){
      var L = pts.length;
      return pts.map(function(p, i){
        var a = pts[closed ? (i - 1 + L) % L : Math.max(i - 1, 0)], b = pts[closed ? (i + 1) % L : Math.min(i + 1, L - 1)];
        return V(b.y - a.y, -(b.x - a.x)).normalize();
      });
    }
    var sidePts = sample(new THREE.CubicBezierCurve(V(S3[0][0], S3[0][1]), V(S3[1][0], S3[1][1]), V(S3[2][0], S3[2][1]), V(S3[3][0], S3[3][1])), NS[3])
      .concat(sample(new THREE.CubicBezierCurve(V(S4[0][0], S4[0][1]), V(S4[1][0], S4[1][1]), V(S4[2][0], S4[2][1]), V(S4[3][0], S4[3][1])), NS[4], true));
    var sideN = polyNormals(sidePts, false).map(function(n, i){ if (n.dot(sidePts[i].clone().sub(V(0, -0.2))) < 0) n.negate(); return n; });
    sideN[0].set(1, 0); sideN[sideN.length - 1].set(0, -1);
    function halfContour(T, W1, rc, off){
      var top = sample(new THREE.LineCurve(V(0, T), V(W1 - rc, T)), NS[0])
        .concat(sample(new THREE.QuadraticBezierCurve(V(W1 - rc, T), V(W1, T), V(W1, T - rc)), NS[1], true))
        .concat(sample(new THREE.LineCurve(V(W1, T - rc), V(W1, FYS)), NS[2], true));
      return top.concat(sidePts.slice(1).map(function(q, i){ var n = sideN[i + 1]; return V(q.x - n.x * off, q.y - n.y * off); }));
    }
    function fullLoop(half){ return half.concat(half.slice(1, -1).reverse().map(function(q){ return V(-q.x, q.y); })); }
    var OUT = fullLoop(halfContour(FT, FW, 0.08, 0));
    var INN = fullLoop(halfContour(-0.14, FW - FW_IN, 0.05, FW_IN));
    var LEDP = fullLoop(halfContour(0.025, FW - LED_D, 0.06, LED_D));
    function bendZ(x, y){ var c = Math.max(0, -y - 0.25); return FK * x * x + 0.55 * c * c; }
    function frameGeometry(){
      var L = OUT.length, M = 6, KA = 5, KS = 3;
      var NO = polyNormals(OUT, true).map(function(n, i){ if (n.dot(OUT[i].clone().sub(V(0, -0.2))) < 0) n.negate(); return n; });
      var NI = polyNormals(INN, true).map(function(n, i){ if (n.dot(INN[i].clone().sub(V(0, -0.35))) > 0) n.negate(); return n; });
      var pos = [];
      function at(P, n, dn, z){ return [P.x + n.x * dn, P.y + n.y * dn, z]; }
      function mix3(a, b, t){ return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
      var S = 0;
      for (var i = 0; i < L; i++) {
        var Op = OUT[i], I = INN[i], no = NO[i], ni = NI[i], sec = [], j, k, f, h = FH - FR;
        for (j = 0; j <= M; j++) sec.push(mix3(at(Op, no, -FR, FH), at(I, ni, -FR, FH), j / M));
        for (k = 1; k <= KA; k++) { f = k / KA * Math.PI / 2; sec.push(at(I, ni, -FR + FR * Math.sin(f), h + FR * Math.cos(f))); }
        for (k = 1; k <= KS; k++) sec.push(at(I, ni, 0, h - 2 * h * k / KS));
        for (k = 1; k <= KA; k++) { f = Math.PI / 2 + k / KA * Math.PI / 2; sec.push(at(I, ni, -FR + FR * Math.sin(f), -h + FR * Math.cos(f))); }
        for (j = M - 1; j >= 0; j--) sec.push(mix3(at(Op, no, -FR, -FH), at(I, ni, -FR, -FH), j / M));
        for (k = 1; k <= KA; k++) { f = Math.PI - k / KA * Math.PI / 2; sec.push(at(Op, no, -FR + FR * Math.sin(f), -h + FR * Math.cos(f))); }
        for (k = 1; k <= KS; k++) sec.push(at(Op, no, 0, -h + 2 * h * k / KS));
        for (k = 1; k < KA; k++) { f = Math.PI / 2 - k / KA * Math.PI / 2; sec.push(at(Op, no, -FR + FR * Math.sin(f), h + FR * Math.cos(f))); }
        S = sec.length;
        sec.forEach(function(q){ pos.push(q[0], q[1], q[2] - bendZ(q[0], q[1])); });
      }
      var idx = [];
      for (i = 0; i < L; i++) for (var s2 = 0; s2 < S; s2++) {
        var a = i * S + s2, b = ((i + 1) % L) * S + s2, c = ((i + 1) % L) * S + (s2 + 1) % S, d = i * S + (s2 + 1) % S;
        idx.push(a, b, d, b, c, d);
      }
      var g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
      if (g.attributes.normal.getZ(M >> 1) < 0) {
        for (var q = 0; q < idx.length; q += 3) { var tt = idx[q + 1]; idx[q + 1] = idx[q + 2]; idx[q + 2] = tt; }
        g.setIndex(idx); g.computeVertexNormals();
      }
      return g;
    }
    var frame = new THREE.Mesh(frameGeometry(), jelly('onix', { top: -0.12, bot: -0.6, arc: 0.18, face: true }));
    outline(frame, 0.024, 'onix'); frame.position.z = FZ; head.add(frame);
    /* luz azul em volta do rosto */
    var ledCurve = new THREE.CatmullRomCurve3(LEDP.map(function(q){ return new THREE.Vector3(q.x, q.y, FH - 0.005 - bendZ(q.x, q.y)); }), true);
    var ledLine = new THREE.Mesh(new THREE.TubeGeometry(ledCurve, 320, 0.015, 8, true), new THREE.MeshBasicMaterial({ color: LED.clone().lerp(new THREE.Color(1, 1, 1), 0.5) }));
    var ledHalo = new THREE.MeshBasicMaterial({ color: LED, transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false });
    ledLine.add(new THREE.Mesh(new THREE.TubeGeometry(ledCurve, 320, 0.036, 8, true), ledHalo));
    frame.add(ledLine);
    /* lidar: bola de vidro azul no centro da cabeça, presa numa plaquinha preta embaixo da cúpula */
    var lidar = new THREE.Group(); lidar.position.set(0, -0.17, -0.06); head.add(lidar);
    lidar.add(piece(new THREE.SphereGeometry(0.22, 48, 32), 'lidar', 0.028, { top: 0.07, bot: -0.22, arc: 0.8 }));
    lidar.add(piece(lathe([[0,0.06],[0.22,0.06],[0.243,0.075],[0.248,0.1],[0.246,0.22],[0.23,0.25],[0,0.25]], 48), 'preto', 0.016, { top: 0.24, bot: 0.06 }));

    /* ---------- braços: gomo branco, linha fina, linha média, círculo interno e mão preta ---------- */
    var armGeo = lathe(ARM_PTS, 48), handGeo = lathe(HAND, 40);
    function rArm(y){ return interp(ARM_PTS, y); }
    function arm(s){
      var pivot = new THREE.Group();
      var a = new THREE.Mesh(armGeo, jelly('branco', { top: -0.3, bot: -0.86 }));
      a.scale.z = 0.88; outline(a, 0.035, 'branco'); pivot.add(a);
      var hand = new THREE.Mesh(handGeo, jelly('preto', { top: -0.7, bot: -0.94 })); outline(hand, 0.03, 'preto'); a.add(hand);
      function band(y, tube){
        var t = piece(new THREE.TorusGeometry(rArm(y) + tube * 0.25, tube, 12, 48), 'preto', 0.008);
        t.rotation.x = Math.PI / 2; t.position.y = y; a.add(t);
      }
      band(-0.19, 0.017);
      band(-0.53, 0.034);
      var yd = -0.36, disc = piece(lathe([[0,-0.022],[0.085,-0.02],[0.098,0],[0.085,0.02],[0,0.022]], 32), 'preto', 0.01, { top: 0.1, bot: -0.1 });
      disc.rotation.z = Math.PI / 2; disc.position.set(-s * (rArm(yd) - 0.004), yd, 0); a.add(disc);
      fig.add(pivot);
      return pivot;
    }
    var armL = arm(-1), armR = arm(1);

    /* sombra no chão: fica no root (não pula junto) */
    if (o.sombra) {
      var sc = document.createElement('canvas'); sc.width = sc.height = 128;
      var sx = sc.getContext('2d'), gr = sx.createRadialGradient(64, 64, 0, 64, 64, 64);
      gr.addColorStop(0, 'rgba(20,30,45,.45)'); gr.addColorStop(1, 'rgba(20,30,45,0)');
      sx.fillStyle = gr; sx.fillRect(0, 0, 128, 128);
      var stx = new THREE.CanvasTexture(sc); texturas.push(stx);
      var shadow = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 1.25), new THREE.MeshBasicMaterial({ map: stx, transparent: true, depthWrite: false }));
      shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.005; shadow.renderOrder = -1; root.add(shadow);
    }

    /* ---------- comportamento ---------- */
    var wave = 0, waveTarget = 0, waveTimer = null, nextBlink = 2.5, blinkAt = -1;
    var mouseIn = false, lk = 0, look = { x: 0, y: 0, tx: 0, ty: 0 };
    var raiseL = 0, raiseR = 0, raiseLT = 0, raiseRT = 0;
    var spin = 0, spinT = 0, swayK = o.swayK || 1, pop = 0;
    /* andar: w = quanto está andando (0 parado … 1 andando, até ~1,5 correndo); ph = fase dos passinhos */
    var w = 0, wT = 0, ph = 0, speed = 0, curva = 0, curvaS = 0, aperto = 0, apertoT = 0, idleFrom = 0, sit = 0, sitT = 0, tNow = 0;
    var STRIDE = o.passo || 0.95;
    function doWave(ms){ waveTarget = 1; clearTimeout(waveTimer); waveTimer = setTimeout(function(){ waveTarget = 0; }, ms || 1600); }

    function pose(t){
      var s = still ? 0 : 1, iw = 1 - Math.min(w, 1);
      var hp = (t % 9) / 0.7, hop = (t > 1 && hp < 1 && !still && t - idleFrom > 1.5) ? Math.sin(Math.PI * hp) : 0;
      hop *= iw * (1 - sit);
      /* andar: passinhos curtos de robô (menos pulo que o boneco de gelatina), inclina para a frente e na curva */
      var hw = Math.abs(Math.sin(ph)), land = Math.pow(1 - hw, 4);
      fig.position.y = 0.06 * hop + 0.07 * hw * w;
      fig.rotation.x = 0.1 * Math.min(w, 1.3) - 0.14 * sit;
      fig.rotation.z = -clamp(curvaS, -1, 1) * 0.1 * Math.min(w, 1) + 0.025 * Math.sin(ph) * Math.min(w, 1);
      fig.rotation.y = (0.22 * Math.sin(t * 0.33) * s * (1 - lk) * iw + look.x * 0.16 * lk) * 0.5 * swayK + spin;
      var sq = 0.06 * pop * Math.sin(t * 22) + (0.05 * land - 0.02 * hw) * Math.min(w, 1);
      fig.scale.set((1 + sq * 0.8) * (1 + 0.04 * sit), (1 - sq) * (1 - 0.06 * sit), (1 + sq * 0.8) * (1 + 0.04 * sit));
      var f = Math.sin(t * 1.6) * s;
      torso.position.y = 0.012 * Math.sin(t * 1.6 - 0.8) * s;
      torso.scale.set((1 + 0.008 * f) * (1 - 0.04 * aperto), 1 + 0.012 * f, 0.85 * (1 + 0.008 * f));
      head.position.y = HEAD_Y + 0.035 * Math.sin(t * 1.6 + 0.4) * s + 0.04 * hop + 0.035 * Math.abs(Math.sin(ph - 0.5)) * w;
      head.rotation.set(
        (-0.04 + 0.05 * Math.sin(t * 0.8 + 1.3) * s) * (1 - lk) + (-0.04 - look.y * 0.28) * lk - 0.08 * Math.min(w, 1.3),
        0.22 * Math.sin(t * 0.45 + 0.6) * s * (1 - lk) * iw + look.x * 0.42 * lk,
        0.07 * Math.sin(t * 0.6) * s * (1 - lk) * iw + look.x * 0.05 * lk);
      if (faceMat) faceMat.userData.u.uLook.value.set(look.x * lk, look.y * lk);

      var ax = ARM_X * (1 - 0.14 * aperto);
      armL.position.set(-ax, ARM_Y + 0.03 * Math.sin(t * 1.6 + 1.1) * s, 0.02);
      armR.position.set(ax, ARM_Y + 0.03 * Math.sin(t * 1.6 + 1.6) * s, 0.02);
      var rest = REST * (1 - 0.75 * aperto) + 0.08 * Math.min(w, 1) * (1 - aperto) + 0.25 * sit;
      var restL = -rest - 0.05 * Math.sin(t * 1.2) * s - 0.5 * hop;
      var restR = rest + 0.05 * Math.sin(t * 1.2 + 0.7) * s + 0.5 * hop;
      /* braços erguidos (no ar, no pulo): cotovelo para fora e mãos para cima */
      var upL = -2.55 - 0.05 * Math.sin(t * 2.4) * s, upR = 2.55 + 0.05 * Math.sin(t * 2.4 + 1) * s;
      restL = restL * (1 - raiseL) + upL * raiseL;
      restR = restR * (1 - raiseR) + upR * raiseR;
      var wv = wave * (1 - raiseR);
      restR = restR * (1 - wv) + (2.95 + 0.2 * Math.sin(t * 12)) * wv;
      armL.rotation.z = restL; armR.rotation.z = restR;
      var swing = 0.5 * Math.sin(ph) * Math.min(w, 1.2);
      armL.rotation.x = 0.12 * Math.sin(t * 0.9) * s * (1 - raiseL) * iw + swing + 0.45 * sit;
      armR.rotation.x = 0.12 * Math.sin(t * 0.9 + 2.1) * s * (1 - Math.max(wv, raiseR)) * iw - swing * (1 - wv) + 0.45 * sit * (1 - wv);
      armL.rotation.y = 0.5 * raiseL; armR.rotation.y = -0.5 * raiseR;

      /* bateria: as 4 luzes acendem em sequência de vez em quando, como carregando */
      var cyc = (t % 6) / 1.6;
      leds.forEach(function(m, i){
        var on = (still || cyc > 1) ? 1 : (cyc * 4 > i ? 1 : 0.18);
        m.color.copy(LED_VERDE).multiplyScalar(0.35 + 0.65 * on);
      });
      /* piscar: a faixa de luz do rosto afina e volta */
      if (!still && faceMat) {
        if (t >= nextBlink && blinkAt < 0) blinkAt = t;
        if (blinkAt >= 0) {
          var bp = (t - blinkAt) / 0.18;
          if (bp >= 1 || bp < 0) { faceMat.userData.u.uBlink.value = 1; blinkAt = -1; nextBlink = t + 2.5 + Math.random() * 3.5; }
          else faceMat.userData.u.uBlink.value = 1 - 0.92 * Math.sin(Math.PI * bp);
        }
      }
    }
    function update(t, dt){
      if (dt == null) dt = 1 / 60;
      tNow = t;
      wave += (waveTarget - wave) * k60(0.12, dt);
      lk += ((mouseIn ? 1 : 0) - lk) * k60(0.06, dt);
      look.x += (look.tx - look.x) * k60(0.15, dt); look.y += (look.ty - look.y) * k60(0.15, dt);
      raiseL += (raiseLT - raiseL) * k60(0.1, dt); raiseR += (raiseRT - raiseR) * k60(0.1, dt);
      spin += (spinT - spin) * k60(0.15, dt); pop *= Math.pow(0.93, dt * 60);
      var wPrev = w;
      w += (wT - w) * k60(0.14, dt);
      if (wPrev > 0.45 && w <= 0.45 && wT < 0.1) { pop = Math.max(pop, 0.3); idleFrom = t; }
      curvaS += (curva - curvaS) * k60(0.1, dt);
      aperto += (apertoT - aperto) * k60(0.15, dt);
      sit += (sitT - sit) * k60(0.12, dt);
      if (!still) ph += speed * dt / STRIDE * Math.PI;
      if (wT < 0.02 && w < 0.05) ph = 0;
      pose(t);
    }

    var tmpV = new THREE.Vector3();
    var api = {
      root: root, fig: fig, head: head, armL: armL, armR: armR, modelo: 'benben',
      set: function(){ pose(tNow); }, update: update, pose: function(){ pose(tNow); },
      wave: doWave, hover: function(){ doWave(1600); },
      spinTo: function(v, now){ spinT = v; if (now || still) { spin = v; pose(tNow); } },
      olhar: function(tx, ty){ mouseIn = true; look.tx = clamp(tx, -1, 1); look.ty = clamp(ty, -1, 1); },
      soltarOlhar: function(){ mouseIn = false; raiseLT = 0; raiseRT = 0; },
      olharPara: function(p){
        tmpV.copy(p); fig.worldToLocal(tmpV); tmpV.y -= HEAD_Y;
        var yaw = Math.atan2(tmpV.x, tmpV.z), pitch = Math.atan2(tmpV.y, Math.hypot(tmpV.x, tmpV.z));
        if (Math.abs(yaw) > 1.9) { api.soltarOlhar(); return; }
        api.olhar(yaw / 0.6, pitch / 0.5);
      },
      erguer: function(L, R){ raiseLT = L; raiseRT = R; },
      andar: function(v, c){ speed = v; wT = Math.min(v / 2.2, 1.5); curva = c || 0; if (v < 0.05) curva = 0; },
      apertar: function(a){ apertoT = clamp(a, 0, 1); },
      /* pisadas desde que começou a andar (cada meia volta da fase é um pé no chão): os passos do som (src/audio/) */
      passos: function(){ return Math.floor(ph / Math.PI); },
      sentar: function(v){ sitT = v ? 1 : 0; if (v) { wT = 0; speed = 0; } },
      sentado: function(){ return sitT > 0.5; },
      tall: function(){ return 0; },
      cfg: function(){ return { modelo: 'benben' }; },
      /* raio do tronco (o colisor do jogo sai daqui), altura total e meia largura com os braços, em unidades do modelo */
      raioTronco: function(){ return 0.562; },
      alturaTotal: function(){ return TOPO; },
      larguraBracos: function(){ return ARM_X + 0.2; },
      dispose: function(){
        var geos = new Set(), mats = new Set();
        root.traverse(function(n){ if (n.isMesh) { geos.add(n.geometry); mats.add(n.material); } });
        geos.forEach(function(g){ g.dispose(); }); mats.forEach(function(m){ m.dispose(); });
        texturas.forEach(function(t){ t.dispose(); });
      }
    };
    pose(0);
    return api;
  };
})(window.Orvalho);
