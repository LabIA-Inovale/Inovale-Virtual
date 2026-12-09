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
    if (P.navegador === 'app') {
      /* navegador embutido (Instagram, Facebook…): não instala PWA */
      titulo.textContent = 'Abra no navegador para instalar';
      lista(['Toque no menu ' + ico('i-menu3') + ' deste app e escolha <b>Abrir no navegador</b> (ou <b>Abrir no Chrome</b>).',
             'No Chrome, toque em <b>Instalar Inovale Virtual</b> ou siga as instruções que aparecerem.']);
      if (P.so === 'android') {
        extra.innerHTML = '<a class="btn sm ghost" id="inst-chrome" href="intent://' + url.replace(/^https?:\/\//, '') + '#Intent;scheme=https;package=com.android.chrome;end">' + ico('i-chev') + '<span>Abrir no Chrome</span></a>';
        extra.hidden = false;
      }
    } else if (P.so === 'ios') {
      titulo.textContent = 'Instalar no iPhone ou iPad';
      lista(P.navegador === 'safari' ? ['Toque em <b>Compartilhar</b> ' + ico('i-compartilhar') + ' na barra do Safari.', 'Escolha <b>Adicionar à Tela de Início</b> e confirme em <b>Adicionar</b>.']
        : ['Abra este endereço no <b>Safari</b> (no iPhone, só ele adiciona apps à tela de início).', 'No Safari, toque em <b>Compartilhar</b> ' + ico('i-compartilhar') + ' e escolha <b>Adicionar à Tela de Início</b>.']);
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
