# Modo foto ("Selfie com o Benben"), nome do visitante e personalização do Benben

Implementado em 09/12/2026. A selfie é uma imagem vertical PNG de 1080 × 1920 gerada no navegador, sem servidor. Ela mostra o
Benben personalizado, o @username flutuando sobre a cabeça dele e o ambiente do Orvalho ao fundo. Grafia oficial:
**Benben** (nunca "Bem-Bem").

## Fluxo do visitante

1. **Nome**: obrigatório para entrar. Os botões de entrada do menu (exploração livre, continuar, visita guiada e VR)
   pedem o nome enquanto ele não existir e, ao salvar, seguem para onde a pessoa clicou.
2. **Personalizar Benben** (menu inicial): chapéu, óculos e as cores deles.
3. **Explorar** o Orvalho.
4. **Modo foto**: só dentro da exploração livre, pelo botão de câmera do HUD. O botão não aparece no menu inicial, na
   visita guiada nem no VR.
5. No modo foto: **Cenário** (lugares da visita guiada), **Acessórios** (abre a personalização sem sair),
   **Trocar pose**, **Enquadrar**, zoom e giro.
6. **Baixar** (ou compartilhar, se o aparelho permitir) a imagem de 1080 × 1920.

## Arquivos

| Arquivo | Papel |
|---|---|
| `src/perfil.js` | `O.perfil`: username local (`localStorage['orvalho-perfil']`), limpeza (até 20 caracteres; letras, números, espaço, `_ . -`). |
| `src/perfil-ui.js` | `O.perfilUI`: diálogo do nome, linha do menu e o portão das entradas (captura de clique). |
| `src/boneco/acessorios.js` | `O.acessorios`: modelos dos 7 chapéus e 5 óculos, paleta de 10 cores e persistência (`localStorage['orvalho-acessorios']`). Envolve `O.criarBenBen`: todo Benben criado já sai vestido e acompanha as mudanças. |
| `src/personalizar.js` | `O.personalizar`: tela "Personalizar Benben" (desenho do antigo provador: `.prov-*`, `.opt`, `.color-opt`), com prévia 3D e miniaturas 3D. |
| `src/foto/composicao.js` | `O.fotoArte`: moldura (marca no topo e card compacto "Selfie com o Benben" na base), `TEMAS` para campanhas futuras. |
| `src/foto/poses.js` | `O.fotoPoses`: Aceno, Braços abertos, Viva!, Oi, câmera!. |
| `src/foto/modo-foto.js` | `O.foto`: visor 9:16, câmera de selfie com colisão, nome flutuante, cenários, captura e prévia. |
| `src/mundo/jogo.js` | `O.jogo.foto.ligar/desligar/levar/ambiente/contexto`: ganchos no laço, no padrão da visita. |

## Acessórios

- O modelo do Benben (`src/boneco/benben.js`) **não muda**. Os acessórios ficam num grupo `acessorios` pendurado em
  `benben.head`, por isso acompanham andar, pular, girar, as animações e as poses (computador, celular e VR).
- Os chapéus seguem o perfil da cúpula (mesma escala z 1,04 e recuo de 0,06) e ficam acima da moldura do rosto, que vai até
  y 0,11. Os óculos acompanham a curva do rosto (z ≈ 0,53 − 0,9·x²), na altura do olho. As hastes vão até a lateral da cúpula.
- As cores valem só para os acessórios. `alturaChapeu(id)` informa quanto cada chapéu sobe; o nome flutuante e a vitrine
  do menu usam esse valor.
- A conferência visual em cinco ângulos foi feita em 09/12/2026 (frente, três-quartos, lado, costas e de cima).

## Modo foto

- **Nome**: sprite com o mesmo balão dos NPCs (`src/mundo/npcs.js`), preso ao `root` do Benben, acima do chapéu. Sai na foto.
- **Câmera** (revista em 09/12/2026, `gancho.camera` em `src/foto/modo-foto.js`):
  - **Referência:** a posição real do Benben (`player.root.getWorldPosition`).
  - **Enquadramento inicial:** de frente, com o Benben, o chapéu e o nome em cerca de 64% da altura do visor 9:16 (a distância sai da altura do conjunto e do campo de visão). Ao abrir, ao trocar de cenário e em **Restaurar** (tecla R), o Benben vira para o lado com mais espaço livre (`virarParaEspaco`).
  - **Limites:** ângulo vertical de −0,04 a 0,72 rad; distância de 1,6 a 7,5 m; a câmera fica acima do piso e abaixo do teto (`limites.tetoEm`), descontado o raio da esfera do plano próximo.
  - **Obstáculos:** a varredura é a mesma da câmera convencional (`amb.colisaoCamera.varrer`: paredes, vidros, lajes, pilares e guarda-corpos). Há também uma linha de visão: três raios saem do Benben (pés, peito e cabeça) até a câmera, contra as malhas visíveis da cena, e pegam móveis, monitores, NPCs e a câmera dentro de um objeto.
  - **Posição alternativa:** se a posição desejada estiver bloqueada, `buscarAlternativa` testa ângulos em volta do Benben (até ±1,6 rad) e, se preciso, sobe a câmera. Ela fica com a posição livre mais próxima do ângulo escolhido. Se só houver espaço curto, a câmera chega mais perto e o visor abre o ângulo na mesma proporção (até 66°).
  - **Prévia = exportação:** a projeção tem o centro óptico no centro do visor. Um quadro virtual centrado no visor contém a tela (`setViewOffset`), e a captura usa a janela do visor nesse mesmo quadro, com o mesmo campo de visão. Ao sair, `O.jogo.foto.desligar` limpa o recorte e chama `size()`, e a câmera de exploração volta como antes.
  - **Câmera convencional e VR:** `src/mundo/camera.js` e o VR não mudaram.
- **Cenários**: pontos da visita guiada, todos liberados (nada em `fechadas` nem dentro das salas do 2º andar). O Benben
  anda até 3,4 m na direção da vista (`levar`, com `vista` e `avanco`) e fica de costas para ela; a câmera volta ao mirante.
  A Sala Podcast ficou de fora (pequena demais para selfie). A recepção do 2º andar usa `virado`. Trocar de cenário muda o
  ponto da exploração: é para lá que a pessoa foi.
- **Captura**: `camera.setViewOffset` com o retângulo do visor e `renderer.setSize(1080, 1920)` num único render. O
  arquivo se chama `selfie-benben-<nome>-AAAA-MM-DD-HHMM.png`.
- **VR e visita guiada**: o modo foto não abre (o botão some; a chamada direta mostra um aviso). O roteiro da visita não mudou.

## Testes

`testes/navegador.js` tem `comNome(browser)`: as suítes entram com o nome "Teste", porque o nome passou a ser obrigatório.
Arquivo novo entra também em `ARQUIVOS` do `sw.js`.
