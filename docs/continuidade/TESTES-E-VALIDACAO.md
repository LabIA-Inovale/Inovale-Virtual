# Testes e validação

Data: 30/10/2026.

> **Visita guiada (08/12/2026):** `npm run teste:visita` cobre só o modo novo: computador, celular (Pixel 7 deitado, app
> instalado simulado) e VR pelo IWER (Meta Quest 3). Confere menu, os 15 pontos e as trocas de pavimento, avanço e retorno (um
> aperto = uma etapa), bloqueio da locomoção, encerrar, fim, repetir, exploração livre, menu e o ponto salvo intacto. Tudo em
> emulação; ver `VISITA-GUIADA.md`.

## Desempenho (11/12/2026, branch `perf/ultimate-optimization`)

Suíte inteira rodada na main e na branch, nas mesmas condições, e as falhas comparadas linha a linha:

- **Iguais na main e na branch (já existiam):** `fluxo-avatar` (espera o provador antigo; hoje só há o Benben),
  `navegacao` dos três andares e do Lab (títulos de cards renomeados no conteúdo, ex.: "Projeto de exemplo A" → "Benben",
  "Salus" → "Salus · Dermatoglifia", e a largura de 1,12 m do corredor do Lab), `primeiro-andar` (Keila, Dagliê e
  Danimara), `mobile` (nome do manifest e o elevador no celular, que interrompe a seção seguinte).
- **Só na main:** `vr` (2 falhas) e portas da entrada no Hall com o corpo esguio (intermitente). Na branch passam.
- **Diferença de tempo, não de desenho:** na parada "sala Nexo" o teclado para o boneco alguns centímetros adiante numa
  das cópias; as duas falham contra o nome antigo "Sala Nexo".
- **`testes/mobile.js` corrigido:** o servidor do teste cortava `'/Orvalho'.length` do caminho `/Inovale-Virtual/` e
  respondia 404 a tudo (a suíte parava na segunda seção desde a troca de repositório); a regra da resolução inicial da
  Automática passou a ~1,6 Mpx; e a checagem dos controles espera o véu da troca de andar em vez de 300 ms fixos.
  Seções de cache e de desempenho: passam na branch (na main, a de desempenho falhou por 1 objeto a mais).
- `vr` e `visita`: tudo certo na branch, depois de corrigir as mãos do VR (clonam o braço do Benben assado).
- Sem suíte: `node testes/benchmark.js` e `node testes/comparar-imagem.js` (resultados em `DESEMPENHO.md`).

## Linha de base antes das alterações

Comando: `npm run teste:tudo` na configuração anterior.

- Lab/Jujuba: passou.
- Hall/Jujuba: passou.
- Hall/Gota: passou.
- Console: sem erros.

## Suíte atual

`npm run teste:tudo` executa o fluxo de personalização e seis cenários de navegação:

- primeira visita abre o provador;
- escolha e persistência de corpo/cor;
- Cancelar descarta a edição durante o jogo;
- Salvar atualiza o avatar e o raio do colisor;
- Continuar restaura aparência e ambiente.

| Ambiente | Jujuba | Gota | Esguio |
|---|---:|---:|---:|
| Lab de IA | passou | passou | passou |
| Hall do Inovale | passou | passou | passou |

Para a expansão E01–E45, `npm run teste:primeiro` executa uma matriz focada nos três corpos. Em 30/10/2026 ela passou com Jujuba, Gota e Esguio, incluindo elevador nos dois sentidos, folga nos três ambientes, NPCs, empresas confirmadas e console. O relatório fica em `testes/relatorio-primeiro-andar.json`.

Resultado final: sete cenários passaram (fluxo do avatar + seis combinações ambiente/corpo), sem erro de console. No Hall, os três corpos alcançaram 100% da área livre calculada; a escada chegou a `y = 4,20 m`, a câmera a `y = 6,71 m`, e o desempenho automatizado ficou em 121–122 fps no host de teste.

Além dos testes anteriores, o Hall passa a validar:

