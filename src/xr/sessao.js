/* Autoria original: Kalil Massignani da Rosa (KalilMassignaniDaRosa), no Orvalho-VR (github.com/millerinds/Orvalho-VR, nov/2026).
   Integrado ao Orvalho atual em 08/12/2026: sem provador nem escolha de personagem (o Benben é o único, em primeira pessoa),
   cards institucionais em VR (painel.js), elevador de quatro pavimentos, mensagens de falha na página. */
/* Sessão WebXR (immersive-vr). Padrão WebXR: vale para o Quest 3S (Meta Quest Browser) e qualquer headset com navegador compatível.
   - Detecção: navigator.xr.isSessionSupported('immersive-vr'). Sem suporte, os botões ficam ocultos e o site segue igual.
     No celular e no tablet (fluxo do PWA, controles de toque) o botão não aparece, mesmo com suporte. No headset (Quest
     Browser etc., O.plataforma.headset) o botão da tela inicial ganha destaque (a sessão só abre com um gesto do usuário).
   - Falhas (sessão recusada, sem reference space, erro do navegador) aparecem numa mensagem na página (#vr-msg) e no console.
   - Entrada: a sessão é pedida dentro do clique; na tela inicial o jogo é montado na hora (sem esperar o véu).
   - Reference space: a r149 pede um único tipo no setSession e falha se ele não existir, então o tipo é escolhido antes,
     na ordem local-floor → bounded-floor → local. Em 'local' (origem nos olhos) o rig sobe uma altura de olhos estimada.
   - "Se arruma": body.em-vr esconde HUD e DOM; teclado, mouse e câmera em 3ª pessoa param (O.jogo.vr). Ao sair, tudo volta.
   - Sair: segurar B (controle direito) por 1,5 s; o anel enche e o controle vibra ao completar. B rápido = ação curta (aoBCurto):
     fecha o card, levanta do assento, sai da cabine do elevador. O botão do sistema (Meta) também encerra a sessão.
   API: O.xr.sessao = { suportado(), ativa(), entrar(o?), sair(), guia(), tipo(), hz(), medidor(), painelLog(), anel(), locomocao(), maos(),
        raio(), elevador(), painel(), som(), aviso(), aoBCurto(fn) } */
