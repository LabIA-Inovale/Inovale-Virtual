/* Fluxo de telas: tela inicial → jogo (e de volta).
   O Benben é o único personagem: não há escolha de corpo nem de cores. A personalização é só de acessórios (chapéus e
   óculos: src/personalizar.js). A moldura da tela inicial mostra o Benben em 3D, já com os acessórios (clicar faz ele
   acenar), e o nome do visitante é pedido antes de entrar (src/perfil-ui.js).
   Migração: quem tinha um boneco salvo (chaves orvalho-avatar-*) entra com o Benben; o ponto da exploração (orvalho-jogo:
   ambiente, posição, altura e câmera) continua valendo. As chaves antigas ficam intocadas e são apenas ignoradas. */
(function(O){
  var inicio = document.getElementById('inicio'), jogoEl = document.getElementById('jogo'), veu = document.getElementById('veu');
  var btnEntrar = document.getElementById('btn-entrar'), btnCont = document.getElementById('btn-continuar');
  var aviso3D = document.getElementById('jogo-erro-3d'), contexto3D = document.getElementById('jogo-contexto-perdido');
  try { if (localStorage.getItem('orvalho-personagem') !== 'benben') localStorage.setItem('orvalho-personagem', 'benben'); } catch (e) {}

  /* ---------- Benben na moldura da tela inicial ---------- */
  var btn = document.getElementById('avatar-btn');
  var win = btn.querySelector('.av-win'), avCanvas = win.querySelector('canvas'), avImg = win.querySelector('img');
  /* celular/tablet no navegador: a tela de instalação ocupa o lugar desta (src/mobile/instalacao.js); sem 3D nem jogo aqui */
  var exigeInstalacao = !!(O.plataforma && O.plataforma.exigeInstalacao);
  var avatar = exigeInstalacao ? null : O.Doll(avCanvas, { modelo: 'benben', cam: [0, 1.5, 6.3], target: [0, 1.2, 0], raiseBox: win, reach: 260, fit: true });
  if (avatar) {
    /* acessórios (src/boneco/acessorios.js): o Benben da moldura veste a escolha salva; a câmera abre espaço para o chapéu */
    avatar.set({}, true);
    if (O.acessorios) O.acessorios.aoMudar(function(){ avatar.set({}, true); });
    avCanvas.hidden = false; avImg.hidden = true;
    avatar.start();
    btn.addEventListener('pointerenter', avatar.hover);
    btn.addEventListener('click', function(){ avatar.wave(1800); });
  }

  /* ---------- entrar e sair do mundo ---------- */
  function atualizarBotoes(){ btnCont.hidden = !O.jogo.temSalvo(); }
  /* o.imediato: monta o jogo já, sem esperar o véu ser pintado. É a entrada pelo botão "Entrar em VR" (src/xr/sessao.js): a
     sessão imersiva pode pausar o requestAnimationFrame da janela. Devolve false se o jogo não pode abrir aqui.
     o.ambiente, o.ponto e o.visita: entrada da visita guiada (sem ponto salvo). */
  function entrar(continuar, o){
    if (exigeInstalacao) return false;
    aviso3D.hidden = true;
    veu.hidden = false; veu.classList.remove('some');
    if (avatar) avatar.stop();
    function montar(){
      inicio.hidden = true; jogoEl.hidden = false; document.body.classList.add('em-jogo');
      /* visita guiada (src/visita/visita.js): ambiente e ponto do 1º passo do roteiro e o modo já ligado */
      if (O.jogo.entrar({ continuar: continuar, aoPronto: esconderVeu, ambiente: o && o.ambiente, ponto: o && o.ponto, visita: o && o.visita })) return true;
      voltarInicio(); aviso3D.hidden = false;
      if (o && o.aoFalhar) o.aoFalhar();
      return false;
    }
    if (o && o.imediato) return montar();
    /* espera o véu cobrir a tela antes de montar a sala (a montagem trava a página por um instante) */
    requestAnimationFrame(function(){ requestAnimationFrame(montar); });
    return true;
  }
  function esconderVeu(){ veu.classList.add('some'); setTimeout(function(){ veu.hidden = true; }, 520); }
  function voltarInicio(){
    if (O.foto && O.foto.ativo()) O.foto.sair();
    O.jogo.sair();
    contexto3D.hidden = veu.hidden = true;
    jogoEl.hidden = true; inicio.hidden = false; document.body.classList.remove('em-jogo');
    if (avatar) avatar.start();
    atualizarBotoes(); btnCont.hidden ? btnEntrar.focus() : btnCont.focus();
  }
  btnEntrar.addEventListener('click', function(){ entrar(false); });
  btnCont.addEventListener('click', function(){ entrar(true); });
  document.getElementById('hud-casa').addEventListener('click', voltarInicio);
  document.getElementById('jogo-contexto-inicio').addEventListener('click', function(){ document.getElementById('hud-casa').click(); });

  atualizarBotoes();
  O.app = { entrar: entrar, voltarInicio: voltarInicio, esconderVeu: esconderVeu };
})(window.Orvalho);
