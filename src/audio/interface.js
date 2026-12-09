/* Controles de áudio na tela (09/12/2026): chave de som no menu inicial, painel de configurações no HUD, créditos musicais e
   os sons dos botões. O VR tem o seu painel (src/audio/painel-vr.js), com as mesmas preferências.
   - Menu: "Som ligado / Som desligado" (aria-pressed) e "Créditos musicais", discretos, abaixo das opções de entrada.
   - Jogo: botão de som no HUD (o ícone mostra se está mudo) → painel com a chave geral, os três volumes (música, efeitos,
     ambiente), a faixa atual com "Próxima faixa" e os créditos. Fecha no X, no Esc, tocando fora ou no próprio botão.
   - Sons da interface por delegação: um clique = um som. Nada toca no hover, nem enquanto um volume é arrastado (só ao soltar).
     Abrir/fechar card, conversar, elevador e visita têm os sons deles (jogo.js, elevador.js, visita.js). */
(function(O){
  function $(id){ return document.getElementById(id); }
  var S = O.som, M = O.somMusica, D = O.audioDados;
  if (!S) return;
  var chaves = [$('som-chave-inicio'), $('som-chave')].filter(Boolean), hud = $('hud-som'), painel = $('som-painel');
  var agora = $('som-agora'), proxima = $('som-proxima'), creditos = $('som-creditos'), credC = $('som-creditos-c');
  var faixas = painel ? painel.querySelectorAll('input[data-som]') : [];

  function fmt(s){ s = Math.round(s); return Math.floor(s / 60) + ':' + ('0' + s % 60).slice(-2); }
  function atualizar(){
    var p = S.prefs();
    chaves.forEach(function(b){
      b.setAttribute('aria-pressed', p.ligado ? 'true' : 'false');
      b.classList.toggle('mudo', !p.ligado);
      var u = b.querySelector('use'); if (u) u.setAttribute('href', p.ligado ? '#i-sound' : '#i-mudo');
      var t = b.querySelector('span'); if (t) t.textContent = p.ligado ? 'Som ligado' : 'Som desligado';
    });
    if (hud) {
      hud.classList.toggle('mudo', !p.ligado);
      hud.querySelector('use').setAttribute('href', p.ligado ? '#i-sound' : '#i-mudo');
      hud.setAttribute('aria-label', p.ligado ? 'Som e música (ligado)' : 'Som e música (desligado)');
    }
    Array.prototype.forEach.call(faixas, function(r){
      var k = r.getAttribute('data-som'), v = Math.round(p[k] * 100);
      if (document.activeElement !== r) r.value = v;
      var o = r.parentNode.querySelector('output'); if (o) o.textContent = v + '%';
      r.setAttribute('aria-valuetext', v + '%');
    });
    if (painel) painel.classList.toggle('mudo', !p.ligado);
  }
  function faixaAtual(){
    if (!agora) return;
    var f = M && M.atual(), e = M && M.estado();
    agora.textContent = f ? f.titulo + ' · ' + f.autor : (S.ligado() ? (e && e.falhas.length >= (D.musicas || []).length ? 'Trilha indisponível agora' : 'A trilha começa no primeiro toque') : 'Som desligado');
  }
  S.aoMudar(function(){ atualizar(); faixaAtual(); });
  if (M) M.aoMudar(faixaAtual);

  chaves.forEach(function(b){
    b.addEventListener('click', function(){ S.alternar(); if (S.ligado()) S.ui('ajuste'); });
  });
  Array.prototype.forEach.call(faixas, function(r){
    var k = r.getAttribute('data-som');
    r.addEventListener('input', function(){ S.definir(k, r.value / 100); });        // ao vivo, sem som
    r.addEventListener('change', function(){ S.definir(k, r.value / 100); S.ui('ajuste'); });   // um som ao soltar
  });
  if (proxima) proxima.addEventListener('click', function(){ if (M) M.pular(); S.ui('navegar'); });

  /* ---------- painel do HUD ---------- */
  function abrirPainel(v){
    if (!painel || !hud) return;
    var abrir = v == null ? painel.hidden : v;
    if (abrir === !painel.hidden) return;
    painel.hidden = !abrir; hud.setAttribute('aria-expanded', abrir ? 'true' : 'false');
    if (abrir) { atualizar(); faixaAtual(); var c = $('som-chave'); if (c) c.focus(); }
    S.ui(abrir ? 'abrir' : 'fechar');
  }
  if (hud) hud.addEventListener('click', function(){ abrirPainel(); });
  if (painel) {
    painel.addEventListener('keydown', function(e){ if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); abrirPainel(false); if (hud) hud.focus(); } });
    painel.querySelector('[data-som-fechar]').addEventListener('click', function(){ abrirPainel(false); });
    document.addEventListener('pointerdown', function(e){ if (!painel.hidden && !painel.contains(e.target) && !(hud && hud.contains(e.target)) && !(creditos && creditos.contains(e.target))) abrirPainel(false); }, true);
  }
  /* sair do jogo fecha o painel */
  var casa = $('hud-casa'); if (casa) casa.addEventListener('click', function(){ abrirPainel(false); });

  /* ---------- créditos (gerados do registro único: src/audio/dados.js) ---------- */
  function el(tag, cls, txt){ var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
  function link(url, txt){ var a = el('a', null, txt); a.href = url; a.target = '_blank'; a.rel = 'noopener'; return a; }
  function montarCreditos(){
    if (!credC || credC.childNodes.length) return;
    var total = (D.musicas || []).reduce(function(s, f){ return s + f.duracao; }, 0);
    credC.appendChild(el('p', null, 'Trilha instrumental de ' + D.musicas.length + ' faixas (' + fmt(total) + '), tocada em ordem aleatória. Todas em domínio público (CC0): o crédito não é exigido, mas fica registrado com gratidão.'));
    var ul = el('ul', 'som-lista');
    D.musicas.forEach(function(f){
      var li = el('li'), b = el('b', null, f.titulo); b.translate = false;
      li.appendChild(b); li.appendChild(el('span', null, f.autor + ' · ' + fmt(f.duracao)));
      var m = el('small'); m.appendChild(link(f.url, f.fonte)); m.appendChild(document.createTextNode(' · ')); m.appendChild(link(f.licencaUrl, 'CC0 1.0'));
      li.appendChild(m); ul.appendChild(li);
    });
    credC.appendChild(ul);
    credC.appendChild(el('h3', null, 'Efeitos sonoros'));
    var ul2 = el('ul', 'som-lista');
    D.pacotes.forEach(function(p){
      var li = el('li'); li.appendChild(el('b', null, p.nome)); li.appendChild(el('span', null, p.autor));
      var m = el('small'); m.appendChild(link(p.url, p.fonte)); m.appendChild(document.createTextNode(' · CC0 1.0')); li.appendChild(m); ul2.appendChild(li);
    });
    credC.appendChild(ul2);
    credC.appendChild(el('p', 'som-nota', D.originais));
    credC.appendChild(el('p', 'fonte', 'Fontes consultadas em ' + D.consulta.split('-').reverse().join('/') + '.'));
  }
  var antesCreditos = null;
  function abrirCreditos(v){
    if (!creditos) return;
    if (v) { montarCreditos(); antesCreditos = document.activeElement; creditos.hidden = false; creditos.querySelector('[data-som-creditos-fechar]').focus(); S.ui('abrir'); }
    else if (!creditos.hidden) { creditos.hidden = true; S.ui('fechar'); if (antesCreditos && antesCreditos.isConnected) antesCreditos.focus(); }
  }
  document.querySelectorAll('[data-som-creditos]').forEach(function(b){ b.addEventListener('click', function(){ abrirCreditos(true); }); });
  if (creditos) {
    creditos.querySelector('[data-som-creditos-fechar]').addEventListener('click', function(){ abrirCreditos(false); });
    creditos.addEventListener('click', function(e){ if (e.target === creditos) abrirCreditos(false); });
    creditos.addEventListener('keydown', function(e){ if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); abrirCreditos(false); } });
  }

  /* ---------- sons dos botões (delegação; captura: antes de o botão mudar a tela) ---------- */
  function somDoBotao(b){
    if (b.disabled || b.getAttribute('aria-disabled') === 'true') return null;
    if (b.closest('#som-painel, #som-creditos, #home-som, #toque, .elevador-andares, #pers, #perfil')) return null;   // têm o seu som (ou nenhum)
    if (b.id === 'painel-x' || b.id === 'aviso' || b.id === 'avatar-btn' || b.id === 'hud-som' || b.id === 'foto-disparar' || b.id === 'hud-foto' || b.id === 'foto-sair' || b.id === 'foto-voltar') return null;   // o modo foto toca os dele
    if (b.classList.contains('card-marca')) return 'selecao';
    if (b.classList.contains('card-voltar') || b.classList.contains('elevador-fechar')) return 'voltar';
    if (b.closest('#visita')) { var a = b.getAttribute('data-acao'); return a === 'avancar' || a === 'voltar' ? null : 'clique'; }
    if (b.closest('#inicio') && b.closest('.actions')) return 'confirmar';
    return 'clique';
  }
  document.addEventListener('click', function(e){
    var b = e.target && e.target.closest && e.target.closest('button'); if (!b) return;
    var n = somDoBotao(b); if (n) S.ui(n);
  }, true);

  atualizar(); faixaAtual();
  S.aoDesbloquear.push(faixaAtual);
})(window.Orvalho);
