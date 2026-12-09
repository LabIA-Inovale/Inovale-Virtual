/* Pontos do Hall. A base institucional fornece as fichas e os diretórios. */
(function(O){
  var I = O.institucional, polo = I.polo;
  var incubadas = {
    ficha: 'incubadora', titulo: 'Empresas incubadas em Joaçaba', diretorio: 'incubadora-joacaba',
    texto: 'As dez empresas incubadas na Incubadora de Joaçaba. Selecione uma marca para conhecer o setor e a solução que cada uma desenvolve.',
    local: '1º andar · Incubadora Joaçaba', fonte: polo.fonte + '#incubadora'
  };
  O.conteudo['hall-inovale'] = {
    'recepcao': {
      ficha: 'polo', titulo: 'Bem-vindo ao Polo Inovale', local: polo.endereco,
      itens: [['Atendimento', '8h às 12h e 13h30 às 18h'], ['Comece por aqui', 'Consulte o totem ao lado do balcão para localizar os espaços. A escada junto ao palco leva ao 1º andar e o elevador atende os quatro pavimentos.']],
      site: polo.site + '/contato', rotuloSite: 'Falar com o Polo'
    },
    'painel': {
      ficha: 'polo', titulo: 'Empresas residentes', diretorio: I.RESIDENTE,
      segmento: 'Diretório do Centro de Inovação',
      texto: 'Selecione uma marca para conhecer a área de atuação de uma empresa residente. O Polo publica os processos de seleção para empresas interessadas em ocupar um espaço no Centro.',
      site: polo.site + '/como-funciona', rotuloSite: 'Como funciona a residência', fonte: polo.fonte
    },
    'telao': { ficha: 'eventos', local: 'Térreo · área de eventos' },
    'expositores': {
      titulo: 'Maquete do prédio', kicker: 'Centro de Inovação', texto: 'A maquete mostra o edifício em miniatura. Observe como a entrada, a fachada envidraçada e os pavimentos se distribuem no prédio que você está visitando.',
      local: 'Térreo · acesso às salas 1, 2 e 3'
    },
    'cafeteria': { empresa: 'pin-cafe-e-restaurante', local: 'Térreo · fundo do hall, à esquerda da entrada' },
    'totem': {
      kicker: 'Orientação', titulo: 'Guia dos pavimentos',
      itens: [['Térreo', 'Recepção, hall de eventos, café e restaurante, salas 1 a 3, elevador e escada.'],
        ['1º andar', 'Incubadora Joaçaba, Administrativo, Escritório de Projetos, Sala Podcast e ACIOC Hub.'],
        ['2º andar', 'Recepção da Sancon, sala da Pronnus, banheiros e copa.'],
        ['3º andar', 'LabIA, salas de reunião Unimed e Sicredi, e sala de treinamento Unoesc.']]
    },
    'nexo': { empresa: 'nexo-healthcare', local: 'Térreo · sala envidraçada ao lado do palco' },
    'myvos': { empresa: 'myvos', local: 'Térreo · sala em frente ao acesso às salas 1, 2 e 3' },
    'brde': { ficha: 'brde', local: 'Térreo · sala no fim do corredor, à esquerda do acesso às salas 1, 2 e 3' },
    'finsafe': { empresa: 'finsafe', local: 'Térreo · sala junto à fachada, ao lado do BRDE' },
    'escada': { kicker: 'Orientação', titulo: 'Acesso ao 1º andar', texto: 'Suba por esta escada para chegar ao Administrativo, à Incubadora Joaçaba e ao ACIOC Hub. Para o 2º ou o 3º andar, use o elevador.' },
    'elevador': {
      kicker: 'Circulação', titulo: 'Térreo, 1º, 2º e 3º andar', texto: 'Chame a cabine e selecione o pavimento.',
      itens: [['1º andar', 'Incubadora Joaçaba, Administrativo e ACIOC Hub'], ['2º andar', 'Recepção e corredor'], ['3º andar', 'Laboratório de Inteligência Artificial']]
    },
    'keila': {
      kicker: 'Recepção', titulo: 'Keila', texto: 'Olá! O hall de eventos fica junto ao palco. Para conhecer a Incubadora Joaçaba ou o coworking, suba pela escada ao lado do palco ou use o elevador.',
      itens: [['Café e restaurante', 'Pin, no fundo do hall, à esquerda de quem entra.'], ['Orientação', 'O totem ao lado do balcão indica o que há em cada andar.']]
    },
    'acioc': { ficha: 'acioc', local: '1º andar · acima da cafeteria' },
    'incubadora': { ficha: 'incubadora', local: '1º andar · ala leste', itens: [['Na visita', 'O diretório de empresas fica dentro da Incubadora.']] },
    'incubadas': incubadas,
    'salas-incubacao': incubadas,
    'parceiros': {
      ficha: 'polo', titulo: 'Mantenedores, parceiros e apoiadores', parceiros: true,
      texto: 'As 17 instituições que mantêm, apoiam ou colaboram com o Polo Inovale, nos três grupos da apresentação institucional.',
      site: polo.site + '/atores', fonte: polo.site + '/atores', rotuloSite: 'Conhecer os atores do Polo'
    },
    'administrativo': {
      titulo: 'Administrativo', kicker: 'Polo Inovale · 1º andar', logo: polo.logo, marca: polo.marca,
      texto: 'O Administrativo abriga a equipe do Centro de Inovação. A Fundação CETEPI é responsável pela gestão do Centro e publica os editais de ingresso de empresas.',
      local: '1º andar · em frente à chegada da escada',
      itens: [['Escritório de Projetos', 'O serviço do Polo orienta empresas na elaboração e gestão de projetos e na busca de recursos e parcerias.'],
        ['Área de reuniões', 'A mesa compartilhada junto às janelas é o espaço de reuniões do setor.']],
      contatos: polo.contatos, fonte: polo.site + '/como-funciona',
      site: polo.site + '/index.php/servico/escritorio-de-projetos-e-captacao-de-recursos', rotuloSite: 'Conhecer o Escritório de Projetos'
    },
    'daglie': { kicker: 'Administrativo', titulo: 'Dagliê', texto: 'Você está no Administrativo. Na entrada do setor ficam as estações do Escritório de Projetos e, junto às janelas, a mesa de reuniões.' },
    'danimara': { kicker: 'Administrativo', titulo: 'Danimara', texto: 'Para consultar como funciona o ingresso de empresas no Centro, veja a página do Polo. Lá você encontra as condições e a infraestrutura oferecida às residentes.',
      site: polo.site + '/como-funciona', rotuloSite: 'Consultar ingresso de empresas' },
    'podcast': { ficha: 'podcast', local: '1º andar · corredor próximo ao Administrativo' },
    'servidor': { kicker: 'Centro de Inovação · 1º andar', titulo: 'Sala de reuniões e servidor',
      texto: 'A sala reúne uma mesa redonda e uma TV para reuniões. O gabinete do servidor fica sobre o armário, no canto do fundo.',
      local: 'Corredor do 1º andar, ao lado da Sala Podcast' }
  };
})(window.Orvalho);