(function(O){
  O.xr = O.xr || {};
  var TIPOS = ['local-floor', 'bounded-floor', 'local'];
  var OLHOS_LOCAL = 1.6;   // m: altura de olhos assumida quando o aparelho não informa o chão ('local')
  var btnInicio = document.getElementById('btn-vr'), btnHud = document.getElementById('hud-vr'), msgEl = document.getElementById('vr-msg');
  var P = O.plataforma || {}, headset = !!P.headset, movel = !!P.movel;
  var suportado = false, sessao = null, iniciando = false, tipo = null, rig = null, medidor = null, espaco = null, painelLog = null;
  var botoes = null, anel = null, veu = null, aviso = null, loc = null, maos = null, raioXR = null, elevadorVR = null, painel = null;
  var somVR = null;   // painel de som (src/audio/painel-vr.js): grip esquerdo
  /* visita guiada (src/visita/visita-vr.js): enquanto ativa, assume o controle (gatilho avança, A/X volta) no lugar da locomoção,
     do laser e do elevador; fora dela não faz nada */
  var guia = null;
  /* B (controle direito): segurar SAIR_B s sai do VR; um toque curto (soltar antes de B_CURTO s) faz a ação curta aprovada
     (fechar o card, levantar, sair da cabine). Soltar entre B_CURTO e SAIR_B não faz nada (desistiu de sair).
     O anel aparece depois de ANEL_DESDE s, para o toque curto não piscar nada. */
  var SAIR_B = 1.5, B_CURTO = 0.5, ANEL_DESDE = 0.25, bSaindo = false, acoesB = [];
  var hz = { pedido: null, ativo: null, suportadas: null };

  function mostrar(){
    var ver = suportado && !movel;
    if (btnInicio) btnInicio.hidden = !ver;
    if (btnHud) btnHud.hidden = !ver;
    document.body.classList.toggle('vr-disponivel', ver);
    document.body.classList.toggle('vr-destaque', ver && headset);
  }
  function detectar(){
    if (!navigator.xr || !navigator.xr.isSessionSupported) {   // sem WebXR (ou sem HTTPS): nada muda
      if (headset) console.warn('[Orvalho VR] navegador de headset sem navigator.xr (a página precisa de HTTPS)');
      return;
    }
    navigator.xr.isSessionSupported('immersive-vr').then(function(ok){ suportado = !!ok; mostrar(); }, function(e){
      suportado = false; mostrar(); console.warn('[Orvalho VR] isSessionSupported falhou:', e && e.message || e);
    });
  }
  var msgTimer = 0;
  function mensagem(t){
    if (!msgEl) return;
    clearTimeout(msgTimer);
    msgEl.textContent = t; msgEl.hidden = !t;
    if (t) msgTimer = setTimeout(function(){ msgEl.hidden = true; }, 9000);
  }
  if (navigator.xr && navigator.xr.addEventListener) navigator.xr.addEventListener('devicechange', detectar);
  detectar();

  /* o.montar (opcional): monta o jogo de outro jeito (visita guiada: já no 1º ponto do roteiro); devolve false se não montou */
  function entrar(o){
    if (!suportado || sessao || iniciando) return;
    if (O.elevador && O.elevador.aberto()) { mensagem('Feche o painel do elevador antes de entrar em VR.'); return; }
    mensagem('');
    var pedido;
    /* pedido síncrono, ainda dentro do gesto do usuário */
    try { pedido = navigator.xr.requestSession('immersive-vr', { optionalFeatures: ['local-floor', 'bounded-floor'] }); }
    catch (e) { falha(e); return; }
    iniciando = true;
    if (!O.jogo.ativo()) {
      /* tela inicial: monta o jogo agora, no ponto salvo (ou na entrada), sem esperar o véu ser pintado */
      if (!(o && o.montar ? o.montar() : O.app.entrar(O.jogo.temSalvo(), { imediato: true }))) {
        pedido.then(function(s){ s.end(); }, function(){}); iniciando = false; return;
      }
    }
    pedido.then(iniciarSessao, falha);
  }

  function escolherEspaco(s, i){
    if (i >= TIPOS.length) return Promise.reject(new Error('nenhum reference space disponível'));
    return s.requestReferenceSpace(TIPOS[i]).then(function(){ return TIPOS[i]; }, function(){ return escolherEspaco(s, i + 1); });
  }

  function iniciarSessao(s){
    var ctx = O.jogo.vr.contexto();
    if (!ctx) { s.end(); falha(new Error('jogo não iniciado')); return; }
    return escolherEspaco(s, 0).then(function(t){
      tipo = t;
      var r = ctx.renderer, op = O.xr.opcoes.ler(), fb = O.xr.opcoes.escalaPara(ctx.amb && ctx.amb.def.id);
      r.xr.setReferenceSpaceType(tipo);
      r.xr.setFramebufferScaleFactor(fb.valor);   // só vale antes do setSession: fica a do ambiente em que a sessão começou
      rig = O.xr.criarRig(ctx.camera);
      rig.alturaExtra(tipo === 'local' ? OLHOS_LOCAL : 0);
      ctx.scene.add(rig.rig);
      ctx.camera.position.set(0, 0, 0); ctx.camera.quaternion.identity(); ctx.camera.scale.set(1, 1, 1);
      rig.rig.add(ctx.camera);
      return r.xr.setSession(s).then(function(){
        sessao = s; iniciando = false;
        r.xr.setFoveation(op.foveacao);
        aplicarHz(s, op.hz);
        medidor = O.xr.criarMedidor({ renderer: r, camera: ctx.camera, tipoEspaco: tipo, hz: hz, escalaFb: fb.valor, fbAuto: fb.auto });
        medidor.visivel(op.medidor);
        if (op.log && O.xr.log) painelLog = O.xr.log.criarPainel(ctx.camera);   // ?vr-log=1: erros e medidas dentro do VR
        botoes = O.xr.criarBotoes(s);
        anel = O.xr.criarAnel(ctx.camera, 'SEGURE B · SAIR DO VR');
        veu = O.xr.criarVeu(ctx.camera);
        aviso = O.xr.criarAviso(ctx.camera);
        loc = O.xr.criarLocomocao({ renderer: r, camera: ctx.camera, rig: rig, botoes: botoes, veu: veu, aviso: aviso, teste: false });
        maos = O.xr.criarMaos({ renderer: r, rig: rig, botoes: botoes, player: ctx.player, cena: ctx.scene, oculto: false });
        painel = O.xr.criarPainelCards({ cena: ctx.scene, camera: ctx.camera, botoes: botoes });
        if (O.som && O.som.criarPainelVR) somVR = O.som.criarPainelVR({ cena: ctx.scene, camera: ctx.camera, botoes: botoes, maos: maos, aviso: aviso });
        elevadorVR = O.xr.criarElevadorVR({ rig: rig, loc: loc, veu: veu, aviso: aviso, botoes: botoes, cena: ctx.scene, camera: ctx.camera,
          aoEntrar: function(){ if (painel) painel.fechar(); } });
        raioXR = O.xr.criarRaio({ rig: rig, maos: maos, botoes: botoes, veu: veu, aviso: aviso, loc: loc, cena: ctx.scene, camera: ctx.camera, elevador: elevadorVR, painel: painel,
          raioCorpo: function(){ var c = O.jogo.vr.contexto(); return c ? c.raio : 0.33; } });
        if (O.visita && O.visita.criarVR) guia = O.visita.criarVR({ renderer: r, camera: ctx.camera, rig: rig, botoes: botoes, aviso: aviso, maos: maos, cena: ctx.scene,
          loc: loc, raio: raioXR, painel: painel, elevador: elevadorVR });
        bSaindo = false;
        espaco = r.xr.getReferenceSpace();
        if (espaco && espaco.addEventListener) espaco.addEventListener('reset', aoReset);   // recentrar do sistema
        s.addEventListener('end', encerrar);
        document.body.classList.add('em-vr');
        if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
        O.jogo.vr.ligar({
          passo: function(dt, amb, st, raio){
            ambQuadro = amb; medidor.quadroInicio();
            botoes.ler(dt); vigiarB(s);
            veu.passo(dt); aviso.passo(dt);
            var guiada = !!(guia && guia.ativa());
            if (guia) guia.passo(dt, guiada);   // transição da visita (roda até clarear, mesmo ao sair dela) e altura da vista
            if (!guiada) loc.passo(dt, amb, st, raio);   // visita guiada: sem andar, teleporte, pulo, laser do mundo nem elevador
            rig.passo(dt, amb, st, raio);
            maos.passo();
            if (somVR) somVR.passo(dt);   // antes do laser e da visita: o gatilho sobre o painel de som é dele
            if (guiada) guia.depois(dt);
            else { raioXR.passo(dt, amb, st); elevadorVR.passo(dt); }
          },
          pontoSeguro: function(){ return elevadorVR ? elevadorVR.pontoSeguro() : null; },
          olho: rig.olho,
          /* depois do passo e das animações do ambiente: a cabeça já está no lugar deste quadro */
          antesDeDesenhar: function(){ otimizar(ambQuadro, ctx.camera); medidor.antesRender(); },
          depoisDeDesenhar: function(){ rig.poseRecebida(); medidor.quadroFim(); if (painelLog) painelLog.atualizar(); }
        });
        console.info('[Orvalho VR] sessão iniciada · ' + (ctx.amb ? ctx.amb.def.id : '?') + ' · reference space ' + tipo + ' · framebuffer ×' + fb.valor + (fb.auto ? ' (auto)' : '') + ' · foveação ' + op.foveacao + ' · contornos até ' + (op.contorno || '∞') + ' m · outro pavimento até ' + (op.dist || '∞') + ' m');
        console.info('[Orvalho VR] para sair: segure B por ' + String(SAIR_B).replace('.', ',') + ' s (o anel enche). B rápido fecha o que estiver aberto');
        console.info('[Orvalho VR] controles: stick esq. anda (clique = correr) · stick dir. gira (clique = passos/suave; ↕ rola o card) · A pula · Y suave/teleporte · X vinheta · gatilho seleciona com o laser · B rápido fecha/levanta · B segurado sai');
      });
    }).catch(function(e){ desmontar(ctx); try { s.end(); } catch (x) {} falha(e); });
  }
  function aoReset(){ if (rig) rig.centrar(); if (loc) loc.medirPostura(); if (guia) guia.medirPostura(); }   // recentralizar do sistema (segurar o botão Meta)

  /* taxa de quadros: pede a suportada mais próxima de op.hz (0 = não pede). session.frameRate diz a que ficou ativa.
     Sem updateTargetFrameRate (navegador sem a extensão), vale a do navegador e o medidor mostra "padrão". */
  function aplicarHz(s, pedido){
    var lista = s.supportedFrameRates ? Array.prototype.slice.call(s.supportedFrameRates) : null;
    hz.pedido = pedido || null; hz.suportadas = lista; hz.ativo = s.frameRate || null;
    if (!pedido) return;
    if (!s.updateTargetFrameRate || !lista || !lista.length) {
      console.warn('[Orvalho VR] o navegador não permite escolher a taxa de quadros; fica a padrão (' + (s.frameRate || '?') + ' Hz)');
      return;
    }
    var alvo = lista.reduce(function(m, v){ return Math.abs(v - pedido) < Math.abs(m - pedido) ? v : m; }, lista[0]);
    s.updateTargetFrameRate(alvo).then(function(){
      hz.ativo = s.frameRate || alvo;
      console.info('[Orvalho VR] taxa pedida ' + pedido + ' Hz → ativa ' + hz.ativo + ' Hz · suportadas ' + lista.join('/'));
    }, function(e){ console.warn('[Orvalho VR] updateTargetFrameRate(' + alvo + ') falhou: ' + (e && e.message || e)); });
  }

  /* otimizações só do VR no ambiente atual (vidros numa passada; contornos só perto da cabeça; zonas e distância máxima dos
     móveis); trocou de ambiente, reaplica. As opções são lidas uma vez por sessão. */
  var ambVR = null, ambQuadro = null, cabeca = new THREE.Vector3(), opVR = null;
  function otimizar(amb, camera){
    if (amb !== ambVR) {
      if (ambVR && ambVR.modoVR) ambVR.modoVR(false);
      ambVR = amb; opVR = O.xr.opcoes.ler();
      if (amb && amb.modoVR) amb.modoVR(true);
    }
    if (!amb) return;
    camera.getWorldPosition(cabeca);
    if (amb.visibilidadeVR) amb.visibilidadeVR(cabeca, { contorno: opVR.contorno, zonas: opVR.zonas, dist: opVR.dist });
  }

  /* B do controle direito: toque curto → ação curta (ao soltar); segurado SAIR_B s → sai (anel enche, haptic ao completar).
     Depois de completar, soltar não dispara a ação curta. */
  function vigiarB(s){
    var b = botoes.botao('right', 'b');
    if (bSaindo) return;
    if (b.pressionado) {
      anel.progresso(b.seg < ANEL_DESDE ? -1 : (b.seg - ANEL_DESDE) / (SAIR_B - ANEL_DESDE));
      if (b.seg >= SAIR_B) {
        bSaindo = true; anel.progresso(1);
        botoes.vibrar('right', 1, 160);
        console.info('[Orvalho VR] saindo: B segurado');
        /* fora do quadro e depois do pulso: o 'end' pode ser despachado na hora e desmontar o rig no meio do passo */
        setTimeout(function(){ try { s.end(); } catch (e) {} }, 180);
      }
      return;
    }
    anel.progresso(-1);
    if (b.soltou && b.segAoSoltar < B_CURTO) acaoCurtaB();
  }
  /* ação curta do B: quem estiver aberto (card, assento, cabine do elevador) registra um tratador com aoBCurto(fn); o mais
     recente responde primeiro e devolve true se tratou. */
  function acaoCurtaB(){
    for (var i = acoesB.length - 1; i >= 0; i--) { try { if (acoesB[i]()) return; } catch (e) { console.warn('[Orvalho VR] B:', e && e.message); } }
    console.info('[Orvalho VR] B: nada aberto para fechar (segure B para sair do VR)');
  }

  /* fim da sessão (botão do sistema, sair, erro): restaura o modo desktop exatamente como estava */
  function encerrar(){
    var ctx = O.jogo.vr.contexto();
    if (espaco && espaco.removeEventListener) espaco.removeEventListener('reset', aoReset);
    espaco = null;
    desmontar(ctx);
    /* o canvas volta a ser o primeiro filho do #jogo (debaixo do HUD): emuladores de WebXR (IWER) o tiram do lugar durante a sessão */
    var cv = ctx && ctx.renderer.domElement, jogoEl = document.getElementById('jogo');
    if (cv && jogoEl && cv.parentNode === jogoEl && jogoEl.firstElementChild !== cv) jogoEl.insertBefore(cv, jogoEl.firstChild);
    O.jogo.vr.desligar();
    document.body.classList.remove('em-vr');
    if (O.visita && O.visita.aoSairVR) O.visita.aoSairVR();   // a visita guiada segue na tela (ou volta ao menu, se pedido)
    var veuDom = document.getElementById('veu'); if (veuDom && !veuDom.hidden && !veuDom.classList.contains('some')) O.app.esconderVeu();
    sessao = null; iniciando = false; acoesB = [];
    console.info('[Orvalho VR] sessão encerrada');
  }
  function desmontar(ctx){
    if (medidor) { medidor.dispose(); medidor = null; }
    if (ambVR && ambVR.modoVR) ambVR.modoVR(false);   // o desktop volta com o visual de sempre
    ambVR = null;
    if (painelLog) { painelLog.dispose(); painelLog = null; }
    if (elevadorVR) { elevadorVR.dispose(); elevadorVR = null; }   // antes do rig e da locomoção: dentro da cabine, volta para diante das portas
    if (guia) { guia.dispose(); guia = null; }
    if (somVR) { somVR.dispose(); somVR = null; }
    if (raioXR) { raioXR.dispose(); raioXR = null; }
    if (painel) { painel.dispose(); painel = null; }
    if (maos) { maos.dispose(); maos = null; }
    if (loc) { loc.dispose(); loc = null; }
    if (aviso) { aviso.dispose(); aviso = null; }
    if (anel) { anel.dispose(); anel = null; }
    if (veu) { veu.dispose(); veu = null; }
    botoes = null;
    if (ctx && ctx.camera.parent) ctx.camera.parent.remove(ctx.camera);   // a câmera volta a ser solta (3ª pessoa)
    if (ctx) ctx.camera.scale.set(1, 1, 1);
    if (rig) { rig.dispose(); rig = null; }
  }
  function falha(e){
    iniciando = false;
    var nome = e && e.name, txt = e && e.message ? e.message : String(e);
    console.warn('[Orvalho VR] não foi possível iniciar a sessão:', txt);
    mensagem(nome === 'NotAllowedError' || nome === 'SecurityError' ? 'O navegador não permitiu abrir o VR. Toque em "Entrar em VR" de novo e aceite a permissão.'
      : nome === 'NotSupportedError' ? 'Este navegador ou aparelho não oferece realidade virtual imersiva.'
      : nome === 'InvalidStateError' ? 'Já existe uma sessão de VR aberta. Saia dela e tente de novo.'
      : 'Não foi possível entrar em VR (' + txt + '). O passeio continua aqui na tela.');
  }

  if (btnInicio) btnInicio.addEventListener('click', function(){ entrar(); });
  if (btnHud) btnHud.addEventListener('click', function(){ entrar(); });

  O.xr.sessao = {
    suportado: function(){ return suportado; },
    ativa: function(){ return !!sessao; },
    entrar: entrar,
    sair: function(){ if (sessao) sessao.end(); },
    tipo: function(){ return tipo; },
    hz: function(){ return { pedido: hz.pedido, ativo: sessao ? (sessao.frameRate || hz.ativo) : hz.ativo, suportadas: hz.suportadas }; },
    medidor: function(){ return medidor; },
    painelLog: function(){ return painelLog; },
    painel: function(){ return painel; },
    anel: function(){ return anel; },
    locomocao: function(){ return loc; },
    maos: function(){ return maos; },
    raio: function(){ return raioXR; },
    som: function(){ return somVR; },
    elevador: function(){ return elevadorVR; },
    guia: function(){ return guia; },
    aviso: function(){ return aviso; },
    /* leva o jogador a um ponto { x, y, z, rumo } do ambiente atual (diagnóstico e testes): a cabeça é recentralizada lá */
    levarA: function(p){
      var c = O.jogo.vr.contexto(); if (!c || !p || !rig || (elevadorVR && elevadorVR.dentro())) return false;
      if (raioXR && raioXR.sentado()) return false;
      c.st.x = p.x; c.st.y = p.y || 0; c.st.z = p.z; c.st.rumo = p.rumo || 0; rig.centrar();
      return true;
    },
    /* ação curta do B: fn() devolve true se tratou (ex.: fechou um painel). Devolve a função que remove o tratador. */
    aoBCurto: function(fn){ acoesB.push(fn); return function(){ var i = acoesB.indexOf(fn); if (i >= 0) acoesB.splice(i, 1); }; }
  };
})(window.Orvalho);
