/* Base institucional do Orvalho: a única fonte de nomes, logotipos, categorias, descrições, sites e contatos públicos
   das empresas e dos parceiros do Polo Inovale. Os andares só citam o id ("sancon", "pronnus-tecnologia"...): atualizar
   uma empresa é editar este arquivo e, se for o caso, trocar o logotipo em logos/, sem mexer na geometria.

   Fonte: site oficial do Polo Inovale (páginas "Quem Somos", "Atores", "Incubadoras de Empresas" e a página de cada
   empresa), revisado em 08/12/2026. Links complementares identificam dados de outras fontes.
   Categorias como o site as publica: "Empresas Residentes" e "Incubadas". Parceiros como a página "Atores" os agrupa:
   Mantenedores, Parceiros e Apoio. Campo vazio = o site não informa.
   Logotipos: os mesmos publicados pelo Polo, recortados e reduzidos (logos/). São marcas de terceiros. */
(function(O){
  var SITE = 'https://poloinovale.com.br', CONSULTA = '2026-12-08';
  var FONTE_INCUBACAO = SITE + '/habitats-de-inovacao/incubadoras-de-empresas';
  var FONTE_2IAD = 'https://portalriodopeixe.com.br/municipio/6-arroio-trinta-sc/noticias/detalhes/4014-incubadora-de-agua-doce-marca-presenca-na-5-edicao-da-feira-gera-em-joacaba';
  var FONTE_GRADUACAO = SITE + '/blog/incubadora-joacaba-celebra-graduacao-de-startups-e-da-boas-vindas-a-novas-empresas';
  var FONTE_NASCER = 'https://fapesc.sc.gov.br/wp-content/uploads/2025/07/Resultado-final-CP-no33_2025.pdf#page=10';
  var conclusaoIncubacao = {
    vinculo: 'Listado entre as residentes do Centro de Inovação. Concluiu a incubação em Joaçaba em 2024.',
    fonteComplementar: FONTE_GRADUACAO
  };
  function emp(id, nome, categoria, segmento, descricao, site, contatos, o){
    return Object.assign({ id: id, nome: nome, categoria: categoria, segmento: segmento, descricao: descricao, site: site || '',
      contatos: contatos || [], logo: 'logos/empresas/' + id + '.webp', fonte: SITE + '/empresa/' + id, consulta: CONSULTA,
      vinculo: categoria === I ? 'Listado na seção Incubadora do Centro de Inovação do Polo Inovale.' :
        'Listado entre as empresas residentes do Centro de Inovação do Polo Inovale.' }, o || {});
  }
  var R = 'Empresa residente', I = 'Empresa incubada';

  var empresas = [
    /* ---------- Empresas Residentes ---------- */
    emp('sancon', 'Sancon', R, 'Sistemas de gestão',
      'Canal da Senior Sistemas em Joaçaba. Oferece sistemas de gestão empresarial, gestão de pessoas e logística.',
      'https://sancon.com.br/', ['(49) 3551-6200']),
    emp('pronnus-tecnologia', 'Pronnus Tecnologia', R, 'Tecnologia da informação',
      'Oferece soluções em nuvem e segurança da informação para empresas, incluindo migração de infraestrutura e suporte especializado.',
      'https://pronnus.com.br/'),
    emp('finsafe', 'FinSafe', R, 'BPO financeiro',
      'Presta serviços de operação e consultoria financeira, como controle de contas a pagar e a receber, conciliação bancária e acompanhamento do fluxo de caixa.',
      'https://finsafebpo.com.br', ['(49) 99945-0831', 'contato@finsafebpo.com.br']),
    emp('farenzena', 'Farenzena', R, 'Implementos agrícolas e soluções industriais',
      'Grupo com a Farenzena Implementos Agrícolas, de Treze Tílias (SC), e a Farenzena Soluções Industriais, de Salto Veloso (SC), que desenvolve equipamentos e projetos personalizados para os setores alimentício e industrial.',
      'https://farenzena.com.br'),
    emp('pin-cafe-e-restaurante', 'Pin · Café e Restaurante', R, 'Alimentação',
      'Cafés especiais, refeições e eventos no Centro de Inovação de Joaçaba. Atendimento de segunda a sexta, das 8h às 19h.',
      '', ['(49) 99161-9404']),
    emp('salus-dermatoglifia', 'Salus · Dermatoglifia', R, 'Dermatoglifia',
      'Criada em 2009, inovou o método dermatoglífico com o Leitor Dermatoglífico, equipamento com hardware e software próprios que captura e analisa as impressões digitais.',
      'https://www.metodosalus.com.br/', ['(49) 3521-0692', 'atendimento@salusdermatoglifia.com.br']),
    emp('scl-automacao', 'SCL Automação', R, 'Automação industrial',
      'Interfaces de alta performance visual, Internet Industrial das Coisas, sistemas de supervisão, programação de CLPs e redes industriais para a produtividade da indústria.',
      'https://www.scla.com.br', ['(49) 3521-0692', 'contato@sclautomacao.com.br']),
    emp('13-viagens-turismo-cientifico', '13 Viagens · Turismo Científico', R, 'Turismo científico',
      'Viagens técnicas e visitas a parques fabris e universidades para grandes grupos. Atua no mercado desde 2020, quando o Centro de Inovação Inovale começou a funcionar.',
      'https://www.13viagens.com.br', ['contato@13viagens.com.br'], conclusaoIncubacao),
    emp('athostec', 'Athostec', R, 'Tecnologia da comunicação',
      'Plataforma multicanal que reúne WhatsApp, Messenger, Telegram, chatbot e webchat numa única tela de atendimento; a Athostec Telecom é operadora de telefonia IP.',
      'https://athostec.com.br/', [], conclusaoIncubacao),
    emp('imovago', 'Imovago', R, 'Tecnologia imobiliária',
      'Portal de busca e divulgação de imóveis. Integra anúncios de imobiliárias e corretores a sistemas de CRM, e o interessado negocia diretamente com o anunciante.',
      'https://imovago.com.br/sobre', ['contato@imovago.com.br'], conclusaoIncubacao),
    emp('myvos', 'MyVOS', R, 'Saúde digital',
      'Healthtech com um prontuário médico universal em linha do tempo: histórico, exames, vacinas e medicamentos, que médicos e profissionais de saúde também podem atualizar.',
      'https://www.myvos.com.br/index.html', ['(49) 9 8820-0202', 'atendimento@myvos.med.br'], conclusaoIncubacao),
    emp('nexo-healthcare', 'Nexo HealthCare', R, 'Saúde e dados',
      'Soluções de apoio à decisão em saúde a partir de biomarcadores digitais e análises preditivas, com ferramentas para terapia intensiva e acompanhamento oncológico.',
      'https://nexohealthcare.org'),

    /* ---------- Incubadas ---------- */
    emp('julia-vidal', 'Julia Vidal', I, 'Apoio contábil',
      'Apoio contábil operacional para escritórios de contabilidade: lançamentos, conciliações, fechamentos e obrigações acessórias, sem ampliar a equipe interna.',
      '', ['(49) 99949-2366', 'contato@juliavidal.cnt.br']),
    emp('peccin', 'Peccin', I, 'Indústria de alimentos',
      'Indústria de guloseimas fundada em Erechim (RS), em 1956.',
      'https://www.peccin.com.br/empresa/', [], { fonteComplementar: 'https://www.peccin.com.br/empresa/' }),
    emp('diben', 'DiBem', I, 'Saúde mental no trabalho',
      'Plataforma de diagnóstico, acompanhamento e promoção de um ambiente de trabalho saudável, alinhada à NR-1, com diagnóstico psicossocial e indicadores para a gestão.',
      'https://dibem.com.br/', ['(49) 9 9193-6872']),
    emp('prontai', 'ProntAI', I, 'Inteligência artificial em saúde',
      'Inteligência artificial que escuta, transcreve e organiza a consulta médica e gera documentos clínicos como anamneses, receitas, pedidos de exames e atestados.',
      '', ['(49) 9194-9451'], { fonteComplementar: FONTE_NASCER }),
    emp('adaptare-software', 'Adaptare Software', I, 'Tecnologia para o agro',
      'Criadora do Farol do Agro, programa que ensina profissionais do campo a automatizar processos com inteligência artificial e ferramentas no-code, mesmo sem programar.',
      '', [], { fonteComplementar: FONTE_NASCER }),
    emp('pioneiro-ecometais', 'Pioneiro Ecometais', I, 'Sustentabilidade',
      'Busca uma solução para a escória ferrosa da reciclagem de baterias chumbo-ácido, que pode substituir parte do agregado miúdo em artefatos de concreto.',
      'https://www.bateriaspioneiro.com.br', ['(49) 99969-1047'], { incubadora: '2iad', vinculo: 'A Prefeitura de Água Doce identificou o projeto como incubado na 2iAD em 2025.', fonteComplementar: FONTE_2IAD }),
    emp('brm-grupo', 'BRM Grupo', I, 'Tecnologia contábil rural',
      'Plataforma para contadores que atendem produtores rurais: automatiza o preenchimento do livro caixa do imposto de renda.',
      'https://ruraliz3.com', ['(49) 9969-7228'], { incubadora: '2iad', vinculo: 'A Prefeitura de Água Doce identificou o projeto Ruralize como incubado na 2iAD em 2025.', fonteComplementar: FONTE_2IAD }),
    emp('prestto', 'Prestto', I, 'Mercado inteligente',
      'Catalogada como startup no Mapa da Inovação do Polo. A ficha pública a apresenta como Prestto Mercado Inteligente, sem detalhar o produto.',
      '', ['+55 49 9915-4936'], { fonteComplementar: SITE + '/mapa-da-inovacao' }),
    emp('catavento', 'CataVento', I, 'Soluções de gestão',
      'Desenvolve ferramentas de gestão para organizar processos internos e apoiar o trabalho de equipes e gestores.',
      '', ['+55 49 9 9172-1153', 'contato@catavento.tec.br']),
    emp('juridioque', 'JURIDIOQUE?', I, 'Conteúdo jurídico e contábil',
      'Plataforma de conteúdo jurídico e contábil em linguagem simplificada para MEIs, MEs e EPPs, da abertura ao encerramento da empresa.',
      ''),
    emp('mocaplus', 'MocaPlus', I, 'Assessoria para MEIs',
      'Assessoria que combina gestão financeira, contábil e marketing digital para MEIs e pequenas empresas, com atendimento humanizado.',
      ''),
    emp('busqme', 'BusQme', I, 'Aplicativo de serviços',
      'Aplicativo que facilita a busca e a contratação de prestadores de serviço, de eletricistas a professores particulares e fotógrafos.',
      'https://app.busqme.com.br/'),
    emp('hous-expert', 'Hous Expert', I, 'Tecnologia imobiliária',
      'Plataforma imobiliária com precificação de imóveis por inteligência artificial e parcerias entre corretores com segurança jurídica.',
      ''),
    emp('dom-99-marketing-de-coerencia', 'DOM/99 · Marketing de Coerência', I, 'Estratégia de marca',
      'Consultoria estratégica em marketing e gestão de marca, criadora do Marketing de Coerência: propósito, identidade e comunicação antes de qualquer campanha.',
      'https://www.dom99.com.br', ['tati@dom99.com.br']),
    emp('quatroin', 'Quatroin', I, 'Software, inteligência artificial e sistemas embarcados',
      'Desenvolve software sob medida, sistemas embarcados e aplicações de visão computacional. Um de seus produtos, o Q-Lúmen, permite monitorar luminárias públicas e programar o acendimento à distância.',
      'https://www.quatroin.com.br', ['contato@quatroin.com.br'],
      { vinculo: 'O Polo anunciou o ingresso da Quatroin na Incubadora Joaçaba em junho de 2024 e mantém a empresa no catálogo de incubadas.', fonteComplementar: FONTE_GRADUACAO })
  ];

  /* página "Atores" do site: mantenedores, parceiros e apoio (sem a palavra "patrocinadores": não é o termo do Polo) */
  function ator(id, nome, grupo){ return { id: id, nome: nome, grupo: grupo, logo: 'logos/parceiros/' + id + '.webp', fonte: SITE + '/ator/' + id, consulta: CONSULTA }; }
  var parceiros = [
    ator('acioc', 'ACIOC', 'Mantenedores'), ator('ammoc', 'AMMOC', 'Mantenedores'), ator('joacaba', 'Prefeitura de Joaçaba', 'Mantenedores'),
    ator('luzerna', 'Município de Luzerna', 'Mantenedores'), ator('sindimec', 'Sindimec', 'Mantenedores'), ator('unoesc', 'Unoesc', 'Mantenedores'),
    ator('nsc-tv', 'NSC TV', 'Parceiros'), ator('valle-innovation', 'Valle Innovation', 'Parceiros'), ator('prefeitura-de-agua-doce', 'Prefeitura de Água Doce', 'Parceiros'),
    ator('cdl-joacaba', 'CDL Joaçaba', 'Parceiros'), ator('epagri', 'Epagri', 'Parceiros'), ator('fiesc', 'FIESC', 'Parceiros'),
    ator('ifc', 'IFC · Campus Luzerna', 'Parceiros'), ator('sebrae', 'Sebrae', 'Parceiros'), ator('senac', 'Senac', 'Parceiros'), ator('sesc', 'Sesc', 'Parceiros'),
    ator('fapesc', 'FAPESC', 'Apoio'), ator('governo-santa-catarina', 'Governo de Santa Catarina', 'Apoio'), ator('rede-catarinense', 'Rede Catarinense de Centros de Inovação', 'Apoio')
  ];

  var porId = {}; empresas.forEach(function(e){ porId[e.id] = e; });
  var polo = {
    nome: 'Centro de Inovação Vale do Rio do Peixe', categoria: 'Polo Inovale', marca: 'Polo Inovale',
    segmento: 'Inovação e empreendedorismo', logo: 'logos/polo-inovale.webp', site: SITE, fonte: SITE + '/quem-somos',
    descricao: 'Inaugurado em dezembro de 2020, o Centro reúne empresas, startups, coworking e espaços para encontros. A Fundação CETEPI é a entidade gestora.',
    endereco: 'Rua Antônio Adolpho Maresch, 68 · Flor da Serra · Joaçaba (SC)', contatos: ['contato@poloinovale.com.br', '(49) 3521-0692']
  };
  var incubadoraJoacaba = {
    nome: 'Incubadora Joaçaba', categoria: 'Polo Inovale · 1º andar', segmento: 'Incubação de startups',
    marca: polo.marca, logo: polo.logo, descricao: 'A Incubadora Joaçaba seleciona startups por edital e oferece acompanhamento especializado e capacitações semanais. Os empreendedores têm acesso a espaços de trabalho compartilhado e salas de reunião.',
    site: SITE + '/editais', rotuloSite: 'Consultar editais', fonte: FONTE_INCUBACAO
  };
  var locacao = SITE + '/servico/locacao-de-espacos';
  var lab = {
    nome: 'Laboratório de Inteligência Artificial', categoria: 'Polo Inovale · LabIA', marca: polo.marca, logo: polo.logo,
    segmento: 'Inteligência artificial aplicada', descricao: 'O LabIA é um espaço de pesquisa e desenvolvimento em inteligência artificial do Polo Inovale, em parceria com o Instituto Federal Catarinense, Campus Luzerna. O Polo publica editais para a atuação de bolsistas no laboratório.',
    site: SITE + '/editais', rotuloSite: 'Consultar editais', fonte: SITE + '/edital/edital-de-selecao-de-bolsista-no-03-2026'
  };
  var fichas = {
    polo: polo, incubadora: incubadoraJoacaba, lab: lab,
    eventos: { nome: 'Hall de eventos', categoria: 'Centro de Inovação', logo: polo.logo, marca: polo.marca,
      segmento: 'Palco e plateia', descricao: 'O palco e a plateia do térreo recebem apresentações e eventos do Polo. O espaço conta com telão de LED e sistema de som.',
      itens: [['Capacidade divulgada', '100 pessoas']], site: locacao, rotuloSite: 'Consultar locação do hall', fonte: locacao },
    podcast: { nome: 'Sala Podcast', categoria: 'Polo Inovale · 1º andar', logo: polo.logo, marca: polo.marca,
      segmento: 'Estúdio de gravação', descricao: 'Estúdio para gravação de podcasts com quatro microfones, mesa de áudio e câmera.',
      itens: [['Capacidade divulgada', '4 pessoas'], ['Gravação', 'A equipe de gravação é de responsabilidade de quem reserva o espaço.']],
      site: locacao, fonte: locacao, rotuloSite: 'Consultar locação' },
    acioc: { nome: 'ACIOC Hub', categoria: 'Coworking · 1º andar', logo: 'logos/parceiros/acioc.webp', marca: 'ACIOC',
      segmento: 'Coworking', descricao: 'Espaço de trabalho compartilhado da Associação Comercial e Industrial do Oeste Catarinense. As estações podem ser locadas por dia, semana, mês ou período.',
      vinculo: 'A ACIOC é mantenedora do Polo Inovale.', site: locacao, rotuloSite: 'Consultar locação do coworking', fonte: locacao,
      fonteComplementar: 'https://acioc.com.br/noticia/1067/acioc-dispoe-de-espaco-de-coworking-para-locacao-no-centro-inovale' },
    unoesc: { nome: 'Sala de Treinamento Unoesc', categoria: 'Centro de Inovação · 3º andar', logo: 'logos/parceiros/unoesc.webp', marca: 'Unoesc',
      descricao: 'Sala para capacitações e treinamentos, equipada com mesas, TV e quadro de vidro.',
      vinculo: 'A Unoesc é mantenedora do Polo Inovale.', itens: [['Capacidade divulgada', '55 pessoas']],
      site: locacao, rotuloSite: 'Consultar locação da sala', fonte: locacao, fonteComplementar: SITE + '/ator/unoesc' },
    unimed: { nome: 'Sala de Reunião Unimed', categoria: 'Centro de Inovação · 3º andar', logo: 'logos/empresas/unimed-meio-oeste.webp', marca: 'Unimed Meio Oeste SC',
      descricao: 'Sala de reunião com mesa retangular fixa, projetor e Wi-Fi.',
      itens: [['Capacidade divulgada', '14 pessoas']], site: locacao, rotuloSite: 'Consultar locação da sala', fonte: locacao },
    sicredi: { nome: 'Sala de Reunião Sicredi', categoria: 'Centro de Inovação · 3º andar', logo: 'logos/empresas/sicredi.webp', marca: 'Sicredi',
      descricao: 'Sala de reunião equipada com mesa, projetor e internet.',
      itens: [['Capacidade divulgada', '8 pessoas']], site: locacao, rotuloSite: 'Consultar locação da sala', fonte: locacao },
    benben: { nome: 'Benben', categoria: 'Polo Inovale · LabIA', logo: polo.logo, marca: polo.marca, segmento: 'Robótica e demonstração tecnológica',
      descricao: 'O Polo apresentou o robô Benben na Data World Xperience 2026, em Florianópolis. No Orvalho, ele acompanha a exploração do Centro.',
      fonte: SITE + '/blog/polo-inovale-participou-da-data-world-xperience-2026-em-florianopolis' },
    orvalho: { nome: 'Orvalho', categoria: 'Experiência digital', logo: polo.logo, marca: polo.marca, segmento: 'Visualização 3D interativa',
      descricao: 'Nesta visita 3D, você explora os quatro pavimentos do Centro de Inovação com o Benben. Os pontos de interação ajudam a localizar os espaços e conhecer as instituições e empresas do Polo.',
      fonte: 'https://github.com/millerinds/Orvalho' }
  };
  O.institucional = {
    consulta: CONSULTA,
    polo: polo, fichas: fichas,
    incubadoras: [
      { nome: 'Incubadora Joaçaba', descricao: 'Dentro do Centro de Inovação: seleciona startups por editais e as acompanha com capacitações semanais.', fonte: SITE + '/habitats-de-inovacao/incubadoras-de-empresas', consulta: CONSULTA },
      { nome: 'Incubadora 2iAD · Água Doce', descricao: 'Em parceria com a Prefeitura de Água Doce.', fonte: SITE + '/habitats-de-inovacao/incubadoras-de-empresas', consulta: CONSULTA }
    ],
    empresas: empresas,
    parceiros: parceiros,
    empresa: function(id){ return porId[id] || null; },
    diretorio: function(id){
      return empresas.filter(function(e){ return id === 'incubadora-joacaba' ? e.categoria === I && !e.incubadora : e.categoria === id; });
    },
    porCategoria: function(cat){ return empresas.filter(function(e){ return e.categoria === cat; }); },
    RESIDENTE: R, INCUBADA: I
  };
})(window.Orvalho);
