/* Base institucional do Orvalho: a única fonte de nomes, logotipos, categorias, descrições, sites e contatos públicos
   das empresas e dos parceiros do Polo Inovale. Os andares só citam o id ("sancon", "pronnus-tecnologia"...): atualizar
   uma empresa é editar este arquivo e, se for o caso, trocar o logotipo em logos/, sem mexer na geometria.

   Fonte: site oficial do Polo Inovale (páginas "Quem Somos", "Atores", "Incubadoras de Empresas" e a página de cada
   empresa), consultado em 07/12/2026. As descrições são resumos fiéis do texto publicado; nada foi acrescentado.
   Categorias como o site as publica: "Empresas Residentes" e "Incubadas". Parceiros como a página "Atores" os agrupa:
   Mantenedores, Parceiros e Apoio. Campo vazio = o site não informa.
   Logotipos: os mesmos publicados pelo Polo, recortados e reduzidos (logos/). São marcas de terceiros. */
(function(O){
  var SITE = 'https://poloinovale.com.br', CONSULTA = '2026-12-07';
  function emp(id, nome, categoria, segmento, descricao, site, contatos, o){
    return Object.assign({ id: id, nome: nome, categoria: categoria, segmento: segmento, descricao: descricao, site: site || '',
      contatos: contatos || [], logo: 'logos/empresas/' + id + '.webp', fonte: SITE + '/empresa/' + id, consulta: CONSULTA }, o || {});
  }
  var R = 'Empresa residente', I = 'Empresa incubada';

  var empresas = [
    /* ---------- Empresas Residentes ---------- */
    emp('sancon', 'Sancon', R, 'Sistemas de gestão',
      'Canal da Senior Sistemas, uma das maiores desenvolvedoras de sistemas de gestão do Brasil. Oferece produtos e serviços que otimizam processos, estimulam a produtividade e simplificam a gestão.',
      'https://www.sancon.com.br', ['(49) 3551-6200']),
    emp('pronnus-tecnologia', 'Pronnus Tecnologia', R, 'Tecnologia da informação',
      'Base tecnológica para a transformação digital dos negócios, com segurança, agilidade e suporte: ajuda empresas a evoluírem para uma TI mais estratégica por meio de soluções inteligentes.',
      'https://www.pronnus.com.br'),
    emp('finsafe', 'FinSafe', R, 'BPO financeiro',
      'Pioneira no modelo de BPO Financeiro Consultivo: combina operação, análise, planejamento e tecnologia num serviço 360° para empresas e produtores rurais.',
      'https://finsafebpo.com.br', ['(49) 99945-0831', 'contato@finsafebpo.com.br']),
    emp('farenzena', 'Farenzena', R, 'Implementos agrícolas e soluções industriais',
      'Grupo com a Farenzena Implementos Agrícolas, de Treze Tílias (SC), e a Farenzena Soluções Industriais, de Salto Veloso (SC), que desenvolve equipamentos e projetos personalizados para os setores alimentício e industrial.',
      'https://farenzena.com.br'),
    emp('pin-cafe-e-restaurante', 'Pin · Café e Restaurante', R, 'Alimentação',
      'Cafés especiais, refeições e eventos no Centro de Inovação de Joaçaba. Atendimento de segunda a sexta, das 8h às 19h.',
      '', ['(49) 99161-9404']),
    emp('salus-dermatoglifia', 'Salus · Dermatoglifia', R, 'Dermatoglifia',
      'Criada em 2009, inovou o método dermatoglífico com o Leitor Dermatoglífico, equipamento com hardware e software próprios que captura e analisa as impressões digitais.',
      'https://www.salusdermatoglifia.com.br', ['(49) 3521-0692', 'atendimento@salusdermatoglifia.com.br']),
    emp('scl-automacao', 'SCL Automação', R, 'Automação industrial',
      'Interfaces de alta performance visual, Internet Industrial das Coisas, sistemas de supervisão, programação de CLPs e redes industriais para a produtividade da indústria.',
      'https://www.scla.com.br', ['(49) 3521-0692', 'contato@sclautomacao.com.br']),
    emp('13-viagens-turismo-cientifico', '13 Viagens · Turismo Científico', R, 'Turismo científico',
      'Viagens técnicas e visitas a parques fabris e universidades para grandes grupos. Atua no mercado desde 2020, quando o Centro de Inovação Inovale começou a funcionar.',
      'https://www.13viagens.com.br', ['contato@13viagens.com.br']),
    emp('athostec', 'Athostec', R, 'Tecnologia da comunicação',
      'Plataforma multicanal que reúne WhatsApp, Messenger, Telegram, chatbot e webchat numa única tela de atendimento; a Athostec Telecom é operadora de telefonia IP.',
      'http://www.athostec.com.br'),
    emp('imovago', 'Imovago', R, 'Tecnologia imobiliária',
      'Ferramentas para a gestão completa de imobiliárias (CRM, financeiro, imóveis e contratos) e um marketplace de imóveis de todo o Brasil.',
      'https://imovago.com.br'),
    emp('myvos', 'MyVOS', R, 'Saúde digital',
      'Healthtech com um prontuário médico universal em linha do tempo: histórico, exames, vacinas e medicamentos, que médicos e profissionais de saúde também podem atualizar.',
      'https://www.myvos.inf.br', ['(49) 9 8820-0202', 'atendimento@myvos.med.br']),
    emp('nexo-healthcare', 'Nexo HealthCare', R, 'Saúde e dados',
      'Soluções de apoio à decisão em saúde a partir de biomarcadores digitais e análises preditivas, com ferramentas para terapia intensiva e acompanhamento oncológico.',
      'https://nexohealthcare.org'),

    /* ---------- Incubadas ---------- */
    emp('julia-vidal', 'Julia Vidal', I, 'Apoio contábil',
      'Apoio contábil operacional para escritórios de contabilidade: lançamentos, conciliações, fechamentos e obrigações acessórias, sem ampliar a equipe interna.',
      'https://www.juliavidal.cnt.br', ['(49) 99949-2366', 'contato@juliavidal.cnt.br']),
    emp('peccin', 'Peccin', I, '', '', ''),
    emp('diben', 'DiBem', I, 'Saúde mental no trabalho',
      'Plataforma de diagnóstico, acompanhamento e promoção de um ambiente de trabalho saudável, alinhada à NR-1, com diagnóstico psicossocial e indicadores para a gestão.',
      '', ['(49) 9 9193-6872']),
    emp('prontai', 'ProntAI', I, 'Inteligência artificial em saúde',
      'Inteligência artificial que escuta, transcreve e organiza a consulta médica e gera documentos clínicos como anamneses, receitas, pedidos de exames e atestados.',
      '', ['(49) 9194-9451']),
    emp('adaptare-software', 'Adaptare Software', I, 'Tecnologia para o agro',
      'Criadora do Farol do Agro, programa que ensina profissionais do campo a automatizar processos com inteligência artificial e ferramentas no-code, mesmo sem programar.',
      'https://faroldoagro.com.br'),
    emp('pioneiro-ecometais', 'Pioneiro Ecometais', I, 'Sustentabilidade',
      'Busca uma solução para a escória ferrosa da reciclagem de baterias chumbo-ácido, que pode substituir parte do agregado miúdo em artefatos de concreto.',
      'https://www.bateriaspioneiro.com.br', ['(49) 99969-1047']),
    emp('brm-grupo', 'BRM Grupo', I, 'Tecnologia contábil rural',
      'Plataforma para contadores que atendem produtores rurais: automatiza o preenchimento do livro caixa do imposto de renda.',
      'https://ruraliz3.com', ['(49) 9969-7228']),
    emp('prestto', 'Prestto', I, 'Mercado inteligente', 'Mercado inteligente.', '', ['+55 49 9915-4936']),
    emp('catavento', 'CataVento', I, 'Soluções de gestão',
      'Startup que desenvolve soluções de gestão para empresas de diversos setores, para otimizar processos e melhorar a experiência de colaboradores e gestores.',
      'https://catavento.tec.br', ['+55 49 9 9172-1153', 'contato@catavento.tec.br']),
    emp('juridioque', 'JURIDIOQUE?', I, 'Conteúdo jurídico e contábil',
      'Plataforma de conteúdo jurídico e contábil em linguagem simplificada para MEIs, MEs e EPPs, da abertura ao encerramento da empresa.',
      ''),
    emp('mocaplus', 'MocaPlus', I, 'Assessoria para MEIs',
      'Assessoria que combina gestão financeira, contábil e marketing digital para MEIs e pequenas empresas, com atendimento humanizado.',
      ''),
    emp('busqme', 'BusQme', I, 'Aplicativo de serviços',
      'Aplicativo que facilita a busca e a contratação de prestadores de serviço, de eletricistas a professores particulares e fotógrafos.',
      ''),
    emp('hous-expert', 'Hous Expert', I, 'Tecnologia imobiliária',
      'Plataforma imobiliária com precificação de imóveis por inteligência artificial e parcerias entre corretores com segurança jurídica.',
      ''),
    emp('dom-99-marketing-de-coerencia', 'DOM/99 · Marketing de Coerência', I, 'Estratégia de marca',
      'Consultoria estratégica em marketing e gestão de marca, criadora do Marketing de Coerência: propósito, identidade e comunicação antes de qualquer campanha.',
      'https://www.dom99.com.br', ['tati@dom99.com.br']),
    emp('quatroin', 'Quatroin', I, 'Soluções em tecnologia',
      'Soluções tecnológicas personalizadas para os mais diversos setores, com foco em eficiência e qualidade.',
      'https://www.quatroin.com.br')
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
  O.institucional = {
    consulta: CONSULTA,
    polo: { nome: 'Polo Inovale', centro: 'Centro de Inovação Vale do Rio do Peixe', site: SITE, fonte: SITE + '/quem-somos', consulta: CONSULTA,
      endereco: 'Rua Antônio Adolpho Maresch, 68 · Flor da Serra · Joaçaba (SC)', contatos: ['contato@poloinovale.com.br', '(49) 3521-0692'] },
    incubadoras: [
      { nome: 'Incubadora Joaçaba', descricao: 'Dentro do Centro de Inovação: seleciona startups por editais e as acompanha com capacitações semanais.', fonte: SITE + '/habitats-de-inovacao/incubadoras-de-empresas', consulta: CONSULTA },
      { nome: 'Incubadora 2iAD · Água Doce', descricao: 'Em parceria com a Prefeitura de Água Doce.', fonte: SITE + '/habitats-de-inovacao/incubadoras-de-empresas', consulta: CONSULTA }
    ],
    empresas: empresas,
    parceiros: parceiros,
    empresa: function(id){ return porId[id] || null; },
    porCategoria: function(cat){ return empresas.filter(function(e){ return e.categoria === cat; }); },
    RESIDENTE: R, INCUBADA: I
  };
})(window.Orvalho);
