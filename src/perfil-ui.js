/* Interface do perfil local (09/12/2026): o username do visitante (dados em src/perfil.js).
   - O nome é obrigatório para entrar no Orvalho: os botões de entrada do menu inicial (exploração livre, continuar,
     visita guiada e as entradas em VR) abrem o diálogo enquanto não houver nome e, ao salvar, seguem para onde a pessoa
     clicou (o mesmo clique; a entrada em VR continua dentro do gesto do usuário).
   - Menu inicial: "Escolha seu nome para entrar" (destacado) ou "Olá, @nome · editar nome".
   - Diálogo: conta até 20 caracteres e limpa, enquanto digita, o que não é permitido; vazio não vale.
     Também abre pelo chip do nome no modo foto.
   API: O.perfilUI = { abrir({ aoFechar(salvou), entrada }), aberto() } */
(function(O){
  var $ = function(id){ return document.getElementById(id); };
  var P = O.perfil; if (!P) return;
  var fundo = $('perfil'), form = $('perfil-form'), input = $('perfil-input'), conta = $('perfil-conta'), erro = $('perfil-erro'), fechar = $('perfil-x');
  var titulo = $('perfil-t'), texto = $('perfil-txt'), salvarTxt = $('perfil-salvar-txt');
  var linha = $('home-perfil'), linhaTxt = $('home-perfil-txt'), linhaBtn = $('home-perfil-btn');
  var aoFechar = null, antes = null, focoTimer = 0, quadroViewport = 0;
  var movel = O.plataforma && O.plataforma.movel, vv = window.visualViewport;
  var scrollX = 0, scrollY = 0;
  var limites = ['--perfil-w', '--perfil-h', '--perfil-x', '--perfil-y'];
  var ENTRADAS = ['btn-entrar', 'btn-continuar', 'btn-visita', 'btn-vr', 'btn-visita-vr'];

  function atualizarLinha(){
    if (!linha) return;
    var tem = P.definido();
    linha.classList.toggle('novo', !tem);
    linhaTxt.textContent = '';
    if (tem) { linhaTxt.append('Olá, '); var b = document.createElement('b'); b.textContent = '@' + P.nome(); linhaTxt.append(b); linhaBtn.querySelector('span').textContent = 'editar nome'; }
    else { linhaTxt.textContent = 'Escolha seu nome para entrar no Inovale Virtual.'; linhaBtn.querySelector('span').textContent = 'Escolher meu nome'; }
  }
  function contar(){ conta.textContent = Array.from(input.value).length + '/' + P.MAX; }
  function medirViewport(){
    quadroViewport = 0;
    var valores = vv ? [vv.width, vv.height, vv.offsetLeft, vv.offsetTop] : [innerWidth, innerHeight, 0, 0];
    limites.forEach(function(prop, i){
      var medida = (i < 2 ? Math.floor(valores[i]) : Math.round(valores[i])) + 'px';
      if (fundo.style.getPropertyValue(prop) !== medida) fundo.style.setProperty(prop, medida);
    });
  }
  function agendarViewport(){ if (!quadroViewport) quadroViewport = requestAnimationFrame(medirViewport); }
  function acompanharViewport(ligar){
    var metodo = ligar ? 'addEventListener' : 'removeEventListener';
    if (vv) { vv[metodo]('resize', agendarViewport); vv[metodo]('scroll', agendarViewport); }
    window[metodo]('resize', agendarViewport);
    if (ligar) medirViewport();
    else {
      cancelAnimationFrame(quadroViewport); quadroViewport = 0;
      limites.forEach(function(prop){ fundo.style.removeProperty(prop); });
    }
  }
  function focar(){ input.focus({ preventScroll: true }); }
  function abrir(o){
    if (!fundo.hidden) return;
    o = o || {}; aoFechar = o.aoFechar || null; antes = document.activeElement;
    input.value = P.definido() ? P.nome() : ''; contar(); erro.hidden = true;
    var entrada = !!o.entrada;
    titulo.textContent = entrada ? 'Antes de entrar, qual é o seu nome?' : 'Como podemos te chamar?';
    texto.textContent = 'Ele aparece sobre a cabeça do Benben nas suas selfies. Fica salvo só neste aparelho e pode ser trocado quando quiser.';
    salvarTxt.textContent = entrada ? 'Salvar e entrar' : 'Salvar nome';
    scrollX = window.scrollX; scrollY = window.scrollY;
    fundo.scrollTop = 0; fundo.hidden = false;
    if (movel) { acompanharViewport(true); focar(); input.select(); }
    else focoTimer = setTimeout(function(){ input.focus(); input.select(); }, 30);
    if (O.som) O.som.ui('abrir');
  }
  function concluir(salvar){
    if (fundo.hidden) return;
    if (salvar) {
      if (!P.limpar(input.value.replace(/^@+/, ''))) { erro.hidden = false; focar(); if (O.som) O.som.ui('voltar'); return; }
      P.definir(input.value);
    }
    clearTimeout(focoTimer);
    if (movel) { input.blur(); acompanharViewport(false); }
    fundo.hidden = true; atualizarLinha();
    if (movel && (window.scrollX !== scrollX || window.scrollY !== scrollY)) window.scrollTo(scrollX, scrollY);
    if (O.som) O.som.ui(salvar ? 'confirmar' : 'fechar');
    var f = aoFechar; aoFechar = null;
    if (f) f(!!salvar); else if (antes && antes.isConnected) antes.focus({ preventScroll: true });
  }
  /* enquanto digita: tira o que não é permitido e corta em 20 (a limpeza final, com trim, é a de O.perfil.definir) */
  input.addEventListener('input', function(){
    var v = input.value, c = v.replace(/^@+/, '').replace(/[\u0000-\u001f\u007f-\u009f\u00ad\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]/g, '');
    try { c = c.replace(/[^\p{L}\p{M}\p{N} _.\-]/gu, ''); } catch (e) {}
    c = Array.from(c.replace(/\s{2,}/g, ' ')).slice(0, P.MAX).join('');
    if (c !== v) input.value = c;
    if (c.trim()) erro.hidden = true;
    contar();
  });
  input.addEventListener('keydown', function(e){
    if (!movel || e.key !== 'Enter' || e.isComposing || e.keyCode === 229) return;
    e.preventDefault();
    if (form.requestSubmit) form.requestSubmit(); else concluir(true);
  });
  form.addEventListener('submit', function(e){ e.preventDefault(); concluir(true); });
  fechar.addEventListener('click', function(){ concluir(false); });
  fundo.addEventListener('click', function(e){ if (e.target === fundo) concluir(false); });
  fundo.addEventListener('keydown', function(e){ if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); concluir(false); } });
  if (linhaBtn) linhaBtn.addEventListener('click', function(){ abrir(); });

  /* portão: sem nome, os botões de entrada pedem o nome antes (captura: antes dos ouvintes de cada botão) */
  document.addEventListener('click', function(e){
    var b = e.target && e.target.closest && e.target.closest('button'); if (!b || ENTRADAS.indexOf(b.id) < 0 || P.definido()) return;
    e.preventDefault(); e.stopImmediatePropagation();
    abrir({ entrada: true, aoFechar: function(salvou){ if (salvou && P.definido()) b.click(); else b.focus({ preventScroll: true }); } });
  }, true);

  P.aoMudar(atualizarLinha);
  atualizarLinha();

  O.perfilUI = { abrir: abrir, aberto: function(){ return !fundo.hidden; } };
})(window.Orvalho);
