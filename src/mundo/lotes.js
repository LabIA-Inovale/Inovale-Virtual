/* Lotes estáticos (desempenho, 11/12/2026): junta peças paradas do cenário numa malha por célula do espaço.
   - fundir(geos): uma geometria com todos os atributos das peças (tipos e normalização preservados), índices em sequência.
     As peças com contorno vêm primeiro: o contorno desenha só esse começo do índice (drawRange), sobre os mesmos buffers.
   - lote(geos, duplo): malha de gelatina assada (src/boneco/gelatina.js) + casca do contorno, com volume para o recorte
     pela câmera (frustum culling), que os InstancedMesh antigos não tinham.
   - chaveCelula(x, y, z): a célula de 8 m (e o pavimento) do centro de uma peça. Cada peça entra inteira numa célula. */
(function(O){
  var CELULA = 8;
  function chaveCelula(x, y, z){ return Math.floor(x / CELULA) + ',' + Math.floor(z / CELULA) + ',' + (y > 3 ? 1 : 0); }

  /* normais em Int16 normalizado (4 componentes, para alinhar em 8 bytes): 1/32767 de precisão, invisível na luz;
     12 → 8 bytes por vértice. Só no fim, depois de todas as transformações. */
  function normaisCompactas(geo){
    var n = geo.attributes.normal; if (!n || !(n.array instanceof Float32Array)) return geo;
    var a = new Int16Array(n.count * 4);
    for (var i = 0; i < n.count; i++) for (var c = 0; c < 3; c++) a[i * 4 + c] = Math.round(Math.max(-1, Math.min(1, n.array[i * n.itemSize + c])) * 32767);
    geo.setAttribute('normal', new THREE.BufferAttribute(a, 4, true));
    return geo;
  }

  function fundir(geos){
    var ordem = geos.filter(function(g){ return g.userData.temContorno; }).concat(geos.filter(function(g){ return !g.userData.temContorno; }));
    var nomes = {}, nv = 0, ni = 0, indexado = false;
    ordem.forEach(function(g){
      Object.keys(g.attributes).forEach(function(k){
        var a = g.attributes[k];
        if (!nomes[k]) nomes[k] = { tam: a.itemSize, tipo: a.array.constructor, norm: a.normalized };
      });
      nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count;
    });
    var saida = new THREE.BufferGeometry(), arrays = {};
    Object.keys(nomes).forEach(function(k){ arrays[k] = new nomes[k].tipo(nv * nomes[k].tam); });
    var idx = new (nv > 65535 ? Uint32Array : Uint16Array)(ni), ov = 0, oi = 0, contorno = 0;
    ordem.forEach(function(g){
      var n = g.attributes.position.count;
      Object.keys(nomes).forEach(function(k){
        var a = g.attributes[k], dst = arrays[k], t = nomes[k].tam;
        if (!a) return;   // atributo que esta peça não tem fica zerado (ex.: uv)
        if (a.itemSize === t && !a.isInterleavedBufferAttribute) dst.set(a.array.subarray(0, n * t), ov * t);
        else for (var i = 0; i < n; i++) for (var c = 0; c < t; c++) dst[(ov + i) * t + c] = c < a.itemSize ? a.array[i * a.itemSize + c] : 0;
      });
      if (g.index) { var src = g.index.array; for (var j = 0; j < g.index.count; j++) idx[oi + j] = src[j] + ov; oi += g.index.count; }
      else { for (var v = 0; v < n; v++) idx[oi + v] = ov + v; oi += n; }
      if (g.userData.temContorno) contorno = oi;
      ov += n;
    });
    Object.keys(nomes).forEach(function(k){ saida.setAttribute(k, new THREE.BufferAttribute(arrays[k], nomes[k].tam, nomes[k].norm)); });
    saida.setIndex(new THREE.BufferAttribute(idx, 1));
    saida.userData.contorno = contorno;
    saida.computeBoundingBox(); saida.computeBoundingSphere();
    return normaisCompactas(saida);
  }

  /* malha que usa os mesmos buffers de outra, só com um trecho do índice [de, ate) */
  function vista(geo, ate, de){
    var g = new THREE.BufferGeometry();
    Object.keys(geo.attributes).forEach(function(k){ g.setAttribute(k, geo.attributes[k]); });
    g.setIndex(geo.index); g.setDrawRange(de || 0, ate - (de || 0));
    g.boundingBox = geo.boundingBox; g.boundingSphere = geo.boundingSphere;
    return g;
  }

  /* um lote de gelatina assada: a malha, a casca do contorno (filha, se alguma peça tiver) e a esfera com a folga do contorno */
  function lote(geos, duplo, folgaContorno){
    var geo = fundir(geos), G = O.gelatina;
    var mesh = new THREE.Mesh(geo, G.jellyAssada(duplo)), casca = null;
    if (geo.userData.contorno) {
      casca = new THREE.Mesh(vista(geo, geo.userData.contorno), G.contornoAssado());
      casca.matrixAutoUpdate = false; mesh.add(casca);
    }
    geo.boundingSphere.radius += folgaContorno == null ? 0.04 : folgaContorno;
    return { mesh: mesh, casca: casca, geos: casca ? [geo, casca.geometry] : [geo] };
  }

  /* ---------- bonecos (NPCs): uma malha com "ossos" ----------
     Cada peça de gelatina padrão do boneco (tronco, braços, acessórios, roupas) vira um osso de uma SkinnedMesh: o osso é a
     própria peça, então a malha acompanha qualquer animação (respiração, pulinhos, poses, braços, acessórios que balançam)
     sem precisar saber o que se mexe. A geometria fica no espaço do root na hora da montagem; a matriz de cada osso é a
     matrixWorld atual da peça vezes a inversa da de então, ou seja, cada vértice vai exatamente para onde a peça o levaria.
     As peças originais continuam na cena (ossos, obstáculos da câmera da selfie), só não são desenhadas (layers vazias).
     Ficam de fora (desenhadas como antes): a cabeça (olhos), o cabelo (material próprio) e o que for transparente.
     Os contornos de todas as peças, inclusive desses, vão numa casca só (deslocamento aOut, exato com escala não uniforme).
     Ordem no índice: [frente sem contorno][frente com contorno][só contorno][duas faces com contorno][duas faces sem contorno],
     para que cada material desenhe um trecho contínuo dos mesmos buffers. */
  /* aOut guarda o deslocamento do contorno ÷ ESCALA_OUT em Int16 normalizado (o maior é ~0,1 no espaço do root) */
  var ESCALA_OUT = 0.25;
  function q16(v){ return Math.round(Math.max(-1, Math.min(1, v)) * 32767); }
  var _inv = new THREE.Matrix4(), _rel = new THREE.Matrix4(), _nm = new THREE.Matrix3(), _l3 = new THREE.Matrix3(), _p = new THREE.Vector3(), _n = new THREE.Vector3();
  /* gelatina sem nada além da paleta e do degradê: a do kit (gelatina.js) e a do Benben (benben.js) sem rosto nem arco */
  function gelPadrao(m){
    var u = m && m.userData && m.userData.u;
    return !!u && !m.userData.hasEyes && m.type === 'MeshPhysicalMaterial' && !m.transparent && !m.vertexColors && !m.map && m.visible &&
      m.opacity === 1 && m.roughness === 0.18 && m.metalness === 0 && m.clearcoat === 1 && m.clearcoatRoughness === 0.03 &&
      m.envMapIntensity === 1 && u.uRim && u.uGlow && u.uTop && u.uBot && !(u.uArc && u.uArc.value) && !(u.uFace && u.uFace.value) &&
      (m.side === THREE.FrontSide || m.side === THREE.DoubleSide);
  }
  /* espessura de um contorno: a que gelatina.js deixa à vista ou, nos contornos do Benben (benben.js, que não se altera),
     a que o próprio onBeforeCompile põe no uniform uOut (chamado aqui com um shader de mentira, sem compilar nada) */
  function espessura(m){
    if (m.userData.esp != null) return m.userData.esp;
    if (m.userData.espLida !== undefined) return m.userData.espLida;
    var sh = { uniforms: {}, vertexShader: '#include <begin_vertex>', fragmentShader: '' }, e = null;
    try { m.onBeforeCompile(sh); e = sh.uniforms.uOut && typeof sh.uniforms.uOut.value === 'number' && /normal \* uOut/.test(sh.vertexShader) ? sh.uniforms.uOut.value : null; } catch (x) { e = null; }
    return (m.userData.espLida = e);
  }
  function casca(o){
    var m = o.material, p = o.parent;
    return !!(m && m.type === 'MeshBasicMaterial' && m.side === THREE.BackSide && !m.map && !m.transparent && m.visible && p && p.isMesh &&
      o.geometry === p.geometry && espessura(m) != null);
  }
  function visivelNaCadeia(o, root){ for (var q = o; q && q !== root; q = q.parent) if (!q.visible) return false; return true; }

  /* monta a geometria de um conjunto de peças [{ osso, geo, C, top, bot, esp, contorno: bool }] no espaço do root (inversa: _inv) */
  function geometriaBoneco(trechos, nOssos){
    var nv = 0, ni = 0;
    trechos.forEach(function(t){ nv += t.geo.attributes.position.count; ni += t.geo.index ? t.geo.index.count : t.geo.attributes.position.count; });
    var pos = new Float32Array(nv * 3), nor = new Int16Array(nv * 4), gel = new Float32Array(nv * 3), out = new Int16Array(nv * 4);
    var si = new (nOssos > 255 ? Uint16Array : Uint8Array)(nv * 4), sw = new Uint8Array(nv * 4), idx = new (nv > 65535 ? Uint32Array : Uint16Array)(ni);
    var ov = 0, oi = 0, marcas = [];
    trechos.forEach(function(t){
      var g = t.geo, P = g.attributes.position, N = g.attributes.normal, n = P.count, faixa = t.top - t.bot, ip = O.gelatina.idPaleta(t.C);
      if (Math.abs(faixa) < 1e-6) faixa = faixa < 0 ? -1e-6 : 1e-6;
      _rel.multiplyMatrices(_inv, t.osso.matrixWorld); _nm.getNormalMatrix(_rel); _l3.setFromMatrix4(_rel);
      for (var i = 0; i < n; i++) {
        var j = (ov + i) * 3, j4 = (ov + i) * 4, y = P.getY(i);
        _p.fromBufferAttribute(P, i).applyMatrix4(_rel); pos[j] = _p.x; pos[j + 1] = _p.y; pos[j + 2] = _p.z;
        _n.fromBufferAttribute(N, i);
        if (t.esp) { _p.copy(_n).multiplyScalar(t.esp).applyMatrix3(_l3).divideScalar(ESCALA_OUT); out[j4] = q16(_p.x); out[j4 + 1] = q16(_p.y); out[j4 + 2] = q16(_p.z); }
        _n.applyMatrix3(_nm).normalize(); nor[j4] = q16(_n.x); nor[j4 + 1] = q16(_n.y); nor[j4 + 2] = q16(_n.z);
        gel[j] = (t.top - y) / faixa; gel[j + 1] = t.esp || 0; gel[j + 2] = ip;
        si[(ov + i) * 4] = t.idOsso; sw[(ov + i) * 4] = 255;
      }
      if (g.index) { var src = g.index.array; for (var k = 0; k < g.index.count; k++) idx[oi + k] = src[k] + ov; oi += g.index.count; }
      else { for (var v = 0; v < n; v++) idx[oi + v] = ov + v; oi += n; }
      ov += n; marcas.push(oi);
    });
    var geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true));
    geo.setAttribute('aGel', new THREE.BufferAttribute(gel, 3));
    geo.setAttribute('aOut', new THREE.BufferAttribute(out, 4, true));   // × ESCALA_OUT no shader (gelatina.js)
    geo.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4));
    geo.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4, true));
    geo.setIndex(new THREE.BufferAttribute(idx, 1));
    geo.computeBoundingBox(); geo.computeBoundingSphere();
    geo.userData.marcas = marcas;
    return geo;
  }

  /* assa um boneco montado (root com as peças já posicionadas). fonte(o) dá a geometria a usar por peça (LOD). Devolve
     { malhas, geos, ossos, refazer(fonte) } ou null se não houver o que juntar. */
  function assarBoneco(root, opcoes){
    opcoes = opcoes || {};
    var frente = [], duplo = [], cascas = [], ossos = [], idOsso = new Map(), escondidos = [];
    root.updateMatrixWorld(true);
    root.traverse(function(o){
      if (!o.isMesh || o.isSkinnedMesh || !visivelNaCadeia(o, root)) return;
      if (casca(o)) cascas.push(o);
      else if (gelPadrao(o.material)) (o.material.side === THREE.DoubleSide ? duplo : frente).push(o);
    });
    if (!frente.length && !duplo.length && cascas.length < 2) return null;
    function osso(o){ if (!idOsso.has(o)) { idOsso.set(o, ossos.length); ossos.push(o); } return idOsso.get(o); }
    function C(m, om){ var u = m.userData.u; return { base: m.color, rim: u.uRim.value, glow: u.uGlow.value, line: om ? om.color : null }; }
    function contornoDe(o){ for (var i = 0; i < o.children.length; i++) if (cascas.indexOf(o.children[i]) >= 0) return o.children[i]; return null; }
    function trecho(o, esp, comCor, fonte){
      var m = o.material, u = m.userData.u, om = contornoDe(o);
      return { osso: o, idOsso: osso(o), geo: fonte ? fonte(o) : o.geometry, esp: esp,
        C: u ? C(m, om) : { base: m.color, rim: m.color, glow: m.color, line: comCor || m.color }, top: u ? u.uTop.value : 1, bot: u ? u.uBot.value : 0 };
    }
    var semC = function(o){ return !contornoDe(o); }, comC = function(o){ return !!contornoDe(o); };
    var soCasca = cascas.filter(function(c){ return frente.indexOf(c.parent) < 0 && duplo.indexOf(c.parent) < 0; });
    function montar(fonte){
      var F0 = frente.filter(semC), F1 = frente.filter(comC), D1 = duplo.filter(comC), D0 = duplo.filter(semC);
      var t = [].concat(
        F0.map(function(o){ return trecho(o, 0, null, fonte); }),
        F1.map(function(o){ return trecho(o, espessura(contornoDe(o).material), null, fonte); }),
        soCasca.map(function(c){
          var p = c.parent, pm = p.material, u = pm.userData && pm.userData.u;
          var tt = { osso: p, idOsso: osso(p), geo: fonte ? fonte(p) : c.geometry, esp: espessura(c.material), top: 1, bot: 0,
            C: { base: c.material.color, rim: u ? u.uRim.value : c.material.color, glow: c.material.color, line: c.material.color } };
          return tt;
        }),
        D1.map(function(o){ return trecho(o, espessura(contornoDe(o).material), null, fonte); }),
        D0.map(function(o){ return trecho(o, 0, null, fonte); }));
      _inv.copy(root.matrixWorld).invert();
      var geo = geometriaBoneco(t, ossos.length), mk = geo.userData.marcas, a = F0.length, b = a + F1.length, c = b + soCasca.length, d = c + D1.length;
      function em(i){ return i ? mk[i - 1] : 0; }
      geo.boundingSphere.radius += opcoes.folga || 0.6;   // os ossos se mexem em volta da pose da montagem
      return { geo: geo, frente: [em(0), em(b)], casca: [em(a), em(d)], duplo: [em(c), em(t.length)] };
    }
    var g0 = montar(null);
    /* ossos: os mesmos inversos para todas as malhas */
    var esq = new THREE.Skeleton(ossos, ossos.map(function(o){ return new THREE.Matrix4().copy(o.matrixWorld).invert(); }));
    var malhas = [], vistas = {};
    function sk(nome, mat, faixa){
      if (faixa[1] <= faixa[0]) return;
      var v = vista(g0.geo, faixa[1], faixa[0]), m = new THREE.SkinnedMesh(v, mat);
      m.name = 'boneco-' + nome; m.userData.soRender = true; m.renderOrder = 0;
      root.add(m); m.bind(esq, root.matrixWorld);
      m.userData.vistas = new Map([[g0, v]]);
      malhas.push(m); vistas[nome] = m;
    }
    var G = O.gelatina;
    sk('gelatina', G.jellyAssada(false), g0.frente);
    sk('contorno', G.contornoAssado(true), g0.casca);
    sk('duas-faces', G.jellyAssada(true), g0.duplo);
    /* as peças originais deixam de ser desenhadas (continuam ossos e obstáculos); o LOD de detalhes.js não mexe nelas */
    /* userData só com valores simples: Object3D.copy (clone) o copia por JSON (ex.: as mãos do VR clonam o braço do Benben) */
    frente.concat(duplo, cascas).forEach(function(o){ o.layers.disableAll(); o.userData.assadoEm = true; escondidos.push(o); });
    var atual = g0, geos = [g0.geo];
    return {
      malhas: malhas, ossos: ossos, esqueleto: esq,
      geometrias: function(){ return geos; },
      /* troca a geometria de todas as malhas por outra montada a partir de fonte(o) (ex.: LOD); mesma ordem e mesmos ossos */
      variante: function(fonte){
        var x = montar(fonte); geos.push(x.geo);
        return x;
      },
      usar: function(x){
        if (x === atual) return; atual = x;
        ['gelatina', 'contorno', 'duas-faces'].forEach(function(nome, i){
          var m = vistas[nome]; if (!m) return; var f = [x.frente, x.casca, x.duplo][i];
          var v = m.userData.vistas, g = v.get(x);
          if (!g) { g = vista(x.geo, f[1], f[0]); v.set(x, g); geos.push(g); }
          m.geometry = g;
        });
      },
      original: function(){ this.usar(g0); },
      base: g0,
      /* desfaz: tira as malhas, devolve as peças ao desenho e descarta o que foi criado (ex.: o Benben trocou de chapéu) */
      desfazer: function(){
        malhas.forEach(function(m){ if (m.parent) m.parent.remove(m); });
        escondidos.forEach(function(o){ o.layers.enableAll(); delete o.userData.assadoEm; });
        geos.forEach(function(g){ g.dispose(); });
        malhas.forEach(function(m){ m.userData.vistas.forEach(function(g){ g.dispose(); }); });
        esq.dispose();
      }
    };
  }

  O.lotes = { ESCALA_OUT: ESCALA_OUT, normaisCompactas: normaisCompactas, CELULA: CELULA, chaveCelula: chaveCelula, fundir: fundir, vista: vista, lote: lote, assarBoneco: assarBoneco };
})(window.Orvalho);
