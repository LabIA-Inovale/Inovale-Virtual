/* Acessórios do Benben (09/12/2026): chapéus e óculos, a única personalização do personagem.
   - O modelo do Benben (src/boneco/benben.js) não muda: os acessórios são um grupo à parte pendurado na cabeça (benben.head),
     então acompanham andar, girar, pular, sentar, as animações e as poses do modo foto, no computador, no celular e no VR.
   - As peças são modeladas sobre as medidas da cabeça do Benben (mesmas unidades do modelo): a cúpula ônix é um torno com
     raio máximo 0,54 (escala z 1,04, recuada 0,06) e topo em y 0,58; a moldura do rosto vai de y 0,11 a −0,625, frente em
     z ≈ 0,53 − 0,9·x². Os chapéus usam o mesmo perfil da cúpula (assentam nela, sem flutuar) e ficam acima da moldura; os
     óculos acompanham a curva do rosto, na altura do olho (lidar), e as hastes vão até a lateral da cúpula.
   - Cores só nos acessórios (paleta CORES); o Benben mantém as cores oficiais.
   - Escolha salva no aparelho: localStorage['orvalho-acessorios'] = { chapeu, corChapeu, oculos, corOculos }.
   - Todo Benben criado por O.criarBenBen já sai vestido com a escolha salva e se atualiza quando ela muda (jogo, tela
     inicial, VR). Passe { semAcessorios: true } para um Benben que vai ser vestido à mão (a prévia do personalizador).
   API: O.acessorios = { CHAPEUS, OCULOS, CORES, atual(), definir(cfg), aoMudar(fn), vestir(benben, cfg), corHex(id), alturaChapeu(id) } */
