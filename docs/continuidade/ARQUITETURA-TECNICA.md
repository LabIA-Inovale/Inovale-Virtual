# Arquitetura técnica

## Execução

O projeto é uma aplicação estática sem bundler. `index.html` carrega three.js r149 e scripts clássicos que registram APIs em `window.Orvalho`. Funciona por `file://`; para desenvolvimento e testes, prefira um servidor HTTP local.

## Camadas

- `src/orvalho.js`: namespace e registro de ambientes.
- `src/boneco/`: paleta, material gelatina, modelo, animações e vitrines do Avatar Kit.
- `src/ui/provador.js`: personalização e persistência `orvalho-avatar-*`.
- `src/mundo/formas.js`: geometrias, texturas em canvas e artes de portas/placas.
- `src/mundo/moveis.js` e `ambientes/hall-inovale/moveis-hall.js`: catálogo de tipos, peças e colisores.
- `src/mundo/sala.js`: transforma a planta em cena, colisão, pisos, mezanino, anexos, escadas e limites de câmera.
- `src/mundo/colisao.js`: caixas, círculos e segmentos em x/z, cada qual opcionalmente associado a uma faixa de altura.
- `src/mundo/jogo.js`: estado do jogador, teclado, mudança de ambiente, assentos e persistência.
- `src/mundo/camera.js`: câmera em terceira pessoa com recuo contra obstáculos e teto variável.
- `src/mundo/interacao.js`: foco, bolha de interação e painel.
- `ambientes/<id>/`: planta e conteúdo de cada ambiente.

## Sistema de níveis

O jogador guarda `{x, y, z}`. `y` é a cota do piso, não a animação interna do boneco.

1. `jogo.js` calcula a tentativa de movimento em x/z.
2. `amb.alturaPiso(x, z, yAtual)` devolve 0, a rampa da escada, 4,2 ou `null` se não houver piso naquela altura.
3. A colisão é resolvida usando a cota retornada; colisores fora daquela faixa não interferem.
4. O `root` do boneco acompanha suavemente a cota.
5. A câmera soma sua altura ao piso atual e consulta `tetoEm(x,z,y)`.
6. O autosave registra `y`; saves antigos sem `y` continuam no térreo.

No Hall, `niveis.superior` define todo o piso acessível do primeiro andar e seus segmentos sólidos. A escada usa 24 degraus visuais sobre uma rampa de navegação suave; isso evita prender o colisor circular em cada espelho. Móveis com `nivel: 'superior'` recebem colisores filtrados por altura.

## Guarda-corpos e prevenção de quedas

O guarda-corpo visual é derivado das bordas do mezanino. A abertura da escada é declarada em `mezaninos[].aberturas`. Os segmentos de colisão do primeiro andar ficam em `niveis.superior.segmentos`. Além da barreira, `alturaPiso` retorna `null` fora da área superior, impedindo a entrada no vazio.

## Anexos

`anexos` estende o espaço navegável além do retângulo principal. Cada anexo cria piso, forro, paredes, portas fechadas e, opcionalmente, vidro no fundo. No térreo ele modela separadamente os banheiros e o acesso às salas à esquerda da Nexo.

`src/mundo/npcs.js` instancia pessoas com o mesmo kit de corpo, olhos, cores e acessórios do avatar. `src/mundo/elevador.js` controla a cabine e delega a mudança de cota ao jogo, sem descarregar a cena nem trocar de ambiente. `src/mundo/interacao.js` filtra marcadores pelo pavimento atual.

## Movimento vertical e pulo

`st.y` é a cota do piso, vinda de `alturaPiso`. `st.jy` é a altura do pulo acima dele e `st.vy`, a velocidade vertical. O `root` fica em `st.y + st.jy`.

- **Início:** o pulo só começa do chão (fase 0) e fora de transição de piso, painel, assento ou elevador.
- **Ar:** a gravidade age e o teto vem de `limites.tetoEm`, incluindo forros de sala com `teto: true`. A colisão continua em x/z na faixa do pavimento.
- **Save:** só `st.y` é salvo, nunca `jy`.
- **Gelatina:** a deformação é feita só na escala do `root` (mola amortecida), sem tocar no kit.
- **Câmera:** recebe `y = st.y + 0,45 × jy`.