- percurso até a cafeteria corrigida;
- Nexo, acesso às salas à esquerda e corredor dos banheiros com portas nos dois lados;
- assentos do térreo e do primeiro andar;
- subida pelos dois lances e patamar;
- cota de +4,2 m no primeiro andar;
- câmera acima do piso superior;
- circulação lateral no corredor superior;
- tentativa de atravessar guarda-corpo e vidro;
- persistência e restauração de `y`;
- descida ao térreo;
- elevador térreo ↔ primeiro andar mantendo aparência e ambiente;
- seletor do elevador com só o andar atual bloqueado (o 3º passou a funcionar em 25/11/2026; o 2º, em 07/12/2026);
- ACIOC Hub, Incubadora e Administrativo com piso/folga navegáveis;
- cadastro dos NPCs Keila, Dagliê e Danimara;
- quatro empresas confirmadas na Incubadora;
- erros de console e desempenho.

## Estabilização de 02/12/2026 (Claude)

Antes: `npm run teste:tudo` parava no 2º passo, com 8 falhas no 3º andar (as mesmas nos três corpos, já presentes antes da limpeza de 02/12). No Hall, a parada da maquete falhava às vezes. Causas e correções no jogo: ver `EXPANSAO-TERCEIRO-ANDAR.md` ("Estabilização de 02/12/2026") e `CORRECOES-HALL.md` ("Bolha da maquete").

**Alterações em `testes/navegacao.js` (3º andar), com justificativa:**

- **Unoesc:** a parada "entre as cadeiras e a parede divisória" (alvo (36,0; 8,3)) é anterior à reorientação da 3ª rodada de 26/11; o ponto caiu sobre a cadeira do instrutor, encostada no quadro. Foi trocada por duas paradas na frente da sala atual: entre a 1ª fileira e o quadro (34,2; 7,9) e do outro lado da mesa do instrutor (38,6; 7,9). Elas exigem contornar a mesa do instrutor, e a largura "frente da sala" continua medida (1,70 m exigidos, 2,31 m livres).
- **Escadas de emergência:** desde a 2ª rodada de 26/11 as portas são `trancada` (decisão registrada). As paradas que exigiam entrar na antecâmara viraram:
  1. ida até a frente da porta, com o teclado;
  2. verificação `bloqueada`: a antecâmara existe (piso livre com folga maior que o colisor), o planejador não acha caminho, e empurrar a porta por 1,5 s deixa o boneco encostado nela (z entre 11,5 − r − 0,15 e 11,5 − r + 0,03), sem atravessar.
- **Nova função `empurrarAte`:** anda em direção a um ponto corrigindo a tecla pela câmera, como `dirigir`, por um tempo fixo.
- Nenhuma tolerância foi alterada e nenhuma verificação foi removida. A auditoria de colisores continua com 4 cm.

**Resultado:** três execuções consecutivas de `npm run teste:tudo`, mais `npm run teste:primeiro`:

| Execução | Duração | Verificações | Falhas |
|---|---:|---:|---:|
| 1 | 35 min | 1.351 | 0 |
| 2 | 35 min | 1.351 | 0 |
| 3 | 35 min | 1.351 | 0 |
| `teste:primeiro` | — | 21 | 0 |

A contagem é de verificações (linhas `✔`/`✘` de cada teste). As linhas de resumo do fim de cada cenário ("✔ tudo certo · relatório em…") não entram.

Depois das três execuções, a planta junto à porta dupla da Unoesc foi deslocada outra vez (ver `EXPANSAO-TERCEIRO-ANDAR.md`). Ela só existe no 3º andar, cujos três cenários foram rodados de novo na posição final: 160 ✔ e 0 ✘ por corpo, com a folha 2 da porta dupla tendo 0,39 m de folga.

- **Por cenário, em cada execução:**
  - fluxo do avatar: 8 ✔;
  - 3º andar: 160 ✔ por corpo, com 99,5% / 99,5% / 99,2% do piso alcançável;
  - Lab avulso: 32 ✔, 100%;
  - Hall + 1º andar: 277 ✔ por corpo, 100%.
