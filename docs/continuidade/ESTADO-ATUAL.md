# Estado atual do Orvalho

> **Domínio definitivo (09/12/2026):** jogo em <https://virtual.poloinovale.com.br/>, repositório `LabIA-Inovale/Inovale-Virtual` (antes `millerinds/Orvalho`). Os endereços antigos redirecionam e os dados locais vêm junto pela página `/Orvalho/` (ver `PUBLICACAO.md`).

> **Desempenho (11/12/2026, branch `perf/ultimate-optimization`, aguardando validação no notebook Avell antes de publicar):**
> - ~70% menos chamadas de desenho com a mesma imagem (lotes estáticos, gelatina assada, NPCs e Benben com ossos), menos CPU e lixo no laço, sem engasgo depois das trocas de ambiente;
> - perfis Automática, Ultraleve, Desempenho, Equilibrada e Alta qualidade; a Automática começa em ~1,6 Mpx e só reduz quando o custo medido do jogo justifica (os 30 FPS viraram último recurso);
> - painel `?debug=performance`; números, método e limites em `DESEMPENHO.md`.

> **Estacionamento livre, logos limpas e Fundação CETEPI (09/12/2026, branch `feat/estacionamento-livre`):**
> - **área externa navegável:** o Benben anda pela calçada da fachada (x −1,1 a 55,1), pelas vagas e pelo corredor do estacionamento (até z −17,7) e pelo acesso lateral. Anexos `aberto: true` (sem piso, forro nem paredes; teto alto) definem a área; gramados e rua ficam fora. Colidem carros, canteiros das árvores, pilares da fachada, postes e a placa "Inovale"; os antigos limites da calçada coberta saíram;
> - **logos da parede de parceiros:** os PNGs/WebPs tinham fundo branco preso nos miolos das letras e halo branco na borda. As ilhas brancas fechadas viraram transparência e o halo foi desfeito (color-to-alpha só na borda). Os brancos da marca (letras da FIESC, placa da SINDIMEC, bandeiras) ficaram;
> - **Fundação CETEPI:** logo oficial do site do Polo (`logos/parceiros/cetepi.webp`, marca branca sobre o azul da fundação) na laje, ao lado da logo da Rede de Centros.

> **Inovale Virtual (09/12/2026, branch `feat/inovale-virtual`):**
> - **nome exibido:** a experiência passou a se chamar **Inovale Virtual** em tudo o que o visitante vê (título, menu, instalação do PWA, HUD, carregamento, modo foto e compartilhamento, card do Lab, avisos). Os nomes internos (`window.Orvalho`, chaves `orvalho-*` do `localStorage`, repositório, URL `/Orvalho/`) continuam iguais, para não quebrar saves, cache nem publicação;
> - **FinSafe BPO:** sala da fachada vizinha ao BRDE (x 49,4–54,9; vidro z 5, porta x 50,2–51,1), com letreiro sobre a porta, marca no vidro (verde da marca oficial, `logos/empresas/finsafe.webp`) e card `{ empresa: 'finsafe' }`;
> - **estacionamento:** saíram os carros do lado direito de quem olha o prédio (x < 12,9); os da esquerda ficaram. Placa "Inovale" (`placa-inovale`, 1,30 m, marca oficial do Polo) na calçada diante do canteiro da árvore oeste (10,2; −4,06), sem colisão;
> - **Rede de Centros:** a faixa da laje (X46) e a coluna do vidro do ACIOC mostram a logo oficial da Rede Catarinense de Centros de Inovação (`logos/parceiros/rede-catarinense.webp`) no lugar do texto.

> **Identidade sonora (09/12/2026, branch `feat/identidade-sonora`):**
> - **trilha:** 8 faixas instrumentais CC0 (~21 min), em ordem aleatória com crossfade; não reinicia ao trocar de andar, abrir card, usar o elevador ou entrar no VR;
> - **efeitos:** Kenney CC0 mais sons sintetizados originais, com áudio espacial por andar;
> - **personagens:** reagem à conversa e ao esbarrão (olhar, aceno, surpresa, brilho e som curto, sem voz);
> - **controles:** chave de som no menu, painel no HUD (mudo e três volumes), créditos musicais, painel no VR (grip esquerdo);
> - leia `IDENTIDADE-SONORA.md` e `docs/audio/LICENCAS-AUDIO.md`. Validado em emulação e no navegador do computador, não num headset físico.