## Recursos da planta usados no 1º andar

- **Paredes do hall:**
  - `altura` faz a parede terminar antes do forro (a parede do palco vai só até a laje da ala leste);
  - `soTerreo` limita a colisão ao térreo.
- **`paineis`:**
  - tipos `parede` (com `textura: 'madeira'`), `escuro` (vidro fumê opaco) e `janelas` (peitoril, faixa de vidro com caixilho e persianas de rolo em alturas variadas);
  - painéis de vidro aceitam `persianas`, faixas parciais (`de`/`ate`) e portas marcadas como `'vao'` (marco sem puxador, para portas que abrem).
- **`forros`:** forros fora do retângulo do hall (faixa z 15–20, ala leste e nichos dos banheiros).
- **Guarda-corpo do mezanino:** a colisão é gerada da geometria (face do tampo voltada para o piso e tampões nas pontas), no pavimento da laje.
- **Painel `parede` com `esp`:** é uma caixa com espessura, para paredes compartilhadas em que cada face pertence a um ambiente.
- **Painéis com portas:** os montantes não caem no vão e as travessas abaixo da altura da porta são cortadas.
- **Pivô das portas:** tem `userData.porta`, usado pelos testes para separar a folha do resto da geometria.
- **Painéis com portas (recorte):** o vidro e as faixas são recortados no vão. A folha de vidro (caixilho, dobradiças e puxador) gira inteira no pivô.
- **`leds`:** pequenas luzes MeshBasic; `pulso` (s) anima o brilho.
- **`forros` com `teto: true`:** limitam a câmera e o pulo.
- **Colisão das portas:** acompanha o estado. Fechadas, o vão é sólido; abertas, colide a folha encostada (`colisao.segmento` devolve o segmento e `off` o desliga).
- **Estado das portas:** `amb.portas()` informa o estado; `amb.comPortasAbertas(fn)` serve ao planejador dos testes.
- **`portasAnimadas`:**
  - `a` é a dobradiça e `b` a ponta da folha; a folha gira para o lado esquerdo de a→b, ou o direito com `abre: 'direita'`;
  - abrem a menos de 1,7 m do boneco, no mesmo pavimento;
  - o vão é sempre passável, e a posição aberta tem um segmento de colisão fixo;
  - `amb.atualizar(t, camPos, jogador)` recebe o jogador para isso.
- **`elevador`:**
  - `O.elevador.criar3D` monta folhas e cabine em cada parada; `amb.elevador.porta(piso, aberta)` anima as folhas;
  - o vão do térreo usa `animado: true` para não desenhar a folha fixa;
  - `jogo.abrirElevador` não para mais o loop: só trava o controle (`travado`), para as portas aparecerem abrindo e fechando.
- **Interativos de pessoas:**
  - `npc` e `alvo: [x, y, z]`: (x, z) é o ponto de atendimento, usado no alcance; `alvo` é a cabeça da pessoa, usada para a frente, a bolha e o olhar;
  - ao abrir, `jogo` vira o boneco para a pessoa e usa `cameraConversa`, que respeita paredes com `colisao.raio`; ao fechar, `cam3.continuarDe` retoma sem salto;
  - o painel ganha a classe `conversa` (diálogo na base da tela).
- **Anexos com `y`:**
  - criam nichos ou corredores num pavimento superior, sem piso próprio (a laje já existe) e com paredes que colidem só naquele pavimento;
  - as portas podem ficar no fundo (`lado: 'fundo'`, de/ate em x);
  - anexos do térreo colidem só no térreo.
- **Sombras:** móveis com `nivel: 'superior'` apoiados no piso do 1º andar também recebem sombra.
- **Câmera:** os limites incluem as áreas do 1º andar, por isso a câmera não é travada em x = 44 na ala leste.

## 3º andar e recursos novos da planta (25/11/2026)

