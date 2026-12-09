/* Roteiro da visita guiada: a única lista de pontos, usada na tela (computador e celular) e no VR (src/visita/).
   Acrescentar, tirar ou reordenar pontos é editar esta lista; o motor não muda.

   Cada ponto:
   - id: identificador estável (testes e depuração);
   - ambiente: o ambiente do Orvalho onde o ponto fica ('hall-inovale', 'segundo-andar', 'terceiro-andar'); só esse é montado;
   - pavimento: rótulo mostrado no card ("Térreo", "1º andar"...);
   - posicao: { x, y, z } em metros, na planta do ambiente; y é a cota do piso (0 no térreo, 4,2 no 1º andar do Hall);
   - rumo: orientação inicial em graus, no padrão do jogo (0° = +z, para o fundo do prédio; 90° = +x, para o palco;
     180° = −z, para a rua; −90° = −x, para o café). Em VR o mundo é girado sob o véu para essa direção ficar à frente da
     pessoa; a cabeça nunca é girada;
   - inclinacao (opcional, só na tela): graus acima (+) ou abaixo (−) do horizonte na chegada. Em VR não se aplica;
   - titulo: nome do ambiente, como o Orvalho já o chama;
   - conteudo: de onde vem a descrição (do conteúdo institucional que já existe, ou um texto geral aprovado):
       { ficha: 'polo' }                         ficha de src/dados/institucional.js
       { ambiente: 'hall-inovale', id: 'telao' } o card de um ponto de interação (O.conteudo), resolvido pelos mesmos cards
       ... , item: 'Rótulo'                      uma linha dos itens desse card no lugar do texto
       ... , comLocal: true                      mostra também o "local" do card (ex.: o endereço)
       { texto: '...' }                          texto próprio (descrições gerais dos pavimentos e o encerramento)
       { empresa: id } / { empresas: [...] }     existem no motor, mas NÃO são usados: a visita não cita empresas
                                                 residentes ou incubadas pelo nome (decisão de 09/12/2026). Logos e cards
                                                 das empresas continuam na exploração livre;
   - pontos fora da área de navegação (a área externa, além da calçada) valem: no VR a cabeça fica livre ali (sem colisão);
   - transicao (opcional): { escurecer, clarear } em segundos; sem ela valem os valores de `transicao` abaixo;
   - fim (opcional): o último ponto mostra o encerramento (repetir, exploração livre, menu inicial). */