> **Visita guiada (08/12/2026, branch `feat/visita-guiada`):**
> - menu inicial com "Exploração livre" (o fluxo de sempre), "Visita guiada" e, com headset, "Visita guiada em VR";
> - 15 pontos, da fachada ao Lab IA, num roteiro único (`src/dados/visita-guiada.js`) para computador, celular e VR;
> - sem andar, elevador nem analógicos: olhar ao redor e avançar (botão, setas ou gatilho), voltar (botão, ← ou A/X);
>   transição por vinheta + fade, sem mover a câmera;
> - a visita não grava; a exploração livre segue do ponto salvo;
> - leia `VISITA-GUIADA.md`; validado em emulação (`npm run teste:visita`), ainda não num headset físico.

> **Modo VR / WebXR (08/12/2026, branch `feat/webxr-integracao`):**
> - porte seletivo do Orvalho-VR (Kalil Massignani da Rosa) para `src/xr/`; documentação em `docs/vr/INTEGRACAO-WEBXR.md` (estado atual) e os originais do Kalil em `docs/vr/`;
> - "Entrar em VR" só com `immersive-vr` disponível; Quest Browser é `headset` (não exige o PWA); Benben em 1ª pessoa (só os braços, nas mãos), altura dos olhos rastreada;
> - locomoção suave/teleporte, giro por passos/suave, laser, sentar, cards institucionais em VR (`src/xr/painel.js`, mesmo conteúdo do painel da tela), elevador nos quatro pavimentos dentro da mesma sessão;
> - laço único por `renderer.setAnimationLoop`; otimizações do VR só durante a sessão (células de móveis, contornos até 10 m, outro pavimento até 25 m, vidros numa passada);
> - validado em emulação (`npm run teste:vr`, IWER); a validação física é no Meta Quest.

> **Benben, câmera e conteúdo institucional (08/12/2026, branch `feat/bem-bem-v3`, ainda não publicado):**
> - **personagem único:** o Benben (`src/boneco/benben.js`, portado de `benben-chibi (2).html`), 1,30 m, colisor 0,305 m; começa na calçada coberta da entrada principal. Não há mais escolha de corpo, cores, acessórios nem provador (`src/ui/provador.js` removido); saves antigos continuam valendo (posição, andar, câmera) e as chaves `orvalho-avatar-*` são ignoradas;
> - **câmera:** spring arm com sphere cast aproximado (3 raios), recolhe na hora e volta com histerese, teto amostrado a cada 25 cm, vista alta em espaço curto e o Benben some se a câmera chegar perto demais. Canais em `colisao.js`: limites de navegação (`segmento(..., { cam: false })` e caixas comuns) não barram a câmera; peças com `topo` (mureta) só barram abaixo dele; `def.camera.area` libera o estacionamento;
> - **base institucional:** `src/dados/institucional.js` (empresas residentes, incubadas, parceiros, fonte e data de consulta) e `logos/` (logotipos oficiais, recortados). Os andares só citam o id. Cards: `{ empresa: id }`, `{ diretorio: 'Empresa incubada' }`, `{ parceiros: true }` (`src/mundo/interacao.js`);
> - **cenário:** porta principal sem montante no vão; estacionamento ampliado (só cenário); três banheiros por andar (Masculino, Feminino, PCD, sinalização ilustrativa); parede de parceiros na borda da laje junto à escada; 2º andar com cards só da Sancon e da Pronnus;
> - **volume externo e entorno (08/12/2026):** `ambientes/hall-inovale/volume-externo.js` (Street View e satélite em `referencia/entorno`, fora do Git): casca dos pavimentos superiores sem interiores; entorno leve no jogo e ampliado com `?cinema` (vídeo). Portas da Athostec e da Salus com o logotipo oficial; mureta de parceiros sem cartões brancos;
> - **VR:** integrado depois, na branch `feat/webxr-integracao` (ver o bloco do topo);
> - **testes incompatíveis com o personagem único:** `teste:avatar` (provador), as matrizes de corpo de `teste:primeiro`, `teste:mobile` (seção do jogo por corpo) e as variantes `--corpo` de `teste:navegacao`. Precisam ser reescritos para o Benben.

