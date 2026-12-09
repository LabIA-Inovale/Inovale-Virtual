/* Visita guiada: o visitante é levado de ponto em ponto do roteiro (src/dados/visita-guiada.js) e só observa.
   Uma lógica para os três modos; muda só a apresentação:
   - computador: a vista é a do ponto, em 1ª pessoa, à altura dos olhos; arrastar com o mouse olha ao redor; botões (ou as setas
     do teclado) avançam e voltam;
   - celular e tablet: arrastar o dedo olha ao redor; botões grandes avançam e voltam (o joystick e os botões de ação somem);
   - VR (src/visita/visita-vr.js): a cabeça olha; o gatilho avança; A ou X volta; o card fica no mundo, à frente e abaixo dos olhos.
   Entre um ponto e outro não há movimento de câmera: a vista escurece (vinheta que fecha + fade), o ambiente do próximo ponto é
   montado com ela coberta (só um pavimento por vez), o visitante é reposicionado e a vista clareia.
   Durante a visita não há andar, pulo, interação, teleporte nem elevador, e nada é salvo: o ponto da exploração livre fica intacto
   (O.jogo.visita). Ao fim: repetir, exploração livre (do ponto salvo) ou menu inicial.
   API: O.visita = { iniciar(), iniciarVR(), avancar(), voltar(), irPara(i), encerrar(), continuar(), repetir(), explorar(), menu(),
        ativa(), estado(), criarVR(kit) (visita-vr.js), aoSairVR() (src/xr/sessao.js) } */
