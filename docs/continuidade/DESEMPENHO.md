# Desempenho: montagem da cena, qualidade adaptativa e medição

Branch `perf/ultimate-optimization` (11/12/2026, Claude). Objetivo: o jogo fluido em computadores comuns, notebooks
gamer e celulares intermediários **sem mudar o que se vê**. Nada foi removido: NPCs, nomes, posições, falas, interações,
portas, elevador, colisões, áudio, modo foto, visita guiada, VR e PWA continuam como estavam.

## Como medir

| Ferramenta | Para quê |
|---|---|
| `node testes/benchmark.js [--raiz=<cópia>] [--qualidade=alta] [--cpu=4] [--rapido]` | Percorre os 15 pontos da visita e mede quadro (média, p50/p95/p99, 1% low), CPU e GPU (consulta de tempo do WebGL 2), chamadas, triângulos, memória do renderer, VRAM estimada, alocações no laço, troca de ambiente e entrada. Grava `testes/benchmark-<rótulo>.json` (fora do Git). |
| `node testes/comparar-imagem.js --a=<cópia da main> --b=. [--pessoas]` | Compara pixel a pixel as duas cópias nos mesmos pontos e câmera; grava as diferenças em `testes/comparacao/` (fora do Git). Portas e peças animadas podem aparecer em posições levemente diferentes (o tempo da animação), não por causa do desenho. |
| `?debug=performance` no endereço | Painel no canto da tela (src/mobile/diagnostico.js): FPS, 1% low, percentis do quadro, CPU do laço, GPU, chamadas, triângulos, memória, perfil, ajustes, lotes e NPCs. "Copiar" leva tudo, com o histórico do ajuste. Sem o parâmetro, não existe. |

O benchmark roda no Chromium sem janela (ANGLE). A GPU de quem mede muda tudo: os números abaixo são de um Apple M4 e
servem para **comparar antes e depois na mesma máquina**, não para prometer FPS em outra. A validação no notebook Avell,
em celulares e no Quest continua pendente (ver o fim).

## Gargalos encontrados (main de 11/12/2026)

1. **Chamadas de desenho:** ~780 por quadro em média, 1.450 no pior ponto (área externa). Cada peça de móvel ou de
   pessoa era uma malha com material próprio, e cada gelatina tinha a casca do contorno como outra malha.
2. **NPCs:** ~320 chamadas só de pessoas (cada parte do corpo + contorno), e todas refaziam a pose a cada quadro, mesmo
   fora da tela.
3. **Vidros e transparências:** materiais `DoubleSide` transparentes são desenhados em duas passadas pelo three.js.
4. **CPU do laço:** ~4,1 ms por quadro, ~25 MB/s de lixo (objetos temporários na colisão e na animação de cores).
5. **Primeiro quadro em cada lugar novo:** texturas e geometrias só subiam para a GPU quando apareciam (engasgos).
6. **Resolução:** o perfil automático começava na densidade máxima da tela (no Avell, tela 1080p com escala 1,25 → até
   2,6 Mpx com antisserrilhado 4×), e o ajuste só existia no celular.

## O que mudou

- **Gelatina "assada"** (`src/boneco/gelatina.js`: `jellyAssada`, `contornoAssado`, `assar`, `idPaleta`): o mesmo
  shader da gelatina (MeshPhysical, clearcoat, borda, brilho, degradê), com a paleta numa textura de 1024×4 e
  `aGel = (degradê, espessura do contorno, cor)` por vértice. Peças de cores e alturas diferentes cabem numa malha só.
  O degradê é o mesmo cálculo do original, feito por fragmento.
- **Lotes estáticos** (`src/mundo/lotes.js`, `sala.js`): tudo o que é gelatina parada (móveis, peças da planta) entra
  numa malha por célula de 8 m e pavimento, com o contorno como uma "vista" (drawRange) do mesmo buffer. Normais em
  Int16. Os lotes são recortados pela câmera e ocultados atrás de paredes sólidas (a partir do detalhe 1).
  Opacos de `std()` se fundem pela assinatura do material (cor, mapa, parâmetros), não mais pelo objeto.
  **Regra:** peça que se mexe fica fora (grupo próprio, ou `userData.movel` num grupo `fundirFilhos`, como portas e
  elevador); material animado (LED) leva `userData.animado`.
