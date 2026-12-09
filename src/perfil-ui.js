/* Interface do perfil local (09/12/2026): o username do visitante (dados em src/perfil.js).
   - Menu inicial: na primeira visita, uma linha discreta convida a escolher o nome ("Como quer aparecer na sua selfie?");
     depois vira "Olá, @nome · editar nome". Não bloqueia nada: entrar no jogo continua a um clique.
   - Diálogo: abre pelo menu, pelo chip do nome no modo foto e, uma vez, na primeira selfie sem nome escolhido.
     Mostra a contagem (até 20), limpa caracteres não permitidos enquanto digita; vazio = "Visitante". "Agora não" mantém
     "Visitante" e não pergunta de novo.
   API: O.perfilUI = { abrir({ aoFechar }), aberto() } */
(function(O){
  var $ = function(id){ return document.getElementById(id); };
  var P = O.perfil; if (!P) return;
  var fundo = $('perfil'), form = $('perfil-form'), input = $('perfil-input'), conta = $('perfil-conta'), pular = $('perfil-pular'), fechar = $('perfil-x');
  var linha = $('home-perfil'), linhaTxt = $('home-perfil-txt'), linhaBtn = $('home-perfil-btn');
  var aoFechar = null, antes = null;

  function atualizarLinha(){
    if (!linha) return;
    var tem = P.definido();
    linha.classList.toggle('novo', !tem && !P.perguntado());
    linhaTxt.textContent = '';
    if (tem || P.perguntado()) { linhaTxt.append('Olá, '); var b = document.createElement('b'); b.textContent = '@' + P.nome(); linhaTxt.append(b); linhaBtn.querySelector('span').textContent = 'editar nome'; }
    else { linhaTxt.textContent = 'Como quer aparecer na sua selfie com o Benben?'; linhaBtn.querySelector('span').textContent = 'Escolher meu nome'; }
  }
  function contar(){ conta.textContent = Array.from(input.value).length + '/' + P.MAX; }
  function abrir(o){
    o = o || {}; aoFechar = o.aoFechar || null; antes = document.activeElement;
    input.value = P.definido() ? P.nome() : ''; contar();
    fundo.hidden = false;
    setTimeout(function(){ input.focus(); input.select(); }, 30);
    if (O.som) O.som.ui('abrir');
  }
  function concluir(salvar){
    if (fundo.hidden) return;
    if (salvar) P.definir(input.value); else P.marcarPerguntado();
    fundo.hidden = true; atualizarLinha();
    if (O.som) O.som.ui(salvar ? 'confirmar' : 'fechar');
    var f = aoFechar; aoFechar = null;
    if (f) f(); else if (antes && antes.isConnected) antes.focus();
  }
  /* enquanto digita: tira o que não é permitido e corta em 20 (a limpeza final, com trim, é a de O.perfil.definir) */
  input.addEventListener('input', function(){
    var v = input.value, c = v.replace(/^@+/, '').replace(/[\u0000-\u001f\u007f-\u009f\u00ad\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]/g, '');
    try { c = c.replace(/[^\p{L}\p{M}\p{N} _.\-]/gu, ''); } catch (e) {}
    c = Array.from(c.replace(/\s{2,}/g, ' ')).slice(0, P.MAX).join('');
    if (c !== v) input.value = c;
    contar();
  });
  form.addEventListener('submit', function(e){ e.preventDefault(); concluir(true); });
  pular.addEventListener('click', function(){ concluir(false); });
  fechar.addEventListener('click', function(){ concluir(false); });
  fundo.addEventListener('click', function(e){ if (e.target === fundo) concluir(false); });
  fundo.addEventListener('keydown', function(e){ if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); concluir(false); } });
  if (linhaBtn) linhaBtn.addEventListener('click', function(){ abrir(); });
  P.aoMudar(atualizarLinha);
  atualizarLinha();

  O.perfilUI = { abrir: abrir, aberto: function(){ return !fundo.hidden; } };
})(window.Orvalho);
