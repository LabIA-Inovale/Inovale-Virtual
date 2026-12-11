/* Material vidro-gelatina e contorno escuro: o mesmo shader do avatar-kit, agora fora do boneco
   para os móveis da sala usarem igual (um só programa de shader para tudo que é gelatina). */
(function(O){
  /* material vidro-gelatina: borda escurecida, luz interna embaixo, arco de brilho e olhos desenhados no shader */
  function jelly(p){
      var m = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.18, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.03 });
      var u = {
        uRim: { value: new THREE.Color() }, uGlow: { value: new THREE.Color() }, uEye: { value: new THREE.Color() },
        uTop: { value: p.top }, uBot: { value: p.bot }, uArc: { value: p.arc || 0 },
        uEyes: { value: p.eyes ? 1 : 0 }, uEyeType: { value: 0 }, uBlink: { value: 1 }, uTime: { value: 0 }, uLook: { value: new THREE.Vector2() }
      };
      m.userData.u = u; m.userData.hasEyes = !!p.eyes;
      m.extensions = { derivatives: true };
      m.onBeforeCompile = function(sh){
        for (var k in u) sh.uniforms[k] = u[k];
        sh.vertexShader = 'varying vec3 vObjPos;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n\tvObjPos = position;');
        sh.fragmentShader = [
          'varying vec3 vObjPos;', 'uniform vec3 uRim;', 'uniform vec3 uGlow;', 'uniform vec3 uEye;',
          'uniform float uTop;', 'uniform float uBot;', 'uniform float uArc;', 'uniform float uEyes;', 'uniform float uEyeType;',
          'uniform float uBlink;', 'uniform float uTime;', 'uniform vec2 uLook;',
          'float sdCapsY(vec2 p, float h, float r){ p.y -= clamp(p.y, -h, h); return length(p) - r; }',
          'float sdSeg(vec2 p, vec2 a, vec2 b){ vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0); return length(pa - ba * h); }',
          'float sdStar5(vec2 p, float r, float rf){',
          '  const vec2 k1 = vec2(0.809016994375, -0.587785252292); const vec2 k2 = vec2(-k1.x, k1.y);',
          '  p.x = abs(p.x); p -= 2.0 * max(dot(k1, p), 0.0) * k1; p -= 2.0 * max(dot(k2, p), 0.0) * k2;',
          '  p.x = abs(p.x); p.y -= r;',
          '  vec2 ba = rf * vec2(-k1.y, k1.x) - vec2(0.0, 1.0); float h = clamp(dot(p, ba) / dot(ba, ba), 0.0, r);',
          '  return length(p - ba * h) * sign(p.y * ba.x - p.x * ba.y);',
          '}',
          'float fill(float d){ float a = fwidth(d) + 0.002; return 1.0 - smoothstep(-a, a, d); }', ''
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
          'if (uEyes > 0.5) {',
          '  vec3 op = normalize(vObjPos);',
          '  if (op.z > 0.0) {',
          '    vec2 q0 = op.xy - uLook * vec2(0.11, 0.09);',
          '    vec2 q = vec2(abs(q0.x), q0.y);',
          '    float bl = max(uBlink, 0.06);',
          '    float eye = 0.0, wh = 0.0;',
          '    if (uEyeType < 0.5) {',           // cápsula
          '      vec2 e = q - vec2(0.33, -0.06); e.y /= bl;',
          '      eye = fill(sdCapsY(e, 0.21, 0.2));',
          '      wh = fill((length((e - vec2(0.0, 0.18)) / vec2(0.125, 0.17)) - 1.0) * 0.12) * eye;',
          '    } else if (uEyeType < 1.5) {',    // bolinha
          '      vec2 e = q - vec2(0.28, -0.03); e.y /= bl;',
          '      eye = fill(length(e) - 0.185);',
          '      wh = fill(length(e - vec2(0.0, 0.075)) - 0.06) * eye;',
          '    } else if (uEyeType < 2.5) {',    // feliz ^ ^
          '      vec2 e = q - vec2(0.3, -0.15);',
          '      float d = abs(length(e) - 0.18) - 0.06;',
          '      d = max(d, -e.y - 0.01);',
          '      d = min(d, length(vec2(abs(e.x) - 0.18, e.y + 0.01)) - 0.06);',
          '      eye = fill(d);',
          '    } else if (uEyeType < 3.5) {',    // sonolento: meia-lua com pálpebra reta
          '      vec2 e = q - vec2(0.3, -0.02); e.y /= bl;',
          '      float d = length(e / vec2(1.0, 0.8)) - 0.24;',
          '      eye = fill(max(d, e.y + 0.01));',
          '    } else if (uEyeType < 4.5) {',    // brilhante: oval grande com dois brilhos
          '      vec2 e = q - vec2(0.3, -0.04); e.y /= bl;',
          '      eye = fill((length(e / vec2(0.18, 0.25)) - 1.0) * 0.18);',
          '      wh = max(fill(length(e - vec2(-0.05, 0.1)) - 0.065), fill(length(e - vec2(0.06, -0.1)) - 0.035)) * eye;',
          '    } else if (uEyeType < 5.5) {',    // estrela
          '      vec2 e = q - vec2(0.3, -0.04); e.y /= bl;',
          '      eye = fill(sdStar5(e, 0.27, 0.5) - 0.02);',
          '      wh = fill(length(e - vec2(-0.035, 0.06)) - 0.04) * eye;',
          '    } else if (uEyeType < 6.5) {',    // espiral girando (confuso)
          '      vec2 e = q - vec2(0.3, -0.04); e.y /= bl;',
          '      float r = length(e), s = 0.058;',
          '      float a = atan(e.y, e.x) + uTime * 3.0;',
          '      float dr = abs(fract((r - s * (a / 6.2832)) / s + 0.5) - 0.5) * s;',
          '      eye = fill(max(dr - 0.014, r - 0.2));',
          '    } else {',                        // fechadinho > <
          '      vec2 e = q - vec2(0.3, -0.04);',
          '      float d = min(sdSeg(e, vec2(0.1, 0.12), vec2(-0.09, 0.0)), sdSeg(e, vec2(-0.09, 0.0), vec2(0.1, -0.12))) - 0.045;',
          '      eye = fill(d);',
          '    }',
          '    col = mix(col, col * 0.15 + uEye, eye * 0.95);',
          '    col = mix(col, vec3(0.92, 0.95, 1.0), wh);',
          '  }',
          '}',
          'gl_FragColor.rgb = col;',
          '#include <tonemapping_fragment>'
        ].join('\n'));
      };
    return m;
  }
  /* contorno escuro: casca invertida, empurrada ao longo da normal */
  function outline(mesh, thick){
    var om = new THREE.MeshBasicMaterial({ color: 0x000000, side: THREE.BackSide });
    om.userData.esp = thick;   // a espessura fica à vista para quem "assa" o contorno (src/mundo/lotes.js)
    om.onBeforeCompile = function(sh){
      sh.uniforms.uOut = { value: thick };
      sh.vertexShader = 'uniform float uOut;\n' + sh.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position + normal * uOut;');
    };
    var shell = mesh.isInstancedMesh ? new THREE.InstancedMesh(mesh.geometry, om, mesh.count) : new THREE.Mesh(mesh.geometry, om);
    shell.matrixAutoUpdate = false;   // a casca usa a transformação da malha pai
    if (mesh.isInstancedMesh) shell.instanceMatrix = mesh.instanceMatrix; // mesma matriz: o contorno anda junto
    mesh.add(shell);
    return om;
  }
  /* ---------- gelatina "assada" (desempenho, 11/12/2026) ----------
     O mesmo material da gelatina (MeshPhysical com clearcoat, borda escurecida e luz interna), mas a paleta e o degradê
     vêm de um atributo por vértice em vez de uniforms. Assim peças de cores, tipos e alturas diferentes cabem numa malha
     só (uma chamada de desenho), com o mesmo resultado na tela. aGel = (low, esp, paleta):
       low: (uTop − y) / (uTop − uBot), com o y no espaço em que o material original o media. É linear em y, então a
            interpolação entre vértices dá exatamente o valor que o shader calculava por pixel; clamp e smoothstep
            continuam no fragmento, como antes;
       esp: espessura do contorno (0 = sem). A casca desloca position + normal × esp, como o contorno original; as
            transformações das peças são rígidas (posição e giro), então a normal transformada dá o mesmo deslocamento;
       paleta: índice da paleta (base, borda, brilho, em cores lineares) numa textura pequena, compartilhada.
     Sem olhos nem arco de brilho (só a cabeça dos bonecos os usa; ela continua com o material de sempre). */
  var LARG_PALETAS = 1024, dadosPaleta = new Float32Array(LARG_PALETAS * 4 * 4), indicePaleta = {}, nPaletas = 0;
  var texPaleta = new THREE.DataTexture(dadosPaleta, LARG_PALETAS, 4, THREE.RGBAFormat, THREE.FloatType);
  texPaleta.magFilter = texPaleta.minFilter = THREE.NearestFilter; texPaleta.generateMipmaps = false; texPaleta.needsUpdate = true;
  /* linhas da textura: base, borda, brilho e a cor do contorno (paleta() usa borda × 0,3; os NPCs podem trazer outra) */
  function idPaleta(C){
    var linha = C.line || C.rim.clone().multiplyScalar(0.3), cores = [C.base, C.rim, C.glow, linha];
    var k = cores.map(function(c){ return c.r + ',' + c.g + ',' + c.b; }).join('|');
    if (indicePaleta[k] != null) return indicePaleta[k];
    if (nPaletas >= LARG_PALETAS) { console.warn('[gelatina] paletas demais; repetindo a última'); return LARG_PALETAS - 1; }
    var i = nPaletas++;
    cores.forEach(function(c, lin){ var o = (lin * LARG_PALETAS + i) * 4; dadosPaleta[o] = c.r; dadosPaleta[o + 1] = c.g; dadosPaleta[o + 2] = c.b; dadosPaleta[o + 3] = 1; });
    texPaleta.needsUpdate = true;
    return (indicePaleta[k] = i);
  }
  var ASSADA_VS = [
    'attribute vec3 aGel;', 'uniform sampler2D uPaleta;',
    'varying vec3 vBase;', 'varying vec3 vRim;', 'varying vec3 vGlow;', 'varying float vLow;', ''
  ].join('\n');
  var LE_PALETA = [
    'float pu = (aGel.z + 0.5) / ' + LARG_PALETAS + '.0;',
    'vBase = texture2D(uPaleta, vec2(pu, 0.125)).rgb; vRim = texture2D(uPaleta, vec2(pu, 0.375)).rgb; vGlow = texture2D(uPaleta, vec2(pu, 0.625)).rgb;',
    'vLow = aGel.x;'
  ].join('\n\t');
  var ASSADA_FS = ['varying vec3 vBase;', 'varying vec3 vRim;', 'varying vec3 vGlow;', 'varying float vLow;', ''].join('\n');
  /* normal com ossos (bonecos, src/mundo/lotes.js): o three gira a normal pela própria matriz do osso, o que só vale sem
     escala não uniforme; os braços dos NPCs esticam (pose de digitar). Aqui vai a cofatora (∝ inversa transposta), exata. */
  var NORMAL_OSSOS = [
    '#ifdef USE_SKINNING',
    '\tmat4 skinMatrix = mat4( 0.0 );',
    '\tskinMatrix += skinWeight.x * boneMatX; skinMatrix += skinWeight.y * boneMatY;',
    '\tskinMatrix += skinWeight.z * boneMatZ; skinMatrix += skinWeight.w * boneMatW;',
    '\tskinMatrix = bindMatrixInverse * skinMatrix * bindMatrix;',
    '\tmat3 sm3 = mat3( skinMatrix );',
    '\tmat3 cof3 = mat3( cross( sm3[ 1 ], sm3[ 2 ] ), cross( sm3[ 2 ], sm3[ 0 ] ), cross( sm3[ 0 ], sm3[ 1 ] ) );',
    '\tobjectNormal = cof3 * objectNormal * sign( dot( sm3[ 0 ], cof3[ 0 ] ) );',
    '#endif'
  ].join('\n');
  function compilarAssada(sh){
    sh.uniforms.uPaleta = { value: texPaleta };
    sh.vertexShader = ASSADA_VS + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n\t' + LE_PALETA)
      .replace('#include <skinnormal_vertex>', NORMAL_OSSOS);
    sh.fragmentShader = ASSADA_FS + sh.fragmentShader
      .replace('#include <color_fragment>', 'diffuseColor.rgb *= vBase;')
      .replace('#include <tonemapping_fragment>', [
        'vec3 nV = normalize(normal);',
        'float ndv = clamp(dot(nV, normalize(vViewPosition)), 0.0, 1.0);',
        'float low = clamp(vLow, 0.0, 1.0); low = low * low * (3.0 - 2.0 * low);',
        'vec3 col = gl_FragColor.rgb;',
        'col += vGlow * low * pow(ndv, 1.8) * 0.7;',
        'col = mix(col, vRim, smoothstep(0.3, 0.95, 1.0 - ndv) * 0.8);',
        'gl_FragColor.rgb = col;',
        '#include <tonemapping_fragment>'
      ].join('\n'));
  }
  /* contorno: a casca anda normal × espessura (aGel.y); com CONTORNO_VETOR, o deslocamento vem pronto em aOut (bonecos:
     peças com escala não uniforme, em que o deslocamento original era feito antes da escala) */
  function compilarContornoAssado(sh){
    sh.uniforms.uPaleta = { value: texPaleta };
    sh.vertexShader = 'attribute vec3 aGel;\n#ifdef CONTORNO_VETOR\nattribute vec3 aOut;\n#endif\nuniform sampler2D uPaleta;\nvarying vec3 vLinha;\n' + sh.vertexShader.replace('#include <begin_vertex>',
      '#ifdef CONTORNO_VETOR\n\tvec3 transformed = position + aOut * 0.25;\n#else\n\tvec3 transformed = position + normal * aGel.y;\n#endif\n' +
      '\tvLinha = texture2D(uPaleta, vec2((aGel.z + 0.5) / ' + LARG_PALETAS + '.0, 0.875)).rgb;');
    sh.fragmentShader = 'varying vec3 vLinha;\n' + sh.fragmentShader.replace('#include <color_fragment>', 'diffuseColor.rgb = vLinha;');
  }
  /* materiais compartilhados por todo o jogo (um programa de shader cada): duas faces só para folhas e cascas finas */
  var assadas = {};
  function jellyAssada(duplo){
    var k = duplo ? 'duplo' : 'frente';
    if (assadas[k]) return assadas[k];
    var m = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.18, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.03,
      side: duplo ? THREE.DoubleSide : THREE.FrontSide });
    m.onBeforeCompile = compilarAssada; m.customProgramCacheKey = function(){ return 'gel-assada'; };
    m.userData.assada = true; m.userData.compartilhado = true;
    return (assadas[k] = m);
  }
  function contornoAssado(vetor){
    var k = vetor ? 'contornoVetor' : 'contorno';
    if (assadas[k]) return assadas[k];
    var m = new THREE.MeshBasicMaterial({ color: 0x000000, side: THREE.BackSide });
    if (vetor) m.defines = { CONTORNO_VETOR: '' };
    m.onBeforeCompile = compilarContornoAssado; m.customProgramCacheKey = function(){ return vetor ? 'contorno-assado-vetor' : 'contorno-assado'; };
    m.userData.assada = true; m.userData.compartilhado = true;
    return (assadas[k] = m);
  }
  /* grava na geometria (no espaço dela) a paleta C, o degradê de [top, bot] e o contorno de espessura esp (0 = sem).
     As coordenadas de textura saem: a gelatina não tem imagem. */
  function assar(geo, C, top, bot, esp){
    var pos = geo.attributes.position, n = pos.count, faixa = top - bot, ip = idPaleta(C), a = new Float32Array(n * 3);
    if (Math.abs(faixa) < 1e-6) faixa = faixa < 0 ? -1e-6 : 1e-6;   // o original dividia por zero; aqui fica só muito íngreme
    for (var i = 0; i < n; i++) { a[i * 3] = (top - pos.getY(i)) / faixa; a[i * 3 + 1] = esp || 0; a[i * 3 + 2] = ip; }
    geo.setAttribute('aGel', new THREE.BufferAttribute(a, 3));
    geo.deleteAttribute('uv');
    geo.userData.temContorno = !!esp;
    return geo;
  }
  /* refaz o degradê (low) de uma geometria assada para [top, bot], no espaço atual dela */
  function reassarDegrade(geo, top, bot){
    var pos = geo.attributes.position, a = geo.attributes.aGel.array, faixa = top - bot;
    if (Math.abs(faixa) < 1e-6) faixa = faixa < 0 ? -1e-6 : 1e-6;
    for (var i = 0; i < pos.count; i++) a[i * 3] = (top - pos.getY(i)) / faixa;
    geo.attributes.aGel.needsUpdate = true;
  }

  function lathe(points, seg){
    var v = points.map(function(p){ return new THREE.Vector2(p[0], p[1]); });
    return new THREE.LatheGeometry(new THREE.SplineCurve(v).getPoints(64), seg);
  }
  function lin(h){ return new THREE.Color(h).convertSRGBToLinear(); }
  /* trio base / borda / luz interna → cores lineares (igual ao preset() do kit) */
  function paleta(p){
    var rim = lin(p[1]);
    return { base: lin(p[0]), rim: rim, glow: lin(p[2]), eye: rim.clone().multiplyScalar(0.55), line: rim.clone().multiplyScalar(0.3) };
  }
  /* pinta um material gelatina (e o contorno, se vier) com uma paleta fixa */
  function pintar(m, C, om){
    var u = m.userData.u;
    m.color.copy(C.base); u.uRim.value.copy(C.rim); u.uGlow.value.copy(C.glow); u.uEye.value.copy(C.eye);
    if (om) om.color.copy(C.line);
  }
  O.gelatina = { jelly: jelly, outline: outline, lathe: lathe, lin: lin, paleta: paleta, pintar: pintar,
    jellyAssada: jellyAssada, contornoAssado: contornoAssado, assar: assar, reassarDegrade: reassarDegrade, idPaleta: idPaleta };
})(window.Orvalho);