- **Bonecos com ossos** (`O.lotes.assarBoneco`): cada parte de gelatina de um NPC vira um osso de uma `SkinnedMesh`
  (frente, contorno e dupla face). As peças originais continuam na cena, animadas como antes, só fora do desenho
  (`layers.disableAll()`); servem de ossos e de obstáculos da selfie. As normais usam o cofator da matriz (exato com
  braços esticados). O Benben do jogador recebe o mesmo tratamento sem alterar `benben.js` (cúpula, rosto, logo e LEDs
  ficam como são); é refeito quando os acessórios mudam.
- **NPCs:** quem está fora da vista não refaz a pose (a digitação continua soando); de longe, nos detalhes 1 e 2, usam
  uma versão simplificada da geometria (com histerese). No VR o recorte é desligado.
- **Vidros planos:** `forceSinglePass` (uma passada) quando a malha é plana — o resultado é o mesmo.
- **CPU:** colisão sem objetos temporários; animação de cores do boneco para quando convergiu.
- **Carregamento:** `jogo.js → aquecer()` compila os shaders e desenha a cena inteira num recorte de 1×1 px atrás do véu,
  para tudo subir para a GPU antes de o visitante ver.
- **Qualidade adaptativa** (`src/mobile/desempenho.js`), em qualquer aparelho, pelo que a medição mostra:

  | Perfil | Começa com | Teto | Densidade máx. | Antisserrilhado | Detalhe | Ajusta |
  |---|---|---|---|---|---|---|
  | Automática (padrão) | ~1,6 Mpx | tela | tela | aprendido | 0 → 2 | sobe e desce |
  | Ultraleve | 0,92 Mpx | 0,92 Mpx | 1 | não | 2 | só desce |
  | Desempenho | 1,5 Mpx | 1,5 Mpx | 1,25 | sim | 1 | sobe e desce |
  | Equilibrada | 2,6 Mpx | 2,6 Mpx | 1,5 | sim | 0 | sobe e desce |
  | Alta qualidade | tela | tela | tela | sim | 0 | não |

  Sob carga: primeiro reduz detalhe distante, depois a densidade (degraus de 0,25, cada um testado e desfeito se não
  trouxer ganho) e só então, como último recurso, a cadência estável de 30 FPS (antes de 11/12/2026 os 30 FPS vinham
  antes da resolução). Subidas esperam cada vez mais (30 s → 2 min) e um degrau que já derrubou o quadro vira teto.
  **Custo medido, não só o intervalo:** o laço mede a GPU do render (`EXT_disjoint_timer_query_webgl2`, quando o
  navegador oferece) e a CPU do laço; se os quadros chegam devagar mas o jogo gasta pouco (CPU + GPU cabem no orçamento
  do quadro), quem segura a cadência é o navegador ou o sistema, e nada é reduzido (o histórico registra "quadros lentos
  sem custo do jogo"). Sem essa medição, vale a regra antiga, só pelo intervalo. A automática guarda o ponto estável do
  aparelho em `localStorage['orvalho-desempenho']` e começa dali na próxima visita (inclusive sem antisserrilhado, se
  ele só ficou estável assim).
- **Áudio:** os leitos ambientes longos (`src/audio/sintese.js`) são gerados em fatias de ~6 ms; o murmúrio do café
  levava ~160 ms de uma vez e travava a chegada ao Hall. O som é idêntico amostra por amostra.
- **LOD dos NPCs** montado fora do quadro (uma pessoa por tarefa), não no meio de um quadro.

## Resultados

Apple M4, Chromium sem janela (ANGLE Metal), 1536×864 a 1,25, 15 pontos da visita com a câmera girando 240 quadros em
cada um; main e branch medidas em seguida, nas mesmas condições (`--raiz=<cópia da main>`). Nesta rodada o Chromium sem
janela entregou no máximo 30 quadros/s nas duas cópias (limite do ambiente, não do jogo): por isso a medida que vale é o
**custo do quadro**, max(CPU, GPU).

| Perfil Alta qualidade (sem ajuste) | main | branch | |
|---|---|---|---|
| Chamadas de desenho por quadro (média / pior) | 652 / 1.577 | 177 / 572 | −73% / −64% |
| Triângulos desenhados por quadro (média) | 1,58 M | 1,21 M | −23% |
| Custo do quadro (média / p95 / p99) | 7,3 / 10,8 / 12,4 ms | 6,5 / 9,9 / 11,5 ms | −11% |
| CPU do laço (média / p99) | 6,6 / 8,6 ms | 5,2 / 8,0 ms | −20% |
| GPU (média / p99 / máx.) | 6,2 / 12,4 / 22,4 ms | 6,1 / 11,4 / 13,8 ms | |
| Andando (custo médio / p99) | 7,0 / 8,4 ms | 6,1 / 8,0 ms | |
| Alocações no laço | 13,8 MB/s | 5,1 MB/s | −63% |
| Com a CPU 4× mais lenta: custo médio / p99 | 9,7 / 19,0 ms | 6,2 / 10,9 ms | −36% / −43% |
| Erros no console | 0 | 0 | |

| Perfil Automática (o padrão) | main | branch |
|---|---|---|
| Estado no fim do percurso (o ambiente limitou a 30 q/s) | detalhe 2, trava de 30 FPS, alternando a cada 20–60 s com testes de 60 | detalhe 0, densidade 1,25, sem trava |
| Chamadas por quadro (média) | 399 (já no detalhe 2) | 176 (no detalhe 0) |
| Custo médio do quadro | 6,9 ms | 6,2 ms |

Memória (estimativa a partir dos buffers; texturas e tela não mudaram):

| Ambiente | Geometria main → branch | Total estimado main → branch |
|---|---|---|
| Hall | 27,6 → 72,6 MB | 227 → 272 MB |
| 2º andar | 4,2 → 11,5 MB | 113 → 121 MB |
| 3º andar | 12,2 → 28,4 MB | 136 → 153 MB |

Trocas repetidas de ambiente: 554 geometrias e 182 texturas antes e depois (sem vazamento).

Trocas de ambiente: a montagem atrás do véu fica ~5–15% mais longa (Hall: ~400 → ~500 ms no M4), porque agora inclui
os lotes, os bonecos com ossos e o envio de tudo à GPU (`aquecer`). Em troca, acabou o engasgo depois que o véu sai: o
maior quadro após voltar ao Hall caiu de 173 ms para ~39 ms.

Imagem: comparada pixel a pixel com a main nos 15 pontos. Sem pessoas, o pior ponto tem 0,76% dos pixels com diferença
> 8/255, numa porta de vidro que estava abrindo num ângulo um pouco diferente (animação) e em bordas de texto; com
pessoas, 0,10% (bordas). O Benben assado contra o original, no mesmo quadro: ≤ 0,002% dos pixels.

## Limites e pendências

- **Validação física:** os números são de outro hardware. No Avell, abrir `?debug=performance`, percorrer o Hall e o 3º
  andar nos perfis Automática e Alta qualidade e copiar o painel. Também num celular intermediário e no Quest.
- **Memória de geometria** cresce (~+45 MB no Hall): os lotes têm a geometria já posicionada no mundo e os bonecos têm
  a geometria assada além das peças originais, em troca de ~70% menos chamadas.
- **Ordem de desenho dentro de um lote:** as peças de um lote não são mais ordenadas da frente para trás entre si; num
  enquadramento (estúdio de podcast) a GPU gastou ~1 ms a mais em média. No conjunto, a GPU ficou igual ou menor.
- **Pôsteres e logos** (~180 chamadas de malhas pequenas com texturas próprias) continuam separados: juntá-los exige um
  atlas de texturas, que muda a filtragem das imagens.
- **Cabeça dos NPCs e cabelo** (olhos desenhados no shader) e a cúpula/rosto do Benben continuam como malhas próprias.
