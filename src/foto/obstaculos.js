/* Caixas no mundo para selecionar malhas; células locais para selecionar triângulos dos lotes grandes.
   As caixas servem só para descartar candidatos. O resultado vem da interseção com os triângulos originais. */
(function(O){
  var indices = new WeakMap(), MIN_TRIANGULOS = 512, TRIANGULOS_POR_QUADRO = 4096, BLOCO = 192 * 3;

  function indiceLocal(o, g){
    if (o.isSkinnedMesh || Array.isArray(o.material) || o.getVertexPosition !== THREE.Mesh.prototype.getVertexPosition ||
        (!o.isInstancedMesh && o.raycast !== THREE.Mesh.prototype.raycast)) return null;
    var pos = g.attributes.position, faces = g.index;
    var total = faces ? faces.count : pos.count;
    if (total < MIN_TRIANGULOS * 3 || g.drawRange.start !== 0 || g.drawRange.count < total ||
        g.morphAttributes.position || pos.isInterleavedBufferAttribute || !(pos.array instanceof Float32Array) ||
        pos.normalized || pos.itemSize !== 3) return null;
    var i = indices.get(g), versaoFaces = faces ? faces.version : 0;
    if (i && i.pos === pos && i.faces === faces && i.versao === pos.version && i.versaoFaces === versaoFaces) return i;
    var caixa = g.boundingBox, tam = caixa.getSize(new THREE.Vector3()), maior = Math.max(tam.x, tam.y, tam.z);
    var div = Math.min(16, Math.ceil(Math.cbrt(total / 60)));
    var nx = maior ? Math.max(1, Math.round(div * tam.x / maior)) : 1;
    var ny = maior ? Math.max(1, Math.round(div * tam.y / maior)) : 1;
    var nz = maior ? Math.max(1, Math.round(div * tam.z / maior)) : 1;
    i = {
      pos: pos, faces: faces, versao: pos.version, versaoFaces: versaoFaces, total: total - total % 3,
      cursor: 0, grade: [], celulas: [], min: caixa.min.clone(), nx: nx, ny: ny, nz: nz,
      fx: tam.x ? nx / (3 * tam.x) : 0, fy: tam.y ? ny / (3 * tam.y) : 0, fz: tam.z ? nz / (3 * tam.z) : 0
    };
    indices.set(g, i);
    return i;
  }

  function indexar(i, max){
    var inicio = i.cursor, fim = Math.min(i.total, inicio + max * 3);
    var pos = i.pos.array, faces = i.faces && i.faces.array, ox = i.min.x * 3, oy = i.min.y * 3, oz = i.min.z * 3;
    for (var k = inicio; k < fim; k += 3) {
      var a = faces ? faces[k] * 3 : k * 3, b = faces ? faces[k + 1] * 3 : a + 3, c = faces ? faces[k + 2] * 3 : a + 6;
      var ax = pos[a], ay = pos[a + 1], az = pos[a + 2];
      var bx = pos[b], by = pos[b + 1], bz = pos[b + 2];
      var cx = pos[c], cy = pos[c + 1], cz = pos[c + 2];
      var x = Math.min(i.nx - 1, Math.max(0, Math.floor((ax + bx + cx - ox) * i.fx)));
      var y = Math.min(i.ny - 1, Math.max(0, Math.floor((ay + by + cy - oy) * i.fy)));
      var z = Math.min(i.nz - 1, Math.max(0, Math.floor((az + bz + cz - oz) * i.fz)));
      var chave = x + i.nx * (y + i.ny * z), cel = i.grade[chave];
      if (!cel) {
        cel = i.grade[chave] = { caixa: new THREE.Box3(), tris: [] };
        i.celulas.push(cel);
      }
      cel.tris.push(k);
      var min = cel.caixa.min, maximo = cel.caixa.max;
      min.set(Math.min(min.x, ax, bx, cx), Math.min(min.y, ay, by, cy), Math.min(min.z, az, bz, cz));
      maximo.set(Math.max(maximo.x, ax, bx, cx), Math.max(maximo.y, ay, by, cy), Math.max(maximo.z, az, bz, cz));
    }
    i.cursor = fim;
    if (fim === i.total) i.grade = i.blocos = null;
    return (fim - inicio) / 3;
  }

  /* Enquanto a grade fina é preenchida, descarta blocos inteiros do restante.
     Os lotes guardam peças vizinhas juntas e o limite é calculado pelos vértices
     originais. Assim a primeira órbita continua exata sem rever todo o lote a cada raio. */
  function blocosRestantes(i){
    var blocos = [], pos = i.pos.array, faces = i.faces && i.faces.array;
    for (var inicio = i.cursor; inicio < i.total; inicio += BLOCO) {
      var fim = Math.min(inicio + BLOCO, i.total), caixa = new THREE.Box3(), min = caixa.min, max = caixa.max;
      for (var k = inicio; k < fim; k++) {
        var p = (faces ? faces[k] : k) * 3, x = pos[p], y = pos[p + 1], z = pos[p + 2];
        min.set(Math.min(min.x, x), Math.min(min.y, y), Math.min(min.z, z));
        max.set(Math.max(max.x, x), Math.max(max.y, y), Math.max(max.z, z));
      }
      blocos.push({ inicio: inicio, fim: fim, caixa: caixa });
    }
    return blocos;
  }

  O.criarObstaculosFoto = function(cena, jogador){
    var registros = [], perto = [], hits = [];
    var area = new THREE.Sphere(), ponto = new THREE.Vector3();
    var proxy = new THREE.Mesh();
    var local = new THREE.Matrix4(), inversa = new THREE.Matrix4(), raioLocal = new THREE.Ray();
    var va = new THREE.Vector3(), vb = new THREE.Vector3(), vc = new THREE.Vector3(), acerto = new THREE.Vector3();

    cena.traverse(function(o){
      if (!o.isMesh || !o.geometry || !o.geometry.attributes.position) return;
      for (var p = o; p; p = p.parent) if (p === jogador || p.userData.soRender) return;
      registros.push({ objeto: o, mundo: new THREE.Matrix4(), caixa: new THREE.Box3(),
        existe: false, proximo: false, instancias: null, versao: -1, geometria: null });
    });

    function visivel(o){
      for (var p = o; p; p = p.parent) if (!p.visible && !p.userData.originalDaCelula && !p.userData.ocultoRender) return false;
      var m = o.material;
      return m && (Array.isArray(m) ? m.some(function(x){ return x.visible; }) : m.visible);
    }

    function atualizar(centro, raio){
      var mudou = false, restante = TRIANGULOS_POR_QUADRO;
      area.center.copy(centro); area.radius = raio;
      perto.length = 0;
      registros.forEach(function(r){
        var o = r.objeto, houveMudanca = false, proximo = false;
        if (visivel(o)) {
          var inst = o.isInstancedMesh, geo = o.userData.originalLOD || o.geometry, versao = inst ? o.instanceMatrix.version : -1;
          var usaCaixa = !o.isSkinnedMesh;
          var pos = geo.attributes.position, versaoPos = pos.version, versaoFaces = geo.index ? geo.index.version : -1;
          houveMudanca = !usaCaixa || !r.existe || r.geometria !== geo || r.material !== o.material || r.lado !== o.material.side ||
            r.versaoPos !== versaoPos || r.faces !== geo.index || r.versaoFaces !== versaoFaces ||
            r.inicio !== geo.drawRange.start || r.total !== geo.drawRange.count ||
            !r.mundo.equals(o.matrixWorld) || versao !== r.versao || (inst && r.instancias.length !== o.count);
          if (houveMudanca) {
            r.existe = true; r.mundo.copy(o.matrixWorld); r.versao = versao;
            if (usaCaixa && (!geo.boundingBox || (r.geometria === geo && r.versaoPos !== versaoPos))) geo.computeBoundingBox();
            r.geometria = geo; r.material = o.material; r.lado = o.material.side; r.versaoPos = versaoPos;
            r.faces = geo.index; r.versaoFaces = versaoFaces; r.inicio = geo.drawRange.start; r.total = geo.drawRange.count;
            if (inst) {
              var itens = r.instancias || (r.instancias = []);
              itens.length = o.count; r.caixa.makeEmpty();
              for (var i = 0; i < o.count; i++) {
                var item = itens[i] || (itens[i] = { mundo: new THREE.Matrix4(), caixa: new THREE.Box3() });
                o.getMatrixAt(i, local); item.mundo.multiplyMatrices(o.matrixWorld, local);
                item.caixa.copy(geo.boundingBox).applyMatrix4(item.mundo).expandByScalar(1e-5);
                r.caixa.union(item.caixa);
              }
            } else if (usaCaixa) r.caixa.copy(geo.boundingBox).applyMatrix4(o.matrixWorld).expandByScalar(1e-5);
          }
          proximo = !usaCaixa || r.caixa.intersectsSphere(area);
          if (proximo) {
            var indice = indiceLocal(o, geo);
            if (r.indice !== indice) houveMudanca = true;
            r.indice = indice;
            if (indice && restante > 0 && indice.cursor < indice.total) restante -= indexar(indice, restante);
            perto.push(r);
          }
        } else r.existe = false;
        if (r.proximo !== proximo || (proximo && houveMudanca)) mudou = true;
        r.proximo = proximo;
      });
      return mudou;
    }

    function cruza(raio, caixa, longe){
      return caixa.containsPoint(raio.origin) || (raio.intersectBox(caixa, ponto) &&
        ponto.distanceToSquared(raio.origin) <= longe * longe + 1e-8);
    }

    function distanciaIndexada(i, mundo, lado, raios){
      raioLocal.copy(raios.ray).applyMatrix4(inversa.copy(mundo).invert());
      var d = raioLocal.direction, m = mundo.elements;
      var escala = Math.hypot(m[0] * d.x + m[4] * d.y + m[8] * d.z, m[1] * d.x + m[5] * d.y + m[9] * d.z,
        m[2] * d.x + m[6] * d.y + m[10] * d.z);
      if (!escala) return Infinity;
      var perto2 = Math.pow(raios.near / escala, 2), longe2 = Math.pow(raios.far / escala, 2), achou = false;
      var vertices = i.pos.array, faces = i.faces && i.faces.array;
      function testar(k){
        var a = faces ? faces[k] * 3 : k * 3, b = faces ? faces[k + 1] * 3 : a + 3, c = faces ? faces[k + 2] * 3 : a + 6;
        va.fromArray(vertices, a); vb.fromArray(vertices, b); vc.fromArray(vertices, c);
        var hit = lado === THREE.BackSide ? raioLocal.intersectTriangle(vc, vb, va, true, acerto) :
          raioLocal.intersectTriangle(va, vb, vc, lado === THREE.FrontSide, acerto);
        if (!hit) return;
        var d2 = hit.distanceToSquared(raioLocal.origin);
        if (d2 >= perto2 && d2 <= longe2) { achou = true; longe2 = d2; }
      }
      for (var k = 0; k < i.celulas.length; k++) {
        var cel = i.celulas[k];
        if (!cruza(raioLocal, cel.caixa, Math.sqrt(longe2))) continue;
        for (var j = 0; j < cel.tris.length; j++) testar(cel.tris[j]);
      }
      if (i.cursor < i.total) {
        var blocos = i.blocos || (i.blocos = blocosRestantes(i));
        for (var b = 0; b < blocos.length; b++) {
          var bloco = blocos[b];
          if (bloco.fim <= i.cursor || !cruza(raioLocal, bloco.caixa, Math.sqrt(longe2))) continue;
          for (var t = Math.max(i.cursor, bloco.inicio); t < bloco.fim; t += 3) testar(t);
        }
      }
      return achou ? Math.sqrt(longe2) * escala : Infinity;
    }

    function testarMalha(o, indice, mundo, raios){
      if (indice) return distanciaIndexada(indice, mundo, o.material.side, raios);
      o.raycast(raios, hits);
      var d = Infinity;
      for (var i = 0; i < hits.length; i++) d = Math.min(d, hits[i].distance);
      hits.length = 0;
      return d;
    }

    function distancia(raios){
      var longe = raios.far, d = Infinity;
      for (var i = 0; i < perto.length; i++) {
        var r = perto[i], o = r.objeto;
        /* peças de bonecos "assados" (src/mundo/lotes.js) saem do desenho pelas layers, mas continuam obstáculos */
        if (!(o.layers.test(raios.layers) || o.userData.assadoEm) || (!o.isSkinnedMesh && !cruza(raios.ray, r.caixa, raios.far))) continue;
        if (!r.instancias) {
          if (r.geometria !== o.geometry && !r.indice) {
            proxy.geometry = r.geometria; proxy.material = o.material; proxy.matrixWorld.copy(r.mundo);
            d = Math.min(d, testarMalha(proxy, null, r.mundo, raios));
          } else d = Math.min(d, testarMalha(o, r.indice, r.mundo, raios));
          raios.far = Math.min(longe, d);
          continue;
        }
        proxy.geometry = r.geometria; proxy.material = o.material;
        for (var j = 0; j < r.instancias.length; j++) {
          var item = r.instancias[j];
          if (!cruza(raios.ray, item.caixa, raios.far)) continue;
          proxy.matrixWorld.copy(item.mundo);
          d = Math.min(d, testarMalha(proxy, r.indice, item.mundo, raios));
          raios.far = Math.min(longe, d);
        }
      }
      raios.far = longe;
      return d;
    }

    return { atualizar: atualizar, distancia: distancia };
  };
})(window.Orvalho);
