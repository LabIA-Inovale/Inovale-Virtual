# Modo VR (WebXR) no Orvalho atual

Integração de 08/12/2026, branch `feat/webxr-integracao`. O código de VR veio por **porte seletivo** do
[Orvalho-VR](https://github.com/millerinds/Orvalho-VR), prova de conceito de **Kalil Massignani da Rosa**, feita sobre a versão
anterior do motor. O Orvalho-VR não foi alterado e continua sendo a referência (medições, ferramentas de teste no Quest,
zonas de visibilidade). Os outros documentos desta pasta são os originais dele, sem alterações de conteúdo.

O Orvalho atual é a fonte da verdade: nenhum arquivo foi trocado pela versão antiga. Os módulos do Kalil foram copiados para
`src/xr/` e adaptados; o motor ganhou só ganchos pequenos, inertes fora de uma sessão imersiva.

## Como entrar (Meta Quest)

1. No Quest, abra o **Meta Quest Browser** em <https://millerinds.github.io/Orvalho/>.
2. Na tela inicial, toque em **Entrar em VR** (botão em destaque no headset). Também há o ícone de óculos no HUD, dentro do jogo.
3. Aceite a permissão de realidade virtual, se o navegador pedir.

O Quest Browser é tratado como **headset** (`O.plataforma.headset`), não como celular: não exige instalar o PWA e não liga os
controles de toque. O botão só aparece quando `navigator.xr.isSessionSupported('immersive-vr')` responde `true`; no computador
sem headset, no celular e no tablet, o site segue exatamente como antes.

### Controles

| Controle | Ação |
| --- | --- |
| Stick esquerdo | anda na direção do olhar (clique enquanto empurra: corre) |
| Stick direito ↔ | giro por passos de 30° (clique alterna para giro suave) |
| Stick direito ↕ | rola o card aberto |
| Y | alterna locomoção suave ↔ teleporte (arco da mão esquerda) |
| X | liga/desliga a vinheta de conforto |
| A | pulo |
| Gatilho | seleciona com o laser (cards, empresas, assentos, elevador, portas) |
| B rápido | fecha o card · levanta do assento · sai da cabine do elevador |
| B segurado 1,5 s | sai do VR (o anel enche); o botão Meta também encerra |

Opções de conforto do Kalil mantidas (`src/xr/opcoes.js`, salvas em `localStorage['orvalho-vr']` e ajustáveis pela URL):
`?vr-mov=teleporte`, `?vr-giro-tipo=suave`, `?vr-giro-passo=45`, `?vr-vinheta=0`, `?vr-postura=sentado`, `?vr-vel=1.2`,
`?vr-medidor=1` (medidor de fps e chamadas de desenho, oculto por padrão), `?vr-log=1` (diagnóstico dentro do VR).

## O que foi portado e o que mudou

| Módulo | Origem | Adaptação |
| --- | --- | --- |
| `sessao.js` | Kalil | sem provador nem escolha de personagem; cria o painel de cards; mensagem de falha na página (`#vr-msg`); botão oculto no celular/tablet; destaque em qualquer headset |
| `rig.js`, `botoes.js`, `veu.js`, `desempenho.js`, `log.js` | Kalil | só o cabeçalho de autoria |
| `opcoes.js` | Kalil | medidor desligado por padrão no site público; `vr-dist` descreve o critério novo |
| `locomocao.js` | Kalil | teleporte recusa salas fechadas (`amb.fechadaEm`) |
| `maos.js` | Kalil (reescrito) | as mãos são o **braço do Benben** (gomo branco e mão preta), clonado com a mesma geometria e os mesmos materiais |
| `raio.js` | Kalil | equipamentos e pessoas abrem o card em VR; sem as mensagens provisórias "etapa 5"; sem a ligação do Lab pelo elevador |
| `elevador.js` | Kalil | quatro pavimentos (Térreo, 1º, 2º, 3º); troca de ambiente dentro da sessão; sem destino "Lab" |
| `painel.js` | **novo** | cards institucionais em VR |
| `testes/navegador.js` | Kalil | só o cabeçalho |
| `testes/vr.js` | novo, com os helpers do Kalil | cobre o fluxo inteiro numa sessão emulada |

Não portados (ficam no Orvalho-VR): `teste.js` e `pontos.js` (bateria de medições no Quest, que depende do servidor HTTPS de
desenvolvimento e das coordenadas da planta antiga) e a tabela de **zonas de visibilidade** do Hall (calculada para a planta
anterior; recalcular para a planta v2 é a próxima otimização a medir).

### Ganchos no motor

- `src/mundo/jogo.js`: `renderer.xr.enabled = true`; o laço passou a ser `renderer.setAnimationLoop` (um só laço: na sessão o
  three usa o do headset, fora dela o da janela); `size()` não chama `setSize` com o headset apresentando; teclado, mouse,
  roda e "aba oculta" ignorados durante a sessão; `O.jogo.vr = { contexto, ligar, desligar, ativo, irPara, elevador }`.
  Ao sair, o Benben volta onde a cabeça estava (posição resolvida pela colisão, no piso), virado para onde a pessoa olhava, e a
  câmera em 3ª pessoa volta atrás dele (a correção do PR #21 continua valendo). O ponto salvo nunca fica dentro da cabine.
- `src/mundo/sala.js`: `paradasEscada`, `fechadaEm`, `modoVR`, `visibilidadeVR`, `celulasVR` (ver Desempenho).
- `src/mundo/interacao.js`: `O.cards.resolver/de`, a mesma montagem de conteúdo para o painel da tela e o de VR.
- `src/mundo/elevador.js`: `O.elevador.viajar/nome/sigla`, a mesma sequência de viagem (portas, visor, chegada) nos dois painéis.
- `src/plataforma.js`: tipo `headset` (Quest, Pico, Wolvic; heurística para o Vision Pro, não testada).
- `src/app.js`: `entrar(continuar, { imediato })` e `esconderVeu` (a sessão pode pausar o `requestAnimationFrame` da janela).

## Primeira pessoa e conforto

- A câmera vai para dentro do rig; a altura dos olhos é a **rastreada** (1:1 com a pessoa), nunca a do Benben. Em
  `local-floor` o chão do headset é o piso do jogo; em `local` o rig sobe 1,60 m.
- O corpo e a cabeça do Benben ficam ocultos (não bloqueiam a vista); só os braços aparecem, nas mãos.
- Trocas de lugar (teleporte, sentar, elevador, troca de ambiente) acontecem sob um véu curto, sem mover a câmera à força.
  A viagem do elevador não tem movimento vertical visível.
- Near plane 0,05 m na sessão (as mãos chegam perto dos olhos); volta a 0,12 m ao sair.

## Cards em VR (`src/xr/painel.js`)

O painel da tela é DOM e não aparece no headset. O painel de VR desenha **o mesmo conteúdo** em canvas, a partir da mesma base
(`O.cards.de` → `O.cards.resolver`, fichas de `src/dados/institucional.js`, diretórios, parceiros e logotipos de `logos/`).
Nenhum texto foi duplicado.

- Abre a ~1,1 m, um pouco abaixo dos olhos, e fica **parado no mundo**; só desliza para a frente se sair da vista ou ficar
  longe/perto demais por ~0,8 s.
- Cabeçalho (categoria, título, ← voltar, ×), corpo rolável (stick direito ou botões ▲/▼) e rodapé.
- Diretórios (residentes, incubadas): grade de marcas; a marca abre a ficha da empresa; ← volta ao diretório.
- Parede de parceiros: grade de logotipos por grupo. Sites aparecem como texto ("abra fora do VR"), com a fonte e a data de consulta.
- Fecha por ×, B curto, ao trocar de ambiente, entrar no elevador ou sentar.
- Pessoas (Keila, Dagliê, Danimara…) abrem o mesmo card da conversa.

## Elevador em VR

Laser no botão de chamada → portas abrem → o alvo vira "Entrar no elevador" → véu e a cabeça vai ao centro da cabine, olhando
para as portas. Painel 3D na parede direita: **Térreo, 1º, 2º e 3º andar**, o atual marcado ("você está aqui") e no visor.
A viagem usa `O.elevador.viajar` (portas fecham, visor, véu, chegada, portas abrem). O 2º e o 3º andar são ambientes próprios:
a troca acontece sob o véu, **dentro da mesma sessão**. Sair: botão "Sair da cabine", B curto ou stick esquerdo com as portas
abertas. Sair do VR dentro da cabine devolve o jogador diante das portas.

O 2º andar continua só recepção e circulação (portas das salas trancadas; áreas privadas em `fechadas`, recusadas pelo
teleporte). O Lab IA é uma sala do 3º andar; não há destino "Lab" no elevador.

## Desempenho (Quest 3S)

Herdado do Kalil (medido por ele no Quest 3S, na versão anterior): o limite é o número de chamadas de desenho, que a r149
dobra no VR (sem multiview). Aplicado só durante a sessão; desligado ao sair:

- framebuffer ×1,2 (`?vr-fb=`), foveação 1, pedido de 72 Hz (`updateTargetFrameRate`), reference space escolhido antes do `setSession`;
- **células**: as instâncias de cada móvel são repartidas em blocos de 8 m por pavimento, com o recorte pela câmera ligado
  (a geometria é compartilhada; montadas na primeira entrada e reaproveitadas);
- contornos dos móveis só até 10 m; móveis e pessoas de **outro pavimento** somem além de 25 m; no próprio pavimento nada some;
- vidros transparentes de dupla face numa passada só (`forceSinglePass`);
- só um ambiente carregado por vez (os interiores dos outros andares não são montados).

Não foi medido no aparelho nesta integração: **72 Hz é a referência, não um resultado**. Com `?vr-medidor=1` o medidor do
Kalil mostra fps, tempo de CPU/GPU e chamadas de desenho dentro do VR.

## Testes

`npm run teste:vr` (GPU=1 acelera) roda num Chromium com o emulador **IWER** (perfil Meta Quest 3): início sem headset, User-Agent
do Quest, detecção, entrada, altura dos olhos, locomoção, colisão, giro, teleporte, salas fechadas, laser, cards (abrir, rolar,
diretório → empresa → voltar, fechar por × e por B), conversa, parceiros, sentar/levantar, elevador nos quatro pavimentos com a
sessão preservada, ponto salvo, saída por B segurado dentro da cabine, volta à câmera convencional, reentrada e console.

É **emulação**: não mede desempenho do Quest, conforto, legibilidade real nem a mira à mão. A validação física é feita no Meta Quest.

## Visita guiada em VR (08/12/2026)

`src/visita/visita-vr.js` é criado pela sessão (`O.xr.sessao.guia()`) e só age com a visita guiada ativa. Enquanto isso,
substitui a locomoção, o laser dos pontos e o elevador: o gatilho avança, A/X voltam, o laser só aparece no card. A transição é
uma vinheta que fecha mais um fade, sem mover a câmera. Os módulos do Kalil ganharam só `raio.ocultar()` e o `entrar(o)` da sessão.
Ver `docs/continuidade/VISITA-GUIADA.md`.

## Pendências conhecidas

- Validar no Quest 3S: fps no pior ponto do Hall, legibilidade dos cards, tamanho do painel do elevador, conforto do véu.
- Recalcular as zonas de visibilidade do Hall para a planta v2 (ferramenta no Orvalho-VR), se o Hall ficar abaixo de 72 Hz.
- Painel de opções dentro do VR (hoje as opções vêm da URL e dos atalhos Y, X e clique do stick).
- O medidor e o diagnóstico (`?vr-medidor=1`, `?vr-log=1`) são ferramentas de desenvolvimento.