- **Console:** sem erros nos 8 cenários.
- **Desempenho:** 61 fps (limite da tela); 3º andar com ~307 chamadas de desenho e 1,15 M triângulos; Hall com ~475 chamadas e 1,97 M triângulos.
- **Esguio no Hall:** além das três execuções, mais três rodadas avulsas passaram (277 ✔ cada).
- **Maquete:** 33 de 33 chegadas com a bolha nos três corpos; antes, cerca de 1/3 falhava.

## 3º andar e Lab integrado (25/11/2026, Claude)

`npm run teste:tudo` passou a rodar, nesta ordem:

1. fluxo do avatar;
2. 3º andar com Jujuba, Gota e Esguio (`--ambiente=terceiro-andar`);
3. Lab avulso (`--ambiente=lab-ia`);
4. Hall com os três corpos.

`npm run teste:primeiro` continua à parte. Scripts novos: `teste:terceiro` e `teste:lab`.

**Cenário do 3º andar** (`testes/navegacao.js`, coordenadas do ambiente = planta − (3, 3)):

- **Auditoria:** colisores dos móveis novos e do Lab importado contra a geometria visível (≤ 4 cm).
- **Larguras livres:** corredor da SCL, junto ao sofá azul, hall de estar, passagem da porta externa, salão e as quatro zonas do Lab.
- **Cobertura:** calculada com as portas que abrem abertas, sem atravessar as trancadas; as salas fechadas (`fechadas`) ficam fora.
- **Percurso real com o teclado:** monitores do Lab → saída pela porta → painel do Lab → SCL → porta dupla → salão → antecâmara da escada do lado do palco → nicho PCD → Salus → Athostec → estar → Unimed → elevador → antecâmara da escada do lado do café → passagem da porta externa → volta ao Lab, com as interações.
- **Portas:** as que abrem (Lab, porta dupla do salão, escadas de emergência) abrem perto e fecham longe; as trancadas (empresas, salas genéricas, SCL) continuam fechadas e sólidas.
- **Vidros e portas fechadas:** andar contra o vidro do Lab, da sala A, da SCL, da Unimed e contra a porta da Salus não atravessa.
- **Sem paredes invisíveis:** 11 pontos abertos com folga.
- **Vãos de porta:** todo vão de porta das divisórias tem folha.
- **Assentos:** sentar e levantar nos sofás do estar e no sofá azul.
- **Persistência:** autosave e "Continuar" no 3º andar; save antigo do Lab avulso abre o Lab do 3º andar.
- **Elevador:** 3º → térreo do Hall → 3º; 3º → 1º → 3º. Painel com o andar atual e o 2º bloqueados, chegada diante do elevador, aparência preservada, portas abrindo no destino e fechando sozinhas.
- **Console e desempenho.**

**Resultado em 25/11/2026** (rodado em blocos, porque a suíte inteira passa de 10 min nesta máquina): tudo passou, sem erros de console.

| Cenário | Jujuba | Gota | Esguio |
|---|---:|---:|---:|
| Fluxo do avatar | 9 ✔ | — | — |
| 3º andar + Lab integrado | 141 ✔ (167,9 m², 100%) | 141 ✔ (163,2 m², 100%) | 141 ✔ (184,5 m², 100%) |
| Lab avulso (6,0 m) | 33 ✔ (100%) | — | — |
| Hall + 1º andar | 253 ✔ (100%) | 253 ✔ (100%) | 253 ✔ (100%) |
| Matriz do 1º andar (`teste:primeiro`) | passou | passou | passou |

- No 3º andar, a folga mínima durante os percursos foi igual ao colisor nos três corpos: nenhuma penetração.
- Desempenho no host de teste:
  - 3º andar: ~250 chamadas de desenho e 0,95 M triângulos;
  - Hall: ~470 chamadas e 1,57 M triângulos;
  - os dois a 61 fps, que é o limite da tela desta máquina.

