/* Conteúdo dos painéis do Hall do Polo Inovale.
   ATENÇÃO: tudo com demo: true é texto de exemplo para testar a interação. Não são informações institucionais.
   Troque pelos dados reais (fornecidos pelo Polo Inovale) e tire o demo. */
Orvalho.conteudo['hall-inovale'] = {
  'recepcao': {
    demo: true, kicker: 'Recepção', titulo: 'Bem-vindo ao Polo Inovale',
    texto: 'Espaço reservado para a apresentação do Polo: o que é, quem atende aqui e como agendar uma visita.',
    itens: [['Horário', 'a preencher'], ['Contato', 'a preencher'], ['Andares', 'térreo, 1º, 2º e 3º (ático), conforme o totem da recepção']],
    fonte: 'Edite em ambientes/hall-inovale/conteudo.js'
  },
  /* painel institucional: o Polo e o diretório das empresas residentes (base em src/dados/institucional.js) */
  'painel': {
    kicker: 'Polo Inovale', titulo: 'Centro de Inovação Vale do Rio do Peixe',
    texto: 'Inaugurado em dezembro de 2020, o Centro de Inovação reúne empresas residentes, a Incubadora Joaçaba, o coworking ACIOC Hub, salas, estúdio de podcast e espaço de eventos. Conheça as empresas residentes:',
    diretorio: 'Empresa residente', fonte: 'poloinovale.com.br/quem-somos'
  },
  'telao': {
    demo: true, kicker: 'Área de eventos', titulo: 'Telão · próximos eventos',
    texto: 'Painel de exemplo para a agenda de eventos e apresentações do hall.',
    itens: [['Próximo evento', '—'], ['Data', '—'], ['Inscrições', '—']],
    fonte: 'Edite em ambientes/hall-inovale/conteudo.js'
  },
  'expositores': {
    demo: true, kicker: 'Acesso às salas 1, 2 e 3', titulo: 'Maquete do prédio',
    texto: 'Maquete do prédio do Polo Inovale, na entrada das salas 1, 2 e 3: térreo com a fachada de vidro, o 1º e o 2º andar e o ático com a jardineira.',
    itens: [['Projeto', '—'], ['Equipe', '—'], ['Status', '—']],
    fonte: 'Edite em ambientes/hall-inovale/conteudo.js'
  },
  'cafeteria': { empresa: 'pin-cafe-e-restaurante', local: 'Térreo · fundo do hall, à esquerda da entrada' },
  'totem': {
    demo: false, kicker: 'Totem de orientação (texto da foto C18)', titulo: 'Onde fica cada coisa',
    texto: 'Reprodução do totem que fica junto à recepção.',
    itens: [['Térreo', 'Salas 1 a 3 · Banheiros · Elevadores / Escada · Café / Restaurante'], ['1º Andar', 'Incubadora · Administração · Copa / Banheiros · Coworking'],
            ['2º Andar', 'Salas 201 a 205 · Copa / Banheiros · Elevadores / Escada'], ['3º andar – Ático', 'Auditórios · Salas de Reuniões 1 a 3 · Copa / Banheiros']]
  },
  'nexo': {
    demo: true, kicker: 'Sala de vidro', titulo: 'Sala Nexo',
    texto: 'Sala de reunião envidraçada no canto do palco. O acesso às salas 1, 2 e 3 fica ao lado, na parede do palco, depois da porta sob a escada (fotos C12, H13, H15).',
    itens: [['Uso', 'a preencher'], ['Capacidade', 'a preencher']],
    fonte: 'Edite em ambientes/hall-inovale/conteudo.js'
  },
  'escada': {
    demo: false, kicker: 'Escada', titulo: 'Acesso ao 1º andar',
    texto: 'A escada principal é navegável: suba pelos dois lances e pelo patamar até o corredor acessível do 1º andar. O guarda-corpo protege as bordas do vazio.',
    itens: []
  },
  'elevador': {
    demo: false, kicker: 'Elevador', titulo: 'Térreo, 1º, 2º e 3º andar',
    texto: 'Chame a cabine, entre e escolha o pavimento. O 2º andar leva à recepção da SANCON e da sala 204 (só a recepção e a circulação são visitáveis). O 3º andar leva ao corredor onde fica o Laboratório de Inteligência Artificial.',
    itens: []
  },
  'keila': {
    demo:false,kicker:'Recepção · conversa',titulo:'Keila',
    texto:'Olá! Seja bem-vindo ao Polo Inovale. Posso ajudar você a encontrar os espaços do térreo e do 1º andar.',
    itens:[['1º andar','Pela escada ao lado do palco ou pelo elevador junto à escada de emergência'],['Cafeteria','Pin · Café e Restaurante, no fundo do hall, à esquerda']]
  },
  'acioc': {
    demo:false,kicker:'1º andar',titulo:'ACIOC Hub',
    texto:'Coworking acima da cafeteria. A frente de vidro com o grafismo verde fica na borda da laje e é vista do térreo; a porta fica no fim do corredor, depois do elevador (fotos E11–E16 e 16.32.03).'
  },
  'incubadora': {
    kicker: '1º andar · ala leste', titulo: 'Incubadora Joaçaba',
    texto: 'Dentro do Centro de Inovação, a Incubadora seleciona startups por editais e as acompanha com capacitações semanais. Estas são as empresas incubadas publicadas pelo Polo:',
    diretorio: 'Empresa incubada', fonte: 'poloinovale.com.br/habitats-de-inovacao/incubadoras-de-empresas'
  },
  'incubadas': {
    kicker: 'Incubadora Joaçaba', titulo: 'Empresas incubadas',
    texto: 'As empresas do programa entram e saem a cada ciclo. Toque numa marca para conhecer a empresa.',
    diretorio: 'Empresa incubada', fonte: 'poloinovale.com.br'
  },
  'parceiros': {
    kicker: 'Polo Inovale', titulo: 'Quem faz o Polo acontecer',
    texto: 'Mantenedores, parceiros e apoiadores do Polo Inovale, como publicados na página “Atores” do site oficial.',
    parceiros: true, fonte: 'poloinovale.com.br/atores'
  },
  'administrativo': {
    demo:false,kicker:'1º andar',titulo:'Administrativo',
    texto:'Em frente à chegada da escada. Na entrada fica a mesa de reuniões; ao fundo, a sala interna envidraçada onde trabalham Dagliê e Danimara (fotos E06–E08 e E19–E30).'
  },
  'daglie': { demo:false,kicker:'Administrativo · conversa',titulo:'Dagliê',texto:'Oi! Aqui é o Administrativo do Polo Inovale. Fique à vontade para conhecer o 1º andar.' },
  'danimara': { demo:false,kicker:'Administrativo · conversa',titulo:'Danimara',texto:'Oi! Este é o meu posto, ao lado da Dagliê. Bom passeio pelo Polo!' },
  'salas-incubacao': { demo:false,kicker:'Incubadora Joaçaba',titulo:'Salas de incubação',texto:'Salas envidraçadas ocupadas pelas empresas do programa de incubação. A Incubadora funciona por ciclos, e as empresas entram e saem ao longo do tempo; por isso, o ambiente não identifica empresas específicas.' },
  'podcast': { demo:true,kicker:'1º andar · estúdio',titulo:'Estúdio de podcast',texto:'Estúdio para gravação de conversas e programas em áudio e vídeo: mesa central com microfones em braço articulado, paredes com tratamento acústico em quadrados pretos e cinza, TV no fundo e luz indireta. Texto genérico; a gravação não está disponível nesta versão.' },
  'servidor': { demo:true,kicker:'Sala de reuniões',titulo:'Equipamento de servidor',texto:'Gabinete do servidor do Polo Inovale, instalado no alto do canto da sala de reuniões. Painel demonstrativo: nenhuma especificação técnica foi informada.' },
};
