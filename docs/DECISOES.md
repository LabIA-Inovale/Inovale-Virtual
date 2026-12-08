# Decisões técnicas

Registro das escolhas feitas na primeira versão jogável (30/10/2026), com o motivo de cada uma. Complementa o `REGRAS-orvalho.md`, que continua valendo para estética e modelagem.

## Tecnologia

- **three.js r149, mantido.** Os shaders da gelatina usam chunks dessa versão (o REGRAS pede para não trocar sem avisar). O arquivo foi baixado para `vendor/` (o mesmo `three.min.js` UMD do CDN). Assim o jogo funciona offline e já fica pronto para a CSP do Flask.
- **Scripts clássicos, sem bundler.** Cada arquivo de `src/` se pendura em `window.Orvalho`. Com isso o jogo abre por `file://` com duplo clique, cada bloco fica num arquivo próprio (que é o que a CSP do Flask vai pedir) e não há ferramenta de build para manter. Isso segue a divisão em módulos proposta no `historico/2-...txt`. A diferença é que os módulos são arquivos separados, e não blocos dentro de um HTML único, porque o projeto vai crescer para vários ambientes.
- **Nenhum addon do three.** Na r149 os addons só existem como ES module (`examples/js` saiu na r148), e misturá-los com o build UMD criaria duas cópias do THREE. Câmera, colisão e caixa arredondada foram escritas à mão. Se um dia for preciso o GLTFLoader, a saída é trocar para o build de módulos **da mesma r149**.
- **Nenhuma dependência nova.** O projeto só usa three e Google Fonts.

## Boneco: uma implementação só

- `criarBoneco()` (em `src/boneco/boneco.js`) é o antigo miolo do `Doll()` do kit. O código de modelagem, acessórios e materiais foi **extraído do kit sem reescrever**. Saíram renderer, câmera, `requestAnimationFrame` e listeners.
- **`root` × `fig`:** o mundo mexe no `root` (lugar, direção e escala de 1,70/2,15); o boneco se anima no `fig`, exatamente como antes.
- A **vitrine** (`Doll()` em `vitrine.js`) mantém a API do kit e é usada pelo avatar da moldura e pelo palco do provador. O **jogo** usa o mesmo `criarBoneco()`. A configuração é uma só (`O.avatar`, no `localStorage`).
- Os lerps do kit eram por quadro (calibrados a 60 fps). Agora são corrigidos pelo `dt`, então o resultado é igual a 60 fps e estável em telas de 120 Hz.
- **Teste de fidelidade:** renderizamos o kit original e o código novo lado a lado, com 4 configurações e movimento reduzido (pose congelada). O resultado foi visualmente idêntico.
- **Novo no boneco:**
  - **andar:** pulinhos de gelatina proporcionais à velocidade, achatar ao tocar o chão, inclinar para a frente, braços alternados, rolar nas curvas e balançar ao parar;
  - **aperto:** perto de móveis os braços encostam no corpo;
  - **olhar em 3D:** `olharPara(ponto)` usa os mesmos limites do kit.

## Mundo