**Validação visual:** montagens foto × jogo (corredor, frente do Lab, estar, núcleo, salas, salão) e Lab antes × depois, em `docs/terceiro-andar/comparacoes/fase-b/`.

**Alterações em testes existentes:**

- O jogo começa no 3º andar: o teste só chama `irPara` quando o ambiente atual não é o pedido.
- O fluxo do avatar espera "Continuar" de volta no 3º andar.
- O seletor do elevador agora tem 2 botões desabilitados (o andar atual e o 2º), em `navegacao.js` e em `primeiro-andar.js`; o painel do elevador do Hall se chama "Térreo, 1º e 3º andar".
- O Lab avulso usa as coordenadas novas (6,0 m).
- **Defeito anterior corrigido no teste:** "vidro do 1º andar permaneceu sólido fora da porta" falhava já no `HEAD` original (z = 14,68 numa cópia limpa). O teste empurrava em x = 39, dentro do vão da porta do podcast, que abre desde a 3ª rodada de 31/10. Agora empurra em x = 40,5, no vidro fixo.

## Publicação (31/10/2026)

- **Local e online:** a suíte passou nos dois casos. Online, a mesma suíte roda com `ORVALHO_URL=https://millerinds.github.io/Orvalho/` e passou com 860 verificações e 0 falhas.
- **Testar o site publicado:** use `ORVALHO_URL=<url> npm run teste:tudo` (vale também para `teste:avatar`, `teste:hall` e `teste:primeiro`).

## Correções do 1º andar, 2ª rodada (31/10/2026, Claude)

`npm run teste:tudo` e `npm run teste:primeiro` passaram, sem erros de console: fluxo do avatar, Lab (3 corpos), Hall + 1º andar (3 corpos) e matriz do 1º andar.

Verificações novas em `testes/navegacao.js`:

- **Percursos com o teclado:** entrada → sala de projetos → área de reuniões → Dagliê → Danimara → volta à saída; nicho PCD; as duas antecâmaras de escada do 1º andar; ACIOC; Incubadora pela porta 103, uma sala de incubação, a parte norte (101) e a saída pela porta externa norte.
- **Térreo:** a porta da escada de emergência abre e dá na antecâmara, e as lixeiras ficam fora do vão.
- **Portas:** cada porta que abre (14, contando as 3 de escadas de emergência e a porta externa da Incubadora) é sólida fechada; com o boneco perto, abre (ângulo 1) e o vão fica com folga; com ele longe, fecha (ângulo 0) e volta a ser sólida.
- **Elevador:** a folha da esquerda de quem olha mostra a metade esquerda da arte, nos dois pavimentos.
- **Planejador do teste:** considera as portas abertas e as folhas encostadas (`amb.comPortasAbertas`).

Validação visual: capturas com câmera fixa e quadros do elevador (fechado, começando a abrir, parcialmente aberto, aberto, fechando, fechado). As montagens ficam em `docs/hall/comparacoes/primeiro-andar/correcoes-31-10-b/`.

## Correções do 1º andar (31/10/2026, Claude)

Passaram, sem erros de console: fluxo do avatar, Lab (Jujuba, Gota e Esguio), Hall + 1º andar (Jujuba, Gota e Esguio) e `npm run teste:primeiro`.

A etapa nova "8. 1º andar" de `testes/navegacao.js` faz percursos reais com o teclado, usando um planejador no pavimento (`__planejarEm`):

- chegada da escada → entrada do Administrativo → mesa de reuniões;
- sala interna → Dagliê (logo na entrada) → Danimara (mais para dentro), com "Conversar" funcionando nas duas;
- nicho dos banheiros (PCD);
- corredor do núcleo → porta do ACIOC → interior → entre as ilhas e a bancada;
- corredor diante da sala de podcast → entrada da Incubadora → corredor das salas de incubação ("Salas de incubação") → canto das ripas;
- folga mínima durante os percursos igual ou maior que o colisor (sem atravessar paredes nem móveis);
- vãos livres: folga no meio de cada porta animada (dos dois lados) e na entrada dos nichos;
- portas do elevador nos dois pavimentos: fechadas 0 → abrindo cerca de 0,7 → abertas cerca de 0,99 → fechadas cerca de 0;
- nenhuma empresa nomeada (só "Salas de incubação").

