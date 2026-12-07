/* 2º andar: artes impressas e móveis próprios da recepção e da circulação, a partir das fotos S01–S14 e do vídeo
   (docs/segundo-andar/ANALISE-2O-ANDAR.md). Mesmas regras do Hall e do 3º andar: peças arredondadas, gelatina com
   contorno, tudo instanciado, logotipos desenhados no código (nenhuma imagem é publicada).

   Interiores das salas (revisão de 07/12/2026): simulados, para dar vida ao andar. Não reproduzem os espaços reais,
   que não foram fotografados por dentro, e não têm documentos, telas legíveis nem nomes de pessoas. As marcas (SANCON,
   Pronnus Tecnologia) aparecem com o que a sinalização visível mostra: nome legível e composição simplificada. Textos pequenos ilegíveis viram
   linhas cinzas; o selo de certificação do banner foi omitido (não é legível o bastante para reproduzir). */
(function(O){
  var F = O.formas, MV = O.moveis, M = MV.M, parte = MV.parte, A = F.ARTES, T = MV.TIPOS;
  var Q = function(w, h, d, r){ return F.caixa(w, h, d, r, 2); };

  /* ---------- utilitários de desenho (os mesmos do 3º andar) ---------- */
  function cv(w, h){ var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  function tx(c){ var t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; return t; }
  function txt(x, t, X, Y, font, cor, al){ x.font = font; x.fillStyle = cor; x.textAlign = al || 'left'; x.textBaseline = 'middle'; x.fillText(t, X, Y); }
  function rr(x, l, t, w, h, r){ x.beginPath(); x.moveTo(l + r, t); x.arcTo(l + w, t, l + w, t + h, r); x.arcTo(l + w, t + h, l, t + h, r); x.arcTo(l, t + h, l, t, r); x.arcTo(l, t, l + w, t, r); x.closePath(); }
  function tri(x, cx, cy, s, fill, stroke, lw){ x.beginPath(); x.moveTo(cx - s * 0.45, cy - s * 0.52); x.lineTo(cx + s * 0.55, cy); x.lineTo(cx - s * 0.45, cy + s * 0.52); x.closePath(); if (fill) { x.fillStyle = fill; x.fill(); } if (stroke) { x.strokeStyle = stroke; x.lineWidth = lw || 2; x.stroke(); } }
  function vertical(x, t, X, Y, font, cor){ x.save(); x.translate(X, Y); x.rotate(-Math.PI / 2); txt(x, t, 0, 0, font, cor, 'left'); x.restore(); }
  var semente = 7; function rnd(){ semente = (semente * 9301 + 49297) % 233280; return semente / 233280; }
  /* vidro jateado (sem nada atrás à vista): base clara e leve degradê, em cima de uma parede neutra */
  function jateado(x, W, H, a, b){ var g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, a); g.addColorStop(1, b); x.fillStyle = g; x.fillRect(0, 0, W, H); }

  /* ---------- películas dos vidros (um módulo de ~1 m por textura; do piso até 2,2 m) ---------- */
  /* escritório aberto (S07, S12): vidro transparente, como no real, com a faixa branca na altura da maçaneta, triângulos
     brancos grandes sobre ela e triângulos vazados embaixo (o resto do adesivo é transparente) */
  A['pelicula-escritorio'] = function(){
    var W = 256, pxm = 256, Hp = Math.round(2.2 * pxm), c = cv(W, Hp), x = c.getContext('2d'); semente = 7;
    var y = function(m){ return Hp - m * pxm; };
    x.clearRect(0, 0, W, Hp);
    x.fillStyle = 'rgba(255,255,255,.95)'; x.fillRect(0, y(1.2), W, 0.14 * pxm);
    for (var k = 0; k < 7; k++) tri(x, 18 + k * 38 + rnd() * 8, y(1.3 + rnd() * 0.18), 30 + rnd() * 26, 'rgba(255,255,255,.92)', 'rgba(150,160,170,.35)', 1.5);
    for (var i = 0; i < 10; i++) tri(x, 20 + rnd() * 216, y(0.12 + rnd() * 0.8), 16 + rnd() * 20, null, 'rgba(120,135,148,.5)', 2);
    return tx(c);
  };
  /* SANCON (S05, S06): faixa fosca embaixo com chevrons azul-marinho, azuis e um laranja; acima, vidro transparente
     (vê-se só o hall vazio da recepção e a parede da marca: o interior não é modelado) */
  A['pelicula-sancon'] = function(){
    var W = 256, pxm = 256, Hp = Math.round(1.25 * pxm), c = cv(W, Hp), x = c.getContext('2d'); semente = 19;
    var y = function(m){ return Hp - m * pxm; };
    jateado(x, W, Hp, 'rgba(232,238,242,.70)', 'rgba(222,230,236,.82)');
    var cores = ['#1d2a5c', '#2f55b8', '#1d2a5c', '#5d86d8', '#f26a21', '#1d2a5c', '#2f55b8'];
    for (var k = 0; k < 7; k++) { var cx = 16 + k * 36, cy = y(0.98 + (k % 2) * 0.06), s = 30;
      x.fillStyle = cores[k]; x.beginPath(); x.moveTo(cx - s * 0.5, cy - s * 0.5); x.lineTo(cx, cy - s * 0.5); x.lineTo(cx + s * 0.5, cy); x.lineTo(cx, cy + s * 0.5); x.lineTo(cx - s * 0.5, cy + s * 0.5); x.lineTo(cx, cy); x.closePath(); x.fill(); }
    return tx(c);
  };
  /* vidro jateado cinza das divisórias da 204 e da Safira (S05, S09) */
  A['jateado-cinza'] = function(){ var c = cv(64, 256), x = c.getContext('2d'); jateado(x, 64, 256, 'rgba(150,158,164,.86)', 'rgba(118,126,132,.92)'); return tx(c); };

  /* ---------- marcas e placas visíveis na recepção ---------- */
  /* SANCON (S06, S11): letras azul-marinho em caixa alta, o "A" em laranja (sem travessão) e o ®, com a luz quente que
     vaza por trás das letras. Composição simplificada; fundo transparente (a parede cinza é um painel da planta) */
  A['sancon-logo'] = function(){
    var c = cv(1024, 300), x = c.getContext('2d'); x.clearRect(0, 0, 1024, 300);
    var letras = [['S', '#1f2a5a'], ['A', '#f07a1e'], ['N', '#1f2a5a'], ['C', '#1f2a5a'], ['O', '#1f2a5a'], ['N', '#1f2a5a']], X0 = 70, passo = 136;
    x.font = '800 190px Figtree, Arial'; x.textBaseline = 'middle'; x.textAlign = 'center';
    x.save(); x.shadowColor = 'rgba(255,170,70,.95)'; x.shadowBlur = 46;   // luz de fundo
    letras.forEach(function(l, i){ x.fillStyle = 'rgba(255,190,110,.55)'; x.fillText(l[0], X0 + i * passo, 160); }); x.restore();
    letras.forEach(function(l, i){
      if (l[0] === 'A') { var ax = X0 + i * passo; x.fillStyle = l[1]; x.beginPath(); x.moveTo(ax - 64, 232); x.lineTo(ax - 16, 86); x.lineTo(ax + 16, 86); x.lineTo(ax + 64, 232); x.lineTo(ax + 30, 232); x.lineTo(ax, 138); x.lineTo(ax - 30, 232); x.closePath(); x.fill(); return; }
      x.fillStyle = l[1]; x.fillText(l[0], X0 + i * passo, 160);
    });
    x.strokeStyle = '#1f2a5a'; x.lineWidth = 7; x.beginPath(); x.arc(X0 + 5.62 * passo, 86, 24, 0, Math.PI * 2); x.stroke(); txt(x, 'R', X0 + 5.62 * passo, 88, '800 30px Figtree, Arial', '#1f2a5a', 'center');
    return tx(c);
  };
  /* sala 204 · Pronnus Tecnologia (S05, S14): o que se vê pela porta de vidro é a parede escura logo atrás dela, com a
     faixa diagonal clara, a barra de LED verde e a marca "pronnus / tecnologia". Só essa parede é representada */
  A['pronnus-vista'] = function(){
    var c = cv(256, 560), x = c.getContext('2d');
    x.fillStyle = '#34373c'; x.fillRect(0, 0, 256, 560);
    x.fillStyle = '#c9ccd0'; x.beginPath(); x.moveTo(0, 0); x.lineTo(70, 0); x.lineTo(150, 560); x.lineTo(0, 560); x.closePath(); x.fill();
    x.fillStyle = '#2b3a8f'; x.fillRect(0, 520, 256, 40);                            // carpete azul no chão
    x.save(); x.shadowColor = '#41ff7a'; x.shadowBlur = 18; x.fillStyle = '#7dff9e'; x.fillRect(70, 176, 120, 7); x.restore();
    txt(x, 'pronnus', 132, 222, 'italic 800 46px Figtree, Arial', '#f2f4f6', 'center');
    x.fillStyle = '#4fd36a'; x.beginPath(); x.arc(118, 205, 5, 0, Math.PI * 2); x.fill();      // ponto verde sobre o "o"
    txt(x, 'tecnologia', 150, 254, '600 20px Figtree, Arial', '#57d36f', 'center');
    return tx(c);
  };
  /* número da sala (S14): placa preta com "204" branco e o canto laranja */
  A['placa-204'] = function(){
    var c = cv(256, 160), x = c.getContext('2d'); x.fillStyle = '#16181b'; x.fillRect(0, 0, 256, 160);
    x.fillStyle = '#f26a21'; x.beginPath(); x.moveTo(206, 0); x.lineTo(256, 0); x.lineTo(256, 50); x.closePath(); x.fill();
    txt(x, '204', 118, 88, '700 92px Figtree, Arial', '#f4f4f4', 'center'); return tx(c);
  };
  /* sala Safira (S05, S09): painel fixo de vidro jateado cinza ao lado da porta branca, filete branco e o nome na vertical */
  A['painel-safira'] = function(){
    var c = cv(256, 600), x = c.getContext('2d'); jateado(x, 256, 600, '#8c949a', '#727a80');
    x.fillStyle = 'rgba(255,255,255,.85)'; x.fillRect(150, 30, 4, 560);
    vertical(x, 'Safira', 128, 300, '500 26px Figtree, Arial', 'rgba(255,255,255,.92)'); return tx(c);
  };
  /* luz verde atrás da bandeira de vidro da porta 204 (S14) */
  A['pronnus-led'] = function(){
    var c = cv(256, 96), x = c.getContext('2d'); x.fillStyle = '#26292d'; x.fillRect(0, 0, 256, 96);
    var g = x.createLinearGradient(0, 0, 0, 96); g.addColorStop(0, 'rgba(90,255,140,0)'); g.addColorStop(0.55, 'rgba(90,255,140,.55)'); g.addColorStop(1, 'rgba(120,255,160,.95)');
    x.fillStyle = g; x.fillRect(0, 0, 256, 96); return tx(c);
  };
  /* porta do escritório aberto (S07, S12): adesivo sobre a folha de vidro (fundo transparente), com a faixa, os
     triângulos e "Marketing" na vertical */
  A['porta-marketing'] = function(){
    var c = cv(256, 600), x = c.getContext('2d'); semente = 3;
    var y = function(m){ return 600 - m * 600 / 2.25; };
    x.clearRect(0, 0, 256, 600);
    x.fillStyle = '#ffffff'; x.fillRect(0, y(1.2), 256, 40);
    for (var k = 0; k < 6; k++) tri(x, 20 + k * 44, y(1.32), 34, 'rgba(255,255,255,.95)', 'rgba(150,160,170,.4)', 1.5);
    for (var i = 0; i < 8; i++) tri(x, 20 + rnd() * 216, y(0.1 + rnd() * 0.8), 18, null, 'rgba(120,135,148,.5)', 2);
    vertical(x, 'Marketing', 206, y(1.75), '500 26px Figtree, Arial', '#6b7680');
    return tx(c);
  };
  /* céu claro visto pelas janelas dos escritórios (interiores simulados), com copas de árvores embaixo (S12) */
  A['ceu-janela'] = function(){
    var c = cv(512, 256), x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, '#9fd4f4'); g.addColorStop(0.7, '#e3f4fc'); g.addColorStop(1, '#f2fbff'); x.fillStyle = g; x.fillRect(0, 0, 512, 256);
    semente = 11; for (var i = 0; i < 18; i++) { x.fillStyle = ['#7fb36a', '#5f9a55', '#9cc77c'][i % 3]; x.beginPath(); x.arc(rnd() * 512, 230 + rnd() * 30, 26 + rnd() * 30, 0, Math.PI * 2); x.fill(); }
    return tx(c);
  };
  /* quadro decorativo genérico (formas no estilo Aero, sem texto) para as paredes dos escritórios simulados */
  A['quadro-abstrato'] = function(){
    var c = cv(256, 180), x = c.getContext('2d'); x.fillStyle = '#f7fbff'; x.fillRect(0, 0, 256, 180);
    [['#5fb7e8', 70, 80, 52], ['#8fd36e', 160, 104, 40], ['#f2a33a', 196, 54, 24], ['#2f6fb0', 110, 128, 22]].forEach(function(b){ x.fillStyle = b[0]; x.globalAlpha = 0.85; x.beginPath(); x.arc(b[1], b[2], b[3], 0, Math.PI * 2); x.fill(); });
    x.globalAlpha = 1; x.strokeStyle = '#c9d6e0'; x.lineWidth = 10; x.strokeRect(5, 5, 246, 170); return tx(c);
  };
  /* porta branca do fim do corredor (S02): leitor de cartão preto e maçaneta; sala sem nome legível */
  A['porta-leitor'] = function(){
    var c = cv(256, 560), x = c.getContext('2d'); x.fillStyle = '#eceeef'; x.fillRect(0, 0, 256, 560);
    x.strokeStyle = '#d3d7da'; x.lineWidth = 6; x.strokeRect(4, 4, 248, 552);
    x.fillStyle = '#1b1d20'; rr(x, 206, 250, 18, 44, 4); x.fill(); x.fillStyle = '#9aa2a8'; x.fillRect(200, 316, 30, 8); return tx(c);
  };
  /* placa-bandeira do nicho dos banheiros (S02): fundo preto, canto laranja, quatro itens em português e inglês */
  A['sinal-banheiros'] = function(){
    var c = cv(300, 300), x = c.getContext('2d'); x.fillStyle = '#17191c'; x.fillRect(0, 0, 300, 300);
    x.fillStyle = '#f26a21'; x.beginPath(); x.moveTo(250, 12); x.lineTo(288, 12); x.lineTo(288, 50); x.closePath(); x.fill();
    [['Masculino', "men's | masculino"], ['Feminino', "women's | femenino"], ['Cadeirante', 'wheelchair user'], ['Copa', 'break room | comedor']].forEach(function(l, i){
      txt(x, l[0], 22, 44 + i * 66, '700 28px Figtree, Arial', '#f4f4f4'); txt(x, l[1], 22, 72 + i * 66, '500 15px Figtree, Arial', '#b8bec4'); });
    return tx(c);
  };
  /* placa laranja de acesso restrito na veneziana (lado do café) */
  A['restrito-laranja'] = function(){
    var c = cv(256, 96), x = c.getContext('2d'); x.fillStyle = '#f26a21'; x.fillRect(0, 0, 256, 96);
    txt(x, 'ACESSO', 128, 32, '800 30px Figtree, Arial', '#ffffff', 'center'); txt(x, 'RESTRITO', 128, 66, '800 30px Figtree, Arial', '#ffffff', 'center'); return tx(c);
  };
  /* placa verde de coleta seletiva (S01, S08): texto miúdo ilegível, então só o símbolo */
  A['reciclagem'] = function(){
    var c = cv(200, 160), x = c.getContext('2d'); x.fillStyle = '#3aa655'; x.fillRect(0, 0, 200, 160); x.fillStyle = '#ffffff'; rr(x, 10, 10, 180, 140, 10); x.fill();
    x.fillStyle = '#3aa655'; rr(x, 16, 16, 168, 128, 8); x.fill();
    x.strokeStyle = '#ffffff'; x.lineWidth = 9; for (var i = 0; i < 3; i++) { x.beginPath(); x.arc(100, 80, 34, i * 2.09 + 0.25, i * 2.09 + 1.75); x.stroke(); }
    return tx(c);
  };
  /* quadro elétrico branco (fundo do nicho, S02) */
  A['quadro-branco-eletrico'] = function(){ var c = cv(128, 160), x = c.getContext('2d'); x.fillStyle = '#f1f2f3'; x.fillRect(0, 0, 128, 160); x.strokeStyle = '#c9cdd1'; x.lineWidth = 4; x.strokeRect(4, 4, 120, 152); x.fillStyle = '#b0b6bb'; x.fillRect(108, 70, 8, 22); return tx(c); };

  /* ---------- texturas de móveis ---------- */
  /* banner de rolo da SANCON (S05): texto grande legível; o corpo pequeno vira linhas; sem o selo */
  MV.TEXTURAS['banner-sancon'] = function(){
    var c = cv(300, 720), x = c.getContext('2d'); x.fillStyle = '#ffffff'; x.fillRect(0, 0, 300, 720);
    var g = x.createLinearGradient(0, 0, 300, 720); g.addColorStop(0, '#e8eefb'); g.addColorStop(1, '#ffffff'); x.fillStyle = g; x.fillRect(0, 0, 300, 720);
    x.fillStyle = '#1f3c9a'; x.fillRect(0, 0, 300, 10);
    ['O incrível', 'não está', 'apenas', 'no selo.'].forEach(function(l, i){ txt(x, l, 132, 44 + i * 34, '800 28px Figtree, Arial', '#1f2a5a'); });
    ['Está nas pessoas', 'que constroem', 'essa história.'].forEach(function(l, i){ txt(x, l, 22, 208 + i * 32, '800 26px Figtree, Arial', '#1f3c9a'); });
    x.fillStyle = '#9aa6bf'; for (var i = 0; i < 16; i++) if (i % 5 !== 4) x.fillRect(22, 320 + i * 17, 200 + ((i * 37) % 50), 6);
    txt(x, 'SANCON', 160, 650, '800 26px Figtree, Arial', '#1f2a5a', 'center');
    x.fillStyle = '#f26a21'; x.beginPath(); x.moveTo(0, 690); x.lineTo(110, 690); x.lineTo(60, 720); x.lineTo(0, 720); x.closePath(); x.fill();
    return tx(c);
  };
  /* tapete da SANCON (S06): "Juntos, transformamos o tempo em resultados" */
  MV.TEXTURAS['tapete-sancon'] = function(){
    var c = cv(512, 300), x = c.getContext('2d'); x.fillStyle = '#4a4d52'; x.fillRect(0, 0, 512, 300); x.fillStyle = '#3c3f44'; x.fillRect(14, 14, 484, 272);
    txt(x, 'Juntos, transformamos o', 40, 110, '600 34px Figtree, Arial', '#e9eaec'); txt(x, 'tempo em', 40, 162, '600 34px Figtree, Arial', '#e9eaec');
    txt(x, 'resultados', 210, 164, 'italic 700 46px Georgia, serif', '#ffffff');
    x.fillStyle = '#c8d33a'; x.fillRect(200, 236, 80, 4); return tx(c);
  };
  /* tapete escuro da porta 204 (S05): liso */
  MV.TEXTURAS['tapete-escuro'] = function(){ var c = cv(256, 128), x = c.getContext('2d'); x.fillStyle = '#2c2e33'; x.fillRect(0, 0, 256, 128); x.strokeStyle = '#46494f'; x.lineWidth = 6; x.strokeRect(6, 6, 244, 116); return tx(c); };

  /* ---------- móveis ---------- */
  MV.PAL['azul-sancon'] = ['#6d7fca', '#28366e', '#d6dcff'];   // poltronas azul-lavanda (S05, S06, S08)
  /* poltrona azul de braços retos (S06): 0,80 × 0,78; frente = +z. A saída fica 30 cm para o lado (+x local): encostadas
     no vidro da SANCON, a saída reta cairia diante da porta da Safira */
  T['poltrona-sancon'] = { colisao: { caixa: [0.8, 0.78] }, sombra: [1.0, 1.0], assentos: [{ x: 0, z: 0.05, rot: 0, altura: 0.44, saida: [0.3, 0.92] }], partes: function(){
    return [parte(Q(0.8, 0.24, 0.74, 0.07), 'azul-sancon', 0.01, [M(0, 0.32, 0.02)]),
      parte(Q(0.8, 0.46, 0.16, 0.06), 'azul-sancon', 0.01, [M(0, 0.62, -0.31, -0.06, 0, 0)]),
      parte(Q(0.13, 0.36, 0.74, 0.05), 'azul-sancon', 0.008, [M(-0.335, 0.47, 0.02), M(0.335, 0.47, 0.02)]),
      parte(new THREE.CylinderGeometry(0.018, 0.012, 0.2, 8), 'preto', 0, [M(-0.34, 0.1, 0.32), M(0.34, 0.1, 0.32), M(-0.34, 0.1, -0.3), M(0.34, 0.1, -0.3)])];
  } };
  /* porta-guarda-chuva de inox com dois guarda-chuvas (S01, S06) */
  T['porta-guarda-chuva'] = { colisao: { circulo: 0.15 }, sombra: [0.4, 0.4], partes: function(){
    return [parte(F.cilindro(0.13, 0.5, 0.02, 20), 'inox', 0.006, [M(0, 0, 0)]),
      parte(new THREE.CylinderGeometry(0.012, 0.012, 0.42, 6), 'preto', 0, [M(-0.04, 0.68, 0.02, 0.1, 0, 0.12), M(0.05, 0.66, -0.02, -0.08, 0, -0.1)]),
      parte(new THREE.TorusGeometry(0.035, 0.009, 6, 10, Math.PI), 'preto', 0, [M(-0.06, 0.9, 0.04), M(0.07, 0.88, -0.04)])];
  } };
  /* dispenser de álcool em gel na parede (S01) */
  T['dispenser-alcool'] = { colisao: false, partes: function(){ return [parte(Q(0.12, 0.24, 0.1, 0.02), 'branco', 0.006, [M(0, 0.12, 0.05)]), parte(Q(0.06, 0.03, 0.04, 0.008), 'cinza', 0, [M(0, 0.02, 0.09)])]; } };
  /* banner de rolo da SANCON diante dos vidros da 204 (S05) */
  T['banner-sancon'] = { colisao: { caixa: [0.85, 0.22] }, sombra: [0.95, 0.4], partes: function(){
    return [parte(Q(0.85, 0.08, 0.22, 0.03), 'grafite', 0.006, [M(0, 0.04, 0)]), parte(new THREE.PlaneGeometry(0.8, 1.95), 'banner-sancon', 0, [M(0, 1.06, 0.02)])];
  } };
  /* tapetes (rente ao chão: sem colisão) */
  T['tapete-sancon'] = { colisao: false, partes: function(){ return [parte(new THREE.PlaneGeometry(1.2, 0.7), 'tapete-sancon', 0, [M(0, 0.006, 0, -Math.PI / 2, 0, 0)])]; } };
  T['tapete-porta'] = { colisao: false, partes: function(){ return [parte(new THREE.PlaneGeometry(0.9, 0.55), 'tapete-escuro', 0, [M(0, 0.006, 0, -Math.PI / 2, 0, 0)])]; } };

  /* ---------- interiores simulados (não navegáveis) ---------- */
  MV.PAL['marinho-sancon'] = ['#2a3a7c', '#0e1533', '#a9b8ff'];
  MV.PAL['laranja-sancon'] = ['#f47a24', '#8a3500', '#ffd2a8'];
  /* sofá de espera dentro da SANCON: o sofá azul do 3º andar sem os assentos (atrás do vidro, não pode virar "Sentar") */
  T['sofa-espera'] = { colisao: { caixa: [1.9, 0.74] }, sombra: [2.1, 1.0], partes: function(){ return T['sofa-azul'].partes(); } };
  /* balcão de atendimento da recepção da SANCON: corpo branco, frente azul-marinho com filete laranja, tampo alto e
     mesa de trabalho atrás com monitor (tela apagada, sem conteúdo). Frente = +z */
  T['balcao-sancon'] = { colisao: { caixa: [1.9, 0.9] }, sombra: [2.1, 1.1], partes: function(){
    return [parte(Q(1.8, 1.0, 0.42, 0.04), 'branco', 0.01, [M(0, 0.5, 0.08)]),
      parte(Q(1.74, 0.82, 0.03, 0.02), 'marinho-sancon', 0.006, [M(0, 0.48, 0.3)]),
      parte(Q(1.74, 0.05, 0.035, 0.01), 'laranja-sancon', 0, [M(0, 0.66, 0.32)]),
      parte(Q(1.9, 0.05, 0.56, 0.02), 'branco', 0.006, [M(0, 1.04, 0.1)]),
      parte(Q(1.7, 0.04, 0.5, 0.015), 'branco', 0.004, [M(0, 0.74, -0.32)]),
      parte(Q(0.52, 0.32, 0.03, 0.01), 'preto', 0.004, [M(0.38, 1.0, -0.48)]),
      parte(Q(0.06, 0.2, 0.06, 0.01), 'preto', 0, [M(0.38, 0.84, -0.48)])];
  } };
})(window.Orvalho);