(function(O){
  var R = O.visitaGuiada; if (!R || !R.pontos || !R.pontos.length) return;
  var PI = Math.PI, RAD = PI / 180, N = R.pontos.length;
  function $(id){ return document.getElementById(id); }
  function clamp(v, a, b){ return Math.max(a, Math.min(b, v)); }

  var raiz = $('visita'), cortina = $('visita-cortina');
  var ui = {
    etapa: $('visita-etapa'), pav: $('visita-pav'), barra: $('visita-barra'), titulo: $('visita-t'), texto: $('visita-d'), local: $('visita-local'),
    dica: $('visita-dica'), passos: $('visita-acoes'), fim: $('visita-fim'), voltar: $('visita-voltar'), avancar: $('visita-avancar'),
    encerrar: $('visita-encerrar')
  };

  /* modo: 'etapa' (um ponto do roteiro), 'fim' (o último ponto: concluiu) ou 'sair' (pediu para encerrar no meio) */
  var est = { ativa: false, i: 0, modo: 'etapa', transicao: false, menuAoSair: false, vr: false };
  var olhar = { yaw: 0, pitch: 0 };

  /* ---------- roteiro ---------- */
  function pontoDe(p){ return { x: p.posicao.x, y: p.posicao.y || 0, z: p.posicao.z, rumo: (p.rumo || 0) * RAD }; }
  function transicaoDe(p){ return Object.assign({}, R.transicao || {}, p.transicao || {}); }
  /* a descrição sai do conteúdo institucional que o Orvalho já tem (cards e base), nunca de um texto novo */
  function conteudoDe(p){
    var c = p.conteudo || {}, I = O.institucional, r = { texto: '', local: '' };
    if (c.texto) { r.texto = c.texto; return r; }
    if (c.empresas) {
      r.texto = c.empresas.map(function(id){ var e = I.empresa(id); return e ? e.nome + ': ' + e.descricao : ''; }).filter(Boolean).join(' ');
      return r;
    }
    var bruto = c.ambiente ? (O.conteudo[c.ambiente] || {})[c.id] : c;
    var card = bruto ? O.cards.resolver(Object.assign({}, bruto)) : {};
    r.texto = card.texto || '';
    if (c.item) {
      var linha = (card.itens || []).filter(function(l){ return l[0] === c.item; })[0];
      if (linha) r.texto = linha[0] === p.titulo ? linha[1] : linha[0] + ': ' + linha[1];
      if (/[^.!?]$/.test(r.texto)) r.texto += '.';
    }
    r.local = c.comLocal ? card.local || '' : '';
    return r;
  }

  /* ---------- câmera da visita na tela (O.jogo chama a cada quadro) ---------- */
  var camVisita = {
    fov: R.campoVisao || 70,
    camera: function(dt, camera, st){
      camera.position.set(st.x, st.y + (R.alturaOlhos || 1.6), st.z);
      camera.rotation.set(olhar.pitch, olhar.yaw + PI, 0, 'YXZ');   // frente = (sin yaw, cos yaw), o padrão do rumo
    },
    /* arrastar "pega" a cena (como num panorama): para a direita, a vista gira para a esquerda */
    girar: function(dx, dy){ olhar.yaw += dx * 0.0045; olhar.pitch = clamp(olhar.pitch + dy * 0.004, -1.25, 1.25); }
  };

  /* ---------- VR ---------- */
  function guia(){ var s = O.xr && O.xr.sessao; return s && s.ativa() && s.guia ? s.guia() : null; }

  /* ---------- chegada a um ponto (com a vista coberta) ---------- */
  function chegar(i){
    var p = R.pontos[i];
    est.i = i; est.modo = p.fim ? 'fim' : 'etapa';
    O.jogo.visita.levar(p.ambiente, pontoDe(p));
    olhar.yaw = (p.rumo || 0) * RAD; olhar.pitch = (p.inclinacao || 0) * RAD;
    var g = guia(); if (g) g.chegou();
    atualizarCard();
  }

  /* transição: vinheta + fade. Na tela, a cortina (CSS); no VR, a do guia. aoCobrir roda com a vista toda escura. */
  function transicao(tr, aoCobrir){
    if (est.transicao) return false;
    est.transicao = true;
    var fim = function(){ est.transicao = false; atualizarCard(); };
    var g = guia();
    if (g) { g.cobrir(tr, aoCobrir, fim); return true; }
    cortina.style.transitionDuration = tr.escurecer + 's';
    cortina.hidden = false;
    requestAnimationFrame(function(){
      cortina.classList.add('fechada');
      setTimeout(function(){
        try { aoCobrir(); } catch (e) { console.error('[Orvalho visita]', e); }
        /* dois quadros com o ponto novo desenhado antes de clarear */
        requestAnimationFrame(function(){ requestAnimationFrame(function(){
          cortina.style.transitionDuration = tr.clarear + 's';
          cortina.classList.remove('fechada');
          setTimeout(function(){ cortina.hidden = true; fim(); }, tr.clarear * 1000 + 40);
        }); });
      }, tr.escurecer * 1000 + 40);
    });
    return true;
  }

  /* ---------- ações ---------- */
  function irPara(i){
    if (!est.ativa || est.transicao) return false;
    i = clamp(i, 0, N - 1);
    if (i === est.i && est.modo !== 'sair') return false;
    var ok = transicao(transicaoDe(R.pontos[i]), function(){ chegar(i); });
    if (ok) som(i > est.i ? 'visita-avancar' : i < est.i ? 'visita-voltar' : 'visita-transicao');   // src/audio/mundo.js
    return ok;
  }
  function avancar(){ if (est.modo === 'etapa') return irPara(est.i + 1); return false; }
  function voltar(){
    if (est.modo === 'sair') { continuar(); return true; }
    return est.i > 0 ? irPara(est.i - 1) : false;
  }
  function encerrar(){ if (!est.ativa || est.transicao || est.modo !== 'etapa') return false; est.modo = 'sair'; atualizarCard(); return true; }
  function continuar(){ if (est.modo !== 'sair') return false; est.modo = R.pontos[est.i].fim ? 'fim' : 'etapa'; atualizarCard(); return true; }
  function repetir(){ if (!est.ativa || est.transicao) return false; var ok = transicao(transicaoDe(R.pontos[0]), function(){ chegar(0); }); if (ok) som('visita-transicao'); return ok; }
  /* som da visita (sem narração): cristal de avanço/retorno e o brilho da passagem; a trilha continua */
  function som(nome){ if (O.somMundo) O.somMundo.evento(nome); }
  function trilha(m){ if (O.somMusica) O.somMusica.modo(m); }
  /* exploração livre: do ponto salvo (ou da entrada do prédio), como o botão do menu; a visita não gravou nada */
  function explorar(){
    if (!est.ativa || est.transicao) return false;
    som('visita-transicao');
    return transicao(R.transicao, function(){
      var g = guia();
      est.ativa = false; trilha('livre');
      O.jogo.visita.desligar();
      O.jogo.visita.explorar();
      if (g) g.desativar();
      esconderUI();
      console.info('[Orvalho visita] exploração livre');
    });
  }
  function menu(){
    if (!est.ativa) return false;
    if (guia()) { est.menuAoSair = true; O.xr.sessao.sair(); return true; }   // sai do VR; aoSairVR leva ao menu
    O.app.voltarInicio();
    limpar();
    return true;
  }
  var ACOES = { avancar: avancar, voltar: voltar, encerrar: encerrar, continuar: continuar, repetir: repetir, explorar: explorar, menu: menu };

  /* ---------- início ---------- */
  function preparar(){
    est.ativa = true; est.i = 0; est.modo = 'etapa'; est.transicao = false; est.menuAoSair = false;
    trilha('visita');   // faixas mais calmas a partir da próxima; a atual segue
    var p = R.pontos[0];
    olhar.yaw = (p.rumo || 0) * RAD; olhar.pitch = (p.inclinacao || 0) * RAD;
    return p;
  }
  function opcoesEntrada(p, imediato){ return { imediato: imediato, ambiente: p.ambiente, ponto: pontoDe(p), visita: camVisita, aoFalhar: limpar }; }
  function iniciar(){
    if (O.jogo.ativo() || est.ativa) return false;
    var p = preparar();
    if (!O.app.entrar(false, opcoesEntrada(p, false))) { est.ativa = false; return false; }
    mostrarUI(); atualizarCard();
    console.info('[Orvalho visita] início · ' + N + ' pontos');
    return true;
  }
  /* VR: a sessão é pedida dentro do clique (src/xr/sessao.js); o jogo monta já no 1º ponto. Se o VR falhar, a visita segue na tela. */
  function iniciarVR(){
    if (O.jogo.ativo() || est.ativa || !O.xr || !O.xr.sessao) return false;
    O.xr.sessao.entrar({ montar: function(){
      var p = preparar();
      if (!O.app.entrar(false, opcoesEntrada(p, true))) { est.ativa = false; return false; }
      mostrarUI(); atualizarCard();
      console.info('[Orvalho visita] início em VR · ' + N + ' pontos');
      return true;
    } });
    return true;
  }
  function limpar(){
    est.ativa = false; est.transicao = false; est.menuAoSair = false; trilha('livre');
    if (O.jogo.visita.ativa()) O.jogo.visita.desligar();
    cortina.classList.remove('fechada'); cortina.hidden = true;
    esconderUI();
  }
  /* fim da sessão de VR: a visita continua na tela, no mesmo ponto (o botão de VR do HUD retoma no headset) */
  function aoSairVR(){
    if (!est.ativa) return;
    est.transicao = false;
    if (est.menuAoSair) { est.menuAoSair = false; O.app.voltarInicio(); limpar(); return; }
    O.jogo.visita.ligar(camVisita);
    var c = O.jogo.vr.contexto(); if (c) { olhar.yaw = c.st.rumo; olhar.pitch = 0; }
    mostrarUI(); atualizarCard();
  }

  /* ---------- card na tela ---------- */
  function mostrarUI(){ raiz.hidden = false; document.body.classList.add('em-visita'); }
  function esconderUI(){ raiz.hidden = true; document.body.classList.remove('em-visita'); }
  function atualizarCard(){
    if (!est.ativa) return;
    var p = R.pontos[est.i], c = conteudoDe(p), sair = est.modo === 'sair', fim = est.modo === 'fim';
    ui.etapa.textContent = 'Etapa ' + (est.i + 1) + ' de ' + N;
    ui.pav.textContent = p.pavimento || '';
    ui.barra.style.width = ((est.i + 1) / N * 100).toFixed(1) + '%';
    ui.titulo.textContent = sair ? 'Encerrar a visita guiada?' : fim ? c.texto : p.titulo;
    ui.texto.textContent = sair ? 'Você pode continuar de onde parou, explorar o prédio livremente ou voltar ao menu inicial.' : fim ? '' : c.texto;
    ui.texto.hidden = !ui.texto.textContent;
    ui.local.textContent = !sair && !fim ? c.local : ''; ui.local.hidden = !ui.local.textContent;
    raiz.classList.toggle('modo-fim', fim || sair);
    ui.passos.hidden = fim || sair; ui.fim.hidden = !(fim || sair);
    ui.fim.querySelector('[data-acao="repetir"]').hidden = !fim;
    ui.fim.querySelector('[data-acao="continuar"]').hidden = !sair;
    ui.voltar.disabled = est.i === 0;
    ui.encerrar.hidden = fim || sair;
    raiz.querySelectorAll('button').forEach(function(b){ b.setAttribute('aria-disabled', est.transicao ? 'true' : 'false'); });
    var g = guia(); if (g) g.redesenhar();
  }

  /* ---------- botões, teclado ---------- */
  raiz.addEventListener('click', function(e){
    var b = e.target.closest('button[data-acao]'); if (!b || b.disabled) return;
    var f = ACOES[b.getAttribute('data-acao')]; if (f) f();
  });
  window.addEventListener('keydown', function(e){
    if (!est.ativa || !O.jogo.ativo() || document.body.classList.contains('em-vr')) return;
    if (e.target && e.target.closest && e.target.closest('.som-painel, .som-creditos')) return;   // controles de áudio
    var emBotao = e.target && e.target.closest && e.target.closest('button, a');
    if (e.key === 'ArrowRight' || e.key === 'PageDown' || (!emBotao && (e.key === ' ' || e.key === 'Enter'))) {
      e.preventDefault(); if (!e.repeat) { if (est.modo === 'etapa') avancar(); }
    }
    else if (e.key === 'ArrowLeft' || e.key === 'PageUp' || (!emBotao && e.key === 'Backspace')) { e.preventDefault(); if (!e.repeat) voltar(); }
    else if (e.key === 'Escape') { e.preventDefault(); if (est.modo === 'sair') continuar(); else encerrar(); }
  });
  /* botão "Início" do HUD: o app já saiu do jogo (sem gravar, a visita estava ligada); aqui só se desliga o modo */
  var casa = $('hud-casa'); if (casa) casa.addEventListener('click', function(){ if (est.ativa) limpar(); });
  var b1 = $('btn-visita'), b2 = $('btn-visita-vr');
  if (b1) b1.addEventListener('click', function(){ iniciar(); });
  if (b2) b2.addEventListener('click', function(){ iniciarVR(); });

  O.visita = Object.assign(O.visita || {}, {   // criarVR vem de visita-vr.js
    iniciar: iniciar, iniciarVR: iniciarVR, avancar: avancar, voltar: voltar, irPara: irPara, encerrar: encerrar, continuar: continuar,
    repetir: repetir, explorar: explorar, menu: menu, aoSairVR: aoSairVR,
    ativa: function(){ return est.ativa; },
    acao: function(nome){ var f = ACOES[nome]; return f ? f() : false; },
    /* para o card do VR e os testes */
    estado: function(){
      var p = R.pontos[est.i], c = conteudoDe(p);
      return { ativa: est.ativa, i: est.i, total: N, id: p.id, modo: est.modo, transicao: est.transicao, ambiente: p.ambiente,
        pavimento: p.pavimento, titulo: p.titulo, texto: c.texto, local: c.local, olhar: { yaw: olhar.yaw, pitch: olhar.pitch } };
    },
    pontos: R.pontos
  });
})(window.Orvalho);
