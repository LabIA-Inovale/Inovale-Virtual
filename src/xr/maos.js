/* Autoria original: Kalil Massignani da Rosa (KalilMassignaniDaRosa), no Orvalho-VR (github.com/millerinds/Orvalho-VR, nov/2026).
   Integrado ao Orvalho atual (Benben, quatro pavimentos, cards institucionais) em 08/12/2026. */
/* Mãos em VR: o braço do próprio Benben (gomo branco, linhas 360, círculo interno e a mão preta) em cada controle.
   O braço é clonado do jogador com a MESMA geometria e os MESMOS materiais (src/boneco/benben.js), então não cria nada novo na
   GPU e segue o estilo do personagem. Em tamanho de mão (TAMANHO m da ponta da mão ao ombro do gomo), preso à pose do
   targetRaySpace de cada controle (frame.getPose), com a PONTA da mão na origem do raio: é dali que sai o laser (raio.js).
   O corpo e a cabeça do Benben ficam ocultos em VR (a vista é a de primeira pessoa), só as mãos aparecem.
   Sem modelos de controle (o XRControllerModelFactory baixaria modelos de um CDN e é ES module na r149).
   API: O.xr.criarMaos(ctx) → { passo(), ponta(lado) → { ok, pos: V3, dir: V3 }, grupo(lado), dispose() }
   ctx: { renderer, rig, botoes, player, cena, oculto } */
(function(O){
  O.xr = O.xr || {};
  var TAMANHO = 0.20;    // m, da ponta da mão ao ombro do gomo: curto, para o braço nunca chegar perto dos olhos
  var FINO = 0.72;       // afina o gomo (o braço do Benben é rechonchudo; perto do rosto pareceria um tubo)
  var PONTA = 0.94;      // no modelo do Benben, a ponta da mão fica em y = −0,94 (o ombro do gomo em y = 0)
  /* direção da ponta da mão para o ombro, no espaço do controle (−z é a frente do raio): para trás e para baixo, como o
     antebraço de quem segura o controle; assim o braço desce para fora da vista em vez de vir na direção do rosto */
  var ANTEBRACO = new THREE.Vector3(0, -0.62, 0.78).normalize();

  O.xr.criarMaos = function(ctx){
    var renderer = ctx.renderer, rig = ctx.rig, botoes = ctx.botoes, player = ctx.player, cena = ctx.cena;
    var LADOS = ['left', 'right'], maos = {}, mPose = new THREE.Matrix4();
    var fonte = { left: player.armL.children[0], right: player.armR.children[0] };   // a malha do gomo (filha do pivô do ombro)

    LADOS.forEach(function(lado){
      var grupo = new THREE.Group(); grupo.name = 'xr-mao-' + lado; grupo.matrixAutoUpdate = false; grupo.visible = false;
      var braco = fonte[lado].clone(true);   // clone raso: geometrias e materiais compartilhados com o Benben
      braco.name = 'xr-braco';
      /* no jogo, o corpo do Benben é desenhado por uma malha com ossos (src/mundo/lotes.js) e as peças originais ficam fora do
         desenho (layers vazias); a cópia da mão volta a ser desenhada por conta própria */
      braco.traverse(function(o){ o.frustumCulled = false; if (o.userData.assadoEm) { o.layers.enableAll(); delete o.userData.assadoEm; } });
      var s = TAMANHO / PONTA;
      braco.scale.set(s * FINO, s, s * FINO);
      /* o +y do modelo (da ponta para o ombro) vira ANTEBRACO: rotação em torno de x; a ponta (y = −PONTA) cai na origem */
      braco.rotation.set(Math.atan2(ANTEBRACO.z, ANTEBRACO.y), 0, 0);
      braco.position.copy(ANTEBRACO).multiplyScalar(PONTA * s);
      grupo.add(braco); cena.add(grupo);
      maos[lado] = { grupo: grupo, ponta: { ok: false, pos: new THREE.Vector3(), dir: new THREE.Vector3(0, 0, -1) } };
    });
    var q = new THREE.Quaternion(), sc = new THREE.Vector3();
    return {
      passo: function(){
        var frame = renderer.xr.getFrame && renderer.xr.getFrame(), ref = renderer.xr.getReferenceSpace();
        rig.rig.updateMatrixWorld(true);
        LADOS.forEach(function(lado){
          var m = maos[lado], f = botoes.fonte(lado), pose = f && frame && ref && f.targetRaySpace ? frame.getPose(f.targetRaySpace, ref) : null;
          m.ponta.ok = !!pose; m.grupo.visible = !!pose && !ctx.oculto;
          if (!pose) return;
          mPose.fromArray(pose.transform.matrix);
          m.grupo.matrix.multiplyMatrices(rig.rig.matrixWorld, mPose); m.grupo.matrixWorldNeedsUpdate = true;
          m.grupo.matrix.decompose(m.ponta.pos, q, sc);
          m.ponta.dir.set(0, 0, -1).applyQuaternion(q);
        });
      },
      ponta: function(lado){ return maos[lado].ponta; },
      grupo: function(lado){ return maos[lado].grupo; },
      dispose: function(){ LADOS.forEach(function(lado){ var g = maos[lado].grupo; if (g.parent) g.parent.remove(g); }); }   // geometria e materiais são do Benben
    };
  };
})(window.Orvalho);
