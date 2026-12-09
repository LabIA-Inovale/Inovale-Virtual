/* Cabelos dos NPCs (08/12/2026): modelos reutilizáveis e parametrizáveis, no material gelatina do kit (contorno escuro,
   cores por vértice). A cabeça do kit é uma esfera de raio 0,5 (coordenadas locais: +z é o rosto, +y o alto); os olhos
   ficam entre y −0,2 e +0,17, x até ±0,27, e o rosto fica livre em todos os estilos.

   Dois modelos:
   - "classico": a casca penteada para trás aprovada em 07/12/2026 (Ângelo, Christopher, Ricardo e o topete), sem mudanças;
   - "gerado": massa com volume e silhueta próprios, montada por azimute. Cada coluna de cabelo desce do alto da cabeça até
     a linha do cabelo (na frente) ou até o comprimento pedido (lados e costas, com pontas em mechas) e volta por dentro,
     formando um volume fechado com espessura (sem "touca" nem disco). Opções: comprimento dos lados e das costas, volume
     do alto/lados/nuca, abertura do rosto, risca, ondas, cachos, mechas, luzes, laterais raspadas e rabo de cavalo.

   Acessórios: "fone" e "tiara" abrem um sulco no alto (o arco assenta no cabelo) e o fone limita o volume sob as conchas;
   laço e flor são afastados pelo npcs.js para ficarem sobre o cabelo. Óculos: as hastes passam sob as mechas.
   Corpo: a cortina das costas nunca entra no tronco (folga calculada pelo perfil do corpo) e os lados terminam acima dos
   ombros, para não cruzar os braços. Geometria leve (~3–4 mil vértices por pessoa), uma malha e um contorno. */