- **Escala:** 1 unidade = 1 metro. **v2: o personagem mede 1,30 m** (escala 1,30 / 2,15 ≈ 0,605). Só a escala do `root` mudou: proporções, materiais, acessórios e animações são os mesmos, e o provador e o avatar continuam do tamanho de antes. Tudo que depende do tamanho sai da mesma constante em `jogo.js`: o colisor, a passada dos pulinhos, o aperto dos braços e a altura e distância da câmera. A v1 tinha 1,70 m e não circulava entre as bancadas.
- **Colisão 2D no chão:** o boneco é um círculo cujo raio é **medido no corpo escolhido** (o maior raio do perfil do tronco × escala × 0,96): Jujuba 0,33 m, Gota 0,37 m, Esguio 0,26 m. O raio é recalculado ao trocar de corpo no provador. Os móveis são caixas e círculos conferidos contra a geometria visível (diferença máxima de 2,3 cm); as paredes são segmentos. Os braços não colidem: passam por baixo do tampo e encolhem quando aperta. O boneco escorrega ao encostar, porque o empurrão é sempre na direção normal da superfície.
- **Planta v2:** corredores principais com 1,40 m livres no ponto mais estreito. As cadeiras ficam encaixadas sob as mesas e há um corredor de fundo atrás das cadeiras 2 e 3 (ver `MEDIDAS-lab-ia.md`).
- **Câmera:** fica em 3ª pessoa, a 2,9 m (v2), e mede no chão até onde pode recuar sem atravessar parede. Sem espaço atrás, ela sobe um pouco (casa de bonecas) e abre o campo de visão. Andando, ela escorrega sozinha para o lado mais livre, a não ser que a pessoa esteja girando. Nunca passa do forro nem sai do retângulo da sala.
- **Móveis:** um `InstancedMesh` por peça de cada tipo. Os materiais são gelatina com contorno escuro (casca invertida), em 13 paletas fixas. As formas são só arredondadas (`O.formas.caixa` gera canto redondo com normais suaves, para o contorno não rasgar).
- **Sem sombra em tempo real nem pós-processamento:** as sombras são pintadas no chão (a mesma textura do palco do provador). É mais barato, fica com mais cara de Aero e evita o visual neon.
- **Luz:** o mesmo estúdio PMREM do kit, um pouco mais quente, mais a luz de céu (hemisfério) e uma luz quente vinda das janelas. Sem tone mapping, como no kit.
- **Recorte de visibilidade:** o r149 testa o `InstancedMesh` pela esfera da geometria, não das instâncias. Por isso o recorte (`frustumCulled`) está desligado nos instanciados.

## Testes

- `npm install` e depois `npm run teste:navegacao`. Há também as variantes `:gota` e `:esguio`. O teste usa só o `playwright-core`, como dependência de desenvolvimento; o jogo continua sem dependências.
- O teste sobe um servidor próprio, abre o jogo num Chromium com GPU e faz quatro verificações:
  1. audita os colisores contra a geometria visível;
  2. mede a largura livre dos corredores;
  3. calcula a cobertura do piso, com uma busca na grade de 5 cm;
  4. **dirige o boneco com W/A/S/D de verdade**, relativos à câmera, por 9 trechos que passam pela sala inteira, interagindo com os 5 equipamentos.
- Ele falha se o boneco ficar parado mais de 2,5 s, se atravessar algo ou se aparecer erro no console. O relatório vai para `testes/relatorio-navegacao-<corpo>.json`.

## Hall do Inovale (Fase B)

- **Mesmo motor.** O `sala.js` ganhou recursos opcionais, que o Lab não usa e por isso continua idêntico:
  - lajes de mezanino, com guarda-corpo calculado nas bordas voltadas para o vazio;
  - pilares, que colidem e barram a câmera;
  - blocos, escadas, painéis verticais, fachada com caixilhos, faixa e persianas;
  - paredes com textura;
  - obstáculos explícitos e colisão por item.
- **Câmera por ambiente** (`camera` na planta): olhar para cima, distância e teto em cada ponto (`limites.tetoEm`). Móveis com `alto: true` também barram a câmera.
- **Troca de ambiente:** `O.jogo.irPara(id)` mantém o mesmo boneco, mostra o véu enquanto a cena monta e usa `chegadas[de]` da planta. Hoje ela só é chamada pelas ligações provisórias.
- **Marcas:** só a INOVALE, desenhada de forma aproximada até receber o arquivo oficial. As de terceiros ficam genéricas até haver autorização.

## Hall: Fases C/D

- **Planta de outro pavimento:** do PDF do ático só se usa a estrutura que se repete nos andares (prédio de 44 m, pilares a cada 8 m, núcleo de circulação), e só quando as fotos corroboram. Ver `hall/CORRECOES-FASE-CD.md`.
- **Motor** (tudo opcional, o Lab não muda):
  - tipos de vão `elevador` e `passagem` (com nicho);
  - portas com `arte` impressa;
  - painéis de vidro com `faixas` e `portas`;
  - escada em `lances` com patamar;
  - `placas`;
  - piso com `pisoCores`/`pisoTinta`, `corForro`;
  - folhas de dupla face (`duplo`);
  - `assentos` nos tipos de móvel, que viram "Sentar".
- **Menos chamadas de desenho:** peças de um tipo agrupadas por paleta (faixas de espessura de contorno), peças avulsas de gelatina agrupadas e malhas de mesmo material mescladas no fim da montagem. O efeito vale também para o Lab.
- **Sentar:** `boneco.sentar(true|false)` é uma pose animada (sem pernas: recosta, achata levemente, braços pousados). O jogo põe o boneco no assento e, ao levantar, leva-o ao ponto de saída e resolve a colisão.

