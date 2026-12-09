/* Identidade sonora do Orvalho (09/12/2026): o registro único das faixas, dos efeitos e das licenças.
   A tela de créditos (src/audio/interface.js), o painel de som do VR e docs/audio/LICENCAS-AUDIO.md leem daqui.
   Regras:
   - só entram arquivos com licença que permite usar em jogo e redistribuir num repositório público (CC0 ou domínio público);
     a ausência de reivindicação no YouTube não é licença;
   - consulta das fontes em 09/12/2026, direto nas páginas originais;
   - as faixas foram normalizadas para −20 LUFS integrados (pico real ≤ −1,5 dBTP) e convertidas para MP3 de 96 kbps;
     os efeitos da Kenney, para MP3 mono de 64 kbps (o Safari não decodifica Ogg Vorbis em todas as versões);
   - os sons cristalinos da interface, o elevador, as portas, o obturador, o vento, os pássaros, os ambientes internos e as
     reações dos personagens são sintetizados em tempo real (src/audio/sintese.js): composição original do projeto, sem
     amostras de terceiros e sem arquivo. */
(function(O){
  var CONSULTA = '2026-12-09', OGA = 'OpenGameArt.org';
  function faixa(id, titulo, autor, perfil, url, duracao, visita, modificacoes){
    return { id: id, titulo: titulo, autor: autor, perfil: perfil, fonte: OGA, url: url, licenca: 'CC0 1.0 (domínio público)',
      licencaUrl: 'https://creativecommons.org/publicdomain/zero/1.0/', consulta: CONSULTA, arquivo: 'assets/audio/music/' + id + '.mp3',
      duracao: duracao, visita: !!visita, atribuicao: 'opcional (CC0); creditada por cortesia',
      modificacoes: ['normalizada para −20 LUFS', 'MP3 96 kbps estéreo', 'metadados removidos'].concat(modificacoes || []) };
  }
  O.audioDados = {
    consulta: CONSULTA,
    /* playlist (ordem aleatória, sem repetir a anterior). visita: entra na trilha mais calma da visita guiada */
    musicas: [
      faixa('01-exploration-theme', 'Exploration Theme', 'Cleyton Kauffman', 'https://opengameart.org/users/cleytonkauffman',
        'https://opengameart.org/content/exploration-theme', 134.4, false, ['a partir do FLAC do pacote original']),
      faixa('02-underwater-theme-ii', 'Underwater Theme II', 'Cleyton Kauffman', 'https://opengameart.org/users/cleytonkauffman',
        'https://opengameart.org/content/underwater-theme-ii', 104.7, true, ['a partir do FLAC do pacote original']),
      faixa('03-vaporware', 'Vaporware (Calm Piano 1)', 'The Cynic Project (cynicmusic)', 'https://opengameart.org/users/cynicmusic',
        'https://opengameart.org/content/calm-piano-1-vaporware', 165.0, true),
      faixa('04-lifewave-2k', 'Lifewave 2k (Calm Ambient 3)', 'The Cynic Project (cynicmusic)', 'https://opengameart.org/users/cynicmusic',
        'https://opengameart.org/content/calm-ambient-3-lifewave-2k', 187.3, true),
      faixa('05-synthwave-421k', 'Synthwave 421k (Calm Relax 1)', 'The Cynic Project (cynicmusic)', 'https://opengameart.org/users/cynicmusic',
        'https://opengameart.org/content/calm-relax-1-synthwave-421k', 240.0, true, ['cortada de 7:54 para 4:00, com fade-out de 10 s']),
      faixa('06-first-light-particles', 'First Light Particles', 'Yoiyami', 'https://opengameart.org/users/yoiyami',
        'https://opengameart.org/content/first-light-particles-%E2%80%93-cc0-atmospheric-pianoambient-track', 131.7, true, ['a partir do WAV original']),
      faixa('07-aquaria', 'Aquaria', 'The Cynic Project (cynicmusic)', 'https://opengameart.org/users/cynicmusic',
        'https://opengameart.org/content/aquaria', 131.9, true, ['o loop original de 44 s repetido 3 vezes, com fade-out de 8 s', 'a partir do WAV original']),
      faixa('08-crystal-beach', 'Crystal Beach', 'iamoneabe', 'https://opengameart.org/users/iamoneabe',
        'https://opengameart.org/content/crystal-beach', 168.0, false)
    ],
    /* pacotes de efeitos (arquivos em assets/audio/sfx/) */
    pacotes: [
      { nome: 'Interface Sounds', autor: 'Kenney (Kenney Vleugels)', fonte: 'kenney.nl', url: 'https://kenney.nl/assets/interface-sounds',
        licenca: 'CC0 1.0 (domínio público)', consulta: CONSULTA, atribuicao: 'opcional (CC0); creditado por cortesia',
        arquivos: { 'ui-clique': 'select_002', 'ui-abrir': 'maximize_004', 'ui-fechar': 'minimize_004', 'ui-selecao': 'select_004',
          'ui-navegar': 'pluck_002', 'ui-voltar': 'back_002', 'ui-confirmar': 'confirmation_002', 'ui-ajuste': 'toggle_002' },
        modificacoes: ['Ogg → MP3 mono 64 kbps'] },
      { nome: 'UI Audio', autor: 'Kenney (Kenney Vleugels)', fonte: 'kenney.nl', url: 'https://kenney.nl/assets/ui-audio',
        licenca: 'CC0 1.0 (domínio público)', consulta: CONSULTA, atribuicao: 'opcional (CC0); creditado por cortesia',
        arquivos: { 'elevador-botao': 'switch7', 'tecla-1…5': 'click1…click5' }, modificacoes: ['Ogg → MP3 mono 64 kbps'] },
      { nome: 'Impact Sounds', autor: 'Kenney (Kenney Vleugels)', fonte: 'kenney.nl', url: 'https://kenney.nl/assets/impact-sounds',
        licenca: 'CC0 1.0 (domínio público)', consulta: CONSULTA, atribuicao: 'opcional (CC0); creditado por cortesia',
        arquivos: { 'passo-1…5': 'footstep_concrete_000…004', 'pouso-1…3': 'impactSoft_medium_000…002', 'contato-1…2': 'impactSoft_heavy_000…001',
          'trancada-1…2': 'impactMetal_light_000…001', 'cafe-copo-1…5': 'impactGlass_light_000…004', 'cafe-prato-1…3': 'impactPlate_light_000…002',
          'porta-trinco': 'impactGeneric_light_000' },
        modificacoes: ['Ogg → MP3 mono 64 kbps'] }
    ],
    /* efeitos em arquivo: nome → variações. essencial: baixado logo depois da primeira interação; o resto, no primeiro uso */
    efeitos: {
      'ui-clique': { n: 1, essencial: true }, 'ui-abrir': { n: 1, essencial: true }, 'ui-fechar': { n: 1, essencial: true },
      'ui-selecao': { n: 1 }, 'ui-navegar': { n: 1 }, 'ui-voltar': { n: 1 }, 'ui-confirmar': { n: 1 }, 'ui-ajuste': { n: 1, essencial: true },
      'elevador-botao': { n: 1 }, 'tecla': { n: 5 }, 'passo': { n: 5, essencial: true }, 'pouso': { n: 3, essencial: true },
      'contato': { n: 2, essencial: true }, 'trancada': { n: 2 }, 'cafe-copo': { n: 5 }, 'cafe-prato': { n: 3 }, 'porta-trinco': { n: 1 }
    },
    /* o que não vem de arquivo (créditos): */
    originais: 'Sons cristalinos da interface, carrilhão do elevador, portas, obturador da câmera, vento, pássaros, ambientes internos, ' +
      'equipamentos do Lab e reações dos personagens: sintetizados em tempo real para o Inovale Virtual (composição original, sem amostras).',
    /* músicas pesquisadas e NÃO usadas (registro da verificação) */
    recusadas: [
      { titulo: 'New Look (Wii U Mii Maker Lofi Mix)', autor: 'Secret Potion (selo Nostalgiacore, distribuição Danmark Music Group)',
        url: 'https://youtu.be/NoWJIeNtFds', motivo: 'remix comercial da música do Mii Maker (Wii U), composta por Kazumi Totaka para a Nintendo; ' +
        'sem licença para jogos nem redistribuição. Referência de estilo apenas.' }
    ]
  };
})(window.Orvalho);