(function(O){
  if (!window.THREE || !O.criarBenBen) return;
  var CHAVE = 'orvalho-acessorios';
  var CHAPEUS = [
    { id: 'nenhum', nome: 'Sem chapéu' }, { id: 'bone', nome: 'Boné' }, { id: 'cartola', nome: 'Cartola' },
    { id: 'bucket', nome: 'Chapéu bucket' }, { id: 'boina', nome: 'Boina' }, { id: 'cowboy', nome: 'Chapéu de cowboy' },
    { id: 'gorro', nome: 'Gorro' }, { id: 'festa', nome: 'Chapéu de festa' }
  ];
  var OCULOS = [
    { id: 'nenhum', nome: 'Sem óculos' }, { id: 'grau', nome: 'Óculos de grau' }, { id: 'escuros', nome: 'Óculos escuros' },
    { id: 'quadrados', nome: 'Óculos quadrados' }, { id: 'redondos', nome: 'Óculos redondos' }, { id: 'aviador', nome: 'Óculos aviador' }
  ];
  var CORES = [
    { id: 'preto', nome: 'Preto', hex: '#1d2027' }, { id: 'branco', nome: 'Branco', hex: '#f3f5f8' },
    { id: 'azul', nome: 'Azul', hex: '#1f6fe0' }, { id: 'vermelho', nome: 'Vermelho', hex: '#df2f3a' },
    { id: 'verde', nome: 'Verde', hex: '#2ea44f' }, { id: 'rosa', nome: 'Rosa', hex: '#f06aa8' },
    { id: 'amarelo', nome: 'Amarelo', hex: '#f6c12e' }, { id: 'roxo', nome: 'Roxo', hex: '#7a4fd6' },
    { id: 'marrom', nome: 'Marrom', hex: '#8a5a33' }, { id: 'cinza', nome: 'Cinza', hex: '#8b96a2' }
  ];
  /* quanto cada chapéu sobe acima do topo da cúpula (unidades do modelo): o nome flutuante do modo foto fica acima */
  var ALTURA = { nenhum: 0, bone: 0.07, cartola: 0.41, bucket: 0.12, boina: 0.16, cowboy: 0.31, gorro: 0.33, festa: 0.7 };
  var PADRAO = { chapeu: 'nenhum', corChapeu: 'azul', oculos: 'nenhum', corOculos: 'preto' };
  function existe(lista, id){ return lista.some(function(x){ return x.id === id; }); }
  function normalizar(c){
    c = c || {};
    return {
      chapeu: existe(CHAPEUS, c.chapeu) ? c.chapeu : PADRAO.chapeu, corChapeu: existe(CORES, c.corChapeu) ? c.corChapeu : PADRAO.corChapeu,
      oculos: existe(OCULOS, c.oculos) ? c.oculos : PADRAO.oculos, corOculos: existe(CORES, c.corOculos) ? c.corOculos : PADRAO.corOculos
    };
  }
  var cfg = (function(){ try { return normalizar(JSON.parse(localStorage.getItem(CHAVE) || 'null')); } catch (e) { return normalizar(); } })();
  var ouvintes = [], vestidos = [];
  function corHex(id){ for (var i = 0; i < CORES.length; i++) if (CORES[i].id === id) return CORES[i].hex; return '#1f6fe0'; }

  /* ---------- materiais: o mesmo "plástico com verniz" do Benben, com o contorno escuro por casca invertida ---------- */
  function lin(h){ return new THREE.Color(h).convertSRGBToLinear(); }
  function luz(hex){ var c = new THREE.Color(hex); return 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b; }
  function plastico(hex, o){
    o = o || {};
    return new THREE.MeshPhysicalMaterial({ color: lin(hex), roughness: o.rug != null ? o.rug : 0.34, metalness: o.metal || 0,
      clearcoat: o.verniz != null ? o.verniz : 0.9, clearcoatRoughness: 0.12, sheen: o.tecido ? 0.6 : 0, sheenRoughness: 0.6, sheenColor: o.tecido ? lin('#ffffff') : undefined,
      emissive: lin(hex).multiplyScalar(o.metal ? 0.08 : 0.22) });   // a luz interna do vidro-gelatina: a cor não escurece na sombra
  }
  function contorno(mesh, esp, hex){
    var c = lin(hex).multiplyScalar(luz(hex) > 0.6 ? 0.35 : 0.25);
    var om = new THREE.MeshBasicMaterial({ color: c, side: THREE.BackSide });
    om.customProgramCacheKey = function(){ return 'benben-contorno'; };
    om.onBeforeCompile = function(sh){
      sh.uniforms.uOut = { value: esp };
      sh.vertexShader = 'uniform float uOut;\n' + sh.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position + normal * uOut;');
    };
    mesh.add(new THREE.Mesh(mesh.geometry, om));
    return mesh;
  }
  function peca(geo, mat, esp, hex){ return contorno(new THREE.Mesh(geo, mat), esp == null ? 0.016 : esp, hex); }
  function torno(pts, seg){ return new THREE.LatheGeometry(pts.map(function(p){ return new THREE.Vector2(p[0], p[1]); }), seg || 64); }
  function suave(pts, n){ return new THREE.SplineCurve(pts.map(function(p){ return new THREE.Vector2(p[0], p[1]); })).getPoints(n || 48).map(function(v){ return [v.x, v.y]; }); }
  /* cor de detalhe (fita, aba, pompom): mais escura nas cores claras, mais clara nas escuras */
  function detalhe(hex){ var c = new THREE.Color(hex); return luz(hex) < 0.08 ? '#4a505b' : '#' + c.clone().lerp(new THREE.Color(0, 0, 0), 0.42).getHexString(); }

  /* perfil da cúpula do Benben (o mesmo de benben.js), para assentar os chapéus */
  var DOME = [[0,-0.075],[0.3,-0.081],[0.46,-0.0738],[0.515,-0.045],[0.538,0.0151],[0.54,0.0993],[0.525,0.2194],[0.48,0.3396],[0.4,0.4418],[0.28,0.5199],[0.15,0.562],[0,0.58]];
  var DOME_S = suave(DOME, 120);
  function domeR(y){
    for (var i = 1; i < DOME_S.length; i++) {
      var a = DOME_S[i - 1], b = DOME_S[i];
      if ((a[1] <= y && b[1] >= y) && a[0] >= b[0] - 0.2 && a[1] > 0) { var k = (y - a[1]) / ((b[1] - a[1]) || 1); return a[0] + (b[0] - a[0]) * k; }
    }
    return y < 0.1 ? 0.54 : 0;
  }
  /* casca que segue a cúpula, afastada `off`, de y0 até o topo (com `alto` a mais no topo) */
  function cascaCupula(y0, off, alto){
    var pts = [], n = 26, y1 = 0.58;
    for (var i = 0; i <= n; i++) {
      var y = y0 + (y1 - y0) * i / n, r = domeR(y);
      pts.push([r + off, y + (alto || 0) * Math.pow(i / n, 3)]);
    }
    pts.push([0, y1 + off + (alto || 0)]);
    return suave(pts.reverse(), 60);
  }

  /* ---------- chapéus (num grupo com a mesma escala e recuo da cúpula) ---------- */
  function chapeu(id, hex){
    var g = new THREE.Group(); g.position.z = -0.06; g.scale.z = 1.04; g.name = 'chapeu';
    if (id === 'nenhum') return g;
    var m = plastico(hex, { tecido: id === 'gorro' || id === 'boina' || id === 'bucket' }), d = detalhe(hex), md = plastico(d), esp = 0.018;
    if (id === 'bone') {
      /* copa justa na cúpula (de y 0,17 para cima), botão no topo e aba curva para a frente, acima da moldura do rosto */
      g.add(peca(torno(cascaCupula(0.17, 0.03, 0.02), 72), m, esp, hex));
      g.add(peca(new THREE.TorusGeometry(domeR(0.17) + 0.03, 0.022, 10, 72).rotateX(Math.PI / 2).translate(0, 0.17, 0), m, 0.012, hex));
      var bt = peca(new THREE.SphereGeometry(0.045, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), md, 0.01, d); bt.position.y = 0.625; g.add(bt);
      var aba = new THREE.Shape(), W = 0.42, P = 0.38;
      aba.moveTo(-W, 0); aba.bezierCurveTo(-W, P * 0.9, -W * 0.45, P, 0, P); aba.bezierCurveTo(W * 0.45, P, W, P * 0.9, W, 0); aba.lineTo(-W, 0);
      var ag = new THREE.ExtrudeGeometry(aba, { depth: 0.028, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 2, curveSegments: 24 });
      ag.rotateX(Math.PI / 2);
      var pa = ag.attributes.position;
      for (var i = 0; i < pa.count; i++) {
        var x = pa.getX(i), z = pa.getZ(i);   // z: 0 na copa → P na ponta
        pa.setY(i, pa.getY(i) - 0.55 * x * x - 0.28 * z * z);
        pa.setZ(i, z + 0.5 - 0.95 * x * x);
      }
      ag.computeVertexNormals();
      var ab = peca(ag, md, 0.012, d); ab.position.y = 0.215; g.add(ab);
    } else if (id === 'cartola') {
      g.add(peca(torno(suave([[0.44,0.345],[0.6,0.345],[0.69,0.352],[0.715,0.37],[0.69,0.39],[0.6,0.388],[0.44,0.392]], 40), 72), m, esp, hex));
      g.add(peca(torno([[0.42,0.37],[0.43,0.5],[0.415,0.7],[0.405,0.86],[0.41,0.95],[0.395,0.975],[0.3,0.982],[0,0.982]], 64), m, esp, hex));
      g.add(peca(torno([[0.432,0.4],[0.441,0.4],[0.444,0.49],[0.435,0.49]], 64), md, 0.01, d));
    } else if (id === 'bucket') {
      g.add(peca(torno(suave([[0,0.69],[0.28,0.69],[0.36,0.67],[0.405,0.6],[0.455,0.42],[0.495,0.27],[0.62,0.215],[0.72,0.165],[0.735,0.148],[0.715,0.14],[0.6,0.18],[0.49,0.225]], 70), 72), m, esp, hex));
      g.add(peca(torno([[0.462,0.34],[0.478,0.34],[0.494,0.27],[0.482,0.27]], 72), md, 0.008, d));
    } else if (id === 'boina') {
      /* boina caída para um lado, com o cabinho no topo */
      var bo = new THREE.Group(); bo.rotation.z = -0.24; bo.rotation.x = -0.06; bo.position.set(-0.04, 0.03, 0); g.add(bo);
      bo.add(peca(torno(suave([[0,0.69],[0.3,0.675],[0.52,0.61],[0.615,0.52],[0.6,0.44],[0.52,0.39],[0.47,0.36],[0.47,0.31]], 60), 72), m, esp, hex));
      bo.add(peca(torno([[0.462,0.3],[0.49,0.3],[0.495,0.37],[0.47,0.375]], 72), md, 0.01, d));
      var cab = peca(new THREE.CylinderGeometry(0.018, 0.028, 0.07, 10), md, 0.008, d); cab.position.y = 0.72; bo.add(cab);
    } else if (id === 'cowboy') {
      /* copa com o vinco no topo e aba larga com as laterais viradas para cima */
      var cg = torno(suave([[0,0.84],[0.16,0.83],[0.28,0.875],[0.37,0.87],[0.42,0.8],[0.44,0.6],[0.455,0.36]], 50), 72);
      var cp = cg.attributes.position;
      for (var j = 0; j < cp.count; j++) { var cx = cp.getX(j), cz = cp.getZ(j), cy = cp.getY(j); if (cy > 0.7) cp.setY(j, cy - 0.07 * Math.max(0, 1 - Math.abs(cx) / 0.2) * (cy - 0.7) / 0.18); cp.setZ(j, cz * (cz > 0 ? 0.92 : 1)); }
      cg.computeVertexNormals();
      g.add(peca(cg, m, esp, hex));
      var bg = torno(suave([[0.43,0.33],[0.7,0.335],[0.86,0.35],[0.885,0.365],[0.86,0.378],[0.7,0.37],[0.43,0.37]], 40), 96), bp = bg.attributes.position;
      for (var k = 0; k < bp.count; k++) { var bx = bp.getX(k), bz = bp.getZ(k), sx = Math.max(0, Math.abs(bx) - 0.42); bp.setY(k, bp.getY(k) + 1.15 * sx * sx - 0.06 * Math.max(0, bz) * Math.max(0, 0.5 - Math.abs(bx))); }
      bg.computeVertexNormals();
      g.add(peca(bg, m, esp, hex));
      g.add(peca(torno([[0.445,0.37],[0.458,0.37],[0.452,0.45],[0.44,0.45]], 72), md, 0.009, d));
    } else if (id === 'gorro') {
      /* gorro de lã: copa sobre a cúpula, barra canelada e pompom */
      g.add(peca(torno(cascaCupula(0.22, 0.045, 0.07), 72), m, esp, hex));
      var bar = torno([[domeR(0.15) + 0.05, 0.145],[domeR(0.15) + 0.07, 0.16],[domeR(0.22) + 0.075, 0.27],[domeR(0.25) + 0.055, 0.29]], 96), rp = bar.attributes.position;
      for (var q = 0; q < rp.count; q++) { var rx = rp.getX(q), rz = rp.getZ(q), a = Math.atan2(rz, rx), f = 1 + 0.012 * Math.cos(a * 36); rp.setX(q, rx * f); rp.setZ(q, rz * f); }
      bar.computeVertexNormals();
      g.add(peca(bar, m, 0.014, hex));
      var pom = peca(new THREE.IcosahedronGeometry(0.12, 2), plastico(luz(hex) > 0.7 ? '#cfd6de' : '#ffffff', { tecido: true }), 0.012, '#d0d6dd'); pom.position.y = 0.77; g.add(pom);
    } else if (id === 'festa') {
      var fe = new THREE.Group(); fe.rotation.z = 0.14; fe.position.set(0.04, 0, 0); g.add(fe);
      fe.add(peca(torno([[0.285,0.5],[0.27,0.53],[0.035,1.17],[0,1.19]], 48), m, esp, hex));
      var faixa = plastico(luz(hex) > 0.75 ? '#1f6fe0' : '#ffffff');
      [0.66, 0.82, 0.98].forEach(function(y){ var r = 0.27 - (y - 0.53) * 0.367; fe.add(peca(new THREE.TorusGeometry(r + 0.004, 0.016, 8, 48).rotateX(Math.PI / 2).translate(0, y, 0), faixa, 0.006, '#9aa3ad')); });
      var pf = peca(new THREE.IcosahedronGeometry(0.075, 2), plastico(luz(hex) > 0.75 ? '#1f6fe0' : '#ffffff', { tecido: true }), 0.01, '#c9d0d8'); pf.position.y = 1.22; fe.add(pf);
    }
    return g;
  }

  /* ---------- óculos: duas lentes na altura do olho, curvadas com o rosto; ponte e hastes até a cúpula ---------- */
  var OY = -0.262, OX = 0.19;
  function zRosto(x){ return 0.53 - 0.9 * x * x; }
  var ANG = Math.atan(1.8 * OX), CZ = zRosto(OX) + 0.058;
  function naCabeca(lado, px, py, dz){ return new THREE.Vector3(lado * (OX + px * Math.cos(ANG)), OY + py, CZ - px * Math.sin(ANG) + (dz || 0)); }
  function rRet(w, h, r, n){
    var pts = [], hw = w / 2, hh = h / 2;
    [[hw - r, hh - r, 0], [-hw + r, hh - r, 0.5], [-hw + r, -hh + r, 1], [hw - r, -hh + r, 1.5]].forEach(function(c){
      for (var i = 0; i <= n; i++) { var a = (c[2] + i / n * 0.5) * Math.PI; pts.push([c[0] + r * Math.cos(a), c[1] + r * Math.sin(a)]); }
    });
    return pts;
  }
  function contornoLente(id){
    var pts = [], i, t;
    if (id === 'grau') pts = rRet(0.27, 0.19, 0.07, 8);
    else if (id === 'escuros') pts = rRet(0.29, 0.2, 0.05, 6).map(function(p){ var s = 0.86 + 0.14 * (p[1] + 0.1) / 0.2; return [p[0] * s + (p[1] < 0 ? -0.01 : 0), p[1]]; });
    else if (id === 'quadrados') pts = rRet(0.25, 0.235, 0.035, 6);
    else if (id === 'redondos') for (i = 0; i < 48; i++) { t = i / 48 * Math.PI * 2; pts.push([0.122 * Math.cos(t), 0.122 * Math.sin(t)]); }
    else if (id === 'aviador') for (i = 0; i < 56; i++) { t = i / 56 * Math.PI * 2; var s = Math.sin(t), c = Math.cos(t); pts.push([0.142 * c + (s < 0 ? 0.012 * c * -s : 0), s >= 0 ? 0.095 * s : 0.15 * s * (0.85 + 0.25 * c)]); }
    return pts;
  }
  var LENTE = {
    grau: { esp: 0.015, tinta: '#d8f1ff', op: 0.22 }, escuros: { esp: 0.023, tinta: '#0b0f18', op: 0.86 },
    quadrados: { esp: 0.024, tinta: '#d8f1ff', op: 0.22 }, redondos: { esp: 0.013, tinta: '#e8f6ff', op: 0.2 },
    aviador: { esp: 0.011, tinta: '#2c3a2f', op: 0.62, metal: true }
  };
  function oculos(id, hex){
    var g = new THREE.Group(); g.name = 'oculos';
    if (id === 'nenhum' || !LENTE[id]) return g;
    var L = LENTE[id], pts = contornoLente(id), w = 0;
    pts.forEach(function(p){ w = Math.max(w, p[0]); });
    var aro = plastico(hex, L.metal ? { metal: 0.85, rug: 0.25, verniz: 0.4 } : {});
    var vidro = new THREE.MeshPhysicalMaterial({ color: lin(L.tinta), transparent: true, opacity: L.op, roughness: 0.05, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.02, depthWrite: false, side: THREE.DoubleSide });
    [-1, 1].forEach(function(lado){
      var loop = pts.map(function(p){ return naCabeca(lado, p[0], p[1]); });
      g.add(peca(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(loop, true), 120, L.esp, 8, true), aro, 0.008, hex));
      /* lente: o contorno preenchido, levado para a mesma curva */
      var sh = new THREE.Shape(pts.map(function(p){ return new THREE.Vector2(p[0], p[1]); })), lg = new THREE.ShapeGeometry(sh, 16), lp = lg.attributes.position;
      for (var i = 0; i < lp.count; i++) { var v = naCabeca(lado, lp.getX(i), lp.getY(i), -0.004); lp.setXYZ(i, v.x, v.y, v.z); }
      lg.computeVertexNormals();
      var lente = new THREE.Mesh(lg, vidro); lente.renderOrder = 2; g.add(lente);
      /* haste: da dobradiça (canto de fora, em cima) até a lateral da cúpula, terminando atrás com a ponta curvada */
      var dob = naCabeca(lado, w + L.esp * 0.5, 0.045);
      var haste = [dob, new THREE.Vector3(lado * (Math.abs(dob.x) + 0.035), dob.y + 0.012, dob.z - 0.05), new THREE.Vector3(lado * 0.5, -0.1, 0.24),
        new THREE.Vector3(lado * 0.552, -0.012, 0.0), new THREE.Vector3(lado * 0.538, 0.0, -0.2), new THREE.Vector3(lado * 0.44, -0.05, -0.37)];
      g.add(peca(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(haste), 48, L.metal ? 0.011 : 0.014, 8, false), aro, 0.007, hex));
      var bloco = peca(new THREE.BoxGeometry(0.03, 0.05, 0.05), aro, 0.006, hex); bloco.position.copy(dob); bloco.rotation.y = lado * ANG; g.add(bloco);
    });
    /* ponte (o aviador tem também a barra de cima) */
    var pin = naCabeca(1, -w * 0.98, 0.03), ponte = [new THREE.Vector3(-pin.x, pin.y, pin.z), new THREE.Vector3(0, pin.y + 0.03, pin.z + 0.012), pin];
    g.add(peca(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ponte), 24, L.esp * 0.9, 8, false), aro, 0.007, hex));
    if (id === 'aviador') {
      var t1 = naCabeca(1, -w * 0.7, 0.088), t2 = naCabeca(1, w * 0.6, 0.096);
      var barra = [new THREE.Vector3(-t2.x, t2.y, t2.z), new THREE.Vector3(-t1.x, t1.y, t1.z), new THREE.Vector3(0, t1.y + 0.004, t1.z + 0.01), t1, t2];
      g.add(peca(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(barra), 48, 0.009, 8, false), aro, 0.006, hex));
    }
    return g;
  }

  /* ---------- vestir ---------- */
  function descartar(obj){
    obj.traverse(function(n){ if (n.isMesh) { n.geometry.dispose(); n.material.dispose(); } });
  }
  function vestir(b, c){
    c = normalizar(c || cfg);
    var velho = b.head.getObjectByName('acessorios');
    if (velho) { b.head.remove(velho); descartar(velho); }
    var g = new THREE.Group(); g.name = 'acessorios';
    g.add(chapeu(c.chapeu, corHex(c.corChapeu)));
    g.add(oculos(c.oculos, corHex(c.corOculos)));
    b.head.add(g);
    /* o que o chapéu acrescenta à altura: a vitrine da tela inicial (O.Doll com fit) afasta a câmera para caber */
    b.tall = function(){ return ALTURA[c.chapeu] || 0; };
    return g;
  }

  /* todo Benben novo sai com a escolha salva e acompanha as mudanças */
  var criar = O.criarBenBen;
  O.criarBenBen = function(o){
    var b = criar(o);
    if (o && o.semAcessorios) return b;
    vestir(b, cfg); vestidos.push(b);
    var dispose = b.dispose;
    b.dispose = function(){ var i = vestidos.indexOf(b); if (i >= 0) vestidos.splice(i, 1); return dispose.apply(b, arguments); };
    return b;
  };

  O.acessorios = {
    CHAPEUS: CHAPEUS, OCULOS: OCULOS, CORES: CORES, PADRAO: PADRAO, alturaChapeu: function(id){ return ALTURA[id || cfg.chapeu] || 0; }, corHex: corHex, vestir: vestir, normalizar: normalizar,
    atual: function(){ return Object.assign({}, cfg); },
    definir: function(c){
      cfg = normalizar(c);
      try { localStorage.setItem(CHAVE, JSON.stringify(cfg)); } catch (e) {}
      vestidos.forEach(function(b){ vestir(b, cfg); });
      ouvintes.forEach(function(f){ try { f(Object.assign({}, cfg)); } catch (e) {} });
      return Object.assign({}, cfg);
    },
    aoMudar: function(f){ ouvintes.push(f); },
    nome: function(lista, id){ var l = lista === 'chapeu' ? CHAPEUS : lista === 'oculos' ? OCULOS : CORES; for (var i = 0; i < l.length; i++) if (l[i].id === id) return l[i].nome; return ''; }
  };
})(window.Orvalho);
