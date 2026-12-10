/* Instalação obrigatória no celular e no tablet + service worker + aviso de nova versão.
   - Celular/tablet no navegador (O.plataforma.exigeInstalacao): a tela inicial dá lugar à tela de instalação. O botão
     "Instalar Orvalho" só aparece quando o navegador entrega o beforeinstallprompt (ou seja, quando ele funciona) e chama
     o prompt nativo no toque do usuário. Sem ele, ficam as instruções do menu do navegador (ou "abra no Chrome").
   - A liberação vem do modo real de execução (display-mode do app instalado), nunca de um registro no localStorage.
   - Computador no navegador: nada muda (sem tela de instalação e sem service worker).
   - Service worker: registrado no celular/tablet e no app instalado. Uma versão nova baixa inteira em segundo plano e fica
     esperando; o aviso pergunta se pode atualizar. Só troca com o toque em "Atualizar" (o jogo salva antes) ou quando o
     app é aberto de novo. */
(function(O){
  var P = O.plataforma; if (!P) return;
  var telaInst = document.getElementById('instalar'), inicio = document.getElementById('inicio');

  /* ---------- tela de instalação ---------- */
  var adiado = null;
  function montarInstalacao(){
    telaInst.hidden = false; inicio.hidden = true;
    var bt = document.getElementById('inst-btn'), estado = document.getElementById('inst-estado');
    var passos = document.getElementById('inst-passos'), extra = document.getElementById('inst-extra'), titulo = document.getElementById('inst-manual-t');
    function ico(id){ return '<svg class="i" aria-hidden="true"><use href="#' + id + '"/></svg>'; }
    function lista(itens){ passos.innerHTML = itens.map(function(t){ return '<li>' + t + '</li>'; }).join(''); }
    function mostrarEstado(txt){ estado.textContent = txt; estado.hidden = !txt; }

    var url = location.href.split('#')[0].split('?')[0];
    if (P.navegador === 'app' && P.so === 'ios') {
      /* navegador embutido (Instagram, Facebook…) no iPhone: só o navegador de verdade adiciona à Tela de Início */
      titulo.textContent = 'Abra no Safari para instalar';
      lista(['Toque no menu ' + ico('i-menu3') + ' deste app e escolha <b>Abrir no navegador</b> (ou <b>Abrir no Safari</b>).',
             'No Safari, siga o passo a passo que vai aparecer.']);
    } else if (P.navegador === 'app') {
      /* navegador embutido (Instagram, Facebook…): não instala PWA */
      titulo.textContent = 'Abra no navegador para instalar';
      lista(['Toque no menu ' + ico('i-menu3') + ' deste app e escolha <b>Abrir no navegador</b> (ou <b>Abrir no Chrome</b>).',
             'No Chrome, toque em <b>Instalar Inovale Virtual</b> ou siga as instruções que aparecerem.']);
      if (P.so === 'android') {
        extra.innerHTML = '<a class="btn sm ghost" id="inst-chrome" href="intent://' + url.replace(/^https?:\/\//, '') + '#Intent;scheme=https;package=com.android.chrome;end">' + ico('i-chev') + '<span>Abrir no Chrome</span></a>';
        extra.hidden = false;
      }
    } else if (P.so === 'ios') {
      guiaIos();
    } else if (P.navegador === 'samsung') {
      lista(['Toque no menu <b>≡</b> do Samsung Internet.', 'Escolha <b>Adicionar página a</b> → <b>Tela inicial</b> (ou <b>Instalar</b>, se aparecer na barra de endereço).']);
    } else if (P.navegador === 'firefox') {
      lista(['Toque no menu ' + ico('i-menu3') + ' do Firefox.', 'Escolha <b>Instalar</b> (ou <b>Adicionar à tela inicial</b>).']);
    } else if (P.navegador === 'chrome' || P.navegador === 'edge' || P.navegador === 'opera') {
      lista(['Toque no menu ' + ico('i-menu3') + ' do navegador.', 'Escolha <b>Instalar app</b> (ou <b>Adicionar à tela inicial</b> → <b>Instalar</b>).']);
    } else {
      titulo.textContent = 'Instale pelo Chrome';
      lista(['Abra este endereço no <b>Chrome</b>.', 'Toque no menu ' + ico('i-menu3') + ' e escolha <b>Instalar app</b>.']);
    }
    /* ---------- guia do iPhone e do iPad: o Safari não tem botão de instalar, só "Adicionar à Tela de Início".
       Cada passo mostra o botão como ele aparece no Safari. No Safari 26 o Compartilhar fica dentro do menu ⋯ (em
       alguns layouts ele também aparece na barra) e a folha de adicionar traz a chave "Abrir como App Web", que deve
       ficar ligada. O Chrome, o Edge e o Firefox do iOS também adicionam à Tela de Início pelo Compartilhar deles. */
    function guiaIos(){
      var aparelho = P.tipo === 'tablet' ? 'iPad' : 'iPhone', safari = P.navegador === 'safari';
      var vs = /Version\/(\d+)/.exec(navigator.userAgent || ''), novo = safari && vs && +vs[1] >= 26;
      var ui = function(conteudo, cls){ return '<span class="ios-ui' + (cls ? ' ' + cls : '') + '" aria-hidden="true">' + conteudo + '</span>'; };
      var bCompart = ui(ico('i-compartilhar')), bMais = ui('<i></i><i></i><i></i>', 'ios-mais');
      var bAdicionarTela = ui('<span>Adicionar à Tela de Início</span>' + ico('i-plus'), 'ios-linha');
      var bChave = ui('<span>Abrir como App Web</span><span class="ios-chave"></span>', 'ios-linha');
      var bAdicionar = ui('Adicionar', 'ios-azul');
      titulo.textContent = 'Instalar no ' + aparelho;
      telaInst.classList.add('guia-ios');
      /* passo = texto + a linha de botões (ligados por uma seta quando são toques em sequência) */
      var passo = function(txt, botoes, seq){ return txt + '<span class="ios-ilustra' + (seq ? ' ios-seq' : '') + '">' + botoes.join(seq ? '<span class="ios-entre" aria-hidden="true">→</span>' : '') + '</span>'; };
      var itens;
      if (safari) itens = [
        novo ? passo('Toque em <b>⋯</b> na barra do Safari e depois em <b>Compartilhar</b>.', [bMais, bCompart], true)
             : passo('Toque em <b>Compartilhar</b> na barra do Safari' + (aparelho === 'iPad' ? ', no alto da tela.' : ' (ou em <b>⋯</b>, se ele não estiver na barra).'), [bCompart]),
        passo('Role a lista e toque em <b>Adicionar à Tela de Início</b>.', [bAdicionarTela]),
        novo ? passo('Deixe <b>Abrir como App Web</b> ligado e toque em <b>Adicionar</b>.', [bChave, bAdicionar])
             : passo('Confira o nome <b>Inovale Virtual</b> e toque em <b>Adicionar</b>, no canto de cima.', [bAdicionar])
      ];
      else itens = [
        passo('Toque em <b>Compartilhar</b> ' + (P.navegador === 'chrome' ? 'na barra de endereço do Chrome' : 'no menu do navegador') + '.', [bCompart]),
        passo('Toque em <b>Adicionar à Tela de Início</b> (se não aparecer, toque em <b>Mais</b> no fim da lista).', [bAdicionarTela]),
        passo('Toque em <b>Adicionar</b>. Se a opção não existir neste navegador, abra o endereço no <b>Safari</b>.', [bAdicionar])
      ];
      lista(itens);
      /* seta para a barra do Safari no iPhone em pé (no iPad e deitado, a barra fica em cima) */
      if (safari && aparelho === 'iPhone') {
        telaInst.classList.add('com-seta');
        var seta = document.createElement('div'); seta.className = 'ios-seta' + (novo ? ' ios-seta-canto' : ''); seta.setAttribute('aria-hidden', 'true');
        seta.innerHTML = '<span>' + (novo ? 'Toque em ⋯ aqui embaixo' : 'Compartilhar fica aqui embaixo') + '</span>' + ico('i-chev');
        telaInst.appendChild(seta);
      }
    }

    /* em navegadores que não sejam o app embutido, oferece copiar o endereço (para colar no Chrome/Safari) */
    if (P.navegador === 'app' || P.navegador === 'outro' || (P.so === 'ios' && P.navegador !== 'safari')) {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        var cp = document.createElement('button'); cp.type = 'button'; cp.className = 'btn sm ghost'; cp.id = 'inst-copiar';
        cp.innerHTML = ico('i-link') + '<span>Copiar endereço</span>';
        cp.addEventListener('click', function(){ navigator.clipboard.writeText(url).then(function(){ cp.querySelector('span').textContent = 'Endereço copiado'; }, function(){ cp.hidden = true; }); });
        extra.appendChild(cp); extra.hidden = false;
      }
    }

    /* instalação nativa: o botão existe só enquanto houver um prompt guardado */
    window.addEventListener('beforeinstallprompt', function(e){ e.preventDefault(); adiado = e; bt.hidden = false; });
    bt.addEventListener('click', function(){
      if (!adiado) { bt.hidden = true; return; }
      var ev = adiado; adiado = null; bt.hidden = true;
      ev.prompt();
      Promise.resolve(ev.userChoice).then(function(r){
        if (r && r.outcome === 'accepted') mostrarEstado('Instalando… Quando terminar, abra o Inovale Virtual pelo ícone na tela inicial.');
        else mostrarEstado('Instalação cancelada. Você pode instalar quando quiser pelo menu do navegador.');
      });
    });
    window.addEventListener('appinstalled', function(){ adiado = null; bt.hidden = true; mostrarEstado('Inovale Virtual instalado! Abra pelo ícone da gota na tela inicial para jogar.'); telaInst.classList.add('instalado-ok'); });
    /* já instalado neste aparelho (Chrome no Android informa quando o app é do mesmo escopo) */
    if (navigator.getInstalledRelatedApps) {
      navigator.getInstalledRelatedApps().then(function(apps){
        if (apps && apps.length) { mostrarEstado('O Inovale Virtual já está instalado neste aparelho. Abra pelo ícone da gota na tela inicial.'); telaInst.classList.add('instalado-ok'); }
      }).catch(function(){});
    }
  }
  if (P.exigeInstalacao && telaInst && inicio) montarInstalacao();
  else if (telaInst) telaInst.hidden = true;

  /* se o navegador passar a página para a janela do app (ou o contrário), recomeça no modo certo */
  ['(display-mode: standalone)', '(display-mode: fullscreen)', '(display-mode: minimal-ui)'].forEach(function(q){
    var m = window.matchMedia && window.matchMedia(q); if (!m || !m.addEventListener) return;
    m.addEventListener('change', function(){ if (P.reavaliar()) location.reload(); });
  });

  /* ---------- service worker e atualização ---------- */
  var aviso = document.getElementById('atualizacao'), esperando = null, recarregar = false;
  function avisarAtualizacao(sw){
    esperando = sw; if (!aviso) return;
    aviso.hidden = false;
  }
  if (aviso) {
    document.getElementById('atualizacao-sim').addEventListener('click', function(){
      if (!esperando) { aviso.hidden = true; return; }
      recarregar = true;
      /* salva onde o boneco está antes de trocar (o mesmo salvamento de sair do jogo) */
      if (O.jogo && O.jogo.ativo()) O.jogo.sair();
      esperando.postMessage({ tipo: 'pular-espera' });
    });
    document.getElementById('atualizacao-nao').addEventListener('click', function(){ aviso.hidden = true; });
  }
  var registro = null;
  if ('serviceWorker' in navigator && (P.movel || P.instalado) && /^https?:$/.test(location.protocol)) {
    navigator.serviceWorker.addEventListener('controllerchange', function(){ if (recarregar) location.reload(); });
    window.addEventListener('load', function(){
      navigator.serviceWorker.register('sw.js', { scope: './' }).then(function(reg){
        registro = reg;
        if (reg.waiting && navigator.serviceWorker.controller) avisarAtualizacao(reg.waiting);
        reg.addEventListener('updatefound', function(){
          var novo = reg.installing; if (!novo) return;
          novo.addEventListener('statechange', function(){ if (novo.state === 'installed' && navigator.serviceWorker.controller) avisarAtualizacao(novo); });
        });
      }).catch(function(e){ console.warn('[Orvalho] service worker não registrado', e); });
    });
    /* procura versão nova quando o app volta para a frente e a cada 30 min aberto */
    function procurar(){ if (registro && navigator.onLine !== false) registro.update().catch(function(){}); }
    document.addEventListener('visibilitychange', function(){ if (!document.hidden) procurar(); });
    setInterval(procurar, 30 * 60 * 1000);
  }

  O.instalacao = { exigida: P.exigeInstalacao, registro: function(){ return registro; }, atualizacaoPendente: function(){ return !!esperando; } };
})(window.Orvalho);
