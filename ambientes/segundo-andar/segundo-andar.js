/* 2º andar do Polo Inovale: recepção e circulação diante do elevador (07/12/2026).
   Fontes: fotos S01–S14 e o vídeo de ~180° gravado na saída do elevador (referencia/fotos-segundo-andar/, fora do Git),
   cruzados com a planta do núcleo (PDF do ático: o núcleo se repete em todos os pavimentos, confirmado nas fotos).
   Planta reconstruída: docs/segundo-andar/planta-2o-andar-v0.json · análise: docs/segundo-andar/ANALISE-2O-ANDAR.md.

   SALAS (revisão de 07/12/2026): o jogador visita só a recepção e a circulação; as portas das empresas ficam trancadas
   e sólidas e as salas não são navegáveis (fechadas ou fora do retângulo do ambiente). Pelos vidros, agora
   transparentes como no real, aparecem INTERIORES SIMULADOS: escritório aberto, sala 204 (Pronnus), sala de reunião
   Safira, recepção da SANCON com balcão sob o letreiro, corredor interno à esquerda dele e o escritório ao lado. Não são
   reproduções dos espaços reais (que não foram fotografados por dentro) e não têm documentos nem nomes de pessoas.

   Coordenadas: as da planta do prédio (as mesmas do Hall e do 3º andar: x da ponta do café (0) à do palco (44); z da
   fachada (0) para o núcleo). O ambiente é o retângulo x 9,85–26,17 × z 9,9–14,5: ambiente = planta − (9,85; 9,9). */
