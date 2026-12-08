/* Fichas do ático. Os equipamentos do Lab usam os mesmos cards da sala avulsa. */
Orvalho.conteudo['terceiro-andar'] = Object.assign({}, Orvalho.conteudo['lab-ia'], {
  'lab-entrada': { ficha: 'lab', local: '3º andar · laboratório na fachada, em frente à SCL Automação' },
  'elevador': Orvalho.conteudo['hall-inovale']['elevador'],
  'scl': { empresa: 'scl-automacao', local: '3º andar · em frente ao Laboratório de Inteligência Artificial' },
  'salus': { empresa: 'salus-dermatoglifia', local: '3º andar · corredor da fachada' },
  'athostec': { empresa: 'athostec', local: '3º andar · corredor da fachada' },
  'unimed': { ficha: 'unimed', local: '3º andar · junto à escada de emergência' },
  'imovago': { empresa: 'imovago', local: '3º andar · corredor da fachada, à esquerda do Laboratório de IA' },
  'aurum': { empresa: 'aurum-engenharia', local: '3º andar · corredor da fachada, à direita do Laboratório de IA' },
  'sicredi': { ficha: 'sicredi', local: '3º andar · sala de reuniões junto à escada de emergência' },
  'salao': { ficha: 'unoesc', local: '3º andar · sala de treinamento atrás da porta dupla de vidro' }
});