Validação visual: capturas com câmera fixa comparadas com E07, E08, E10, E15, E18, E22, E28, E33, E35 e X46, e quadros da animação do elevador. As montagens ficam em `docs/hall/comparacoes/primeiro-andar/correcoes-31-10/`.

## Revisão do 1º andar (30/10/2026, Claude)

`npm run teste:tudo` e `npm run teste:primeiro` passaram, sem erros de console:

| Cenário | Jujuba | Gota | Esguio |
|---|---:|---:|---:|
| Fluxo do avatar | passou | — | — |
| Lab de IA | passou (100% da área) | passou (100%) | passou (100%) |
| Hall + 1º andar | passou (353,6 m², 100%) | passou (344,7 m², 100%) | passou (389,5 m², 100%) |
| Matriz do 1º andar | passou | passou | passou |

Cobertura nova:

- Parada "Keila": o boneco chega ao ponto de atendimento na frente do balcão, a bolha "Conversar" aparece e o painel abre.
- Auditoria de colisores dos móveis novos do 1º andar, com tolerância de 4 cm.
- Sentar e levantar em 16 assentos por corpo: 4 do térreo e 12 do 1º andar (9 poltronas da ala leste, 1 em frente ao Administrativo e 2 vermelhas no núcleo).
- Escada, guarda-corpo, vidro sólido e persistência vertical.
- Elevador nos dois sentidos, com portas animadas, aparência preservada e 2º/3º andares bloqueados.
- ACIOC, Incubadora (ala leste) e Administrativo navegáveis.
- Desempenho no host de teste: cerca de 121 fps, com 428 chamadas de desenho.

A validação visual foi feita por capturas comparadas com as fotos. As montagens ficam em `docs/hall/comparacoes/primeiro-andar/`.

## Validação visual realizada

Foram inspecionadas capturas de:

- cafeteria, com balcão encostado à parede interna e geladeiras na extremidade;
- frente da Nexo alinhada e passagem das salas ao lado;
- corredor dos banheiros e fechamento envidraçado;
- chegada da escada no primeiro andar e abertura do guarda-corpo;
- planta v2 em PNG.

As capturas dos testes ficam em `testes/*.png` e são ignoradas pelo Git. As plantas v2 são artefatos versionáveis em `docs/hall/`.

## Verificações estáticas

- `node --check` nos arquivos JavaScript alterados: passou.
- `python3 -m json.tool docs/hall/planta-hall-v2.json`: passou.
- `python3 -m py_compile docs/hall/gerar-planta-v2.py`: passou; o cache temporário foi removido.
- `git diff --check`: passou.

## Limites da validação

- Chromium automatizado usa a GPU disponível no host; fluidez final deve ser conferida também numa janela visível na máquina do usuário.
- As medidas arquitetônicas marcadas como estimadas não podem ser validadas sem planta do térreo/trena.
- Portas fechadas não tiveram interior inventado.

## Comandos

```sh
npm install
npm run teste:tudo
npm run teste:avatar
npm run teste:hall
npm run teste:hall -- --corpo=gota
npm run teste:hall -- --corpo=esguio
npm run teste:primeiro
python3 docs/hall/gerar-planta-v2.py docs/hall
sips -s format png docs/hall/planta-hall-v2.svg --out docs/hall/planta-hall-v2.png
```

## Celular e PWA (02/12/2026, branch `feature/mobile-pwa`)

Nova suíte: `npm run teste:mobile` (~3 min). Roda em **emulação** do Chromium do Playwright, com perfis Pixel 7, Galaxy Tab S4 e iPhone 13; não foi usado aparelho Android real. O que é simulado e por quê está em `MOBILE-PWA.md`.

