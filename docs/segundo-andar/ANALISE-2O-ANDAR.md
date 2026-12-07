# 2º andar: análise do material e reconstrução (07/12/2026)

Escopo, por restrição definitiva do pedido: só a **recepção e a circulação autorizadas**. Nenhum interior de sala é
modelado. As portas das empresas ficam fechadas, trancadas e sólidas. A câmera e o jogador não entram nas áreas
privadas. Nenhuma textura reproduz documento, tela ou pessoa.

## 1. Material de referência (fora do Git)

| Item | Onde fica (local) | Observação |
|---|---|---|
| 14 fotos (01/12/2026, 13h05) | `referencia/fotos-segundo-andar/zip/` → renomeadas `numeradas/S01–S14.jpeg`; índice em `indice-fotos.txt` | 3 fotos de 1296×972, 11 de 1600×1204 |
| Vídeo (volta de ~180° a partir da porta do elevador) | `referencia/fotos-segundo-andar/video.mp4` (cópia do arquivo da raiz) | H.264, 848×478, 355/12 ≈ 29,6 qps, 45,67 s, com áudio AAC |
| Quadros | `frames/todos/f0001–f1350.jpg` | 1350 quadros extraídos (o cabeçalho declara 1340) |
| Folhas de contato | `frames/folhas/folha01–06.jpg`, `nitidez.csv`, `melhores.txt` | o quadro mais nítido de cada 0,5 s (90 quadros), por variância do laplaciano |
| Quadros-chave | `frames/chave1.jpg`, `chave2.jpg` | f0007, f0300, f0510, f0700, f0846, f0947, f1059, f1206 |
| Guinada estimada | `frames/guinada.csv` | ORB + homografia entre quadros, FOV horizontal assumido de 75° |

O vídeo e os pacotes locais (`*.mp4`, `*.7z`, `*.bundle`) entraram no `.gitignore` (antes o `.mp4` da raiz podia ir
para um commit por engano). Nenhuma foto, quadro ou vídeo é publicado: as marcas são desenhadas em código.

## 2. Diagnóstico do vídeo

- Quem filma sai do elevador e fica em x ≈ 13,3–14,3, z ≈ 13,4 (coordenadas da planta).
- O giro é **horário**: começa de frente para −x (venezianas "acesso restrito", porta da escada, extintor, pilar lilás e o
  vidro do escritório), passa por −z (porta 204, vidros cinza com o banner, sala Safira, poltronas azuis, frente da
  SANCON) e termina em +x (corredor dos banheiros), voltando ao elevador.
- Guinada estimada: 0° no início, ~45° em 14,3 s, ~90° em 28,6 s, ~174° em 41 s. Os últimos segundos têm translação (a
  pessoa anda para o elevador) e não entram na estimativa.
- Uma panorâmica costurada não foi usada como referência de medida: a translação e o FOV desconhecido distorcem as
  bordas. A sequência e a orientação, porém, ficaram inequívocas e conferem com as fotos.

## 3. Mapeamento dos elementos

Legenda: **C** confirmado (PDF + foto, ou duas fotos coerentes) · **E** estimado (uma foto, medida deduzida) · **D** desconhecido.

