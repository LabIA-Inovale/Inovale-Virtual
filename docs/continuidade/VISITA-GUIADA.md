# Visita guiada

Etapa de 08/12/2026, branch `feat/visita-guiada`, por sugestão do Kalil. É um modo complementar: a exploração livre continua
igual. O visitante é levado por um roteiro de pontos do Polo Inovale e só observa. Não precisa andar, usar os analógicos nem o
elevador. É pensado para pessoas idosas, visitantes institucionais e quem usa um headset pela primeira vez.

## Arquivos

| Arquivo | Papel |
|---|---|
| `src/dados/visita-guiada.js` | **O roteiro**: a única lista de pontos, a mesma para computador, celular e VR |
| `src/visita/visita.js` | Estado e ações (avançar, voltar, encerrar, repetir, exploração livre, menu); transição na tela; card DOM; teclado |
| `src/visita/visita-vr.js` | O guia em VR: card no mundo, gatilho/A/X, laser só no card, vinheta + fade, altura de conforto |
| `testes/visita.js` | `npm run teste:visita` (computador, celular emulado e VR emulado) |

Ganchos pequenos em arquivos existentes:

- `src/mundo/jogo.js`: `O.jogo.visita = { ligar(h), desligar(), ativa(), levar(id, ponto), explorar() }`. `O.jogo.entrar` aceita
  `ambiente`, `ponto` e `visita`. Com a visita ligada não há andar, pulo, interação nem bolhas, e **`salvar()` não grava**.
  Fora do VR, a câmera é a da visita (1ª pessoa, 70°). Ao desligar, voltam a câmera de 55° e o Benben.
- `src/app.js`: `entrar(continuar, o)` repassa `ambiente`, `ponto` e `visita`.
- `src/xr/sessao.js`: cria o guia (`O.visita.criarVR`) em toda sessão. Com a visita ativa, o guia substitui `loc.passo`,
  `raioXR.passo` e `elevadorVR.passo`. A cabeça e as mãos seguem iguais. `entrar(o)` aceita `o.montar`, para a visita montar o
  jogo já no 1º ponto. Ao fim da sessão, chama `O.visita.aoSairVR()`.
- `src/xr/raio.js`: `ocultar()` apaga os lasers e o rótulo enquanto o guia está ativo.
- `index.html`: botões "Exploração livre" (o antigo "Entrar no Orvalho", mesmo id), "Visita guiada" e "Visita guiada em VR".
  Também o card `#visita` e a cortina `#visita-cortina`. `sw.js` ganhou os três arquivos novos.
- `css/orvalho.css` e `css/mobile.css`: card, cortina e o menu no celular deitado.

## Roteiro atual (15 pontos)

| # | Ponto | Ambiente | Conteúdo |
|---|---|---|---|
| 1 | Área externa (fachada completa) | `hall-inovale` | ficha `polo` |
| 2 | Entrada principal | `hall-inovale` | card `recepcao`, item "Atendimento" + endereço |
| 3 | Hall e recepção | `hall-inovale` | card `recepcao`, item "Comece por aqui" |
| 4 | Palco e espaços de convivência | `hall-inovale` | card `telao` (ficha `eventos`) |
| 5 | Café e restaurante | `hall-inovale` | texto geral |
| 6 | Administrativo | `hall-inovale` (1º andar) | card `administrativo` |
| 7 | Escritório de Projetos | `hall-inovale` (1º andar) | card `administrativo`, item "Escritório de Projetos" |
| 8 | Incubadora de Empresas | `hall-inovale` (1º andar) | ficha `incubadora` |
| 9 | Sala Podcast | `hall-inovale` (1º andar) | ficha `podcast` |
| 10 | Recepção do 2º andar | `segundo-andar` | texto geral (recepção e circulação) |
| 11 | Empresas residentes | `segundo-andar` | texto institucional geral (aprovado) |
| 12 | Corredor do 3º andar | `terceiro-andar` | texto geral (espaços empresariais e institucionais) |
| 13 | Sala de treinamento | `terceiro-andar` | ficha `unoesc` (só a descrição da sala) |
| 14 | Laboratório de Inteligência Artificial | `terceiro-andar` | ficha `lab` |
| 15 | Encerramento (área externa, em diagonal) | `hall-inovale` | "Você concluiu sua visita ao Polo Inovale." |

**A visita não cita empresas residentes ou incubadas pelo nome** (decisão de 09/12/2026): nenhuma empresa é destacada ou
favorecida, e a apresentação valoriza os ambientes, a infraestrutura, os serviços e o ecossistema. Os pontos 5, 10, 11 e 12
usam textos gerais (`conteudo: { texto }`), e o 13 se chama só "Sala de treinamento". Logos, cards e informações das empresas
continuam iguais na exploração livre. Citações institucionais seguem: a Fundação CETEPI (gestora), a Incubadora Joaçaba
(programa do Polo) e a parceria do LabIA com o IFC. A sequência segue a sugestão do pedido.
Escritório de Projetos e Administrativo são vistos do mesmo ponto, perto da entrada do setor, em direções diferentes (as
estações do Escritório ficam na entrada do Administrativo).

Cada posição foi conferida por captura de tela e pela colisão: o colisor do corpo não é empurrado em nenhum ponto. Nenhum ponto
fica em `fechadas`, dentro de móveis ou atrás de paredes. No 2º andar, os pontos ficam na recepção e no corredor (privacidade
preservada). Os pontos da área externa ficam além da calçada, onde não há piso de navegação. Lá o VR deixa a cabeça livre
(`rig.fixar`), para a colisão não "segurar" a vista.