| Seção | Verificações | Falhas |
|---|---|---|
| Estrutura do PWA | 10 | 0 |
| Identificação da plataforma (8 perfis) | 8 | 0 |
| Computador no navegador | 5 | 0 |
| Instalação obrigatória (retrato, paisagem, iPhone, Instagram) | 17 | 0 |
| Jogo por toque: Jujuba, Gota e Esguio | 43 por corpo | 0 |
| Cache, offline e atualização v1 → v2 | 6 | 0 |
| Desempenho (ajuste adaptativo) | 1 | 0 |
| Geral (subdiretório, console) | 2 | 0 |
| **Total** | **178** | **0** |

Regressão desktop, proporcional às mudanças (entrada do `passo()`, ponteiro do canvas, `app.js` e `index.html`), com 0 falhas e console sem erros:

- `teste:avatar`: 8;
- `teste:terceiro` (Jujuba): 160;
- `teste:hall` (Jujuba): 277.

Medições em emulação (GPU do computador, CPU 4× mais lenta), informativas:

- **3º andar:** 326 chamadas de desenho, ~1,14 milhão de triângulos;
- **Hall:** 506 chamadas, ~1,97 milhão de triângulos;
- **Quadros/s:** 60 nos dois;
- **Sob carga (CPU 20×, ~25 quadros/s):** o ajuste baixou a resolução de 2 para 1,5 sem mudar a cena.

Os quadros/s de um Android real ainda precisam ser medidos no aparelho.

## Provador: aba Acessórios (02/12/2026)

- **Defeito:** a aba Acessórios não abria, nem no computador nem no celular. A Tiara (criada para as NPCs do Hall no commit `16bef9f`) entrou em `paleta.js` e no boneco 3D, mas não ganhou miniatura no provador. O desenho das miniaturas lançava um erro, e a aba ficava presa na categoria anterior. O botão Aleatório também quebrava a tela quando sorteava a Tiara.
- **Correção** (`src/ui/provador.js`):
  - miniatura da Tiara no formato do modelo 3D (arco, pontas e três pedrinhas brancas);
  - um acessório, corpo ou olho sem miniatura própria passa a mostrar só a cabeça ou a silhueta, em vez de derrubar a aba.
- **`teste:avatar`:** agora dá uma volta completa no vestiário:
  - as 4 abas, com contagem de opções igual às listas de `paleta.js` e todas com miniatura;
  - os 19 acessórios um a um, sem erro na prévia 3D;
  - todos os olhos (com o Piscar), corpos e braços;
  - a aba Interface (Fundo e Mouse);
  - o Aleatório 25 vezes dentro da aba Acessórios;
  - girar, acenar e centralizar o boneco;
  - salvar a Tiara com uma cor e conferir ao reabrir.
- **Prova do teste:** rodando contra o `provador.js` antigo, o teste falha na aba Acessórios.
- **`teste:mobile`:** a aba Acessórios é aberta por toque nos três corpos, e a Tiara é escolhida pelo toque.
- **`teste:tudo`** depois da correção: 1.370 verificações, 0 falhas (avatar com o vestiário completo, 3º andar, Lab e Hall nos três corpos).

## 2º andar: recepção e circulação (07/12/2026)

- **Cenário novo:** `node testes/navegacao.js --ambiente=segundo-andar`. Roda nos três corpos com `npm run teste:segundo` e também faz parte de `npm run teste:tudo`. Descrição completa em `EXPANSAO-SEGUNDO-ANDAR.md` ("Testes").
- **Privacidade, verificada pelo teste:**
  - portas trancadas e sólidas;
  - vidros que não se atravessam;
  - áreas privadas sem piso nem caminho;
  - câmera fora das salas;
  - nenhum móvel dentro delas.
- **Memória:** as contagens de geometrias e texturas do renderizador são iguais depois de 2 → 3 → 2 → 1 → 2 andares.
- **Alterações em testes existentes:**
  - o seletor do elevador agora tem **1** botão desabilitado (só o andar atual), em `navegacao.js` (Hall e 3º andar) e em `primeiro-andar.js`;
  - o título do painel do elevador é "Térreo, 1º, 2º e 3º andar";
  - `__cobertura` aceita `semAcesso`, a lista de retângulos atrás de portas trancadas que ficam fora da conta.