## Para os próximos ambientes

- O ambiente é dado (`ambientes/<id>/<id>.js`) e o montador é um só (`sala.js`).
- `jogo.js` já descarta o ambiente anterior e monta o novo (`carregarAmbiente`). Falta:
  1. uma "saída" na planta (porta → ambiente de destino + ponto de chegada);
  2. o véu de transição ao atravessar;
  3. paredes com porta aberta (hoje a parede inteira colide).

## Hall: continuidade v2 (Codex)

- **Cafeteria:** D01/D03/D04 prevalecem sobre a composição anterior. Balcão, porta de serviço, geladeiras e estante seguem a parede interna e o fechamento oeste envidraçado; não há pavimento separado sobre as mesas.
- **Nexo:** D02/D05/D06 fixam a frente em z ≈ 14,94, junto ao acesso das salas 1–3, e confirmam o corredor x = 31,5–33,5 até z = 20. Ambientes fechados não foram inventados.
- **Níveis:** `alturaPiso(x,z,yAtual)` é a fonte de verdade para a cota navegável. Fora de um piso válido retorna `null`; o jogo rejeita o passo e evita quedas.
- **Escada:** os degraus permanecem visuais, mas a navegação usa dois planos inclinados e um patamar. Isso preserva a leitura arquitetônica sem fazer o colisor circular engasgar em cada espelho.
- **Primeiro andar:** somente o corredor documentado z = 12–13,6 está liberado. A cota é +4,2 m; guarda-corpo, vidro e abertura de chegada são segmentos de colisão exclusivos desse nível.
- **Persistência compatível:** o save agora grava `y`. Saves antigos sem altura continuam válidos e recebem a cota calculada no carregamento.
- **Planta versionada:** v0/v1 ficam como histórico; a fonte atual é `hall/planta-hall-v2.json`, gerada por `hall/gerar-planta-v2.py` junto do SVG. O PNG é derivado do SVG.

## 30/10/2026 · Revisão do 1º andar pelas fotos (Claude)

- As fotos 16.32.03 (X46) e 16.32.04 (X47) prevalecem sobre a leitura anterior. A Incubadora fica numa ala leste, sobre o palco, e o ACIOC Hub tem a frente de vidro na borda da laje, sobre o café. A largura da ala leste (11 m) é estimada e conflita com os 44 m do PDF do ático. Fica pendente de planta.
- Salas sem foto do interior (as três entre o núcleo e o Administrativo) ficam fechadas, com fachada de vidro jateado ou fumê. As salas das empresas são vistas pelo vidro, mas não se entra nelas.
- Keila fica no posto, atrás do balcão, sobre um estrado escondido. O atendimento ("E · Conversar") é feito na frente do balcão. NPCs usam `alvo` separado do ponto de interação.
- Portas que abrem sozinhas ao chegar perto, em vez de portas sempre abertas: mantêm as artes das fotos visíveis (porta do Administrativo, portas pretas da Incubadora) sem bloquear a passagem.
- Logotipos de terceiros (ACIOC, empresas, parceiros) aparecem como composições genéricas, com nome e cores. Textos institucionais legíveis nas fotos foram reproduzidos: porta do Administrativo, banner da Incubadora, faixa da Rede Catarinense de Centros de Inovação.

## 31/10/2026 · Correções do 1º andar após teste do usuário

- Paredes do térreo que existem também acima da laje não podem subir até o forro nem colidir em todos os pavimentos (`altura` + `soTerreo`). Era a causa da parede que bloqueava o Administrativo e cortava o ACIOC.
- A Incubadora não identifica empresas, porque elas mudam a cada ciclo. Só sinalização institucional genérica.
- Salas informadas pelo usuário sem foto do interior (podcast e servidor) ficam fechadas, com a fachada vista nas fotos.
- Banheiros do 1º andar são nichos navegáveis (anexos), no mesmo padrão do térreo, e não textura na parede.
- Peças móveis (folhas do elevador) nunca ficam no mesmo plano da parede, da verga ou da moldura.

## 31/10/2026 · 2ª rodada de correções do 1º andar

