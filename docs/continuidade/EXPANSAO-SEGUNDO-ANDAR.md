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
- **Escopo navegável:**
  - só a recepção diante do elevador, o corredor dos banheiros e o nicho;
  - as salas ficam trancadas e fora da navegação (`fechadas` ou fora do retângulo do ambiente);
  - pelos vidros, agora transparentes, aparecem interiores simulados (seção "Interiores simulados").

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
| Lado oeste (x 9,85) | vidros transparentes com o adesivo de triângulos e o pilar lilás. A porta **Marketing** (vidro) está trancada. Atrás: o escritório aberto simulado |
| Frente sul (z 9,9) | a porta **204** é de vidro e está trancada; atrás dela, a divisória com a marca Pronnus e a sala simulada. Vidros transparentes com o banner SANCON e o painel "Safira" ao lado da porta branca, também trancada |
| SANCON | frente de vidro com película e porta de vidro trancada. Duas poltronas azuis (sentar/levantar) e o tapete com a frase. Pelo vidro: o balcão de atendimento sob o letreiro, o corredor interno à esquerda dele e o escritório |
| Fim do corredor | porta branca com leitor de cartão, trancada |

## Interiores simulados (revisão de 07/12/2026)

A pedido do responsável, as restrições de privacidade foram revistas: os vidros voltaram a ser transparentes (só as
películas reais ficam: faixa e triângulos do escritório, chevrons da SANCON, painel "Safira") e as salas ganharam
interiores **simulados**. Não reproduzem os espaços reais (não há foto de dentro) e não têm pessoas, documentos, telas
com conteúdo nem nomes.

- **Onde:** fim de `segundo-andar.js` (bloco "interiores simulados"); função `sala()` cria piso e forro.
- **Escritório aberto** (x 5,4–9,85): duas ilhas de estações, armários, plantas e janelas com céu.
- **Sala 204** (x 9,9–12,75, z 6,6–9,96): divisória com a marca Pronnus atrás da porta, estações e armário.
- **Safira** (x 12,75–15,0, z 6,6–9,96): mesa de reunião para seis e TV.
- **SANCON:** balcão `balcao-sancon` sob o letreiro, sofá de espera e plantas. A parede do letreiro vai de z 10,15 a
  12,6; à esquerda dela (z 9,0–10,15) o corredor interno, com portas, quadro e janela no fundo. Uma divisória de vidro o
  separa do escritório (estações).
- **Regras:** tudo fica fora da área navegável; as portas seguem trancadas e os vidros seguem sendo a colisão.
  Móveis com assento (sofá) entram sem os assentos (`sofa-espera`), para não aparecer "Sentar" através do vidro.
- **Mantido:** alturas de parede, forro e portas, piso e estrutura do prédio.

**Não modelado:** pessoas, documentos, telas com conteúdo, a decoração de Natal e o selo do banner.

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
    - móveis dos interiores simulados fora da área navegável e sem assentos;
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
- **Privacidade:** portas fechadas e salas inacessíveis; nenhuma foto, vídeo ou áudio publicado. As marcas e os
  interiores simulados vistos pelo vidro foram autorizados pelo responsável (07/12/2026).