## Falhas intermitentes: diagnóstico e correção (07/12/2026)

Os dois casos vêm de antes do 2º andar. Para separar código de condição de execução, os testes foram rodados contra o
commit da `main` sem alterações (`effb885`), numa cópia limpa.

- **Lab, "retorno à porta: a bolha NÃO apareceu"** (`testes/navegacao.js`):
  - **Causa:** depois de chegar, `virarPara` vira o boneco com um único toque de 260 ms. Com a máquina carregada, esse
    toque rende menos quadros, porque `dt` é limitado a 0,05 s em `jogo.js`, e o giro fica curto. O boneco, a 0,28 m da
    porta, parou a 83° dela, e o jogo só mostra a bolha com frente ≥ 0,15 (`interacao.js`).
  - **Prova:** com 10 processos ocupando a CPU, a `main` falhou 1 vez em 5, com a mesma mensagem.
  - **Correção pontual:** `virarPara` repete o toque (até 4) enquanto o boneco não estiver de frente para o alvo
    (frente ≥ 0,5), como uma pessoa faria. O critério do jogo não mudou.
- **Celular, "sob carga a resolução desce e a cena continua igual"** (`testes/mobile.js`):
  - **Causa:** a verificação comparava as chamadas de desenho antes e depois da carga. Esse número depende do que cai
    dentro do quadro. No Hall, as bolhas sobem a partir de posições sorteadas (`Math.random`) e entram e saem do quadro,
    então o valor variou de 505 a 508 entre execuções, mesmo antes da carga.
  - **Prova:** só a seção `--so=desempenho`, na `main`, falhou 3 vezes em 6.
  - **Correção pontual:** a verificação passa a comparar o número de objetos visíveis da cena (malhas, sprites e linhas
    do ambiente e do boneco, estejam ou não no quadro) e a memória do renderizador (geometrias e texturas). Se a
    resolução adaptativa tirasse algo da cena, a contagem cairia. As chamadas de desenho continuam no relatório, como
    informação.
  - **Segunda condição de execução, vista na rodada final:** depois de 40 minutos de `teste:tudo`, a máquina ficou mais
    lenta e o celular emulado já rodava a 30 quadros/s na fase de 4×. A resolução adaptativa desceu corretamente
    (1,5 → 1,25 → 1) antes da carga pesada e não tinha mais para onde descer, então a verificação falhava por pré-condição.
    Agora, se a resolução já estiver no mínimo antes da carga pesada, vale a descida registrada no histórico da seção,
    feita com menos de 40 quadros/s. A regra original continua valendo nos outros casos.

## Refinamento v2 dos personagens e da entrada (07/12/2026)

- **Conferido nesta entrega, por pedido, sem suítes completas:**
  - sintaxe (`node --check`) de todos os `.js` alterados;
  - partida do jogo e troca de ambientes sem erro no console (em todas as gravações);
  - porta de entrada: andando com W desde z −2,7, as folhas chegam a 0,9 aberta antes do vidro (z 0), o boneco passa e elas voltam a fechar e a colidir (z ≈ 4,6);
  - inspeção visual de cada personagem alterado e das tomadas do vídeo.
- **`npm run teste:tudo` não foi rodado.** Pontos que provavelmente pedem ajuste nos testes:
  - `testes/navegacao.js`, Hall:
    - o BFS e a cobertura partem de `amb.entrada`, que agora fica do lado de fora (z −2,7), sob a marquise;
    - o caminho para dentro passa pelas portas animadas;
    - o anexo externo (x 12,4–17,1 × z −4,6–0) é piso novo;
  - `testes/navegacao.js`, 3º andar e Lab: as larguras de corredor dependem da posição das cadeiras, e as do Lab mudaram;
  - qualquer verificação que espere o boneco já dentro do Hall na primeira entrada.