- Administrativo, na ordem de quem entra: sala de projetos, área de reuniões e sala de Dagliê e Danimara. Ampliado para 13 m de frente (adaptação de circulação, como no Lab).
- Nenhuma sala fica isolada por parede inventada. As salas documentadas têm portas que abrem.
- Escadas de emergência sem foto interna: a porta abre para uma antecâmara curta, fechada por uma segunda porta corta-fogo. Os lances não foram modelados.
- A colisão das portas acompanha o estado da folha.

## 31/10/2026 · Pulo, mureta, portas de vidro e duas salas

- O pulo usa a mesma colisão horizontal e o mesmo piso por pavimento. Não existe movimento vertical paralelo; a altura é moderada (cerca de 0,42 m) e não há pulo duplo.
- Colisores de guarda-corpo saem da geometria visível, nunca de linhas soltas na planta.
- O vidro fixo nunca cobre o vão de uma porta que abre.
- Os interiores da sala de reuniões com servidor e do estúdio de podcast seguem a descrição do usuário. Os painéis de interação são demonstrativos e não têm especificações técnicas.

## 07/12/2026 · Equipe nos ambientes e início na entrada (Claude)

- **Início:** o jogo novo começa na entrada do Inovale (Hall, térreo): `Orvalho.ambientes.inicial = 'hall-inovale'`. O "Continuar" segue restaurando o último ambiente salvo.
- **Personagens da equipe** (versão demonstrativa), no mesmo kit do avatar e sem pretensão de retrato:
  - Hall: Carise e Angelo no palco, Karen fotografando, Seu Deitos andando de planta em planta e Ricardo Antonello;
  - 1º andar: Mircon no servidor, estúdio de podcast vazio, Sandra no Administrativo, Malena no Pin, Escritório de Projetos (Nicolas, Taynara, Tânia P., Maurício, Tânia N., além de Dagliê e Danimara) e Incubadora (Charles, Maria O., Christhofer);
  - Lab IA: Juan, Kalil e Calléu (`LAB.npcs`, importados girados pelo 3º andar).
- **`src/mundo/npcs.js`:** o Avatar Kit não muda. Os complementos são peças presas ao boneco:
  - `extras`: `oculos-grau`, `cabelo` (com `topete`), `barba`, `blazer`, `mochila`, `camera`, `tatuagens`;
  - `pose` (só braços): `digitando`, `fotografando`, `apresentando`, `conversando`, `observando`;
  - `escala`, para a altura;
  - `rota` com paradas, calculada do tempo do mundo (o mesmo instante dá sempre o mesmo quadro, o que serve à gravação do vídeo).
- **Sem colisão:** os NPCs não têm colisão própria. Os de pé ficam fora dos caminhos principais, e a rota do Seu Deitos foi conferida contra os colisores.

## 07/12/2026 · Refinamento dos personagens e correções arquitetônicas, v2 (Claude)

- **Porta de entrada funcional:** as duas folhas de vidro temperado da fachada (`portasAnimadas` `entrada-esq`/`entrada-dir`, `temperado: true`) abrem quando o boneco chega a 2,15 m, esperam e fecham. A folha fechada colide, e o vão só fica livre com ela aberta. O jogo novo começa do lado de fora, sob a marquise (`entrada` z −2,7). O anexo externo vai até z −4,6.
- **Fachada:** o trecho opaco x 16,6–24,0, à esquerda da porta para quem está dentro, virou vidro igual ao resto da fachada, a pedido do responsável. A planta (`gerar-planta-v2.py`) foi atualizada junto.
- **Sentados:** regra única em `npcs.js`, com o boneco 0,085 m à frente do centro da cadeira, assento a 0,42 m e leve inclinação. As mesas compartilhadas ganharam folga de ≥ 0,37 m até a cadeira, e os notebooks e monitores ficam voltados para quem senta.
- **Personagens:**
  - **Hall:**
    - Sr. Deitos: antes "Seu Deitos". Boné com aba para a frente, barba branca; cuida das plantas nas paradas.
    - Ângelo: cabelo preto penteado para trás, o mais alto.
    - Karen: rosto livre. Câmera segura com as duas mãos, que sobe até o rosto, com flash só no disparo.
  - **1º andar:**
    - Mircon e Sandra: blazer com gola, lapelas e mangas.
    - Nicolas: na mesa principal, de frente para ela, mais robusto, com tatuagens nos braços.
    - Taynara: na mesa da direita, laço água.
    - Tânia Patslaf: na mesa da esquerda.
    - Maurício e Tânia Nodari: na mesa administrativa, de óculos.
    - Christopher: cabelo para trás, óculos, notebook com as mãos no teclado.
  - **Lab:**
    - Kalil: ruivo de óculos, na cadeira 1.
    - Juan: preto, na outra estação.
    - Calléu: azul.
    - Ricardo Antonello: saiu do Hall para um canto do Lab. Óculos escuros retangulares, topete, cabelo preto com fios grisalhos e mochila.
