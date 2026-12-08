/* Fluxo de telas: tela inicial → jogo (e de volta).
   O Benben é o único personagem: não há escolha de corpo, cores, acessórios nem provador. A moldura da tela inicial mostra
   o Benben em 3D (clicar faz ele acenar) e "Entrar" vai direto para o jogo.
   Migração: quem tinha um boneco salvo (chaves orvalho-avatar-*) entra com o Benben; o ponto da exploração (orvalho-jogo:
   ambiente, posição, altura e câmera) continua valendo. As chaves antigas ficam intocadas e são apenas ignoradas. */
(function(O){
  var inicio = document.getElementById('inicio'), jogoEl = document.getElementById('jogo'), veu = document.getElementById('veu');
  var btnEntrar = document.getElementById('btn-entrar'), btnCont = document.getElementById('btn-continuar');
  try { if (localStorage.getItem('orvalho-personagem') !== 'benben') localStorage.setItem('orvalho-personagem', 'benben'); } catch (e) {}

  /* ---------- Benben na moldura da tela inicial ---------- */
  var btn = document.getElementById('avatar-btn');
  var win = btn.querySelector('.av-win'), avCanvas = win.querySelector('canvas'), avImg = win.querySelector('img');
  /* celular/tablet no navegador: a tela de instalação ocupa o lugar desta (src/mobile/instalacao.js); sem 3D nem jogo aqui */
  var exigeInstalacao = !!(O.plataforma && O.plataforma.exigeInstalacao);
  var avatar = exigeInstalacao ? null : O.Doll(avCanvas, { modelo: 'benben', cam: [0, 1.5, 6.3], target: [0, 1.2, 0], raiseBox: win, reach: 260 });
  if (avatar) {
    avCanvas.hidden = false; avImg.hidden = true;
    avatar.start();
    btn.addEventListener('pointerenter', avatar.hover);
    btn.addEventListener('click', function(){ avatar.wave(1800); });
  }

  /* ---------- entrar e sair do mundo ---------- */
  function atualizarBotoes(){ btnCont.hidden = !O.jogo.temSalvo(); }
  function entrar(continuar){
    if (exigeInstalacao) return;
    veu.hidden = false; veu.classList.remove('some');
    if (avatar) avatar.stop();
    /* espera o véu cobrir a tela antes de montar a sala (a montagem trava a página por um instante) */
    requestAnimationFrame(function(){ requestAnimationFrame(function(){
      inicio.hidden = true; jogoEl.hidden = false; document.body.classList.add('em-jogo');
      O.jogo.entrar({ continuar: continuar, aoPronto: function(){
        veu.classList.add('some'); setTimeout(function(){ veu.hidden = true; }, 520);
      } });
    }); });
  }
  function voltarInicio(){
    O.jogo.sair();
    jogoEl.hidden = true; inicio.hidden = false; document.body.classList.remove('em-jogo');
    if (avatar) avatar.start();
    atualizarBotoes(); btnCont.hidden ? btnEntrar.focus() : btnCont.focus();
  }
  btnEntrar.addEventListener('click', function(){ entrar(false); });
  btnCont.addEventListener('click', function(){ entrar(true); });
  document.getElementById('hud-casa').addEventListener('click', voltarInicio);

  atualizarBotoes();
  O.app = { entrar: entrar, voltarInicio: voltarInicio };
})(window.Orvalho);
