# 2º andar: recepção e circulação

Data: 07/12/2026 (Claude). Base: fotos S01–S14 e o vídeo de ~180° gravado na saída do elevador (fora do Git), cruzados
com o núcleo do PDF do ático. Análise completa: `docs/segundo-andar/ANALISE-2O-ANDAR.md`. Planta:
`python3 docs/segundo-andar/gerar-planta-2o-andar.py docs/segundo-andar` (gera JSON, SVG e PNG, fora do Git).

## Resumo

- **Ambiente novo:** `segundo-andar`, em `ambientes/segundo-andar/`. Arquivos:
  - `moveis-segundo.js`: artes e móveis;
  - `segundo-andar.js`: a planta;
  - `conteudo.js`: os painéis.
- **Elevador:** os quatro pavimentos estão habilitados. A chegada ao 2º andar fica diante da porta, de costas para a cabine (rumo π, voltado para a recepção).
- **Câmera de chegada:** cada ambiente pode definir a sua em `def.elevador.camChegada` (`src/mundo/jogo.js`, `camElev`).
  - No 2º andar ela fica do lado oeste, porque o lado padrão daria no vidro da SANCON.
  - Os outros andares continuam com o enquadramento antigo.
- **Escopo restrito por privacidade:**
  - só a recepção diante do elevador, o corredor dos banheiros e o nicho;
  - todo o resto é `fechadas`: não navegável, sem móveis e fora do alcance da câmera.

## Coordenadas

- **Coordenadas dos dados:** os números de `segundo-andar.js` estão nas coordenadas da planta do prédio (as do Hall e do 3º andar).
- **Conversão:** **ambiente = planta − (9,85; 9,9)**.
- **Retângulo do ambiente:** x 9,85–26,17 × z 9,9–14,5.
- **Áreas:**
  - recepção: x 9,85–15,0;
  - corredor: z 12,6–14,5, até x 26,17;
  - nicho dos banheiros: anexo x 19,4–21,2 × z 14,5–16,5.
- **Piso e pé-direito:** piso em y = 0. A cota real estimada é +8,4 m; o pé-direito, 2,7 m.
- **Ponto de chegada** (ambiente): (4,45; 3,25), rumo π.

## O que existe (e o que não existe)

| Área | No jogo |
|---|---|
| Núcleo (z 14,5) | o mesmo do 3º andar, conferido nas fotos. Inclui: veneziana com placa laranja; escada oeste (trancada, com antecâmara); lixeiras e placa de reciclagem; elevador com faixa tátil; guarda-chuva, álcool em gel, "não use o elevador"; nicho dos banheiros com placa-bandeira; hidrante e extintores; veneziana; escada leste (trancada) |
| Lado oeste (x 9,85) | vidros jateados e o pilar lilás. A porta **Marketing** está trancada. O escritório aberto não é modelado |
| Frente sul (z 9,9) | a porta **204** é de vidro e está trancada; atrás dela fica só a parede da marca Pronnus. Há 3 vidros cinza com o banner SANCON e o painel "Safira" ao lado da porta branca, também trancada |
| SANCON | frente de vidro com película e porta de vidro trancada. Duas poltronas azuis (sentar/levantar) e o tapete com a frase. Pelo vidro: só um hall vazio e a parede com o letreiro |
| Fim do corredor | porta branca com leitor de cartão, trancada |

**Não modelado (de propósito):** qualquer interior de sala mobiliado, pessoas, telas, documentos, a decoração de Natal
e o selo do banner. Pelo vidro aparecem só o hall vazio e o letreiro da SANCON e a parede com a marca da Pronnus. Ver a seção 4 da análise para as decisões que o responsável pode rever.

## Testes

- **Como rodar:**
  - `npm run teste:segundo` roda `node testes/navegacao.js --ambiente=segundo-andar` com os três corpos;
  - o mesmo cenário está em `npm run teste:tudo`.
- **O que o cenário cobre:**
  - auditoria de colisores e larguras: recepção ≥ 2,5 m e ≥ 2,0 m, saída para o corredor ≥ 1,4 m, corredor ≥ 1,7 m;
  - cobertura de 100% do piso público. As antecâmaras atrás das portas trancadas ficam fora da conta (`semAcesso`);
  - percurso pelo teclado com as 5 interações (SANCON, Sala 204 · Pronnus Tecnologia, Safira, elevador e banheiros);
  - as duas escadas trancadas;
  - seção 10:
    - as 6 portas animadas trancadas e sólidas;
    - empurrar 7 vidros e portas não atravessa;
    - áreas privadas sem piso e sem caminho;
    - a câmera não entra na SANCON nem na 204 (4 enquadramentos forçados);
    - nenhum móvel dentro de sala privada;
    - nenhum vão de porta sem folha;
  - seção 11: as duas poltronas;
  - seção 12: autosave e "continuar" com `y`;
  - seção 13:
    - elevador 2 ↔ T, 2 ↔ 3 e 2 ↔ 1, com a aparência preservada;
    - câmera de chegada fora da SANCON;
    - as portas fecham sozinhas;
    - **sem vazamento de memória**: as contagens de geometrias e texturas são iguais depois de 2 → 3 → 2 → 1 → 2.
- **Testes antigos atualizados:**
  - os seletores do elevador agora bloqueiam só o andar atual (`navegacao.js` no Hall e no 3º andar, `primeiro-andar.js`);
  - o título do painel do elevador passou a "Térreo, 1º, 2º e 3º andar".

## Pendências

- **Confirmar com o responsável:**
  - x 15,0 da frente da SANCON e x 18,3 da parede da marca;
  - larguras dos módulos da frente sul;
  - fundo do nicho;
  - placas das duas portas oeste do nicho.
- **Textos oficiais:** SANCON, Pronnus e Safira estão com `demo: true` em `conteudo.js`.
- **Privacidade:** portas fechadas e inacessíveis, nenhum interior mobiliado e nenhuma foto, vídeo ou áudio publicado.
  As marcas vistas pelo vidro (SANCON, Pronnus) voltaram a pedido do responsável (07/12/2026).