### Como mudar o roteiro

Edite `src/dados/visita-guiada.js`: acrescente, tire ou reordene objetos em `pontos`. O motor não muda. Campos: `id`, `ambiente`,
`pavimento`, `posicao {x,y,z}` (coordenadas do ambiente; `y` é a cota do piso: 4,2 no 1º andar do Hall), `rumo` em graus (0° = +z,
90° = +x), `inclinacao` (só na tela), `titulo`, `conteudo` (referência ao conteúdo institucional: ficha, empresa, card de um
ponto de interação ou um item dele) e `transicao` opcional. O 2º e o 3º andar usam as coordenadas do próprio ambiente (planta
menos a origem, ver `X()`/`Z()` nos arquivos dos andares). Para conferir um ponto novo, rode `npm run teste:visita`: ele confere
ambiente, posição e card de todos os pontos.

## Controles

| | Computador | Celular | VR |
|---|---|---|---|
| Olhar | arrastar com o mouse | arrastar o dedo | mover a cabeça |
| Avançar | botão "Continuar", → , Espaço, Enter | botão "Continuar" | gatilho (qualquer mão) |
| Voltar | botão "Voltar", ← | botão "Voltar" | **A** ou **X** (B curto também) |
| Encerrar | "Encerrar visita" ou Esc → pergunta | "Encerrar visita" → pergunta | laser em "Encerrar" → pergunta; segurar B 1,5 s sai do VR |

- Um aperto avança uma etapa: só a borda do botão conta. Novos avanços ficam bloqueados durante a transição e por 0,4 s depois dela.
- "Encerrar" no meio pergunta antes: Continuar a visita, Iniciar a exploração livre ou Voltar ao menu inicial.
- No último ponto: Repetir a visita, Iniciar a exploração livre ou Voltar ao menu inicial.
- Em VR, o laser só aparece ao apontar para o card. Apontado para um botão, o gatilho aperta aquele botão; fora dele, o gatilho
  avança. O stick direito gira por passos de 30° (opcional, útil sentado; nada gira sozinho).
- Durante a visita ficam desligados: andar, pular, interagir, bolhas, teleporte, laser dos pontos e elevador. Na exploração livre,
  tudo continua como antes.

## Transições e conforto

- Sem movimento de câmera entre pontos: a vista escurece (vinheta que fecha + fade para o preto, 0,45 s), o ambiente do próximo
  ponto é montado com a vista coberta (só um pavimento por vez, o mesmo carregamento da troca de andar), o visitante é
  reposicionado e a vista clareia (0,5 s). No encerramento, 0,6 e 0,7 s.
- Em VR, o mundo é girado com a vista coberta para a orientação do ponto ficar à frente da pessoa (`rig.centrar`). A cabeça nunca
  é girada. O rastreamento continua 1:1.
- Altura da vista em VR: em pé, a real. Sentado (cabeça abaixo de 1,50 m), a vista sobe até 1,50 m. É medida ~1 s depois de entrar
  e a cada recentralização do sistema. Respeita o reference space (`local-floor`/`local`) que a sessão escolheu.
- Card em VR: fica no mundo, ~1,2 m à frente e abaixo da linha dos olhos, inclinado para quem olha (0,74 m de largura). Só
  desliza para a frente depois de ~1,2 s olhando para outro lado.
- Na tela, o card fica no canto inferior esquerdo (no computador, ~20% da tela; no celular deitado, metade da largura).

## Salvamento

A visita nunca grava: `salvar()` volta sem fazer nada com a visita ligada. Isso vale para o autosave, a aba oculta, o `pagehide`,
a troca de ambiente e a saída do VR. "Iniciar a exploração livre" leva ao ponto salvo (ou à entrada do prédio, se não houver), o
mesmo do botão do menu. O botão "Início" do HUD também encerra a visita sem gravar.

## VR: entrar, sair e voltar

- "Visita guiada em VR" (só com `immersive-vr`; no headset vem primeiro e em destaque): a sessão é pedida no clique e o jogo
  monta já no 1º ponto.
- Na visita pela tela, o botão de VR do HUD leva a visita para o headset, na mesma etapa.
- Segurar B (ou o botão Meta) sai do VR. A visita continua na tela, na mesma etapa.
- "Exploração livre" no card do VR continua na mesma sessão, no ponto salvo, com locomoção, laser e elevador de volta.
- "Menu inicial" no card do VR sai do VR e volta à tela inicial.

## Validação (08/12/2026)

`npm run teste:visita` (Chromium do Playwright; VR pelo IWER, perfil Meta Quest 3): ~130 verificações, ~90 s, todas passando.
`SO=computador|celular|vr` roda só uma parte. Resultado em `testes/relatorio-visita.json` (fora do Git). Também passaram
`npm run teste:vr`, que confirma o VR livre intacto. `npm run teste:mobile` tem 3 falhas no painel do elevador, que já
aconteciam na `main` antes desta etapa (conferido num checkout limpo) e não têm relação com a visita. Correções encontradas
pelos testes: o campo de visão de 70° na entrada direta, o guia do VR que religava depois de "Exploração livre" e um autosave
que podia rodar num último quadro do XR depois de voltar ao menu (`salvar()` agora também exige o jogo ativo). Tudo foi validado **em emulação**: nada foi testado num headset físico. Falta confirmar no Meta Quest:

- legibilidade e tamanho do card;
- conforto da transição (duração da vinheta e do fade);
- altura sentado;
- se o laser no card é intuitivo para quem nunca usou VR;
- o desempenho do Hall no ponto da área externa, que vê o prédio inteiro.
