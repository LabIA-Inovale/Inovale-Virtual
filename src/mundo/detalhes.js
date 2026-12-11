/* LOD das malhas paramétricas distantes. Amostra os vértices originais, conservando
   UVs, normais, cores, materiais e a geometria de referência para a câmera de selfie. */
(function(O){
  function grade(g){
    if (g.userData.gradeLOD) return g.userData.gradeLOD;
    var p = g.parameters;
    if (!p) return null;
    switch (g.type) {
      case 'SphereGeometry': return [p.widthSegments, p.heightSegments, 1];
      case 'LatheGeometry': return [p.points.length - 1, p.segments, 1];
      case 'TorusGeometry': return [p.tubularSegments, p.radialSegments, 1];
      case 'TubeGeometry': return [p.radialSegments, p.tubularSegments, 1];
    }
    return null;
  }

  function simplificar(g, dimensoes){
    var x = dimensoes[0], y = dimensoes[1], faces = dimensoes[2], largura = x + 1, area = largura * (y + 1);
    var nx = Math.min(x, Math.max(7, Math.ceil(x * 0.53))), ny = Math.min(y, Math.max(7, Math.ceil(y * 0.53)));
    if (faces === 6) nx = ny = Math.min(x, 3);
    if (nx === x && ny === y) return null;
    var nl = nx + 1, na = nl * (ny + 1), total = na * faces, vertices = new Uint32Array(total);
    var remapa = new Uint32Array(area * faces), a, b, f;
    for (f = 0; f < faces; f++) {
      for (b = 0; b <= ny; b++) for (a = 0; a <= nx; a++) {
        vertices[f * na + b * nl + a] = f * area + Math.round(b * y / ny) * largura + Math.round(a * x / nx);
      }
      for (b = 0; b <= y; b++) for (a = 0; a <= x; a++) {
        remapa[f * area + b * largura + a] = f * na + Math.round(b * ny / y) * nl + Math.round(a * nx / x);
      }
    }
    var indice = new (total > 65536 ? Uint32Array : Uint16Array)(g.index.count), n = 0, orig = g.index.array;
    for (var i = 0; i < orig.length; i += 3) {
      a = remapa[orig[i]]; b = remapa[orig[i + 1]]; var c = remapa[orig[i + 2]];
      if (a === b || b === c || a === c) continue;
      indice[n++] = a; indice[n++] = b; indice[n++] = c;
    }
    var geo = new THREE.BufferGeometry();
    geo.setIndex(new THREE.BufferAttribute(indice.slice(0, n), 1));
    Object.keys(g.attributes).forEach(function(k){
      var attr = g.attributes[k], src = attr.array, tam = attr.itemSize;
      var dst = new src.constructor(total * tam);
      for (var i = 0; i < total; i++) {
        for (var j = 0; j < tam; j++) dst[i * tam + j] = src[vertices[i] * tam + j];
      }
      geo.setAttribute(k, new THREE.BufferAttribute(dst, tam, attr.normalized));
    });
    geo.boundingSphere = g.boundingSphere && g.boundingSphere.clone();
    geo.boundingBox = g.boundingBox && g.boundingBox.clone();
    return geo;
  }

  /* versão reduzida de uma geometria paramétrica (ou null se não houver ganho), guardada na própria geometria */
  O.simplificarGeo = function(g){
    if (g.userData.lodReduzida !== undefined) return g.userData.lodReduzida;
    var d = grade(g), r = null;
    if (d && g.index && (d[0] + 1) * (d[1] + 1) * d[2] === g.attributes.position.count &&
        !Object.keys(g.attributes).some(function(k){ return !g.attributes[k].array || g.attributes[k].isInterleavedBufferAttribute; })) r = simplificar(g, d);
    return (g.userData.lodReduzida = r);
  };

  O.criarDetalhes = function(){
    var entradas = [], variantes = new Map(), cursor = 0, mudou = false;
    function adicionar(root, esfera, fonte, longe, perto){
      var malhas = [];
      root.traverse(function(o){
        if (!o.isMesh || !o.geometry || !o.geometry.index || Array.isArray(o.material) || o.userData.assadoEm) return;   // peça assada: o LOD é o do boneco (npcs.js)
        var g = fonte || o.geometry, d = grade(g);
        if (!d || (d[0] + 1) * (d[1] + 1) * d[2] !== g.attributes.position.count ||
            Object.keys(g.attributes).some(function(k){ return !g.attributes[k].array || g.attributes[k].isInterleavedBufferAttribute; })) return;
        if (!variantes.has(g)) variantes.set(g, { grade: d, reduzida: undefined });
        malhas.push({ malha: o, original: o.geometry, fonte: g, versao: variantes.get(g), reduzida: null });
      });
      if (malhas.length) entradas.push({ root: root, esfera: esfera, malhas: malhas, longe: longe, perto: perto, cels: new Map() });
    }
    function original(){
      if (!mudou) return;
      entradas.forEach(function(e){ e.malhas.forEach(function(m){
        m.malha.geometry = m.original; delete m.malha.userData.originalLOD;
      }); });
      mudou = false;
    }
    function atualizar(cam, nivel){
      if (!nivel) { original(); return; }
      var fez = false;
      for (var i = 0; i < entradas.length; i++) {
        var e = entradas[(cursor + i) % entradas.length], d = e.esfera ?
          Math.max(0, cam.distanceTo(e.esfera.center) - e.esfera.radius) : cam.distanceTo(e.root.position);
        var reduz = e.reduz ? d >= e.perto[nivel - 1] : d >= e.longe[nivel - 1];
        e.reduz = reduz;
        for (var j = 0; j < e.malhas.length; j++) {
          var m = e.malhas[j], v = m.versao, o = m.malha;
          if (reduz && e.root.visible && v.reduzida === undefined && !fez) {
            fez = true; v.reduzida = simplificar(m.fonte, v.grade);
          }
          if (reduz && v.reduzida && !m.reduzida) {
            m.reduzida = v.reduzida;
            if (e.esfera) {
              m.reduzida = e.cels.get(v);
              if (!m.reduzida) {
                m.reduzida = new THREE.BufferGeometry();
                m.reduzida.setIndex(v.reduzida.index);
                Object.keys(v.reduzida.attributes).forEach(function(k){ m.reduzida.setAttribute(k, v.reduzida.attributes[k]); });
                m.reduzida.boundingSphere = e.esfera;
                e.cels.set(v, m.reduzida);
              }
            }
          }
          var alvo = reduz && m.reduzida || m.original;
          if (o.geometry === alvo) continue;
          o.geometry = alvo;
          if (alvo === m.original) delete o.userData.originalLOD;
          else { o.userData.originalLOD = m.original; mudou = true; }
        }
      }
      if (entradas.length) cursor = (cursor + 1) % entradas.length;
    }
    function dispose(){
      original();
      entradas.forEach(function(e){ e.cels.forEach(function(g){ g.dispose(); }); });
      variantes.forEach(function(v){ if (v.reduzida) v.reduzida.dispose(); });
    }
    return { adicionar: adicionar, atualizar: atualizar, original: original, dispose: dispose };
  };

  /* Somente paredes sólidas, sem vãos, entram aqui. O retângulo na parede tem
     de conter a projeção inteira da caixa, com margem. A caixa pode cruzar
     portas, ficar atrás de vidro ou aparecer numa quina sem ser descartada. */
  O.criarOcultacao = function(paredes){
    var itens = [], ativos = false, frustum = new THREE.Frustum(), proj = new THREE.Matrix4();
    function incluir(objeto, caixa){ itens.push({ objeto: objeto, caixa: caixa }); }
    function encobre(p, cam, caixa){
      var n = p.normal, u = p.lateral;
      var dc = p.plano - cam[n], a = caixa.min[n] - p.plano, b = caixa.max[n] - p.plano;
      if (dc > 0.08 ? a < 0.08 : dc < -0.08 ? b > -0.08 : true) return false;
      dc = Math.abs(dc);
      var t0 = dc / (dc + Math.max(Math.abs(a), Math.abs(b)));
      var t1 = dc / (dc + Math.min(Math.abs(a), Math.abs(b)));
      var u0 = caixa.min[u] - cam[u], u1 = caixa.max[u] - cam[u];
      if (cam[u] + u0 * (u0 < 0 ? t1 : t0) < p.u0 || cam[u] + u1 * (u1 > 0 ? t1 : t0) > p.u1) return false;
      var y0 = caixa.min.y - cam.y, y1 = caixa.max.y - cam.y;
      return cam.y + y0 * (y0 < 0 ? t1 : t0) >= p.y0 && cam.y + y1 * (y1 > 0 ? t1 : t0) <= p.y1;
    }
    function visivel(o, mostrar){
      if (mostrar && o.userData.ocultoRender) { o.visible = true; delete o.userData.ocultoRender; }
      if (!mostrar && o.visible) { o.visible = false; o.userData.ocultoRender = true; }
    }
    function atualizar(camera, nivel){
      if (!nivel) {
        if (ativos) itens.forEach(function(i){ visivel(i.objeto, true); });
        ativos = false; return;
      }
      camera.updateMatrixWorld();
      frustum.setFromProjectionMatrix(proj.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      var cam = camera.position;
      ativos = true;
      itens.forEach(function(i){
        var ver = frustum.intersectsBox(i.caixa);
        if (ver && nivel >= 1) {   // paredes: a partir do nível 1 (o teste só descarta o que fica inteiro atrás de parede sólida)
          for (var p = 0; p < paredes.length; p++) {
            if (encobre(paredes[p], cam, i.caixa)) { ver = false; break; }
          }
        }
        visivel(i.objeto, ver);
      });
    }
    return { incluir: incluir, atualizar: atualizar };
  };
})(window.Orvalho);