> **2º andar: recepção e circulação (07/12/2026, branch `segundo-andar/recepcao`):**
> - leia `EXPANSAO-SEGUNDO-ANDAR.md` (implementação) e `docs/segundo-andar/ANALISE-2O-ANDAR.md` (fotos S01–S14, vídeo, planta v0);
> - ambiente `segundo-andar`: recepção diante do elevador (SANCON, sala 204 · Pronnus, Safira, porta Marketing), corredor e nicho dos banheiros;
> - **privacidade:** nenhum interior de sala mobiliado; portas das salas trancadas; vidros do escritório e da frente da 204 jateados; pelo vidro, só o hall vazio e o letreiro da SANCON e a parede com a marca da Pronnus; áreas privadas fora da navegação e da câmera;
> - o elevador agora liga os quatro pavimentos; a câmera de chegada pode ser definida por andar (`def.elevador.camChegada`).

> **Celular e PWA (publicado em 02/12/2026, branch `feature/mobile-pwa`):**
> - no celular e no tablet o jogo só abre pelo app instalado (PWA); no computador nada muda;
> - joystick, câmera por arraste e pinça e botões de interagir, correr e pular, todos sobre os mesmos sistemas do computador;
> - service worker com cache por versão, funcionamento offline e aviso de atualização;
> - validado em emulação (`npm run teste:mobile`), ainda sem aparelho Android real. Ver `MOBILE-PWA.md`.

> **3º andar explorável e Lab IA integrado (25/11/2026, Fase B):**
> - leia `EXPANSAO-TERCEIRO-ANDAR.md` (implementação) e `docs/terceiro-andar/ANALISE-3O-ANDAR.md` (análise e planta v0);
> - o jogo começa no 3º andar (ambiente `terceiro-andar`), dentro do Lab, que agora é uma sala da fachada (planta x 25,4–30,2) com a porta para o corredor da SCL;
> - o elevador liga térreo, 1º e 3º andar (o 2º passou a existir em 07/12/2026, só recepção e circulação);
> - o Lab ficou com 6,0 × 4,8 m e com os materiais do prédio; o Lab avulso (`lab-ia`) continua registrado por compatibilidade;
> - empresas com nome legível: SCL Automação, Salus, Athostec e Unimed Meio Oeste SC (salas fechadas, vistas pelo vidro);
> - o PDF da raiz é a planta oficial do ático; conversão para o jogo: `x = 44 − x_pdf`, `z = 20 − y_pdf`.

> **Publicado em 31/10/2026:**
> - repositório <https://github.com/millerinds/Orvalho>;
> - jogo <https://millerinds.github.io/Orvalho/>;
> - Kalil (`KalilMassignaniDaRosa`) é colaborador com permissão write.
>
> Ver `PUBLICACAO.md`.

Data do handoff: 30/10/2026.

## Funciona

- Fluxo inicial, provador, Avatar Kit e persistência da aparência.
- Lab de IA navegável, com quatro interações, agora como sala do 3º andar (25/11/2026): a porta abre para o corredor e o elevador leva ao Hall.
- Hall navegável no térreo com os três corpos (Jujuba, Gota e Esguio).
- Cafeteria Pin na parede interna, na mesma linha do elevador e da escada de emergência.
- Nexo alinhada à parede interna e à passagem “Acesso às salas 1, 2 e 3”.
- Acesso às salas 1, 2 e 3 corrigido para a esquerda da Nexo, com maquete e fechamento envidraçado.
- Banheiros do térreo em corredor próprio, com portas em ambos os lados e PCD.
- Escada principal navegável: dois lances, patamar, chegada ao primeiro andar e descida.
- 1º andar refeito pelas fotos E01–E45, X46 e X47 (ver `EXPANSAO-PRIMEIRO-ANDAR.md`):
  - faixa interna com ACIOC Hub, núcleo, salas fechadas e Administrativo;
  - ala leste sobre o palco, com corredor de poltronas e Incubadora Joaçaba.