- **Patrocinadores:** a faixa do guarda-corpo do 1º andar, junto à escada (`patrocinadores-laje`), e o vidro do ACIOC HUB (`acioc-vidro`) foram redesenhados a partir das fotos. Textos ilegíveis viraram linhas cinzas, e nenhuma marca foi acrescentada por suposição.
- **Cadeiras do Lab:** mudaram de lugar para a nova distribuição. As larguras de corredor medidas na v3 do 3º andar precisam ser reconferidas no próximo `npm run teste:tudo`.
- **Vídeo institucional v2:** gravado fora do repositório (`Orvalho-demo/v2`). A trilha local (`*.mp3`, `*.wav` e afins) entrou no `.gitignore`. O `_debug()` do jogo passou a expor `inter`, usado só pela gravação.

## 07/12/2026 · 2º andar: recepção e circulação (Claude)

- **Escopo restrito por privacidade (pedido do responsável):** só a recepção e a circulação autorizadas. Nenhum interior de sala é modelado, nem genérico: diferente do 3º andar, onde as salas sem foto ganharam postos de trabalho simples.
- **Portas das salas:** todas `trancada` e sólidas. As áreas privadas ficam em `fechadas` (fora da navegação) e sem móveis. O teste confere que a câmera não entra nelas.
- **Vidros:** onde dariam para dentro de uma sala (escritório aberto, frente da 204), ficam jateados de alto a baixo, com parede neutra atrás. Na SANCON, o vidro tem a película só na faixa baixa, como no real, e mostra um hall vazio e a parede com o letreiro, que é a parte visível da recepção. A porta de vidro da 204 mostra só a parede com a marca, logo atrás dela.
- **Marcas:** SANCON e Pronnus Tecnologia, desenhadas em código com o que a sinalização legível mostra. O selo de certificação do banner foi omitido; textos pequenos viraram linhas cinzas.
- **Revisão de 07/12/2026 (tarde):** na auditoria final, as marcas de dentro das salas chegaram a ser retiradas e todos os vidros, jateados de alto a baixo. O responsável pediu para voltar atrás: as marcas e o hall vazio da SANCON voltaram como estavam. Continuam valendo as portas trancadas, as áreas privadas fora da navegação e da câmera e a ausência de móveis dentro das salas.
- **Interiores simulados (revisão de 07/12/2026, noite):** o responsável liberou vidros transparentes, logos e interiores simulados. As persianas e o jateado artificial saíram (ficam só as películas reais), e as salas ganharam escritórios no padrão do Orvalho: estações, armários, plantas, luzes, sala de reunião, o balcão da SANCON sob o letreiro e o corredor interno à esquerda dele. Não são reproduções dos espaços reais e não têm documentos nem nomes. Substitui os itens acima sobre vidros jateados, hall vazio e salas sem móveis; continuam as portas trancadas e as salas fora da navegação. Alturas, portas e estrutura não mudaram.
- **Núcleo:** o mesmo do 3º andar (PDF), conferido nas fotos. As portas das escadas ficam trancadas, como no 3º andar.
- **Um ambiente por andar:** `segundo-andar`, com piso em y = 0 e cota estimada +8,4 m. Coordenadas da planta convertidas por `X()`/`Z()` (ambiente = planta − (9,85; 9,9)).
- **Câmera de chegada do elevador por andar** (`def.elevador.camChegada`). O enquadramento padrão (lado leste) daria no vidro da SANCON. Os outros andares não mudam.
- **Cobertura nos testes:** antecâmaras atrás de portas trancadas de propósito podem ser listadas em `semAcesso` e ficam fora da conta dos 99%. Num andar pequeno elas pesavam 2%.

