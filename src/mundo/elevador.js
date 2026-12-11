/* Elevador do prédio: portas que abrem de verdade, cabine visível e seleção de pavimento.
   Os quatro pavimentos estão habilitados. Térreo e 1º ficam no mesmo ambiente (Hall); o 2º andar (só recepção e
   circulação, desde 07/12/2026) e o 3º são ambientes próprios: o jogo troca de ambiente durante a viagem (ver jogo.js,
   abrirElevador).
   criar3D(cfg, ctx): monta folhas e cabine em cada parada (cfg.paradas) e devolve { porta(piso, aberta), atualizar(dt) }.
   abrir(atual, h): painel; h = { portas(piso, aberta), mover(piso), fim() } — a cena continua desenhando por trás. */
(function(O){
  var camada, estado, botoes, visor, aberto = false, timers = [];
  /* andares do painel: piso, sigla do visor, nome e se já existe no jogo */
  var ANDARES = [{ piso: 0, sigla: 'T', nome: 'Térreo', ok: true }, { piso: 1, sigla: '1', nome: '1º andar', ok: true },
                 { piso: 2, sigla: '2', nome: '2º andar', ok: true }, { piso: 3, sigla: '3', nome: '3º andar', ok: true }];
  function andar(p){ return ANDARES.filter(function(a){ return a.piso === p; })[0] || ANDARES[0]; }

  O.elevador = {
    criar3D: function(cfg, ctx){
      var F = O.formas, w = cfg.largura || 1.1, hp = cfg.altura || 2.2, fundo = cfg.fundo || 1.4, paradas = [];
      var inox = ctx.std('#cfd8de', { roughness: 0.22, metalness: 0.85 }), pisoC = ctx.std('#3a3d42', { roughness: 0.35 });
      var luz = ctx.guarda(new THREE.MeshBasicMaterial({ color: ctx.lin('#f4fbff') })), btn = ctx.guarda(new THREE.MeshBasicMaterial({ color: ctx.lin('#5ff0ff') }));
      /* cada folha leva metade da arte "A INOVAÇÃO ABRE PORTAS" (C04, C07, E11) */
      function folhaMat(lado){
        var tx = ctx.guarda(F.arte('elevador')); tx.repeat.set(0.5, 1); tx.offset.set(lado ? 0.5 : 0, 0);
        return ctx.std('#ffffff', { map: tx, roughness: 0.35, metalness: 0.2 });
      }
      /* folhas um pouco mais baixas que o vão e recuadas 4,5 cm atrás do plano da parede: nenhuma face coincide com a parede,
         a verga ou a moldura (era a causa da cintilação nos cantos). Ao abrir, entram no vão da parede, atrás do revestimento. */
      var mats = [folhaMat(0), folhaMat(1)], geoF = ctx.guarda(new THREE.BoxGeometry(w / 2 - 0.004, hp - 0.012, 0.03));
      (cfg.paradas || []).forEach(function(pa){
        var g = new THREE.Group(); g.position.set(cfg.x, pa.y, pa.z); ctx.grupo.add(g);
        /* folhas: deslizam para os lados, para dentro do vão */
        /* quem olha a porta está do lado de z menor, virado para +z: a esquerda dele é +x. A folha em +x (fd) leva a metade
           esquerda da arte e a folha em -x (fe), a direita — com isso a composição fecha na ordem original. */
        var fe = new THREE.Mesh(geoF, mats[1]), fd = new THREE.Mesh(geoF, mats[0]);
        fe.position.set(-w / 4, (hp - 0.012) / 2, 0.06); fd.position.set(w / 4, (hp - 0.012) / 2, 0.06); g.add(fe, fd);
        fe.userData.movel = fd.userData.movel = true; g.userData.fundirFilhos = true;   // o resto da parada é fixo: sala.js junta por material
        /* cabine: inox escovado, piso escuro, luz no teto, corrimão e painel de botões */
        function volume(bw, bh, bd, x, y, z){ return ctx.colCam.caixa(cfg.x + x, pa.y + y, pa.z + z, bw, bh, bd); }
        var volE = volume(w / 2 - 0.004, hp - 0.012, 0.03, fe.position.x, fe.position.y, fe.position.z);
        var volD = volume(w / 2 - 0.004, hp - 0.012, 0.03, fd.position.x, fd.position.y, fd.position.z);
        function caixa(bw, bh, bd, x, y, z, m, solido){
          var mm = new THREE.Mesh(ctx.guarda(new THREE.BoxGeometry(bw, bh, bd)), m);
          mm.position.set(x, y, z); g.add(mm);
          if (solido) volume(bw, bh, bd, x, y, z);
        }
        caixa(w + 0.3, hp + 0.25, 0.04, 0, (hp + 0.25) / 2, fundo + 0.11, inox, true);
        caixa(0.04, hp + 0.25, fundo, -w / 2 - 0.15, (hp + 0.25) / 2, 0.11 + fundo / 2, inox, true);
        caixa(0.04, hp + 0.25, fundo, w / 2 + 0.15, (hp + 0.25) / 2, 0.11 + fundo / 2, inox, true);
        caixa(w + 0.3, 0.04, fundo, 0, 0.01, 0.11 + fundo / 2, pisoC, true);
        caixa(w + 0.3, 0.04, fundo, 0, hp + 0.25, 0.11 + fundo / 2, inox, true);
        caixa(w * 0.6, 0.02, fundo * 0.55, 0, hp + 0.22, 0.11 + fundo / 2, luz);
        caixa(w + 0.1, 0.035, 0.035, 0, 0.92, fundo + 0.04, inox);
        caixa(0.03, 0.42, 0.14, w / 2 + 0.12, 1.15, 0.5, inox);
        [0, 1, 2, 3].forEach(function(k){ var b = new THREE.Mesh(ctx.guarda(new THREE.SphereGeometry(0.014, 8, 6)), k === pa.piso ? btn : inox); b.position.set(w / 2 + 0.1, 1.0 + k * 0.08, 0.5); g.add(b); });
        paradas.push({ piso: pa.piso, g: g, fe: fe, fd: fd, volE: volE, volD: volD, alvo: 0, a: 0 });
      });
      return {
        porta: function(piso, aberta){
          paradas.forEach(function(p){
            var alvo = aberta ? 1 : 0;
            /* som das portas (src/audio/mundo.js): posicional, na parada que mexeu, só quando muda */
            if (p.piso === piso && p.alvo !== alvo && O.somMundo) O.somMundo.elevador('portas', { x: p.g.position.x, y: p.g.position.y + 1.1, z: p.g.position.z });
            if (p.piso === piso) p.alvo = alvo;
          });
        },
        /* para testes: posição x (mundo) de cada folha e qual metade da arte ela mostra (offset 0 = metade esquerda) */
        folhas: function(piso){ var p = paradas.filter(function(q){ return q.piso === piso; })[0]; if (!p) return []; return [p.fe, p.fd].map(function(f){ var v = new THREE.Vector3(); f.getWorldPosition(v); return { x: +v.x.toFixed(3), metade: f.material.map.offset.x ? 'direita' : 'esquerda' }; }); },
        aberta: function(piso){ var p = paradas.filter(function(q){ return q.piso === piso; })[0]; return p ? p.a : 0; },
        atualizar: function(dt){
          paradas.forEach(function(p){
            var k = 1 - Math.exp(-(dt || 0.016) * 5);
            p.a += (p.alvo - p.a) * k; if (Math.abs(p.alvo - p.a) < 0.002) p.a = p.alvo;
            var s = p.a * w * 0.47;
            p.fe.position.x = -w / 4 - s; p.fd.position.x = w / 4 + s;
            p.volE.posicionar(p.g.position.x + p.fe.position.x, p.g.position.z + p.fe.position.z);
            p.volD.posicionar(p.g.position.x + p.fd.position.x, p.g.position.z + p.fd.position.z);
          });
        }
      };
    },

    abrir: function(atual, h){
      monta(); limpar(); aberto = true; camada.hidden = false;
      estado.textContent = 'Portas abrindo…'; mostrarVisor(atual, '');
      h.portas(atual, true);
      timers.push(setTimeout(function(){ if (aberto) estado.textContent = 'Portas abertas — entre e escolha o andar.'; }, 650));
      botoes.forEach(function(bt){ var p = +bt.dataset.piso; bt.disabled = p === atual || !andar(p).ok; bt.classList.toggle('atual', p === atual); });
      function sair(){ if (!aberto) return; aberto = false; camada.hidden = true; limpar(); h.fim(); }
      camada.querySelector('.elevador-fechar').onclick = function(){ h.portas(atual, false); sair(); };
      botoes.forEach(function(bt){
        bt.onclick = function(){
          if (bt.disabled || !aberto) return;
          botoes.forEach(function(b){ b.disabled = true; });
          timers = timers.concat(O.elevador.viajar(atual, +bt.dataset.piso, {
            portas: h.portas, mover: h.mover, fim: sair,
            texto: function(t){ estado.textContent = t; }, visor: mostrarVisor }));
        };
      });
    },
    aberto: function(){ return aberto; },
    andares: ANDARES,

    /* a viagem, igual no painel do computador e no painel em mundo do VR (src/xr/elevador.js, de Kalil Massignani da Rosa):
       portas fecham, visor e texto, mover, portas do destino abrem, fim. h = { portas(piso, aberta), mover(destino), fim(),
       texto(t), visor(piso, sentido) }. Devolve os timers (para cancelar). */
    viajar: function(atual, destino, h){
      var ts = [], sentido = destino > atual ? 'sobe' : 'desce', som = O.somMundo;
      if (O.som) O.som.ui('selecao');   // seleção do pavimento (tela e VR)
      h.texto('Portas fechando…'); h.portas(atual, false);
      ts.push(setTimeout(function(){ if (som) som.elevador('viagem'); h.texto('Em viagem para o ' + O.elevador.nome(destino) + '…'); h.visor(atual, sentido); }, 650));
      ts.push(setTimeout(function(){ h.visor(destino, sentido); }, 1250));
      ts.push(setTimeout(function(){ h.mover(destino); if (som) som.elevador('chegada'); h.portas(destino, true); h.visor(destino, ''); h.texto('Chegamos. Portas abrindo…'); }, 1650));
      ts.push(setTimeout(function(){ h.fim(); }, 2100));
      return ts;
    },
    nome: function(piso){ return andar(piso).nome.replace('Térreo', 'térreo'); },
    sigla: function(piso){ return andar(piso).sigla; }
  };

  function limpar(){ timers.forEach(clearTimeout); timers = []; }
  function mostrarVisor(piso, sentido){ visor.querySelector('b').textContent = andar(piso).sigla; visor.className = 'elevador-visor' + (sentido ? ' ' + sentido : ''); }
  function monta(){
    if (camada) return;
    camada = document.createElement('div'); camada.className = 'elevador-ui'; camada.hidden = true;
    camada.innerHTML = '<section class="elevador-cabine" role="dialog" aria-modal="true" aria-labelledby="elevador-titulo">' +
      '<button class="elevador-fechar" type="button" aria-label="Sair do elevador">×</button>' +
      '<div class="elevador-visor" aria-hidden="true"><i></i><b>T</b></div>' +
      '<p class="kicker">Elevador</p><h2 id="elevador-titulo">Escolha o andar</h2>' +
      '<p class="elevador-estado" aria-live="polite">Portas abertas.</p><div class="elevador-andares">' +
      ANDARES.map(function(a){ return '<button type="button" data-piso="' + a.piso + '"' + (a.ok ? '' : ' disabled') + '><b>' + a.sigla + '</b><span>' + (a.ok ? a.nome : 'Indisponível') + '</span></button>'; }).join('') +
      '</div><p class="elevador-nota">No 2º andar, só a recepção e a circulação podem ser visitadas.</p></section>';
    document.getElementById('jogo').appendChild(camada);
    estado = camada.querySelector('.elevador-estado'); botoes = camada.querySelectorAll('[data-piso]'); visor = camada.querySelector('.elevador-visor');
  }
})(window.Orvalho);
