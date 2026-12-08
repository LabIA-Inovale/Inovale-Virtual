/* Câmera em terceira pessoa (spring arm): atrás do personagem, gira com o mouse/dedo (yaw/pitch), aproxima com a roda.

   Um braço sai da cabeça do personagem até a câmera. A cada quadro:
   1. Sphere cast aproximado: três raios paralelos (centro e ±RAIO_CAM na perpendicular) contra as paredes, vidros, portas
      e pilares (canal da câmera em colisao.js: limites de navegação invisíveis não contam; muretas e outras peças com
      "topo" só contam se o braço passar abaixo delas). O braço nunca passa desse comprimento livre: a câmera não atravessa
      parede, mesmo durante a suavização.
   2. Recolhe na hora quando um obstáculo aparece; volta ao comprimento escolhido devagar, só depois que o espaço extra
      se mantém por um instante (histerese). Não há giro automático nem campo de visão pulsando: nada realimenta o braço,
      então ele não oscila.
   3. Teto: amostrado ao longo do braço (forro, laje do mezanino, marquise). A câmera pode subir do lado de fora de uma
      marquise mesmo com o personagem embaixo dela, desde que o braço não cruze a laje.
   4. Espaço curto demais (encostado numa parede, corredor estreito): em vez de entrar no personagem, a câmera passa
      suavemente para uma vista alta, por cima do ombro, olhando para baixo. Se ainda assim ficar perto demais, o
      personagem some do quadro (com histerese) em vez de a câmera aparecer dentro dele.
   Por ambiente (def.camera): pitchMin, olharCima, dist, distMax e "area" (retângulos extras por onde a câmera pode
   andar, como o estacionamento diante da fachada). */