- **Um ambiente por andar:** o 3º andar é o ambiente `terceiro-andar` (piso em y = 0). O Hall continua com térreo e 1º andar.
- **Elevador entre ambientes:**
  - cada ambiente declara as paradas em `elevador.paradas[]` (`piso`, `y`, `z`, `chegada`);
  - `jogo.abrirElevador` acha a parada atual pela cota;
  - se o destino está no mesmo ambiente, só muda a cota;
  - se está em outro, chama `irPara(id, chegada, aoChegar)`, que troca de ambiente com o véu e abre as portas no destino;
  - os andares do painel ficam em `O.elevador.andares`;
  - `def.elevador.camChegada` (opcional, `{ yaw, pitch, dist }`): enquadramento da câmera ao chegar de elevador naquele ambiente; sem ele, vale o padrão (`CAM_ELEV` em `jogo.js`). O 2º andar usa o lado oeste.
- **Entrada e saves:** `Orvalho.ambientes.inicial` define onde o jogo começa; `Orvalho.ambientes.migracoes[id](save)` converte saves de um ambiente que mudou de lugar (o Lab avulso → Lab do 3º andar).
- **Recursos opcionais de `sala.js`** (o Hall e o Lab não precisam deles):
  - `pilares[].cor` e `pilares[].fora` (pilar externo, sem colisão);
  - `pisos: [{ r, cor, textura: 'madeira' }]`: piso sobreposto;
  - `fechadas: [{ nome, r }]`: salas não navegáveis, excluídas de `limites.dentroDaSala` (usado pelos testes);
  - `anexos[].aberto` (09/12/2026): área navegável a céu aberto (calçada e estacionamento do Hall), sem piso, forro nem paredes; o limite vem de `alturaPiso` e o teto é `pe`. Fica depois de anexos cobertos que se sobreponham a ela;
  - `portasAnimadas[].trancada`: folha de verdade que não abre; `comPortasAbertas` também não a abre;
  - painéis que chegam ao chão não colidem nos vãos de porta marcados `'vao'` (quem colide é a folha); vãos sem `'vao'` continuam sólidos;
  - paredes com textura (`textura: 'madeira'`): cada pedaço mostra o seu trecho da textura da parede inteira (UV contínuo).
- **Lab:**
  - o 3º andar importa a mobília, os eletrodutos, as luminárias, os vãos das janelas e as interações de `ambientes/lab-ia/lab-ia.js` com uma rotação de −90° (`x = 30,2 − z_lab`, `z = 3,0 + x_lab`, na planta);
  - itens marcados `fora`/`paisagem` e interações `soAvulso` são tratados à parte.

## Descarte e desempenho

Geometrias, materiais e texturas criados por um ambiente são guardados e descartados na troca. Não há sombras em tempo real nem pós-processamento.

Montagem para desenhar pouco (11/12/2026; detalhes, medições e regras em `DESEMPENHO.md`):

- **Gelatina "assada"** (`src/boneco/gelatina.js`): o mesmo material da gelatina, com a paleta numa textura pequena e o degradê e o contorno por vértice. Peças de cores e tipos diferentes cabem numa malha só, com a mesma imagem.
- **Lotes estáticos** (`src/mundo/lotes.js`, chamado por `sala.js`): móveis e peças de gelatina paradas viram uma malha por célula de 8 m e pavimento (mais o contorno), recortada pela câmera e ocultada atrás de paredes sólidas. Os opacos de `std()` se juntam pela assinatura do material.
- **Bonecos com ossos** (`O.lotes.assarBoneco`): o corpo dos NPCs e do Benben vira poucas `SkinnedMesh` cujos ossos são as próprias peças; as peças continuam na cena (animação, obstáculos da selfie), só fora do desenho. Cabeça dos NPCs, cabelo, cúpula e rosto do Benben seguem como eram.
- **Carregamento:** `jogo.js → aquecer()` compila e envia tudo para a GPU atrás do véu.
- **Qualidade:** `src/mobile/desempenho.js` (perfis e ajuste pela medição) e `?debug=performance` (painel).

## Compatibilidade a preservar

- three.js deve permanecer na r149 enquanto os shaders atuais forem usados.
- O mundo mexe no `player.root`; animações do avatar mexem no grupo interno.
- O Lab não declara níveis, então mantém o comportamento de piso único.
- Não introduzir bundler ou módulos sem rever o suporte a `file://` e a CSP futura.
