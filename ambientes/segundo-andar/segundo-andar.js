/* 2º andar do Polo Inovale: recepção e circulação diante do elevador (07/12/2026).
   Fontes: fotos S01–S14 e o vídeo de ~180° gravado na saída do elevador (referencia/fotos-segundo-andar/, fora do Git),
   cruzados com a planta do núcleo (PDF do ático: o núcleo se repete em todos os pavimentos, confirmado nas fotos).
   Planta reconstruída: docs/segundo-andar/planta-2o-andar-v0.json · análise: docs/segundo-andar/ANALISE-2O-ANDAR.md.

   PRIVACIDADE (restrição definitiva do pedido): só a recepção e a circulação autorizadas. Nenhum interior de sala é
   modelado; as portas das empresas ficam trancadas e sólidas; os vidros que dariam para dentro das salas são jateados
   por inteiro, com uma parede neutra logo atrás; as áreas privadas não são navegáveis (fechadas) e a câmera não as
   alcança (paredes e vidros a barram). Pela porta de vidro da SANCON se vê só um hall vazio e a parede com a marca; pela
   porta da 204, só a parede com a marca da Pronnus, logo atrás do vidro (é o que se vê da recepção, S14).

   Coordenadas: as da planta do prédio (as mesmas do Hall e do 3º andar: x da ponta do café (0) à do palco (44); z da
   fachada (0) para o núcleo). O ambiente é o retângulo x 9,85–26,17 × z 9,9–14,5: ambiente = planta − (9,85; 9,9). */