- O vidro do ACIOC fica na borda da laje e é visto do térreo; a Incubadora aparece por cima do palco.
- Portas de ACIOC, Administrativo, Incubadora e salas internas abrem quando o boneco se aproxima.
- Correções de 31/10:
  - a parede do térreo que cortava o 1º andar agora para na laje;
  - Administrativo com mesa de reuniões e sala interna (Dagliê na entrada, Danimara mais para dentro);
  - Incubadora refeita e sem nomes de empresas;
  - salas de podcast e servidor;
  - dois nichos de banheiro navegáveis;
  - elevador sem cintilação.
- 2ª rodada de 31/10:
  - Administrativo com sala de projetos, área de reuniões e sala de Dagliê e Danimara, com mais espaço para circular;
  - Incubadora sem sala isolada e com a porta externa norte funcionando;
  - salas de incubação com portas;
  - arte do elevador na ordem original;
  - nichos de banheiro refeitos;
  - portas das escadas de emergência abrindo para antecâmaras;
  - lixeiras fora do vão.
- Câmera acompanha a mudança de nível e respeita lajes/forros.
- Persistência de `x`, `y`, `z`, ambiente e câmera.
- Quatro assentos interativos nos arcos.
- NPCs Keila, Dagliê e Danimara construídos pelo mesmo sistema do avatar:
  - cada um tem um ponto de atendimento à frente, com "E · Conversar";
  - durante a conversa, a câmera enquadra a pessoa por cima do ombro e o diálogo fica na base da tela.
- Keila atende pela frente do balcão da recepção.
- Elevador interativo entre térreo e 1º andar, mantendo aparência e câmera:
  - folhas que abrem e fecham e cabine visível nos dois pavimentos;
  - painel lateral com visor e seta de viagem.

## Parcial ou propositalmente limitado

- As divisas e dimensões do 1º andar são estimadas pelas fotos, pois não há planta oficial do pavimento.
- A largura da ala leste (11 m) conflita com os 44 m do PDF do ático.
- Salas das empresas e salas fechadas do corredor não são navegáveis.
- A Nexo permanece fechada. O volume visível e os móveis documentados foram preservados, sem criar usos ou salas adicionais.
- A porta envidraçada no fim do corredor dos banheiros é fechada.
- 3º andar: salas das empresas e salas sem foto ficam fechadas (vistas pelo vidro); o salão do fundo tem interior neutro; as escadas de emergência não ligam os andares (ver `EXPANSAO-TERCEIRO-ANDAR.md`).
- Medidas verticais e profundidade do térreo continuam estimadas por fotos.
- Logos de terceiros continuam genéricos; o logo INOVALE é aproximado.

## Pendente de referência externa

- Planta oficial do térreo e do 1º andar, sobretudo a largura da ala leste e as divisas entre núcleo, salas e Administrativo.
- Fotos do interior das salas fechadas do corredor e da ordem real das salas das empresas.
- Medidas com trena: profundidade do hall, pé-direito, nível do primeiro andar e largura/comprimento da escada.
- Medidas do 3º andar com trena (profundidade do Lab, largura do corredor), uso e extensão do salão e nomes ilegíveis das salas A, B e X.
- Arquivo oficial do logo INOVALE e autorização para marcas de terceiros.
- Conteúdo institucional definitivo dos painéis marcados como demonstração.

## Fontes de verdade

- Cena: `ambientes/hall-inovale/hall-inovale.js`.
- Planta atualizada: `docs/hall/planta-hall-v2.json` (v2.1, com térreo e 1º andar) e índice E01–E45 + X46/X47 em `docs/hall/indice-fotos-primeiro-andar.txt`.
- Planta visual: `docs/hall/planta-hall-v2.svg` e `.png`.
- Motor de níveis: `src/mundo/sala.js`, `src/mundo/colisao.js`, `src/mundo/jogo.js` e `src/mundo/camera.js`.
- Resultados automatizados: `testes/relatorio-navegacao-*.json` e `testes/relatorio-fluxo-avatar.json`.
