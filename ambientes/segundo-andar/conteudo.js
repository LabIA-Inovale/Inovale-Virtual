/* Conteúdo dos painéis do 2º andar. As duas empresas (Sancon e Pronnus Tecnologia) vêm da base institucional
   (src/dados/institucional.js, fonte: site oficial do Polo Inovale); aqui só fica onde cada uma está no andar.
   Nada do interior das salas é descrito: a visita é só a recepção e a circulação. */
Orvalho.conteudo['segundo-andar'] = {
  'elevador': {
    demo: false, kicker: 'Elevador', titulo: 'Térreo, 1º, 2º e 3º andar',
    texto: 'Chame a cabine, entre e escolha o pavimento. O térreo e o 1º andar levam ao Hall do Polo Inovale; o 3º andar, ao corredor do Laboratório de Inteligência Artificial.',
    itens: [['Neste andar', 'recepção da Sancon, sala 204 (Pronnus Tecnologia), banheiros e copa'], ['Visita', 'só a recepção e a circulação']]
  },
  'sancon': { empresa: 'sancon', local: '2º andar · recepção diante do elevador' },
  'pronnus': { empresa: 'pronnus-tecnologia', local: '2º andar · sala 204' },
  'banheiros': {
    demo: false, kicker: 'Serviços', titulo: 'Banheiros e copa',
    texto: 'No nicho do corredor, ao lado do hidrante: Masculino, Feminino e PCD. A placa-bandeira também indica a copa.',
    itens: [['Onde', 'corredor à direita de quem sai do elevador']]
  }
};