(function(){
  var PI = Math.PI, OX = 9.85, OZ = 9.9, PE = 2.7;
  function X(x){ return +(x - OX).toFixed(3); }
  function Z(z){ return +(z - OZ).toFixed(3); }
  function P(x, z){ return [X(x), Z(z)]; }

  /* ---------- cores (fotos S01–S14) ---------- */
  var BRANCA = '#cfccc6', RODAPE = '#8f8070', CINZA = '#c6c9cc', CINZA_FUNDO = '#b9bdc1', LILAS = '#aaa5bd', LOGO_PAREDE = '#a7abb0', CARPETE = '#5b5f66';

  var moveis = [], paineis = [], portasA = [], placas = [], blocos = [], luminarias = [], tubos = [], pisos = [];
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
     Jateados de alto a baixo (no real, a película só cobre a faixa baixa): pelo vidro não se vê o escritório */
  vidro(9.9, 14.5, 9.9, 12.27, { n: 2, pelicula: 'pelicula-escritorio' });
  vidro(9.9, 11.65, 9.9, 9.96, { n: 2, pelicula: 'pelicula-escritorio', portas: [[0.05, 0.95, 2.25, 'vao']] });
  porta('marketing', 9.9, 11.6, 9.9, 10.7, { altura: 2.25, arte: 'porta-marketing', trancada: true });

  /* ================= frente sul da recepção (z 9,9): 204 · Pronnus, vidros cinza e sala Safira (S05, S09, S14) ================= */
  /* ao longo da frente (x 9,96 → 15,0): porta 204 · três vidros cinza · painel "Safira" · porta da Safira · arremate até a
     quina da SANCON. Larguras dos módulos estimadas (a poltrona encostada no vidro da SANCON fica fora do vão da porta) */
  vidro(9.96, 9.96, 15.0, 9.96, { n: 6, portas: [[0.06, 0.96, 2.25, 'vao'], [3.19, 4.09, 2.25, 'vao']],
    faixas: faixasMod(1.8, 3, 'jateado-cinza', 0.05, 2.2, 0.96, 2.76).concat([{ de: 2.79, ate: 3.16, y0: 0.05, y1: 2.2, arte: 'painel-safira' }, { de: 4.12, ate: 5.0, y0: 0.05, y1: 2.2, arte: 'jateado-cinza' }]) });
  porta('pronnus-204', 10.02, 9.96, 10.92, 9.96, { altura: 2.25, trancada: true });                     // porta de vidro, fechada
  porta('safira', 14.05, 9.96, 13.15, 9.96, { altura: 2.25, arte: 'porta-lisa', trancada: true, abre: 'direita' });
  placa('placa-204', 9.98, 2.4, 9.99, 0.24, 0.15, 0);
  /* o que se vê pela porta da 204: a parede escura logo atrás do vidro (o vão da parede norte é coberto por ela) */
  placa('pronnus-vista', 10.47, 1.12, 9.72, 0.92, 2.24, 0);
  blocos.push({ r: [X(10.0), Z(9.7), X(10.94), Z(9.9)], y0: -0.02, y1: 0.0, cor: '#2b3a8f' });           // carpete azul no vão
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
  parede(18.3, 12.6, 18.3, 9.9, LOGO_PAREDE, 0.1);
  placa('sancon-logo', 18.24, 1.78, 11.25, 2.1, 0.62, -PI / 2, { transparente: true });
  pisos.push({ r: [X(15.03), Z(9.93), X(18.25), Z(12.57)], cor: CARPETE, rugosidade: 0.95 });
  add('poltrona-sancon', 14.52, 10.5, { rot: -PI / 2, id: 'poltrona-sancon-1' }); add('poltrona-sancon', 14.52, 11.32, { rot: -PI / 2, id: 'poltrona-sancon-2' });
  add('tapete-sancon', 14.58, 12.16, { rot: -PI / 2, id: 'tapete-sancon' });
  add('tapete-porta', 10.3, 11.15, { rot: PI / 2, id: 'tapete-marketing' });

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
      portas: [{ lado: 'x1', de: Z(14.7), ate: Z(15.55), arte: 'banheiro-masculino' }, { lado: 'x0', de: Z(14.7), ate: Z(15.5), arte: 'porta-lisa' }, { lado: 'x0', de: Z(15.6), ate: Z(16.4), arte: 'porta-lisa' }] }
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
      privacidade: 'só recepção e circulação; salas fechadas, trancadas e fora da navegação; vidros jateados; nenhum interior'
    },

    sala: { largura: X(26.17), fundo: Z(14.5), pe: PE, placa: 0.9, corForro: '#e3e3e0', pisoRugosidade: 0.38, pisoTinta: '#b1aca4',
      pisoCores: { a: '#d6d2cb', b: '#cdc8c0', brilho: 'rgba(255,255,255,.12)', rejunte: '#a8a298', rejunteLargura: 3, manchas: true } },
    cores: { branca: BRANCA, cinza: CINZA_FUNDO, madeira: '#ffffff', pilar: LILAS, rodape: RODAPE },
    luz: { hemi: 0.62, solForca: 0.4, solPos: [18, 16, -14], ceu: '#dde8f0', chao: '#cfc6b6' },
    bolhas: 10,
    camera: { dist: 3.0, distMax: 4.2 },

    paredes: [
      /* as faces norte e oeste ficam logo atrás dos vidros jateados: cinza neutro, nada além dele */
      { lado: 'norte', cor: 'cinza', vaos: emX([{ tipo: 'abertura', de: 10.0, ate: 10.92, base: 0, topo: 2.25, altura: 2.25, cor: 'metal' }]) },
      { lado: 'oeste', cor: 'cinza' },
      { lado: 'leste', cor: 'cinza', vaos: emZ([{ tipo: 'porta', de: 12.75, ate: 13.68, base: 0, topo: 2.2, altura: 2.2, arte: 'porta-leitor' }]) },
      { lado: 'sul', cor: 'madeira', textura: 'madeira', vaos: emX(nucleoVaos) }
    ],
    pilares: [{ x: X(10.03), z: Z(11.96), d: 0.6, cor: LILAS }],
    /* áreas privadas: não navegáveis, fora da malha dos testes; nenhuma tem conteúdo interno */
    fechadas: [['SANCON (hall interno)', 15.0, 9.9, 18.3, 12.6], ['SANCON', 18.3, 9.9, 26.17, 12.6]]
      .map(function(f){ return { nome: f[0], r: [X(f[1]), Z(f[2]), X(f[3]), Z(f[4])] }; }),
    blocos: blocos,
    pisos: pisos,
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
      { id: 'sancon', x: X(14.95), y: 1.4, z: Z(12.15), raio: 1.5, rotulo: 'SANCON', conteudo: 'sancon' },
      { id: 'pronnus', x: X(10.47), y: 1.4, z: Z(10.0), raio: 1.4, rotulo: 'Sala 204 · Pronnus', conteudo: 'pronnus' },
      { id: 'safira', x: X(13.6), y: 1.4, z: Z(9.98), raio: 0.85, rotulo: 'Safira', conteudo: 'safira' },
      { id: 'banheiros', x: X(20.3), y: 1.4, z: Z(14.5), raio: 1.4, rotulo: 'Banheiros e copa', conteudo: 'banheiros' }
    ]
  });
})();
