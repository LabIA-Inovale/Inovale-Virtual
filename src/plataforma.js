/* Plataforma: onde o Orvalho está rodando. Carregado no <head>, antes do CSS pintar a página, para que a tela certa
   (jogo no computador, instalação no celular) apareça desde o primeiro quadro.
   Não decide pela largura da tela: combina a plataforma declarada (User-Agent Client Hints e User-Agent), a capacidade
   de toque, o tipo de ponteiro principal e de todos os ponteiros (pointer/any-pointer), hover e o modo de exibição.

   O.plataforma = {
     tipo: 'celular' | 'tablet' | 'computador' | 'headset',
     headset: óculos de realidade virtual com navegador próprio (Meta Quest Browser, Pico, Wolvic...). Não é "móvel": não exige
       o PWA nem liga os controles de toque; o modo VR (src/xr/) decide pelo navigator.xr se oferece "Entrar em VR",
     movel: celular ou tablet (exige o PWA instalado e usa os controles de toque),
     toque: a tela aceita toque · hibrido: computador com tela de toque (teclado/mouse continuam sendo o principal),
     instalado: aberto como aplicativo (display-mode standalone/fullscreen/minimal-ui, iOS standalone ou TWA),
     exigeInstalacao: movel e ainda no navegador,
     so: 'android' | 'ios' | 'outro', navegador: 'chrome' | 'quest' | 'samsung' | 'firefox' | 'edge' | 'opera' | 'safari' | 'app' | 'outro',
     modoToque(): controles de toque ativos agora · usarToque(bool): troca (computadores híbridos)
   }
   Classes no <html>: plataforma-celular|tablet|computador|headset, movel, hibrido, instalado, exige-instalacao, toque, headset. */
window.Orvalho = window.Orvalho || {};
(function(O){
  var nav = window.navigator || {}, ua = nav.userAgent || '', uad = nav.userAgentData || null;
  function mm(q){ try { return !!(window.matchMedia && window.matchMedia(q).matches); } catch (e) { return false; } }

  var toque = (nav.maxTouchPoints || 0) > 0 || 'ontouchstart' in window;
  var grosso = mm('(pointer: coarse)'), fino = mm('(pointer: fine)');
  var algumFino = mm('(any-pointer: fine)'), semHover = mm('(hover: none)'), algumHover = mm('(any-hover: hover)');

  var android = /Android/i.test(ua) || !!(uad && /Android/i.test(uad.platform || ''));
  /* headsets: o Quest Browser se apresenta como "X11; Linux; Quest 3" (antes, "Linux; Android 12; Quest 2"), sem "Mobile", e
     seria classificado como tablet Android, preso à instalação obrigatória do PWA. Pico e Wolvic trazem o nome no User-Agent. */
  var headset = /OculusBrowser|Quest|Pico ?(Neo|4|G\d)|PicoBrowser|Wolvic|Oculus/i.test(ua);
  /* iPadOS se apresenta como Mac: o que denuncia é o toque com vários pontos. O Safari do Apple Vision Pro também se
     apresenta como Mac com toque, mas, ao contrário do iPad, expõe navigator.xr (WebXR): heurística, não testada no aparelho. */
  var macToque = /Macintosh/.test(ua) && (nav.maxTouchPoints || 0) > 1;
  if (macToque && 'xr' in nav && !/iPad/.test(ua)) { headset = true; macToque = false; }
  var ipad = !headset && (/iPad/.test(ua) || macToque);
  var ios = /iPhone|iPod/.test(ua) || ipad;
  var mobileDeclarado = uad && typeof uad.mobile === 'boolean' ? uad.mobile : null;

  var tipo;
  if (headset) tipo = 'headset';
  /* o User-Agent do Android só traz "Mobile" no celular: decide antes dos Client Hints */
  else if (ipad || (android && !/Mobile/i.test(ua)) || /Tablet|Silk|Kindle/i.test(ua)) tipo = 'tablet';
  else if (mobileDeclarado === true || /iPhone|iPod/.test(ua) || (android && /Mobile/i.test(ua)) || /Mobi|Windows Phone|IEMobile/i.test(ua)) tipo = 'celular';
  /* "versão para computador" do navegador do celular (User-Agent de desktop): toque como ponteiro principal, sem hover
     e sem nenhum ponteiro fino. Um notebook com tela de toque sempre tem um ponteiro fino (touchpad/mouse). */
  else if (toque && grosso && semHover && !algumFino) tipo = Math.min(screen.width, screen.height) >= 600 ? 'tablet' : 'celular';
  else tipo = 'computador';
  var movel = tipo === 'celular' || tipo === 'tablet';
  var hibrido = tipo === 'computador' && toque;   // no headset, os controles apontam como mouse: sem a camada de toque

  function instalado(){
    return mm('(display-mode: standalone)') || mm('(display-mode: fullscreen)') || mm('(display-mode: minimal-ui)') ||
      nav.standalone === true || /^android-app:\/\//.test(document.referrer || '');
  }

  var navegador = 'outro';
  if (/FBAN|FBAV|FB_IAB|Instagram|Line\/|Twitter|LinkedInApp|Snapchat|TikTok|musical_ly|; wv\)/i.test(ua)) navegador = 'app';   // navegadores embutidos em apps (não instalam PWA)
  else if (/OculusBrowser/i.test(ua)) navegador = 'quest';   // o Quest Browser também traz "SamsungBrowser" no User-Agent
  else if (/SamsungBrowser/i.test(ua)) navegador = 'samsung';
  else if (/EdgA|EdgiOS|Edg\//i.test(ua)) navegador = 'edge';
  else if (/OPR\/|Opera|OPX\//i.test(ua)) navegador = 'opera';
  else if (/Firefox|FxiOS/i.test(ua)) navegador = 'firefox';
  else if (/CriOS|Chrome\//i.test(ua)) navegador = 'chrome';
  else if (/Safari/i.test(ua)) navegador = 'safari';

  var html = document.documentElement, ativoToque = movel;
  function marcar(){
    var c = html.classList;
    c.remove('plataforma-celular', 'plataforma-tablet', 'plataforma-computador', 'plataforma-headset');
    c.add('plataforma-' + tipo);
    c.toggle('movel', movel); c.toggle('hibrido', hibrido); c.toggle('headset', headset);
    c.toggle('instalado', P.instalado); c.toggle('exige-instalacao', P.exigeInstalacao);
    c.toggle('toque', ativoToque);
  }

  var P = O.plataforma = {
    tipo: tipo, movel: movel, toque: toque, hibrido: hibrido, headset: headset,
    so: android ? 'android' : ios ? 'ios' : 'outro', navegador: navegador,
    ponteiro: { grosso: grosso, fino: fino, algumFino: algumFino, semHover: semHover, algumHover: algumHover },
    instalado: instalado(),
    exigeInstalacao: false,
    modoToque: function(){ return ativoToque; },
    /* só computadores híbridos alternam (o primeiro toque liga, o teclado desliga); celular e tablet ficam sempre no toque */
    usarToque: function(sim){
      sim = !!sim; if (movel || !toque || sim === ativoToque) return;
      ativoToque = sim; marcar();
      if (P.aoTrocarModo) P.aoTrocarModo(ativoToque);
    },
    /* reavalia o modo de exibição (ex.: o navegador passou a página para a janela do app) */
    reavaliar: function(){ var antes = P.exigeInstalacao; P.instalado = instalado(); P.exigeInstalacao = movel && !P.instalado; marcar(); return antes !== P.exigeInstalacao; }
  };
  P.exigeInstalacao = movel && !P.instalado;
  marcar();
})(window.Orvalho);