(function(){
  var PI = Math.PI, OX = 9.85, OZ = 9.9, PE = 2.7;
  function X(x){ return +(x - OX).toFixed(3); }
  function Z(z){ return +(z - OZ).toFixed(3); }
  function P(x, z){ return [X(x), Z(z)]; }

  /* ---------- cores (fotos S01–S14) ---------- */
  var BRANCA = '#cfccc6', RODAPE = '#8f8070', CINZA = '#c6c9cc', CINZA_FUNDO = '#b9bdc1', LILAS = '#aaa5bd', LOGO_PAREDE = '#a7abb0', CARPETE = '#5b5f66';

  var moveis = [], paineis = [], portasA = [], placas = [], blocos = [], luminarias = [], tubos = [], pisos = [], forros = [];
  function add(tipo, x, z, extra){ var it = { tipo: tipo, x: X(x), z: Z(z) }; for (var k in extra || {}) it[k] = extra[k]; moveis.push(it); return it; }
  /* painel de (ax, az) a (bx, bz): o lado "de leitura" fica à direita de a → b (mesma convenção do 3º andar) */
  function painel(ax, az, bx, bz, o){ o = o || {}; o.a = P(ax, az); o.b = P(bx, bz); if (o.y0 == null) o.y0 = 0; if (o.y1 == null) o.y1 = PE; paineis.push(o); return o; }
  function parede(ax, az, bx, bz, cor, esp){ return painel(ax, az, bx, bz, { tipo: 'parede', cor: cor || BRANCA, esp: esp }); }
  function faixasMod(L, n, arte, y0, y1, de, ate){ var out = [], a0 = de || 0, a1 = ate == null ? L : ate, w = (a1 - a0) / n; for (var i = 0; i < n; i++) out.push({ de: a0 + i * w + 0.03, ate: a0 + (i + 1) * w - 0.03, y0: y0, y1: y1, arte: arte }); return out; }
  function vidro(ax, az, bx, bz, o){ o = o || {}; var L = Math.hypot(bx - ax, bz - az), n = o.n || Math.max(1, Math.round(L / 1.0)); o.modulo = L / n; o.travessas = o.travessas || [2.25];
    if (o.pelicula) { o.faixas = (o.faixas || []).concat(faixasMod(L, n, o.pelicula, 0.05, o.pelicula === 'pelicula-sancon' ? 1.25 : 2.2)); delete o.pelicula; }
    return painel(ax, az, bx, bz, o); }
  function porta(id, ax, az, bx, bz, o){ o = o || {}; o.id = id; o.a = P(ax, az); o.b = P(bx, bz); portasA.push(o); return o; }
  function placa(arte, x, y, z, w, h, rot, o){ var p = { arte: arte, x: X(x), y: y, z: Z(z), w: w, h: h, rot: rot || 0 }; for (var k in o || {}) p[k] = o[k]; placas.push(p); return p; }
  function lum(x, z, y){ luminarias.push(y ? { x: X(x), z: Z(z), y: y } : { x: X(x), z: Z(z) }); }
  function emX(vs){ return vs.map(function(v){ var o = Object.assign({}, v); o.de = X(v.de); o.ate = X(v.ate); return o; }); }
  function emZ(vs){ return vs.map(function(v){ var o = Object.assign({}, v); o.de = Z(v.de); o.ate = Z(v.ate); return o; }); }

  /* ================= lado oeste (x 9,85): escritório aberto, só pelo lado de fora (S07, S12, S13) ================= */
  /* dois vidros entre o núcleo e o pilar lilás, e mais dois com a porta "Marketing" entre o pilar e a quina da 204.
     Vidro transparente com o adesivo de triângulos, como no real: pelo vidro se vê o escritório simulado */
  vidro(9.9, 14.5, 9.9, 12.27, { n: 2, pelicula: 'pelicula-escritorio' });
  vidro(9.9, 11.65, 9.9, 9.96, { n: 2, pelicula: 'pelicula-escritorio', portas: [[0.05, 0.95, 2.25, 'vao']] });
  porta('marketing', 9.9, 11.6, 9.9, 10.7, { altura: 2.25, trancada: true });                            // folha de vidro, trancada
  placa('porta-marketing', 9.925, 1.125, 11.15, 0.86, 2.2, PI / 2, { transparente: true });              // adesivo sobre a folha

  /* ================= frente sul da recepção (z 9,9): 204 · Pronnus, vidros cinza e sala Safira (S05, S09, S14) ================= */
  /* ao longo da frente (x 9,96 → 15,0): porta 204 · três vidros cinza · painel "Safira" · porta da Safira · arremate até a
     quina da SANCON. Larguras dos módulos estimadas (a poltrona encostada no vidro da SANCON fica fora do vão da porta) */
  vidro(9.96, 9.96, 15.0, 9.96, { n: 6, portas: [[0.06, 0.96, 2.25, 'vao'], [3.19, 4.09, 2.25, 'vao']],
    faixas: [{ de: 2.79, ate: 3.16, y0: 0.05, y1: 2.2, arte: 'painel-safira' }] });                         // vidros transparentes; só o painel "Safira" é jateado
  porta('pronnus-204', 10.02, 9.96, 10.92, 9.96, { altura: 2.25, trancada: true });                     // porta de vidro, fechada
  porta('safira', 14.05, 9.96, 13.15, 9.96, { altura: 2.25, arte: 'porta-lisa', trancada: true, abre: 'direita' });
  placa('placa-204', 9.98, 2.4, 9.99, 0.24, 0.15, 0);
  /* logo atrás da porta da 204: a parede escura com a marca da Pronnus (S14), agora uma divisória de entrada */
  blocos.push({ r: [X(9.95), Z(9.36), X(10.99), Z(9.44)], y0: 0, y1: PE, cor: '#34373c' });
  placa('pronnus-vista', 10.47, 1.12, 9.45, 0.92, 2.24, 0);
  placa('pronnus-led', 10.47, 2.47, 9.93, 0.88, 0.4, 0);                                                // luz verde vista pela bandeira
  add('banner-sancon', 11.9, 10.22, { id: 'banner-sancon' });
  add('tapete-porta', 10.46, 10.32, { id: 'tapete-204' });

  /* ================= SANCON (S05, S06, S10, S11): frente de vidro, porta trancada, hall vazio e a marca ================= */
  /* frente oeste (x 15,0), voltada para a recepção, com a porta de vidro junto ao corredor; frente norte (z 12,6), voltada
     para o corredor, até a parede da marca (x 18,3); dali ao fim do corredor, parede cinza */
  vidro(15.0, 9.96, 15.0, 12.6, { n: 3, pelicula: 'pelicula-sancon', portas: [[1.78, 2.58, 2.25, 'vao']] });
  porta('sancon', 15.0, 12.54, 15.0, 11.74, { altura: 2.25, trancada: true });
  vidro(15.0, 12.6, 18.3, 12.6, { n: 3, pelicula: 'pelicula-sancon' });
  parede(18.3, 12.6, 26.17, 12.6, CINZA, 0.1);
  /* parede da marca: cinza, com o letreiro iluminado (é o que se vê pelo vidro). Balcão, sofá, plantas, mesas, quadros
     e pessoas do lado de dentro NÃO são reproduzidos */
  parede(18.3, 12.6, 18.3, 10.15, LOGO_PAREDE, 0.1);                                                    // à esquerda dela (z < 10,15), o corredor interno
  placa('sancon-logo', 18.24, 1.78, 11.25, 2.1, 0.62, -PI / 2, { transparente: true });
  pisos.push({ r: [X(15.03), Z(9.0), X(18.25), Z(12.57)], cor: CARPETE, rugosidade: 0.95 });
  add('poltrona-sancon', 14.52, 10.5, { rot: -PI / 2, id: 'poltrona-sancon-1' }); add('poltrona-sancon', 14.52, 11.32, { rot: -PI / 2, id: 'poltrona-sancon-2' });
  add('tapete-sancon', 14.58, 12.16, { rot: -PI / 2, id: 'tapete-sancon' });
  add('tapete-porta', 10.3, 11.15, { rot: PI / 2, id: 'tapete-marketing' });

  /* ================= interiores simulados (não navegáveis), vistos pelos vidros ================= */
  /* Composição livre no padrão do Orvalho: não reproduz os espaços reais. Pisos, forros, paredes, luzes e móveis ficam
     fora do retângulo do ambiente ou em "fechadas"; os vidros e as portas trancadas seguem sendo a colisão */
  var PAREDE_INT = '#e9ecef', CARPETE_ESC = '#6f757d';
  function sala(r, piso, o){ o = o || {};
    var z1 = r[2] > 9.86 ? Math.min(r[3], 9.9) : r[3];                                                    // piso e forro do ambiente começam em z 9,9
    pisos.push({ r: [X(r[0]), Z(r[1]), X(r[2]), Z(z1)], cor: piso, rugosidade: o.rug || 0.95, textura: o.textura });
    if (o.forro !== false) forros.push({ r: [X(r[0]), Z(r[1]), X(r[2]), Z(z1)] }); }
  function quadro(x, y, z, rot){ placa('quadro-abstrato', x, y, z, 0.9, 0.63, rot); }
  /* escritório aberto (Marketing), a oeste: duas ilhas de estações de trabalho, armários, plantas e janelas ao fundo */
  sala([5.4, 9.0, 9.85, 14.5], CARPETE_ESC);
  painel(5.4, 14.5, 5.4, 9.0, { tipo: 'janelas', cor: PAREDE_INT, peitoril: 0.85, verga: 2.3 });
  placa('ceu-janela', 5.1, 1.575, 11.75, 5.5, 1.45, PI / 2);
  parede(5.4, 9.0, 9.9, 9.0, PAREDE_INT); parede(9.85, 14.5, 5.4, 14.5, PAREDE_INT);
  [[6.3, 10.25], [7.8, 10.25], [6.3, 12.75], [7.8, 12.75]].forEach(function(p){ add('mesa-empresa', p[0], p[1], { rot: PI }); add('mesa-empresa', p[0], p[1] + 1.2); });
  add('armario-alto', 9.25, 14.2, { rot: PI }); add('armario-alto', 8.15, 14.2, { rot: PI });
  add('planta', 9.4, 9.45); add('planta', 5.85, 14.05); add('planta', 5.85, 11.5);
  quadro(7.0, 1.6, 9.02, 0);
  [[6.6, 10.8], [8.4, 10.8], [6.6, 13.2], [8.4, 13.2]].forEach(function(p){ lum(p[0], p[1]); });
  /* sala 204 · Pronnus: divisória da marca na entrada, estações de trabalho e armário */
  sala([9.9, 6.6, 12.75, 9.96], '#2b3a8f');
  parede(9.9, 9.96, 9.9, 6.6, PAREDE_INT); parede(9.9, 6.6, 15.0, 6.6, PAREDE_INT); parede(12.75, 6.6, 12.75, 9.96, PAREDE_INT, 0.08);
  add('mesa-empresa', 10.75, 7.25); add('mesa-empresa', 12.0, 7.25); add('mesa-empresa', 11.4, 8.65, { rot: PI });
  add('armario-alto', 10.25, 8.6, { rot: PI / 2 }); add('planta', 12.4, 9.55);
  quadro(11.4, 1.65, 6.62, 0);
  lum(10.9, 7.6); lum(11.9, 8.8);
  /* sala Safira: sala de reunião com mesa para seis, TV na parede do fundo e planta */
  sala([12.75, 6.6, 15.0, 9.96], '#c9b79c', { textura: 'madeira', rug: 0.6 });
  parede(15.0, 6.6, 15.0, 9.96, PAREDE_INT);
  add('mesa-reuniao-6', 13.9, 8.0); add('tv-parede', 13.9, 6.62); add('planta', 14.6, 9.5);
  lum(13.9, 7.6); lum(13.9, 8.9);
  /* SANCON: recepção com balcão sob o letreiro, sofá de espera, corredor interno à esquerda do letreiro (com portas e
     janela ao fundo) e, separado dele por vidro, o escritório com estações de trabalho */
  forros.push({ r: [X(15.0), Z(9.0), X(18.3), Z(9.9)] });                                               // o carpete da recepção já vai até z 9,0
  add('balcao-sancon', 17.2, 11.25, { rot: -PI / 2 }); add('cadeira', 17.85, 11.0, { rot: -PI / 2 });
  add('planta', 17.9, 12.25); add('planta', 15.45, 9.4); add('sofa-espera', 16.8, 9.45);
  parede(15.0, 9.0, 25.0, 9.0, '#d3dbe4');                                                                 // lado esquerdo do hall e do corredor (tom mais escuro: dá profundidade)
  sala([18.3, 9.0, 25.0, 10.15], CARPETE_ESC, { forro: false }); forros.push({ r: [X(18.3), Z(9.0), X(25.0), Z(9.9)] });
  placa('porta-lisa', 20.2, 1.05, 9.03, 0.9, 2.1, 0); placa('porta-lisa', 22.6, 1.05, 9.03, 0.9, 2.1, 0);
  quadro(21.4, 1.6, 9.03, 0);
  painel(25.0, 9.0, 25.0, 10.15, { tipo: 'janelas', cor: PAREDE_INT, peitoril: 0.85, verga: 2.3 });
  placa('ceu-janela', 25.3, 1.575, 9.575, 1.4, 1.45, -PI / 2);
  vidro(18.3, 10.15, 25.0, 10.15, { n: 6 });                                                                // divisória de vidro corredor | escritório
  sala([18.3, 10.15, 25.0, 12.57], '#7d838b', { forro: false });
  parede(25.0, 10.15, 25.0, 12.57, PAREDE_INT);
  add('mesa-empresa', 19.6, 11.0); add('mesa-empresa', 21.3, 11.0); add('mesa-empresa', 23.0, 11.0);
  add('armario-alto', 24.45, 12.25, { rot: PI }); add('planta', 18.75, 12.2);
  [19.5, 21.5, 23.5].forEach(function(x){ lum(x, 9.55); lum(x, 11.4); });
  lum(16.6, 9.5);

  /* ================= núcleo (z 14,5): mesmo desenho do 3º andar (PDF + S01, S04, S08, S13) ================= */
  var nucleoVaos = [
    { tipo: 'porta', de: 10.15, ate: 10.86, base: 0, topo: 2.1, altura: 2.1, arte: 'veneziana' }, { tipo: 'porta', de: 10.89, ate: 11.6, base: 0, topo: 2.1, altura: 2.1, arte: 'veneziana' },
    { tipo: 'abertura', de: 12.02, ate: 12.96, base: 0, topo: 2.1, altura: 2.1 },                   // escada de emergência (oeste)
    { tipo: 'elevador', de: 13.75, ate: 14.85, base: 0, topo: 2.2, altura: 2.2, animado: true },   // "A INOVAÇÃO ABRE PORTAS"
    { tipo: 'abertura', de: 19.4, ate: 21.2, base: 0, topo: 2.4, altura: 2.35 },                    // nicho dos banheiros
    { tipo: 'porta', de: 22.83, ate: 23.5, base: 0, topo: 2.1, altura: 2.1, arte: 'veneziana' }, { tipo: 'porta', de: 23.53, ate: 24.2, base: 0, topo: 2.1, altura: 2.1, arte: 'veneziana' },
    { tipo: 'abertura', de: 24.7, ate: 25.7, base: 0, topo: 2.1, altura: 2.1 }                      // escada de emergência (leste)
  ];
  porta('emergencia-oeste', 12.02, 14.5, 12.96, 14.5, { altura: 2.1, arte: 'emergencia', trancada: true });
  porta('emergencia-leste', 24.7, 14.5, 25.7, 14.5, { altura: 2.1, arte: 'emergencia', trancada: true });
  var anexos = [
    { r: [X(11.95), Z(14.5), X(13.05), Z(15.9)], pe: 2.6, cor: '#e7e6e2',
      portas: [{ lado: 'fundo', de: X(12.07), ate: X(12.93), arte: 'porta-lisa', placa: { arte: 'escada-emergencia', w: 0.62, h: 0.16 } }] },
    { r: [X(24.6), Z(14.5), X(25.8), Z(15.9)], pe: 2.6, cor: '#e7e6e2',
      portas: [{ lado: 'fundo', de: X(24.75), ate: X(25.65), arte: 'porta-lisa', placa: { arte: 'escada-emergencia', w: 0.62, h: 0.16 } }] },
    /* nicho dos banheiros (S02, S03): porta "masculino" (boneco laranja) no lado leste; duas portas no lado oeste, de placas
       ilegíveis (a placa-bandeira lista Masculino, Feminino, Cadeirante e Copa); quadros elétricos no fundo. Fundo de 2,0 m
       estimado para caberem as duas portas. Portas fechadas: o interior dos banheiros não é modelado */
    { r: [X(19.4), Z(14.5), X(21.2), Z(16.5)], pe: 2.4, textura: 'madeira',
      /* as duas portas do oeste seguem a placa-bandeira (Feminino e Cadeirante), no padrão de três banheiros por andar */
      portas: [{ lado: 'x1', de: Z(14.7), ate: Z(15.55), arte: 'banheiro-masculino' }, { lado: 'x0', de: Z(14.7), ate: Z(15.5), arte: 'banheiro-feminino' }, { lado: 'x0', de: Z(15.6), ate: Z(16.4), arte: 'banheiro-pcd' }] }
  ];
  placa('quadro-branco-eletrico', 20.0, 1.55, 16.47, 0.42, 0.52, PI); placa('quadro-branco-eletrico', 20.6, 1.55, 16.47, 0.42, 0.52, PI);
  add('lixeiras-pedal', 13.32, 14.28, { rot: PI });
  placa('reciclagem', 13.3, 1.25, 14.47, 0.3, 0.24, PI);
  add('porta-guarda-chuva', 15.25, 14.3, { id: 'guarda-chuva' });
  add('dispenser-alcool', 15.78, 14.48, { y: 1.12, rot: PI });
  placa('nao-use-elevador', 15.45, 1.62, 14.47, 0.28, 0.33, PI);
  placa('quadro-branco-eletrico', 16.2, 0.45, 14.47, 0.62, 0.5, PI);                                  // tampa de inspeção branca (S01)
  tubos.push({ pontos: [[X(15.08), 0.9, Z(14.45)], [X(15.08), PE, Z(14.45)]], raio: 0.02, pal: 'preto' });
  add('extintor', 11.82, 14.48, { y: 0.85, rot: PI });
  placa('restrito-laranja', 10.5, 1.62, 14.44, 0.26, 0.1, PI);
  placa('saida', 12.49, 2.3, 14.47, 0.36, 0.14, PI); placa('saida', 25.2, 2.3, 14.47, 0.36, 0.14, PI);
  add('hidrante', 22.2, 14.48, { y: 0.7, rot: PI }); add('extintor', 22.3, 14.48, { y: 1.62, rot: PI });
  tubos.push({ pontos: [[X(21.92), 1.0, Z(14.45)], [X(21.92), PE, Z(14.45)]], raio: 0.025, pal: 'vermelho' }, { pontos: [[X(24.52), 1.0, Z(14.45)], [X(24.52), PE, Z(14.45)]], raio: 0.025, pal: 'vermelho' });
  placa('sinal-banheiros', 21.6, 2.33, 14.22, 0.46, 0.46, PI / 2);                                    // placa-bandeira, perpendicular à parede
  blocos.push({ r: [X(21.58), Z(13.98), X(21.62), Z(14.46)], y0: 2.56, y1: 2.6, cor: '#2a2d31' });    // braço da placa
  /* faixa tátil diante do elevador (S01, S04) */
  pisos.push({ r: [X(13.8), Z(14.12), X(14.8), Z(14.47)], cor: '#7a7d81', rugosidade: 0.9 });

  /* ================= fim do corredor (x 26,17): porta branca com leitor, bandeira e lateral jateadas (S02) ================= */
  placa('jateado-cinza', 26.15, 1.1, 14.05, 0.6, 2.2, -PI / 2);
  placa('jateado-cinza', 26.15, 2.42, 13.2, 0.9, 0.38, -PI / 2);

  /* ================= iluminação: placas de LED do forro modular ================= */
  [10.9, 12.6, 14.2].forEach(function(lx){ [10.9, 12.6, 13.9].forEach(function(lz){ lum(lx, lz); }); });
  for (var lx = 16.0; lx <= 25.8; lx += 1.95) lum(lx, 13.55);
  lum(16.6, 11.2); lum(16.6, 10.4);                                                     // hall vazio da SANCON (visto pelo vidro)
  lum(12.5, 15.2, 2.6); lum(25.2, 15.2, 2.6); lum(20.3, 15.5, 2.4);                     // antecâmaras e nicho

  Orvalho.ambientes.registrar({
    id: 'segundo-andar',
    nome: '2º andar · Polo Inovale',
    planta: { fonte: 'docs/segundo-andar/planta-2o-andar-v0.json', origem: [OX, OZ], conversao: 'ambiente = planta − (9,85; 9,9)', cotaReal: 8.4 },
    medidas: {
      confirmadas: { nucleo: 'x 9,85–26,17, frente em z 14,5 (PDF + fotos)', elevador: 'x 13,75–14,85', escadas: 'x 12,02–12,96 e 24,7–25,7', nicho: 'x 19,4–21,2', pilar: '(10,03; 11,96), lilás' },
      estimadas: { frenteSul: 'z 9,9', frenteSancon: 'x 15,0', corredor: 'z 12,6–14,5', paredeMarca: 'x 18,3', peDireito: PE, fundoNicho: 2.0, cota: 8.4 },
      privacidade: 'só recepção e circulação são navegáveis; salas trancadas, com interiores simulados vistos pelos vidros'
    },

    sala: { largura: X(26.17), fundo: Z(14.5), pe: PE, placa: 0.9, corForro: '#e3e3e0', pisoRugosidade: 0.38, pisoTinta: '#b1aca4',
      pisoCores: { a: '#d6d2cb', b: '#cdc8c0', brilho: 'rgba(255,255,255,.12)', rejunte: '#a8a298', rejunteLargura: 3, manchas: true } },
    cores: { branca: BRANCA, cinza: CINZA_FUNDO, madeira: '#ffffff', pilar: LILAS, rodape: RODAPE },
    luz: { hemi: 0.62, solForca: 0.4, solPos: [18, 16, -14], ceu: '#dde8f0', chao: '#cfc6b6' },
    bolhas: 10,
    camera: { dist: 3.0, distMax: 4.2 },

    paredes: [
      /* sem as faces norte e oeste: atrás dos vidros ficam os interiores simulados (paredes próprias, abaixo) */
      { lado: 'leste', cor: 'cinza', vaos: emZ([{ tipo: 'porta', de: 12.75, ate: 13.68, base: 0, topo: 2.2, altura: 2.2, arte: 'porta-leitor' }]) },
      { lado: 'sul', cor: 'madeira', textura: 'madeira', vaos: emX(nucleoVaos) }
    ],
    pilares: [{ x: X(10.03), z: Z(11.96), d: 0.6, cor: LILAS }],
    /* áreas privadas: não navegáveis, fora da malha dos testes; nenhuma tem conteúdo interno */
    fechadas: [['SANCON (hall interno)', 15.0, 9.9, 18.3, 12.6], ['SANCON', 18.3, 9.9, 26.17, 12.6]]
      .map(function(f){ return { nome: f[0], r: [X(f[1]), Z(f[2]), X(f[3]), Z(f[4])] }; }),
    blocos: blocos,
    pisos: pisos,
    forros: forros,
    paineis: paineis,
    anexos: anexos,
    portasAnimadas: portasA,
    elevador: { x: X(14.3), largura: 1.1, altura: 2.2, fundo: 1.4, camChegada: { yaw: -(PI / 2 + 0.45), pitch: 0.18, dist: 3.0 },
      paradas: [{ piso: 2, y: 0, z: Z(14.5), chegada: { x: X(14.3), y: 0, z: Z(13.15), rumo: PI } }] },
    placas: placas,
    tubos: tubos,
    luminarias: luminarias,
    moveis: moveis,

    /* saindo do elevador, de costas para ele (voltado para a recepção e a SANCON, como no início do vídeo) */
    entrada: { x: X(14.3), z: Z(13.15), rumo: PI, camYaw: -(PI / 2 + 0.45) },
    chegadas: {
      'hall-inovale': { x: X(14.3), z: Z(13.15), rumo: PI, camYaw: -(PI / 2 + 0.45) },
      'terceiro-andar': { x: X(14.3), z: Z(13.15), rumo: PI, camYaw: -(PI / 2 + 0.45) }
    },

    interativos: [
      { id: 'elevador-segundo', x: X(14.3), y: 1.3, z: Z(14.4), piso: 0, raio: 1.8, rotulo: 'Chamar elevador', conteudo: 'elevador', acao: { elevador: true, rotulo: 'Entrar no elevador' } },
      /* só as duas empresas confirmadas neste andar têm card (dados em src/dados/institucional.js) */
      { id: 'sancon', x: X(14.95), y: 1.4, z: Z(12.15), raio: 1.5, rotulo: 'Conhecer a Sancon', conteudo: 'sancon' },
      { id: 'pronnus', x: X(10.47), y: 1.4, z: Z(10.0), raio: 1.4, rotulo: 'Conhecer a Pronnus', conteudo: 'pronnus' },
      { id: 'banheiros', x: X(20.3), y: 1.4, z: Z(14.5), raio: 1.4, rotulo: 'Banheiros e copa', conteudo: 'banheiros' }
    ]
  });
})();
