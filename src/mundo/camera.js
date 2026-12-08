/* Órbita em terceira pessoa. Yaw, pitch e zoom guardam a intenção do jogador; os obstáculos ajustam só a pose renderizada. */
(function(O){
  var clamp = O.clamp;
  function amortecer(a, b, dt, k){ return a + (b - a) * (1 - Math.exp(-dt * k)); }
  function suave(a, b, x){ var k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); }

  O.criarCameraTerceira = function(camera, o){
    o = o || {};
    var st = { yaw: 0, pitch: 0.42, dist: o.dist || 3.4 };
    var D_MIN = o.distMin || 2.0, D_MAX = o.distMax || 5.0, ALTURA = o.altura || 1.05, FOV = camera.fov;
    var P_MIN = -0.1, P_MAX = 1.2, OLHAR_CIMA = 0;
    var alvo = new THREE.Vector3(), anterior = new THREE.Vector3(), previsao = new THREE.Vector3();
    var ponta = new THREE.Vector3(), olhar = new THREE.Vector3();
    var primeiro = true, distS = st.dist, h = st.dist, v = 0, espera = 0, recolhida = false, alto = 0;
    var player = null, corpoAltura = 1.3, corpoRaio = 0.3, oculto = false;

    /* Uma esfera contém os cantos do plano próximo, inclusive no celular em paisagem. */
    function raioCamera(){
      var meiaAltura = camera.near * Math.tan(FOV * Math.PI / 360);
      return Math.hypot(camera.near, meiaAltura * camera.aspect, meiaAltura) + 0.012;
    }
    function pousar(col, origem, destino, raio){
      var f = col.varrer(origem, destino, raio);
      var seguro = f === 1 ? 1 : Math.max(0, f - 0.002);
      camera.position.copy(origem).lerp(destino, seguro);
      return seguro;
    }
    function visibilidade(raio){
      if (!player) return;
      var p = camera.position, b = player.position, margem = raio + (oculto ? 0.09 : 0.015);
      var dy = p.y - clamp(p.y, b.y + corpoRaio, b.y + corpoAltura - corpoRaio);
      oculto = Math.hypot(p.x - b.x, dy, p.z - b.z) < corpoRaio + margem;
      player.visible = !oculto;
    }
    function alcance(col, p, dx, dz, h0, v0, raio){
      ponta.set(p.x + dx * h0, p.y + v0, p.z + dz * h0);
      return h0 * col.varrer(p, ponta, raio);
    }

    function atualizar(p, dt, col){
      var y = p.y || 0, reiniciar = primeiro || !dt, raio = raioCamera();
      alvo.set(p.x, reiniciar ? y + ALTURA : amortecer(alvo.y, y + ALTURA, dt, 15), p.z);
      distS = reiniciar ? st.dist : amortecer(distS, st.dist, dt, 14);
      var dx = Math.sin(st.yaw), dz = Math.cos(st.yaw);
      var h0 = distS * Math.cos(st.pitch), v0 = distS * Math.sin(st.pitch);
      if (st.pitch < 0) v0 = Math.max(v0 * 0.35, -0.5);

      var limite = alcance(col, alvo, dx, dz, h0, v0, raio);
      /* Sob uma verga ou laje, tente abaixar o braço antes de sacrificar a distância. */
      if (v0 > 0.25 && limite < h0 - 0.10) {
        var baixo = Math.max(0.14, v0 * (limite / h0) - 0.10);
        var livreBaixo = alcance(col, alvo, dx, dz, h0, baixo, raio);
        if (livreBaixo > limite + 0.12) { v0 = baixo; limite = livreBaixo; }
      }

      var futuro = limite;
      if (!reiniciar) {
        /* Antecipa a partir do deslocamento realizado, inclusive ao deslizar por paredes. */
        var k = Math.min(0.13 / dt, 6);
        previsao.set(alvo.x + (alvo.x - anterior.x) * k, alvo.y, alvo.z + (alvo.z - anterior.z) * k);
        if (previsao.distanceToSquared(alvo) > 0.0004 && col.varrer(alvo, previsao, 0.025) === 1) {
          futuro = Math.min(limite, alcance(col, previsao, dx, dz, h0, v0, raio));
        }
      }
      anterior.copy(alvo);

      var impedida = futuro < h0 - 0.025;
      var hAlvo = impedida ? Math.max(0, futuro - 0.08) : h0;
      if (reiniciar) { h = hAlvo; espera = 0; recolhida = impedida; }
      else if (hAlvo < h) {
        h = amortecer(h, hAlvo, dt, 19); espera = 0;
      } else if (!recolhida) {
        h = amortecer(h, hAlvo, dt, 14);
      } else if (hAlvo - h > 0.025) {
        espera += dt;
        if (espera >= 0.14) h = amortecer(h, hAlvo, dt, 4.8);
      } else {
        espera = 0;
      }
      recolhida = impedida || (recolhida && h0 - h > 0.065);

      /* Em um espaço curto, use a altura livre sobre o ombro. Varra a pose que será desenhada
         após interpolar, pois a inclinação e a altura do braço também podem encontrar um obstáculo. */
      var hPose = Math.min(h, limite);
      var altoAlvo = 1 - suave(0.38, 1.14, Math.min(hPose, hAlvo));
      alto = reiniciar ? altoAlvo : amortecer(alto, altoAlvo, dt, 9);
      var alturaNormal = v0 * Math.min(1, hPose / h0);
      var vAlvo = alturaNormal + (Math.max(0.78, alturaNormal) - alturaNormal) * alto;
      v = reiniciar ? vAlvo : amortecer(v, vAlvo, dt, 12);
      ponta.set(alvo.x + dx * hPose, Math.max(y + raio, alvo.y + v), alvo.z + dz * hPose);
      var seguro = pousar(col, alvo, ponta, raio);
      if ((limite < h0 - 0.025 || seguro < 1) && h - hPose * seguro > 0.025) {
        h = hPose * seguro; espera = 0; recolhida = true;
      }
      visibilidade(raio);

      olhar.copy(alvo);
      if (st.pitch < 0 && OLHAR_CIMA) olhar.y -= st.pitch * OLHAR_CIMA;
      /* No limite do braço, mantém a direção de vista mesmo que a posição coincida com o pivô. */
      olhar.x -= dx * 0.08; olhar.z -= dz * 0.08;
      camera.lookAt(olhar);
      primeiro = false;
    }

    return {
      estado: st,
      girar: function(dx, dy){ st.yaw -= dx * 0.0055; st.pitch = clamp(st.pitch + dy * 0.0045, P_MIN, P_MAX); },
      configurar: function(c){
        c = c || {};
        P_MIN = c.pitchMin != null ? c.pitchMin : -0.1; OLHAR_CIMA = c.olharCima || 0;
        D_MAX = c.distMax || o.distMax || 5.0; st.dist = clamp(c.dist || o.dist || 3.4, D_MIN, D_MAX); st.pitch = clamp(st.pitch, P_MIN, P_MAX);
        primeiro = true;
      },
      seguir: function(root, altura, raio){ player = root; corpoAltura = altura; corpoRaio = Math.min(altura / 2, raio); },
      zoom: function(d){ st.dist = clamp(st.dist * (1 + d * 0.0012), D_MIN, D_MAX); },
      atras: function(rumo){ st.yaw = rumo + Math.PI; primeiro = true; },
      continuarDe: function(pos){
        var dx = pos.x - alvo.x, dz = pos.z - alvo.z, hh = Math.hypot(dx, dz);
        if (hh > 0.2) { st.yaw = Math.atan2(dx, dz); h = Math.min(hh, st.dist); }
        v = pos.y - alvo.y;
        espera = 0;
      },
      restaurar: function(s){ if (!s) return; if (isFinite(s.yaw)) st.yaw = s.yaw; if (isFinite(s.pitch)) st.pitch = clamp(s.pitch, P_MIN, P_MAX); if (isFinite(s.dist)) st.dist = clamp(s.dist, D_MIN, D_MAX); primeiro = true; },
      atualizar: atualizar,
      enquadrar: function(origem, pos, col, dt){
        var raio = raioCamera();
        ponta.copy(camera.position).lerp(pos, dt ? 1 - Math.exp(-dt * 6) : 1);
        pousar(col, origem, ponta, raio);
        visibilidade(raio);
      },
      info: function(){ return { h: Math.hypot(camera.position.x - alvo.x, camera.position.z - alvo.z), alto: alto, oculto: oculto, fov: camera.fov }; },
      frente: function(out){ return out.set(-Math.sin(st.yaw), 0, -Math.cos(st.yaw)); }
    };
  };
})(window.Orvalho);