(function(O){
  O.visitaGuiada = {
    versao: 1,
    alturaOlhos: 1.6,                          // m acima do piso, na tela; no VR vale a altura real (mínimo de conforto em visita-vr.js)
    campoVisao: 70,                            // graus (vertical) da câmera da visita na tela; a exploração livre segue com 55°
    transicao: { escurecer: 0.45, clarear: 0.5 },
    pontos: [
      { id: 'area-externa', ambiente: 'hall-inovale', pavimento: 'Área externa', titulo: 'Área externa', externo: true,
        posicao: { x: 27.5, y: 0, z: -23.5 }, rumo: 0, inclinacao: 9,
        conteudo: { ficha: 'polo' } },
      { id: 'entrada', ambiente: 'hall-inovale', pavimento: 'Térreo', titulo: 'Entrada principal', externo: true,
        posicao: { x: 14.75, y: 0, z: -2.7 }, rumo: 0, inclinacao: 2,
        conteudo: { ambiente: 'hall-inovale', id: 'recepcao', item: 'Atendimento', comLocal: true } },
      { id: 'hall', ambiente: 'hall-inovale', pavimento: 'Térreo', titulo: 'Hall e recepção',
        posicao: { x: 24.5, y: 0, z: 3.2 }, rumo: -40, inclinacao: 4,
        conteudo: { ambiente: 'hall-inovale', id: 'recepcao', item: 'Comece por aqui' } },
      { id: 'palco', ambiente: 'hall-inovale', pavimento: 'Térreo', titulo: 'Palco e espaços de convivência',
        posicao: { x: 32.0, y: 0, z: 1.74 }, rumo: 70, inclinacao: 5,
        conteudo: { ambiente: 'hall-inovale', id: 'telao' } },
      { id: 'cafe', ambiente: 'hall-inovale', pavimento: 'Térreo', titulo: 'Café e restaurante',
        posicao: { x: 9.27, y: 0, z: 8.18 }, rumo: -40, inclinacao: 0,
        conteudo: { texto: 'O térreo conta com café e restaurante, com refeições e espaço para encontros de quem trabalha no Polo e de quem o visita.' } },
      { id: 'administrativo', ambiente: 'hall-inovale', pavimento: '1º andar', titulo: 'Administrativo',
        posicao: { x: 44.6, y: 4.2, z: 15.3 }, rumo: 72, inclinacao: -3,
        conteudo: { ambiente: 'hall-inovale', id: 'administrativo' } },
      { id: 'escritorio-projetos', ambiente: 'hall-inovale', pavimento: '1º andar', titulo: 'Escritório de Projetos',
        posicao: { x: 44.3, y: 4.2, z: 15.3 }, rumo: -15, inclinacao: -6,
        conteudo: { ambiente: 'hall-inovale', id: 'administrativo', item: 'Escritório de Projetos' } },
      { id: 'incubadora', ambiente: 'hall-inovale', pavimento: '1º andar', titulo: 'Incubadora de Empresas',
        posicao: { x: 47.5, y: 4.2, z: 10.9 }, rumo: 175, inclinacao: -4,
        conteudo: { ficha: 'incubadora' } },
      { id: 'podcast', ambiente: 'hall-inovale', pavimento: '1º andar', titulo: 'Sala Podcast',
        posicao: { x: 39.9, y: 4.2, z: 13.4 }, rumo: 0, inclinacao: -4,
        conteudo: { ficha: 'podcast' } },
      { id: 'recepcao-segundo', ambiente: 'segundo-andar', pavimento: '2º andar', titulo: 'Recepção do 2º andar',
        posicao: { x: 4.4, y: 0, z: 3.9 }, rumo: 165, inclinacao: 0,
        conteudo: { texto: 'A recepção e a circulação do 2º andar dão acesso às salas das empresas residentes, aos banheiros e à copa.' } },
      { id: 'empresas-segundo', ambiente: 'segundo-andar', pavimento: '2º andar', titulo: 'Empresas residentes',
        posicao: { x: 3.0, y: 0, z: 3.6 }, rumo: -140, inclinacao: 0,
        conteudo: { texto: 'Este pavimento abriga empresas que integram o ecossistema do Polo Inovale, promovendo o desenvolvimento de soluções, a colaboração e a inovação regional.' } },
      { id: 'corredor-terceiro', ambiente: 'terceiro-andar', pavimento: '3º andar', titulo: 'Corredor do 3º andar',
        posicao: { x: 12.5, y: 0, z: 7.6 }, rumo: 90, inclinacao: 0,
        conteudo: { texto: 'O 3º andar reúne espaços empresariais e institucionais do ecossistema do Polo Inovale. O corredor conecta esses espaços ao hall de estar e ao elevador do Centro de Inovação.' } },
      { id: 'treinamento', ambiente: 'terceiro-andar', pavimento: '3º andar', titulo: 'Sala de treinamento',
        posicao: { x: 31.6, y: 0, z: 7.0 }, rumo: 120, inclinacao: -2,
        conteudo: { ficha: 'unoesc' } },
      { id: 'lab-ia', ambiente: 'terceiro-andar', pavimento: '3º andar', titulo: 'Laboratório de Inteligência Artificial',
        posicao: { x: 26.89, y: 0, z: 1.16 }, rumo: -40, inclinacao: -6,
        conteudo: { ficha: 'lab' } },
      { id: 'encerramento', ambiente: 'hall-inovale', pavimento: 'Área externa', titulo: 'Encerramento da visita', fim: true, externo: true,
        posicao: { x: -4.0, y: 0, z: -20.0 }, rumo: 42, inclinacao: 8,
        conteudo: { texto: 'Você concluiu sua visita ao Polo Inovale.' },
        transicao: { escurecer: 0.6, clarear: 0.7 } }
    ]
  };
})(window.Orvalho);