## 25/11/2026 · 3º andar e Lab IA integrado (Claude)

- **Um ambiente por andar:** o 3º andar é um ambiente próprio, ligado ao Hall pelo elevador, que troca de ambiente durante a viagem (guia do VR: carregar por andar). Dentro dele o piso fica em y = 0; a cota real estimada é +12,6 m.
- **Coordenadas da planta v0 no arquivo:** os dados do 3º andar ficam nas coordenadas da planta (as do Hall) e são convertidos por `X()`/`Z()` (ambiente = planta − (3, 3)). Assim, planta, documentação e cena usam os mesmos números.
- **Lab como sala do 3º andar:**
  - `lab-ia.js` é a fonte única da mobília e das interações; o andar a importa girada;
  - adaptação de jogabilidade: 6,0 m de fundo (real) × 4,8 m de largura (+1,6 m tomados da sala A, sem nome);
  - o Lab avulso continua registrado por compatibilidade, e os saves dele são convertidos.
- **Materiais do Lab:** piso, forro, rodapé, pintura, vidro e película iguais aos do prédio. A parede azul, identidade do Lab, ficou, num tom mais fiel às fotos.
- **Salas das empresas e salas sem foto:** fechadas, com portas de verdade que não abrem (`trancada`), e vistas pelo vidro, como no 1º andar. Interior genérico onde não há foto, sem nome nem marca inventados.
- **Marcas legíveis** (SCL Automação, Salus, Athostec, Unimed Meio Oeste SC): nome e composição simplificada, sem URL nem QR code. Nomes ilegíveis ficam pendentes.
- **Escadas entre andares:** não ligadas. A segunda escada do 1º andar está ~5 m fora da posição do PDF, e o 2º andar não existe.

## 31/10/2026 · Ajustes finos do 1º andar

- Paredes compartilhadas por ambientes com acabamentos diferentes têm espessura. Elementos de parede (painéis acústicos) nunca encostam no plano da parede.
- O vão de uma porta só contém a folha: montantes, trilhos e vidros fixos são cortados nele.
- A largura do estúdio de podcast foi reduzida para 3,8 m, conforme o usuário; o espaço liberado ficou com a sala de reuniões com servidor.


## 08/12/2026 · Modo VR (WebXR)

- **Porte seletivo, não merge:** os módulos do Orvalho-VR (Kalil Massignani da Rosa) foram copiados para `src/xr/` e adaptados; nenhum arquivo do Orvalho atual foi trocado pela versão antiga. O Orvalho-VR não foi alterado. Créditos no cabeçalho de cada arquivo portado e em `docs/vr/`.
- **Personagem em VR:** o Benben, em primeira pessoa; só os braços aparecem, nas mãos (clonados do próprio modelo). Altura dos olhos rastreada (1:1), nunca a do Benben.
- **Cards em VR:** painel em canvas preso ao mundo, com o mesmo conteúdo do painel da tela (`O.cards`), sem texto duplicado. Links externos aparecem como texto.
- **Elevador em VR:** quatro pavimentos, troca de ambiente dentro da sessão; sem destino "Lab" (o Lab IA é do 3º andar).
- **Celular e tablet:** o botão de VR não aparece (o fluxo continua o do PWA). Headsets não exigem o PWA.
- **Medidor de desempenho:** desligado por padrão no site público (`?vr-medidor=1` liga).
- **Não portados:** `teste.js`, `pontos.js` e as zonas de visibilidade do Hall (planta antiga); ficam no Orvalho-VR.

## Atualização institucional e personagens (dez/2026)

- Incubadas de Joaçaba: as dez empresas do documento institucional; parede e card de parceiros com os 17 mantenedores, parceiros e apoiadores (nunca "patrocinadores"). Fonte única: `src/dados/institucional.js` (DOM e VR).
- 3º andar: Aurum Engenharia (à direita do Lab IA, porta trancada), Imovago (à esquerda), logo da Unoesc na sala de aula, Sicredi com porta de largura normal e armário veneziana estreitado.
- Cabelos: `src/mundo/cabelos.js` (`O.cabelos.criar`) gera cabelos modelados por estilo (liso, cacheado, ondulado, rabo com laterais raspadas) com risca e franja opcionais; o modelo clássico (topete, penteado para trás, social) segue disponível. Jéssica saiu; o estúdio de podcast ficou.

