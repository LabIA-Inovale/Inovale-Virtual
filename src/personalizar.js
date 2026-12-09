/* Personalizar Benben (09/12/2026): chapéus, óculos e as cores deles (dados e modelos em src/boneco/acessorios.js).
   O Benben é o único personagem: aqui não há corpo, cor do robô nem outros personagens, só os acessórios.
   Reaproveita o desenho do antigo provador (css .prov-*: palco com abinha, moldura com abas, grade .opt, bolinhas
   .color-opt e a barra de girar), com o escopo novo.
   - Prévia 3D própria (um Benben "sem acessórios automáticos", vestido com o rascunho); arrastar, a barra ou os botões giram.
   - Miniaturas 3D de cada opção (a cabeça do Benben com o acessório, na cor escolhida), desenhadas pelo mesmo renderizador.
   - "Salvar personalização" grava (localStorage) e veste todos os Benben abertos: tela inicial, jogo, VR e modo foto.
     Fechar (X ou Esc) descarta o rascunho. "Remover acessórios" tira chapéu e óculos (as cores ficam guardadas).
   Entradas: botão "Personalizar Benben" no menu inicial e o botão "Acessórios" do modo foto.
   API: O.personalizar = { abrir({ aoFechar(salvou) }), aberto() } */
(function(O){
  var $ = function(id){ return document.getElementById(id); };
  var A = O.acessorios, raiz = $('pers');
  if (!A || !raiz || !window.THREE) return;
  var win = $('pers-win'), canvas = $('pers-canvas'), grade = $('pers-grade'), paleta = $('pers-paleta'), corT = $('pers-cor-t'), resumo = $('pers-resumo');
  var abaC = $('pers-aba-chapeu'), abaO = $('pers-aba-oculos'), giro = $('pers-giro');
  var aba = 'chapeu', rascunho = null, aoFechar = null, antes = null, aberto = false;
  var r = null, cena, cam, camMini, benben, relogio, raf = 0, giroV = 0, miniT = 0;

  function som(n){ if (O.som) O.som.ui(n); }
  function hexMix(hex, alvo, k){ var c = new THREE.Color(hex).lerp(new THREE.Color(alvo), k); return '#' + c.getHexString(); }

  /* ---------- palco 3D ---------- */
  function montar(){
    if (r) return true;
    try { r = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true, powerPreference: 'low-power' }); }
    catch (e) { console.warn('[Orvalho] personalizar sem 3D:', e); return false; }
    r.outputEncoding = THREE.sRGBEncoding; r.setClearColor(0x000000, 0);
    cena = new THREE.Scene();
    try { cena.environment = O.estudio(r); }
    catch (e) { r.dispose(); r = null; return false; }
    var luz = new THREE.DirectionalLight(0xffffff, 0.5); luz.position.set(-2, 3.5, 4); cena.add(luz);
    cam = new THREE.PerspectiveCamera(26, 1, 0.1, 50);
    camMini = new THREE.PerspectiveCamera(26, 1, 0.1, 50);
    benben = O.criarBenBen({ semAcessorios: true }); cena.add(benben.root);
    relogio = new THREE.Clock();
    if (window.ResizeObserver) new ResizeObserver(medir).observe(win);
    return true;
  }
  function medir(){
    if (!r) return;
    var w = win.clientWidth, h = win.clientHeight; if (!w || !h) return;
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); r.setSize(w, h, false);
    cam.aspect = w / h;
    /* corpo inteiro com folga para o chapéu mais alto; em telas baixas, do peito para cima */
    var baixa = w / h > 1.05;
    cam.position.set(0.35, baixa ? 2.2 : 1.95, baixa ? 6.4 : 8.6); cam.lookAt(0, baixa ? 1.95 : 1.55, 0);
    cam.updateProjectionMatrix();
  }
  function laco(){
    if (!aberto) return;
    var dt = Math.min(relogio.getDelta(), 0.1);
    benben.update(relogio.elapsedTime, dt);
    r.render(cena, cam);
    raf = requestAnimationFrame(laco);
  }
  function girar(v){ giroV = Math.max(-Math.PI, Math.min(Math.PI, v)); if (benben) benben.spinTo(giroV); giro.value = Math.round(giroV * 180 / Math.PI); }

  /* miniaturas: a cabeça de frente, com só aquele acessório */
  function miniaturas(){
    if (!r) return;
    var pr = r.getPixelRatio(), tam = r.getSize(new THREE.Vector2()), S = 168;
    benben.spinTo(0, true); benben.soltarOlhar(); benben.update(relogio.elapsedTime, 0);
    r.setPixelRatio(1); r.setSize(S, S, false);
    var oc = aba === 'oculos';
    camMini.position.set(0.55, oc ? 1.72 : 2.18, oc ? 2.9 : 4.3); camMini.lookAt(0, oc ? 1.62 : 2.08, 0); camMini.updateProjectionMatrix();
    Array.prototype.forEach.call(grade.querySelectorAll('canvas'), function(cv){
      var id = cv.dataset.id;
      A.vestir(benben, oc ? { chapeu: 'nenhum', oculos: id, corOculos: rascunho.corOculos } : { chapeu: id, corChapeu: rascunho.corChapeu, oculos: 'nenhum' });
      r.render(cena, camMini);
      var x = cv.getContext('2d'); x.clearRect(0, 0, cv.width, cv.height); x.drawImage(r.domElement, 0, 0, S, S, 0, 0, cv.width, cv.height);
    });
    r.setPixelRatio(pr); r.setSize(tam.x, tam.y, false);
    A.vestir(benben, rascunho); benben.spinTo(giroV, true);
    r.render(cena, cam);
  }
  function agendarMiniaturas(){ clearTimeout(miniT); miniT = setTimeout(miniaturas, 40); }

  /* ---------- opções ---------- */
  function lista(){ return aba === 'oculos' ? A.OCULOS : A.CHAPEUS; }
  function chave(){ return aba === 'oculos' ? 'oculos' : 'chapeu'; }
  function chaveCor(){ return aba === 'oculos' ? 'corOculos' : 'corChapeu'; }
  function desenharOpcoes(){
    abaC.setAttribute('aria-selected', aba === 'chapeu'); abaO.setAttribute('aria-selected', aba === 'oculos');
    abaC.tabIndex = aba === 'chapeu' ? 0 : -1; abaO.tabIndex = aba === 'oculos' ? 0 : -1;
    grade.setAttribute('aria-label', aba === 'oculos' ? 'Óculos' : 'Chapéus');
    grade.textContent = '';
    lista().forEach(function(it){
      var b = document.createElement('button'); b.type = 'button'; b.className = 'opt pers-opt' + (it.id === 'nenhum' ? ' nenhum' : '');
      b.setAttribute('role', 'radio'); b.dataset.id = it.id;
      var cv = document.createElement('canvas'); cv.width = cv.height = 168; cv.dataset.id = it.id; cv.className = 'pers-mini'; cv.setAttribute('aria-hidden', 'true');
      var s = document.createElement('span'); s.textContent = it.nome;
      b.append(cv, s);
      b.addEventListener('click', function(){ escolher(it.id); });
      grade.appendChild(b);
    });
    paleta.textContent = '';
    A.CORES.forEach(function(c){
      var b = document.createElement('button'); b.type = 'button'; b.className = 'color-opt'; b.dataset.cor = c.id;
      b.setAttribute('role', 'radio'); b.setAttribute('aria-label', c.nome); b.title = c.nome;
      b.style.setProperty('--c1', c.hex); b.style.setProperty('--c2', hexMix(c.hex, '#000000', 0.45)); b.style.setProperty('--c3', hexMix(c.hex, '#ffffff', 0.45));
      b.addEventListener('click', function(){ if (b.getAttribute('aria-disabled') === 'true') return; colorir(c.id); });
      paleta.appendChild(b);
    });
    marcar(); agendarMiniaturas();
  }
  function marcar(){
    var atual = rascunho[chave()], cor = rascunho[chaveCor()], sem = atual === 'nenhum';
    Array.prototype.forEach.call(grade.children, function(b){ var on = b.dataset.id === atual; b.setAttribute('aria-checked', on); b.tabIndex = on ? 0 : -1; });
    Array.prototype.forEach.call(paleta.children, function(b){ var on = b.dataset.cor === cor; b.setAttribute('aria-checked', on); b.setAttribute('aria-disabled', sem); b.tabIndex = on ? 0 : -1; });
    paleta.classList.toggle('desligada', sem);
    corT.textContent = aba === 'oculos' ? (sem ? 'Cor da armação · escolha uns óculos' : 'Cor da armação') : (sem ? 'Cor do chapéu · escolha um chapéu' : 'Cor do chapéu');
    var partes = [];
    if (rascunho.chapeu !== 'nenhum') partes.push(A.nome('chapeu', rascunho.chapeu) + ' · ' + A.nome('cor', rascunho.corChapeu));
    if (rascunho.oculos !== 'nenhum') partes.push(A.nome('oculos', rascunho.oculos) + ' · ' + A.nome('cor', rascunho.corOculos));
    resumo.textContent = partes.length ? partes.join(' + ') : 'Benben original, sem acessórios';
  }
  function escolher(id){ rascunho[chave()] = id; if (benben) A.vestir(benben, rascunho); marcar(); som('selecao'); if (benben && id !== 'nenhum') benben.wave && Math.random() < 0.35 && benben.wave(900); }
  function colorir(id){ rascunho[chaveCor()] = id; if (benben) A.vestir(benben, rascunho); marcar(); agendarMiniaturas(); som('selecao'); }
  function trocarAba(a){ if (aba === a) return; aba = a; desenharOpcoes(); }

  /* ---------- abrir, salvar, fechar ---------- */
  function abrir(o){
    if (aberto) return;
    o = o || {}; aoFechar = o.aoFechar || null; antes = document.activeElement;
    rascunho = A.atual(); aba = o.aba || 'chapeu';
    raiz.hidden = false; aberto = true;
    win.classList.toggle('sem-3d', !montar());
    if (benben) { A.vestir(benben, rascunho); benben.spinTo(0.35, true); }
    girar(0.35);
    medir(); desenharOpcoes();
    if (r) { relogio.getDelta(); raf = requestAnimationFrame(laco); }
    som('abrir');
    setTimeout(function(){ (grade.querySelector('[aria-checked="true"]') || abaC).focus({ preventScroll: true }); }, 60);
  }
  function fechar(salvou){
    if (!aberto) return;
    if (salvou) A.definir(rascunho);
    aberto = false; cancelAnimationFrame(raf); raiz.hidden = true;
    som(salvou ? 'confirmar' : 'fechar');
    var f = aoFechar; aoFechar = null;
    if (f) f(!!salvou); else if (antes && antes.isConnected) antes.focus({ preventScroll: true });
  }

  abaC.addEventListener('click', function(){ trocarAba('chapeu'); });
  abaO.addEventListener('click', function(){ trocarAba('oculos'); });
  [abaC, abaO].forEach(function(b){ b.addEventListener('keydown', function(e){ if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); var o = aba === 'chapeu' ? abaO : abaC; trocarAba(aba === 'chapeu' ? 'oculos' : 'chapeu'); o.focus(); } }); });
  /* setas dentro dos grupos de opção (padrão de radiogroup) */
  [grade, paleta].forEach(function(g){
    g.addEventListener('keydown', function(e){
      var d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!d) return;
      e.preventDefault();
      var itens = Array.prototype.filter.call(g.children, function(b){ return b.getAttribute('aria-disabled') !== 'true'; });
      var i = itens.indexOf(document.activeElement); if (i < 0) return;
      var n = itens[(i + d + itens.length) % itens.length]; n.click(); n.focus();
    });
  });
  $('pers-x').addEventListener('click', function(){ fechar(false); });
  $('pers-salvar').addEventListener('click', function(){ fechar(true); });
  $('pers-remover').addEventListener('click', function(){ rascunho.chapeu = 'nenhum'; rascunho.oculos = 'nenhum'; if (benben) A.vestir(benben, rascunho); marcar(); som('selecao'); });
  $('pers-girar-esq').addEventListener('click', function(){ girar(giroV - Math.PI / 4); });
  $('pers-girar-dir').addEventListener('click', function(){ girar(giroV + Math.PI / 4); });
  giro.addEventListener('input', function(){ girar(giro.value * Math.PI / 180); });
  raiz.addEventListener('keydown', function(e){ if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); fechar(false); } });
  raiz.addEventListener('click', function(e){ if (e.target === raiz) fechar(false); });
  var arrasto = null;
  win.addEventListener('pointerdown', function(e){ arrasto = e.clientX; try { win.setPointerCapture(e.pointerId); } catch (er) {} });
  win.addEventListener('pointermove', function(e){ if (arrasto === null) return; girar(giroV + (e.clientX - arrasto) * 0.012); arrasto = e.clientX; });
  win.addEventListener('pointerup', function(){ arrasto = null; });
  win.addEventListener('pointercancel', function(){ arrasto = null; });

  var bMenu = $('btn-personalizar'); if (bMenu) bMenu.addEventListener('click', function(){ abrir(); });

  O.personalizar = { abrir: abrir, fechar: fechar, aberto: function(){ return aberto; }, estado: function(){ return { aberto: aberto, aba: aba, rascunho: rascunho && Object.assign({}, rascunho) }; } };
})(window.Orvalho);
