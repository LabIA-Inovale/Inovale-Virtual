/* Feedback visual discreto (09/12/2026): brilhos cristalinos e ondulações de água, no estilo Frutiger Aero.
   - brilho(pos): 6 a 8 faíscas pequenas (4 a 8 cm) que sobem ~35 cm e somem em ~1,1 s (reação amigável, confirmação).
   - onda(pos): um anel no piso que se abre de 0,2 m a ~0,9 m e some em 0,7 s (esbarrão, contato).
   - Pool fixo (24 faíscas, 4 anéis): nada é criado durante o jogo; uma malha por faísca, materiais compartilhados.
   - Conforto no VR: nada aparece a menos de 0,8 m dos olhos, e no VR os brilhos são menores e mais lentos.
   - Fica na cena (não no ambiente): troca de ambiente não descarta o pool.
   API: O.feedback = { preparar(cena), brilho(pos, o), onda(pos, o), quadro(dt, camera, vr), limpar() } */
(function(O){
  var cena = null, faiscas = [], aneis = [], prontos = false, vrAtivo = false, olho = null;
  function texturaFaisca(){
    var c = document.createElement('canvas'); c.width = c.height = 64;
    var g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.25, 'rgba(200,250,255,.85)'); r.addColorStop(0.6, 'rgba(95,224,255,.25)'); r.addColorStop(1, 'rgba(95,224,255,0)');
    g.fillStyle = r; g.fillRect(0, 0, 64, 64);
    /* estrela de quatro pontas (brilho de vidro) */
    g.globalCompositeOperation = 'lighter'; g.fillStyle = 'rgba(255,255,255,.9)';
    g.beginPath(); g.moveTo(32, 2); g.quadraticCurveTo(35, 29, 62, 32); g.quadraticCurveTo(35, 35, 32, 62); g.quadraticCurveTo(29, 35, 2, 32); g.quadraticCurveTo(29, 29, 32, 2); g.fill();
    var t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; return t;
  }
  function preparar(c){
    if (prontos && cena === c) return;
    cena = c; prontos = true; olho = new THREE.Vector3();
    var grupo = new THREE.Group(); grupo.name = 'feedback'; c.add(grupo);
    var mt = new THREE.SpriteMaterial({ map: texturaFaisca(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: 0xffffff });
    for (var i = 0; i < 24; i++) {
      var m = new THREE.Sprite(mt.clone()); m.visible = false; m.renderOrder = 5; grupo.add(m);
      faiscas.push({ m: m, vida: 0, dur: 1, vx: 0, vy: 0, vz: 0, tam: 0.06 });
    }
    var geo = new THREE.RingGeometry(0.86, 1, 48); geo.rotateX(-Math.PI / 2);
    for (i = 0; i < 4; i++) {
      var ma = new THREE.MeshBasicMaterial({ color: 0x7fe6ff, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
      var r = new THREE.Mesh(geo, ma); r.visible = false; r.renderOrder = 4; grupo.add(r);
      aneis.push({ m: r, vida: 0, dur: 0.7, max: 0.9 });
    }
  }
  function longeDosOlhos(p){ return !vrAtivo || !olho || olho.distanceTo(p) > 0.8; }
  var tmp = null;
  function brilho(pos, o){
    if (!prontos) return;
    o = o || {}; tmp = tmp || new THREE.Vector3(); tmp.set(pos.x, pos.y, pos.z);
    if (!longeDosOlhos(tmp)) return;
    var n = o.n || 7, esc = vrAtivo ? 0.75 : 1, k = 0;
    for (var i = 0; i < faiscas.length && k < n; i++) {
      var f = faiscas[i]; if (f.vida > 0) continue;
      var a = Math.random() * Math.PI * 2, r = 0.08 + Math.random() * (o.raio || 0.22);
      f.m.position.set(pos.x + Math.cos(a) * r, pos.y + (Math.random() - 0.3) * 0.15, pos.z + Math.sin(a) * r);
      f.vx = Math.cos(a) * 0.05; f.vz = Math.sin(a) * 0.05; f.vy = (0.22 + Math.random() * 0.18) * (vrAtivo ? 0.7 : 1);
      f.dur = f.vida = (0.9 + Math.random() * 0.4) * (vrAtivo ? 1.25 : 1); f.tam = (0.04 + Math.random() * 0.04) * esc * (o.tam || 1);
      f.atraso = k * 0.05; f.m.visible = false; k++;
    }
  }
  function onda(pos, o){
    if (!prontos) return;
    o = o || {};
    for (var i = 0; i < aneis.length; i++) {
      var r = aneis[i]; if (r.vida > 0) continue;
      r.m.position.set(pos.x, pos.y + 0.02, pos.z); r.vida = r.dur = o.dur || 0.7; r.max = o.max || 0.9; r.m.visible = true; return;
    }
  }
  function quadro(dt, camera, vr){
    if (!prontos) return;
    vrAtivo = !!vr; if (camera) camera.getWorldPosition(olho);
    for (var i = 0; i < faiscas.length; i++) {
      var f = faiscas[i]; if (f.vida <= 0) continue;
      if (f.atraso > 0) { f.atraso -= dt; continue; }
      f.vida -= dt; var u = 1 - f.vida / f.dur;
      if (f.vida <= 0) { f.m.visible = false; continue; }
      f.m.visible = true;
      f.m.position.x += f.vx * dt; f.m.position.y += f.vy * dt; f.m.position.z += f.vz * dt; f.vy *= 1 - dt * 0.8;
      var s = f.tam * (u < 0.2 ? u / 0.2 : 1) * (1 + 0.15 * Math.sin(u * 20));
      f.m.scale.set(s, s, s); f.m.material.opacity = u < 0.2 ? 1 : Math.max(0, 1 - (u - 0.2) / 0.8);
      if (vrAtivo && olho.distanceTo(f.m.position) < 0.8) f.m.visible = false;
    }
    for (i = 0; i < aneis.length; i++) {
      var r = aneis[i]; if (r.vida <= 0) continue;
      r.vida -= dt; var v = 1 - Math.max(0, r.vida) / r.dur, e = 0.2 + (r.max - 0.2) * (1 - Math.pow(1 - v, 2.2));
      r.m.scale.set(e, 1, e); r.m.material.opacity = 0.45 * (1 - v);
      if (r.vida <= 0) r.m.visible = false;
    }
  }
  O.feedback = { preparar: preparar, brilho: brilho, onda: onda, quadro: quadro,
    limpar: function(){ faiscas.forEach(function(f){ f.vida = 0; f.m.visible = false; }); aneis.forEach(function(r){ r.vida = 0; r.m.visible = false; }); } };
})(window.Orvalho);