| Elemento | Posição (planta) | Status | Fontes | No jogo |
|---|---|---|---|---|
| Núcleo com revestimento "madeira" | frente em z 14,5, x 9,85–26,17 | C | PDF + S01, S04, S08, S13 | igual ao 3º andar |
| Veneziana dupla com placa laranja "acesso restrito" | x 10,15–11,6 | C | S08, S12, S13 | porta da parede, fechada |
| Extintor junto à escada | x ≈ 11,8 | E | S08, S13 | móvel `extintor` |
| Porta da escada de emergência (bonecos laranja) + SAÍDA | x 12,02–12,96 | C | S08, S13, vídeo | trancada; antecâmara sem acesso |
| Placa verde de coleta seletiva + 2 lixeiras | x ≈ 13,3 | C | S01, S04, S08 | placa sem texto (ilegível) |
| Elevador "A INOVAÇÃO ABRE PORTAS" + faixa tátil | x 13,75–14,85 | C | S01, S04, S08 | parada 2 do elevador |
| Porta-guarda-chuva, tubo preto, álcool em gel, aviso "não use o elevador", tampa branca | x 15,1–16,4 | C | S01, S06 | móveis e placas |
| Nicho dos banheiros, placa-bandeira (Masculino/Feminino/Cadeirante/Copa) | x 19,4–21,2 | C (largura) / E (fundo 2,0 m) | S02, S03 | anexo navegável; portas fechadas |
| Porta "masculino" (boneco laranja) no lado leste do nicho | — | C | S02 | arte `banheiro-masculino` |
| Duas portas no lado oeste do nicho | — | E (placas ilegíveis) | S03 | portas lisas |
| Quadros elétricos brancos no fundo do nicho | — | E | S02 | placas |
| Hidrante com extintor, tubos vermelhos | x 21,9–22,5 | C | S02, S03 | móveis + tubos |
| Veneziana dupla e porta da escada (leste) | x 22,83–25,7 | C | S02 | iguais ao 3º andar |
| Porta branca com leitor de cartão, bandeira e lateral jateadas (fim do corredor) | x 26,17 | C | S02 | porta da parede, fechada |
| Parede cinza do corredor | z 12,6, x 18,3–26,17 | E | S02, S03 | painel |
| Corredor de 1,9 m | z 12,6–14,5 | E | S01–S03 | área pública |
| Pilar redondo lilás | (10,03; 11,96) | C | S12, S13 | pilar |
| Vidros do escritório aberto (2 + 2), porta "Marketing" | x 9,85, z 9,9–14,5 | E | S07, S12, S13 | **jateados por inteiro**; porta trancada |
| Porta 204 (vidro, placa preta "204" com canto laranja), luz verde na bandeira | x 10,0–10,9, z 9,9 | C | S05, S14 | porta trancada; só a parede da marca atrás |
| Marca "pronnus / tecnologia" na parede escura com faixa diagonal | atrás da porta 204 | C (marca) | S14 | parede a 0,2 m do vidro |
| 3 vidros jateados cinza + banner SANCON ("O incrível não está apenas no selo. Está nas pessoas que constroem essa história.") | x 10,9–12,7 | E | S05 | faixas + móvel `banner-sancon` (sem o selo) |
| Painel jateado "Safira" + porta branca | x 12,75–14,05 | E | S05, S09 | porta trancada; o interior aberto em S09 **não** é modelado |
| Frente de vidro da SANCON com película de chevrons, porta de vidro | x 15,0, z 9,9–12,6 | E | S05, S06, S08 | porta trancada |
| 2 poltronas azuis encostadas no vidro | x 14,5, z 10,5 e 11,3 | C | S05, S06, S08 | assentos (sentar/levantar) |
| Tapete "Juntos, transformamos o tempo em resultados" | diante da porta da SANCON | C | S06 | móvel `tapete-sancon` |
| Letreiro SANCON (azul-marinho, "A" laranja, ®, luz quente por trás) | parede em x ≈ 18,3 | C (marca) / E (posição) | S06, S11 | placa na parede cinza, vista pelo vidro |
| Vidro da SANCON voltado para o corredor | z 12,6, x 15,0–18,3 | E | S01, S03, S06 | painel com película |
| Pilares (18,04; 11,96) e (26,02; 11,96) | malha do PDF | E | — | dentro da SANCON: não mostrados |
| Forro modular com placas de LED, porcelanato claro de 0,9 m | — | C | todas | sala |
| Cota do piso +8,4 m, pé-direito 2,7 m | — | E | — | o andar é um ambiente próprio (y = 0) |

### Excluído de propósito
- Tudo o que está **dentro** das salas (SANCON, escritório aberto, 204, Safira e as demais): mobiliário, equipamentos,
  telas, avisos, documentos e pessoas. Por privacidade, este documento (que fica num repositório público) também não
  descreve esses interiores.
- Decoração de Natal, o selo de certificação do banner e textos pequenos ilegíveis (viram linhas cinzas).

## 4. Decisões de privacidade

1. Vidros que dariam para dentro das salas (escritório aberto, frente da 204) são **jateados de alto a baixo**, com uma
   parede neutra logo atrás. No real, a película cobre só a faixa baixa.
2. A SANCON mostra, pelo vidro, um **hall vazio** (piso de carpete) e a parede cinza com o letreiro. É o que a recepção
   do andar vê, sem o mobiliário interno. A área inteira é `fechadas`: não navegável.
3. A porta de vidro da 204 deixa ver só a parede escura com a marca da Pronnus, colocada 0,2 m atrás do vidro (S14).
4. Todas as seis portas animadas são `trancada`. As portas de parede (venezianas, fim do corredor) e as do nicho são
   fixas.
5. A câmera não alcança as áreas privadas: o vidro e as paredes barram o recuo. O teste força quatro enquadramentos para
   dentro e confere.
6. Nenhuma foto, quadro de vídeo ou áudio é publicado: as marcas são desenhadas em código e as referências ficam fora do
   Git (`.gitignore`).

Revisão de 07/12/2026: na auditoria final, as marcas internas foram retiradas e todos os vidros, jateados por inteiro.
A pedido do responsável, tudo voltou à forma acima.

Revisão posterior (07/12/2026), a pedido do responsável: os itens 1 a 3 foram substituídos. Os vidros são
transparentes, com só as películas reais, e as salas têm interiores simulados (não são reproduções dos espaços reais).
Os itens 4 a 6 continuam valendo. Detalhes em `docs/continuidade/EXPANSAO-SEGUNDO-ANDAR.md`.

## 5. Comparação visual

As capturas do jogo, tiradas dos mesmos pontos de vista das fotos, ficam lado a lado em `docs/segundo-andar/comparacoes/`
(fora do Git). Nove pares: S01 e S02 (corredor), S03 (corredor, de volta), S05 (frente sul), S06 (SANCON), S08 (elevador), S12 e S13
(lado oeste, pilar lilás) e S14 (porta 204). Os pontos de vista de S01, S06 e S14 foram refeitos na auditoria final para
casar com as fotos. As diferenças são de propósito: vidros do escritório e da 204 jateados, interiores sem móveis e nenhuma decoração de
Natal. Fica estimada a largura dos módulos de vidro.