(function(O){
  var PI = Math.PI, G = O.gelatina, V3 = function(x, y, z){ return new THREE.Vector3(x, y, z); };
  function lin(h){ return new THREE.Color(h).convertSRGBToLinear(); }
  function suave(a, b, x){ var k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k); }
  function raioEm(pts, y){ for (var i = 1; i < pts.length; i++) if (pts[i][1] >= y) { var a = pts[i - 1], c = pts[i], k = (y - a[1]) / ((c[1] - a[1]) || 1); return a[0] + (c[0] - a[0]) * k; } return 0; }
  function grade(NU, NV, f){
    var pos = [], idx = [];
    for (var j = 0; j <= NV; j++) for (var i = 0; i <= NU; i++) { var p = f(i / NU, j / NV); pos.push(p[0], p[1], p[2]); }
    for (j = 0; j < NV; j++) for (i = 0; i < NU; i++) { var a = j * (NU + 1) + i, b = a + 1, c = a + NU + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
    var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    g.userData.gradeLOD = [NU, NV, 1];
    return g;
  }
  function paraFora(g, cx, cy, cz){
    var p = g.attributes.position, n = g.attributes.normal, s = 0;
    for (var i = 0; i < p.count; i += 7) s += (p.getX(i) - cx) * n.getX(i) + (p.getY(i) - cy) * n.getY(i) + (p.getZ(i) - cz) * n.getZ(i);
    if (s < 0) { var ix = g.index.array; for (var k = 0; k < ix.length; k += 3) { var t = ix[k + 1]; ix[k + 1] = ix[k + 2]; ix[k + 2] = t; } g.index.needsUpdate = true; g.computeVertexNormals(); }
    return g;
  }
  function costurar(g, NU, NV){
    var n = g.attributes.normal;
    for (var j = 0; j <= NV; j++) { var a = j * (NU + 1), b = a + NU, v = V3(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize(); n.setXYZ(a, v.x, v.y, v.z); n.setXYZ(b, v.x, v.y, v.z); }
    n.needsUpdate = true; return g;
  }

  /* ================= modelo clássico (07/12/2026): casca sobre a cabeça, com linha do cabelo alta na testa, mais baixa nos
     lados e na nuca, espessura que morre na borda, volume discreto no alto e sulcos de pente correndo para trás ================= */
  function classico(o){
    var NU = 128, NV = 48, R = 0.5;
    var vol = o.volume != null ? o.volume : 0.05, frenteVol = o.frenteVol != null ? o.frenteVol : 0.05, top = o.topete ? (o.topete === true ? 1 : o.topete) : 0;
    var L = o.linha || [[0, 0.98], [0.2, 0.99], [0.42, 1.1], [0.62, 1.16], [0.86, 1.36], [1.15, 1.66], [1.4, 1.74], [1.9, 1.86], [2.5, 2.0], [PI, 2.06]];
    function linha(th){ var a = Math.abs(th); for (var i = 1; i < L.length; i++) if (a <= L[i][0]) { var k = suave(L[i - 1][0], L[i][0], a); return L[i - 1][1] + (L[i][1] - L[i - 1][1]) * k; } return L[L.length - 1][1]; }
    var cores = [], cBase = lin(o.cor || '#141419'), cBri = lin(o.brilho || '#3c3c4a'), cGris = lin(o.grisalho || '#a2a5ac'), kg = o.grisalhoK || 0;
    var g = grade(NU, NV, function(u, v){
      var th = -PI + 2 * PI * u, ph = linha(th) * v;
      var d = V3(Math.sin(ph) * Math.sin(th), Math.cos(ph), Math.sin(ph) * Math.cos(th));
      var frente = Math.max(0, Math.cos(th)), f2 = frente * frente;
      var borda = 1 - Math.pow(v, 3 + 12 * f2);
      var e = 0.012 + vol * (1 - suave(0.5, 1.45, ph));
      e += frenteVol * f2 * Math.exp(-Math.pow((ph - 0.78) / 0.34, 2));
      if (top) e += 0.085 * top * Math.pow(frente, 4) * Math.exp(-Math.pow((ph - 0.86) / 0.24, 2));
      if (o.risca != null) {   // opcional (corte social): risca lateral e o lado de cima mais cheio, caindo para o lado
        var wr = suave(0.04, 0.3, d.y * R) * suave(-0.45, 0.08, d.z * R), xr = d.x * R;
        e -= 0.7 * e * Math.exp(-Math.pow((xr - o.risca) / 0.026, 2)) * wr;
        e += 0.02 * suave(o.risca, o.risca + 0.1, xr) * wr * (1 - suave(0.14, 0.36, Math.abs(xr - o.risca)));
      }
      e *= borda; e += 0.004;
      var al = Math.atan2(d.x, d.y + 0.5);
      var fio = Math.sin(al * 34), fio2 = Math.sin(al * 13 + 1.3);
      e += 0.0025 * fio * borda;
      var c = cBase.clone().lerp(cBri, Math.max(0, 0.55 * fio + 0.35 * fio2) * (0.4 + 0.6 * Math.cos(ph * 0.6)));
      if (kg) c.lerp(cGris, kg * suave(0.45, 0.95, Math.abs(Math.sin(th))) * suave(1.0, 1.55, ph) * (0.7 + 0.3 * fio));
      cores.push(c.r, c.g, c.b);
      return [d.x * (R + e), d.y * (R + e), d.z * (R + e)];
    });
    g.setAttribute('color', new THREE.Float32BufferAttribute(cores, 3));
    paraFora(g, 0, 0, 0); costurar(g, NU, NV);
    var n = g.attributes.normal; for (var i = 0; i <= NU; i++) n.setXYZ(i, 0, 1, 0);
    return g;
  }

  /* ================= modelo gerado ================= */
  /* direções de referência para cachos (pontos espalhados por igual na esfera) */
  var LOBOS = (function(){ var out = [], N = 120, ga = PI * (3 - Math.sqrt(5)); for (var i = 0; i < N; i++) { var y = 1 - 2 * (i + 0.5) / N, r = Math.sqrt(1 - y * y), a = i * ga; out.push(V3(Math.cos(a) * r, y, Math.sin(a) * r)); } return out; })();
  function lobos(d, raio){   // 0..1: relevo de cachos redondos (o mais próximo manda)
    var m = 0, c = Math.cos(raio);
    for (var i = 0; i < LOBOS.length; i++) { var k = d.dot(LOBOS[i]); if (k > c) { var t = 1 - Math.acos(Math.min(1, k)) / raio; if (t > m) m = t; } }
    return Math.sqrt(m * (2 - m));   // perfil arredondado
  }
  /* linha do cabelo (y local por azimute; 0 = testa, π = nuca), a mesma do modelo clássico */
  var LINHA = [[0, 0.95], [0.2, 0.97], [0.42, 1.08], [0.62, 1.16], [0.86, 1.36], [1.15, 1.66], [1.4, 1.74], [1.9, 1.86], [2.5, 2.0], [PI, 2.06]];
  function linhaPh(th, L){ var a = Math.abs(th); for (var i = 1; i < L.length; i++) if (a <= L[i][0]) { var k = suave(L[i - 1][0], L[i][0], a); return L[i - 1][1] + (L[i][1] - L[i - 1][1]) * k; } return L[L.length - 1][1]; }

  function gerado(o, torso){
    var R = 0.5, NU = o.nu || 84, NO = 30, NC = 3, NI = 12, NV = NO + (NC - 1) + NI - 1;
    var topo = o.topo != null ? o.topo : 0.065, lado = o.lado != null ? o.lado : 0.04, nuca = o.nuca != null ? o.nuca : lado;
    var frenteV = o.frente || 0, face = o.face != null ? o.face : 0.95, yLado = o.yLado, yCostas = o.yCostas != null ? o.yCostas : o.yLado;
    var tPonta = o.tPonta || 0.045, pontas = o.pontas != null ? o.pontas : 0.05, mechas = o.mechas || 16, abre = o.abre || 0;
    var cachos = o.cachos || 0, raioCacho = o.raioCacho || 0.26, ondas = o.ondas || 0, fios = o.fios != null ? o.fios : 0.003, dirFios = o.dirFios || 'queda';
    var risca = o.risca, rasp = o.raspado, faixa = o.faixa, conchas = o.conchas, L = o.linha || LINHA;
    var cBase = lin(o.cor || '#141419'), cBri = lin(o.brilho || o.cor || '#3c3c4a'), cLuz = o.luzes ? lin(o.luzes) : null, cRasp = cBase.clone().multiplyScalar(0.42).lerp(lin('#55504a'), 0.35);
    var yEq = -0.03, phEq = Math.acos(yEq / R), testa = V3(0, 0.55, 0.83).normalize();
    var temCortina = yLado != null;
    function pendura(th){ return temCortina ? suave(face - 0.25, face + 0.2, Math.abs(th)) : 0; }
    var franja = o.franja;   // { lado: ±1, y, larg }: mecha caída sobre a testa, do lado mais cheio (acima dos olhos)
    function yFim(th){
      var yl = R * Math.cos(linhaPh(th, L)), h = pendura(th);
      if (franja) { var kf = th * franja.lado, alvo = franja.y + 0.09 * suave(0.35, -0.2, kf), wf = suave(-0.25, 0.08, kf) * suave(franja.larg + 0.1, franja.larg - 0.25, kf); yl += (Math.min(yl, alvo) - yl) * wf; }
      if (!h) return yl;
      var yc = yLado + (yCostas - yLado) * suave(1.7, 2.35, Math.abs(th));
      yc -= pontas * Math.pow(0.5 + 0.5 * Math.cos(th * mechas), 6);           // pontas em mechas
      return yl + (yc - yl) * h;
    }
    var tmp = V3();
    /* espessura sobre a esfera na direção d (θ = azimute, ph = ângulo a partir do alto) */
    function esp(d, th, ph){
      var a = Math.abs(th), f2 = Math.pow(Math.max(0, Math.cos(th)), 2);
      var e = lado + (topo - lado) * (1 - suave(0.35, 1.35, ph));
      e += (nuca - lado) * suave(1.8, 2.6, a) * suave(0.7, 1.5, ph);
      e += frenteV * f2 * Math.exp(-Math.pow((ph - 0.75) / 0.32, 2));
      if (risca != null) {                                                       // risca: sulco do alto até a testa e um lado mais cheio
        var w = suave(0.05, 0.3, d.y) * suave(-0.45, 0.05, d.z), x = d.x * R;
        e -= 0.75 * e * Math.exp(-Math.pow((x - risca) / 0.03, 2)) * w;
        e += 0.018 * suave(risca, risca + 0.12, x) * w * (1 - suave(0.18, 0.4, Math.abs(x - risca)));
      }
      if (ondas) { var af = Math.acos(Math.max(-1, Math.min(1, d.dot(testa)))); e += ondas * Math.sin(af * 11) * suave(0.1, 0.5, af); }
      if (cachos) e += cachos * (lobos(d, raioCacho) - 0.35);
      if (fios) { var al = dirFios === 'tras' ? Math.atan2(d.x, d.y + 0.5) : th; e += fios * Math.sin(al * (dirFios === 'tras' ? 34 : 46)); }
      if (rasp && a > rasp.de && a < rasp.ate) {                                 // laterais raspadas: só a sombra do cabelo
        var kr = suave(rasp.y + 0.05, rasp.y - 0.03, d.y * R) * suave(rasp.de, rasp.de + 0.2, a) * suave(rasp.ate, rasp.ate - 0.2, a);
        e = e + ((rasp.e || 0.014) - e) * kr;
      }
      if (faixa) { var kf = Math.exp(-Math.pow(d.z * R / faixa.larg, 2)) * suave(0.0, 0.2, d.y * R); e = e + (Math.min(e, faixa.max) - e) * kf; }
      if (conchas && Math.abs(d.x) > 0.6 && Math.abs(d.y) < 0.5 && Math.abs(d.z) < 0.45) e = Math.min(e, conchas);
      return Math.max(0.004, e);
    }
    function raspK(th, y){ if (!rasp) return 0; var a = Math.abs(th); return a > rasp.de && a < rasp.ate ? suave(rasp.y + 0.05, rasp.y - 0.03, y) * suave(rasp.de, rasp.de + 0.2, a) * suave(rasp.ate, rasp.ate - 0.2, a) : 0; }

    var pos = new Float32Array((NU + 1) * (NV + 1) * 3), cor = new Float32Array((NU + 1) * (NV + 1) * 3);
    function reamostrar(pts, n){   // polilinha → n pontos igualmente espaçados
      var ac = [0]; for (var i = 1; i < pts.length; i++) ac.push(ac[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
      var T = ac[ac.length - 1] || 1, out = [], j = 1;
      for (var k = 0; k < n; k++) { var s = T * k / (n - 1); while (j < ac.length - 1 && ac[j] < s) j++; var t = (s - ac[j - 1]) / ((ac[j] - ac[j - 1]) || 1); out.push([pts[j - 1][0] + (pts[j][0] - pts[j - 1][0]) * t, pts[j - 1][1] + (pts[j][1] - pts[j - 1][1]) * t, pts[j - 1][2] + (pts[j][2] - pts[j - 1][2]) * t]); }
      return out;
    }
    for (var i = 0; i <= NU; i++) {
      var th = -PI + 2 * PI * (i % NU) / NU, s = Math.sin(th), c = Math.cos(th), h = pendura(th), yE = yFim(th);
      /* perfil no plano do meridiano: [ρ, y, peso de cor] */
      var ext = [], phS = yE >= yEq ? Math.acos(Math.max(-1, Math.min(1, yE / R))) : phEq;
      for (var k = 0; k <= 40; k++) {
        var ph = phS * k / 40; tmp.set(Math.sin(ph) * s, Math.cos(ph), Math.sin(ph) * c);
        var e = esp(tmp, th, ph);
        e *= 1 - (1 - h) * suave(phS - 0.3, phS, ph) * 0.62;                    // borda firme na linha do cabelo (sem brigar com a pele)
        e = Math.max(e, 0.014);
        ext.push([(R + e) * Math.sin(ph), (R + e) * Math.cos(ph), 1]);
      }
      if (yE < yEq) {                                                            // cortina: desce dos lados e das costas
        var r0 = ext[ext.length - 1][0], y0 = ext[ext.length - 1][1];
        for (k = 1; k <= 26; k++) {
          var y = y0 + (yE - y0) * k / 26, q = (y - y0) / ((yE - y0) || 1), r = r0 * (1 + abre * q * q - 0.035 * Math.sin(PI * q));
          if (cachos) { tmp.set(r * s, y, r * c).normalize(); r += cachos * 0.8 * (lobos(tmp, raioCacho) - 0.35); }
          if (fios) r += fios * 1.3 * Math.sin(th * 46) * h;
          r = Math.max(r, torso(y) + 0.06);                                       // nunca dentro do tronco
          ext.push([r, y, 1]);
        }
      }
      var t = 0.012 + (tPonta - 0.012) * h, fim = ext[ext.length - 1];
      var cap = [[fim[0] - t * 0.5, fim[1] - t * 0.32, 0.8], [fim[0] - t, fim[1] + 0.004, 0.6]];
      var dentro = [];                                                           // volta por dentro (na cabeça, escondida)
      for (k = ext.length - 1; k >= 0; k -= 2) { var p = ext[k]; dentro.push(p[1] > yEq + 0.02 ? [p[0] / Math.hypot(p[0], p[1]) * 0.44, p[1] / Math.hypot(p[0], p[1]) * 0.44, 0.5] : [Math.max(0.3, p[0] - t), p[1], 0.5]); }
      var A = reamostrar(ext.map(function(p){ return [p[0], p[1], p[2]]; }), NO), B = reamostrar(dentro, NI);
      var col = A.concat(cap.slice(0, NC - 1)).concat(B);
      for (var j = 0; j <= NV; j++) {
        var P = col[Math.min(col.length - 1, j)], ix = (j * (NU + 1) + i) * 3;
        pos[ix] = P[0] * s; pos[ix + 1] = P[1]; pos[ix + 2] = P[0] * c;
        /* cor: brilho de mechas, luzes, sombra embaixo e por dentro, laterais raspadas mais escuras */
        var fio = Math.sin(th * 23 + 1.7 * Math.sin(th * 5)), cc = cBase.clone().lerp(cBri, Math.max(0, fio) * 0.6 * suave(-0.6, 0.45, P[1]));
        if (cLuz) cc.lerp(cLuz, 0.85 * Math.pow(0.5 + 0.5 * Math.sin(th * 9 + 2.1 * Math.sin(th * 3)), 5) * (P[2] > 0.9 ? 1 : 0.4));
        var kr = raspK(th, P[1]); if (kr) cc.lerp(cRasp, kr);
        cc.multiplyScalar((0.8 + 0.2 * suave(-0.9, 0.45, P[1])) * (P[2] < 0.9 ? 0.55 : 1));
        cor[ix] = cc.r; cor[ix + 1] = cc.g; cor[ix + 2] = cc.b;
      }
    }
    var idx = [];
    for (j = 0; j < NV; j++) for (i = 0; i < NU; i++) { var a0 = j * (NU + 1) + i, b0 = a0 + 1, c0 = a0 + NU + 1, d0 = c0 + 1; idx.push(a0, c0, b0, b0, c0, d0); }
    var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(cor, 3)); g.setIndex(idx);
    g.computeVertexNormals(); costurar(g, NU, NV);   // o enrolamento (a, c, b) já dá normais para fora (casca externa e interna)
    var n = g.attributes.normal; for (i = 0; i <= NU; i++) n.setXYZ(i, 0, 1, 0);
    return g;
  }

  /* rabo de cavalo: tubo afinando, preso atrás da cabeça, com elástico */
  function rabo(o, cBase){
    var base = V3().fromArray(o.base || [0, 0.16, -0.47]), pts = [base].concat((o.pontos || [[0, 0.06, -0.66], [0, -0.22, -0.76], [0, -0.58, -0.72]]).map(function(p){ return V3().fromArray(p); }));
    var cur = new THREE.CatmullRomCurve3(pts), R0 = o.raio || 0.1, NU = 14, NV = 26, X = V3(1, 0, 0), cores = [], cb = lin(o.cor || cBase), cbr = lin(o.brilho || o.cor || cBase);
    function raio(v){ return R0 * (0.72 + 0.5 * Math.sin(PI * Math.min(1, v * 1.3 + 0.08))) * (1 - 0.86 * Math.pow(v, 2.4)); }
    var g = grade(NU, NV, function(u, v){
      var C = cur.getPointAt(v), T = cur.getTangentAt(v), N = V3().crossVectors(T, X).normalize(), B = V3().crossVectors(T, N), a = u * 2 * PI;
      var r = raio(v) * (1 + 0.07 * Math.sin(a * 6 + v * 4));
      var cc = cb.clone().lerp(cbr, Math.max(0, Math.sin(a * 6 + v * 4)) * 0.6); cc.multiplyScalar(0.82 + 0.18 * (1 - v)); cores.push(cc.r, cc.g, cc.b);
      return [C.x + r * (Math.cos(a) * N.x + Math.sin(a) * B.x), C.y + r * (Math.cos(a) * N.y + Math.sin(a) * B.y), C.z + r * (Math.cos(a) * N.z + Math.sin(a) * B.z)];
    });
    g.setAttribute('color', new THREE.Float32BufferAttribute(cores, 3));
    var meio = cur.getPointAt(0.5); paraFora(g, meio.x, meio.y, meio.z); costurar(g, NU, NV);
    var v0 = 0.1, Cv = cur.getPointAt(v0), Tv = cur.getTangentAt(v0);
    var el = new THREE.TorusGeometry(raio(v0) + 0.012, 0.024, 8, 20); el.lookAt(Tv); el.translate(Cv.x, Cv.y, Cv.z);
    return { geo: g, elastico: el };
  }

  /* ================= estilos (parâmetros por cima dos padrões; cada pessoa ainda pode ajustar cor, volume etc.) ================= */
  var ESTILOS = {
    'penteado-tras': { modelo: 'classico' },
    topete: { modelo: 'classico', topete: 1 },
    social: { modelo: 'classico', volume: 0.04, frenteVol: 0.03, risca: -0.14 },
    'liso-curto': { topo: 0.06, lado: 0.045, nuca: 0.05, yLado: -0.3, yCostas: -0.38, tPonta: 0.04, pontas: 0.04, linha: [[0, 0.9], [0.3, 0.95], [0.6, 1.2], [PI, 2.0]] },
    'liso-medio': { topo: 0.06, lado: 0.045, nuca: 0.05, yLado: -0.44, yCostas: -0.62, tPonta: 0.045, pontas: 0.05, linha: [[0, 0.9], [0.3, 0.95], [0.6, 1.2], [PI, 2.0]] },
    'liso-comprido': { topo: 0.06, lado: 0.045, nuca: 0.055, yLado: -0.5, yCostas: -0.98, tPonta: 0.05, pontas: 0.06, abre: 0.08, linha: [[0, 0.9], [0.3, 0.95], [0.6, 1.2], [PI, 2.0]] },
    cacheado: { topo: 0.12, lado: 0.1, nuca: 0.1, yLado: -0.3, yCostas: -0.46, face: 1.02, cachos: 0.08, raioCacho: 0.2, tPonta: 0.09, pontas: 0, abre: 0.05, fios: 0, linha: [[0, 0.86], [0.4, 0.95], [0.7, 1.2], [PI, 2.0]] },
    'ondulado-tras': { topo: 0.085, lado: 0.035, nuca: 0.05, frente: 0.07, ondas: 0.011, cachos: 0.006, raioCacho: 0.22, face: 2.35, yLado: -0.1, yCostas: -0.3, tPonta: 0.04, pontas: 0.03, mechas: 22, dirFios: 'tras', fios: 0.002,
      linha: [[0, 0.86], [0.2, 0.9], [0.42, 0.97], [0.62, 1.01], [0.86, 1.16], [1.15, 1.48], [1.4, 1.7], [1.9, 1.86], [2.5, 2.0], [PI, 2.06]] },
    'rabo-raspado': { topo: 0.075, lado: 0.04, nuca: 0.06, frente: 0.04, raspado: { y: 0.18, de: 0.55, ate: 2.35, e: 0.014 }, dirFios: 'tras', fios: 0.003,
      linha: [[0, 0.9], [0.42, 0.98], [0.62, 1.1], [0.86, 1.55], [1.4, 1.85], [2.5, 2.0], [PI, 2.06]],
      rabo: { base: [0, 0.16, -0.47], pontos: [[0, 0.06, -0.66], [0, -0.22, -0.77], [0, -0.6, -0.74]], raio: 0.1 } }
  };

  function material(o){
    var m = G.jelly({ top: 0.6, bot: 0.3 }); m.vertexColors = true;
    /* brilho de cabelo penteado, sem o reflexo de vidro do kit (que deixava o preto cinza) */
    m.clearcoat = 0.55; m.clearcoatRoughness = 0.3; m.roughness = 0.55; m.envMapIntensity = 0.35;
    return m;
  }
  function malha(geo, m, o){
    var mesh = new THREE.Mesh(geo, m), om = G.outline(mesh, 0.014);
    G.pintar(m, G.paleta(['#ffffff', '#000000', '#1c1c24']), om);
    om.color.copy(lin(o.contorno || '#040406'));
    return mesh;
  }

  /* criar(boneco, opções): prende o cabelo na cabeça do boneco e devolve o objeto (Mesh ou Group) */
  function criar(b, o){
    o = Object.assign({}, ESTILOS[o.estilo || 'penteado-tras'] || {}, o);
    var m = material(o);
    if (o.modelo === 'classico') { var mc = malha(classico(o), m, o); b.head.add(mc); return mc; }
    var B = O.paleta.BODIES[(b.cfg && b.cfg().body) || 'jujuba'] || O.paleta.BODIES.jujuba, headY = B.headY;
    var torso = function(y){ return raioEm(B.pts, headY + y) * (o.torsoK || 1); };
    if (o.acessorio === 'fone') { o.faixa = o.faixa || { larg: 0.075, max: 0.006 }; o.conchas = o.conchas || 0.07; }
    if (o.acessorio === 'tiara') o.faixa = o.faixa || { larg: 0.06, max: 0.02 };
    var grupo = new THREE.Group(); grupo.name = 'cabelo';
    grupo.add(malha(gerado(o, torso), m, o));
    if (o.rabo) {
      var rb = rabo(Object.assign({ cor: o.cor, brilho: o.brilho }, o.rabo), o.cor || '#141419');
      grupo.add(malha(rb.geo, m, o));
      var em = G.jelly({ top: 0.1, bot: -0.1 }), el = new THREE.Mesh(rb.elastico, em); G.pintar(em, G.paleta(['#2b3140', '#0c0f16', '#5a6478']), G.outline(el, 0.008)); grupo.add(el);
    }
    b.head.add(grupo); return grupo;
  }

  O.cabelos = { ESTILOS: ESTILOS, criar: criar, classico: classico };
})(window.Orvalho);