(function(O){
  var clamp = O.clamp;
  function suave(a, b, x){ var k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); }
  O.criarCameraTerceira = function(camera, o){
    o = o || {};
    var st = { yaw: 0, pitch: 0.42, dist: o.dist || 3.4 };
    var D_MIN = o.distMin || 2.0, D_MAX = o.distMax || 5.0, ALTURA = o.altura || 1.3, FOV = 55;
    var RAIO_CAM = 0.2;      // "esfera" da câmera: folga lateral e frontal contra as paredes
    var FOLGA = 0.14;        // distância mínima entre a esfera e a parede
    var H_ALTA = 1.25;       // abaixo deste braço horizontal, a câmera começa a subir (vista alta)
    var P_MIN = -0.1, P_MAX = 1.2, OLHAR_CIMA = 0, AREAS = [];
    var alvo = new THREE.Vector3(), alvoS = new THREE.Vector3(), pos = new THREE.Vector3(), olhar = new THREE.Vector3();
    var primeiro = true, h = st.dist, alto = 0, folgaT = 0, oculto = false, fovS = FOV;
    var player = null;   // root do personagem (para sumir quando a câmera fica perto demais)

    function tetoEm(lim, x, z, y){ return lim.tetoEm ? lim.tetoEm(x, z, y) : lim.h; }
    /* comprimento livre do braço no chão, na direção (dx, dz), com o braço subindo dh por metro a partir de h0 */
    function livre(col, dx, dz, pisoY, h0, dh){
      var px = -dz, pz = dx, ox = alvoS.x, oz = alvoS.z;
      var m = Math.min(col.raio(ox, oz, dx, dz, pisoY, h0, dh),
        col.raio(ox + px * RAIO_CAM, oz + pz * RAIO_CAM, dx, dz, pisoY, h0, dh),
        col.raio(ox - px * RAIO_CAM, oz - pz * RAIO_CAM, dx, dz, pisoY, h0, dh));
      return Math.max(0, m - RAIO_CAM - FOLGA);
    }
    /* maior altura relativa (sobre a cabeça) que o braço de comprimento horizontal hh pode ter sem cruzar o teto */
    function vTeto(lim, dx, dz, hh, pisoY){
      var v = Infinity;
      var n = Math.min(28, Math.max(4, Math.ceil(hh / 0.25)));   // a cada ~25 cm: a borda de uma marquise não escapa
      for (var i = 1; i <= n; i++) {
        var f = i / n, t = tetoEm(lim, alvoS.x + dx * hh * f, alvoS.z + dz * hh * f, pisoY) - 0.18 - alvoS.y;
        v = Math.min(v, t / f);
      }
      return v;
    }
    function dentroArea(lim, x, z){
      var m = 0.15;
      if (x >= lim.x0 + m && x <= lim.x1 - m && z >= lim.z0 + m && z <= lim.z1 - m) return true;
      for (var i = 0; i < AREAS.length; i++) { var r = AREAS[i]; if (x >= r[0] && x <= r[2] && z >= r[1] && z <= r[3]) return true; }
      return false;
    }
    function calcular(col, lim, dt){
      var pisoY = alvoS.y - ALTURA;
      var cp = Math.cos(st.pitch), sp = Math.sin(st.pitch);
      var hDes = st.dist * cp, vDes = st.dist * sp;
      if (st.pitch < 0) vDes = Math.max(vDes * 0.35, -0.5);   // olhando para cima: a câmera desce pouco; quem sobe é o olhar
      var dx = Math.sin(st.yaw), dz = Math.cos(st.yaw);
      /* 1. braço livre (sphere cast), com a inclinação do braço desejado */
      var hLivre = livre(col, dx, dz, pisoY, alvoS.y, vDes / Math.max(hDes, 0.3));
      /* 2. fora da área permitida (estacionamento, salas vizinhas fora do mapa): corta o braço no último ponto válido */
      for (var k = 8; k >= 1; k--) { var hk = Math.min(hDes, hLivre) * k / 8; if (dentroArea(lim, alvoS.x + dx * hk, alvoS.z + dz * hk)) break; hLivre = Math.min(hLivre, hk * (k - 1) / k); }
      var hAlvo = Math.min(hDes, hLivre);
      if (!dt) { h = hAlvo; folgaT = 0; }
      else {
        if (hLivre < h) { h = hLivre; folgaT = 0; }                                       // obstáculo: recolhe na hora
        if (hDes < h) { h += (hDes - h) * (1 - Math.exp(-dt * 14)); folgaT = 0; }          // aproximou com a roda: rápido e suave
        else if (hAlvo > h + 0.06) { folgaT += dt; if (folgaT > 0.22) h += (hAlvo - h) * (1 - Math.exp(-dt * 2.6)); }   // volta devagar, com histerese
        else folgaT = 0;
        h = Math.min(h, hLivre);   // a suavização nunca leva a câmera para dentro da parede
      }
      /* 4. pouco espaço: sobe para a vista alta, sem tremer (o alvo da subida também é suavizado) */
      var altoAlvo = 1 - suave(0.55, H_ALTA, h);
      alto += (altoAlvo - alto) * (dt ? 1 - Math.exp(-dt * 4) : 1);
      var vMax = vTeto(lim, dx, dz, Math.max(h, 0.05), pisoY);
      var vAlta = Math.max(vDes, Math.min(1.25, vMax));
      var v = vDes + (vAlta - vDes) * alto;
      v = Math.max(Math.min(v, vMax), pisoY + 0.3 - alvoS.y);   // abaixo do teto e nunca abaixo do piso
      pos.set(alvoS.x + dx * h, alvoS.y + v, alvoS.z + dz * h);
      /* campo de visão: abre um pouco na vista alta, devagar */
      var fov = FOV + 8 * alto; fovS += (fov - fovS) * (dt ? 1 - Math.exp(-dt * 3) : 1);
      if (Math.abs(camera.fov - fovS) > 0.05) { camera.fov = fovS; camera.updateProjectionMatrix(); }
      /* perto demais da cabeça: o personagem some (histerese 0,5 m / 0,62 m) */
      var dc = Math.hypot(h, v);
      if (player) { if (!oculto && dc < 0.5) { oculto = true; player.visible = false; } else if (oculto && dc > 0.62) { oculto = false; player.visible = true; } }
    }

    return {
      estado: st,
      girar: function(dx, dy){ st.yaw -= dx * 0.0055; st.pitch = clamp(st.pitch + dy * 0.0045, P_MIN, P_MAX); },
      /* ajustes por ambiente: o Lab usa o padrão; o hall libera olhar para cima, afastar mais e o estacionamento */
      configurar: function(c){
        c = c || {};
        P_MIN = c.pitchMin != null ? c.pitchMin : -0.1; OLHAR_CIMA = c.olharCima || 0; AREAS = c.area || [];
        D_MAX = c.distMax || o.distMax || 5.0; st.dist = clamp(c.dist || o.dist || 3.4, D_MIN, D_MAX); st.pitch = clamp(st.pitch, P_MIN, P_MAX);
        primeiro = true;
      },
      seguir: function(root){ player = root; },
      zoom: function(d){ st.dist = clamp(st.dist * (1 + d * 0.0012), D_MIN, D_MAX); },
      /* põe a câmera direto atrás de quem olha para "rumo" */
      atras: function(rumo){ st.yaw = rumo + Math.PI; primeiro = true; },
      /* retoma a partir de onde a câmera está (ex.: depois do enquadramento de uma conversa), sem salto */
      continuarDe: function(v){
        var dx = v.x - alvoS.x, dz = v.z - alvoS.z, hh = Math.hypot(dx, dz);
        if (hh > 0.2) { st.yaw = Math.atan2(dx, dz); h = Math.min(hh, st.dist); }
      },
      restaurar: function(s){ if (!s) return; if (isFinite(s.yaw)) st.yaw = s.yaw; if (isFinite(s.pitch)) st.pitch = clamp(s.pitch, P_MIN, P_MAX); if (isFinite(s.dist)) st.dist = clamp(s.dist, D_MIN, D_MAX); primeiro = true; },
      atualizar: function(p, dt, col, lim){
        alvo.set(p.x, (p.y || 0) + ALTURA, p.z);
        if (primeiro) alvoS.copy(alvo); else alvoS.lerp(alvo, 1 - Math.exp(-dt * 14));
        calcular(col, lim, primeiro ? 0 : dt);
        primeiro = false;
        camera.position.copy(pos);
        /* olhando para cima (pitch negativo): o ponto de mira sobe, revelando o 1º andar */
        olhar.copy(alvoS); if (st.pitch < 0 && OLHAR_CIMA) olhar.y += -st.pitch * OLHAR_CIMA;
        camera.lookAt(olhar);
      },
      /* braço atual e estado (testes e depuração) */
      info: function(){ return { h: h, alto: alto, oculto: oculto, fov: fovS }; },
      /* direção "para frente" da câmera no chão (para o WASD andar relativo a ela) */
      frente: function(out){ return out.set(-Math.sin(st.yaw), 0, -Math.cos(st.yaw)); }
    };
  };
})(window.Orvalho);
