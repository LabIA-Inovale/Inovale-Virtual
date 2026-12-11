# Celular, tablet e PWA

Etapa iniciada em 02/12/2026, na branch `feature/mobile-pwa`. O Orvalho continua sendo um só projeto: mesma base de código, mesmos ambientes. O celular ganha uma camada de controles e interface por cima dos sistemas que já existiam. Movimento, câmera, física, colisão, interação, elevador e avatar são os mesmos do computador.

## Arquivos

| Arquivo | Papel |
|---|---|
| `src/plataforma.js` | Detecta a plataforma. Carrega no `<head>`, antes do CSS, e marca classes no `<html>` |
| `src/mobile/toque.js` | Joystick, câmera por arraste e pinça, botões de interagir, correr e pular, aviso para girar o aparelho |
| `src/mobile/desempenho.js` | Perfis de qualidade e ajuste pela medição de cada quadro (em qualquer aparelho; ver `DESEMPENHO.md`) |
| `src/mobile/instalacao.js` | Instalação obrigatória no celular, registro do service worker e aviso de nova versão |
| `css/mobile.css` | Telas de instalação e de rotação, controles, aviso de atualização e adaptação das telas existentes ao celular deitado |
| `manifest.webmanifest`, `sw.js`, `icones/` | PWA. Os ícones (gota de vidro sobre o céu Aero com a colina) são gerados por `node docs/pwa/gerar-icones.js`. O `icone-512.png` também é a imagem da tela de abertura do Android e aparece na tela de instalação e na tela inicial do app |
| `testes/mobile.js` | `npm run teste:mobile` |

Alterações em arquivos existentes:

- **`index.html`:**
  - metadados do PWA, `plataforma.js` no `<head>` e `mobile.css`;
  - tela de instalação, camada de controles, aviso de rotação e aviso de atualização;
  - textos alternativos `.so-mesa`/`.so-toque`.
- **`src/mundo/jogo.js`:**
  - entrada analógica no `passo()`;
  - API para a camada de toque;
  - resolução inicial de 1,5 pixel por ponto no celular;
  - o canvas ignora dedos quando os controles de toque estão ligados.
- **`src/app.js`:** com instalação exigida, não cria o avatar 3D da tela inicial e não entra no jogo.
- **`.github/workflows/pages.yml`:** publica `manifest.webmanifest`, `sw.js` e `icones/` e grava o commit como versão do service worker.

## Plataforma (`O.plataforma`)

A largura da tela nunca decide sozinha. A classificação combina:

- os Client Hints (`userAgentData.mobile`) e o User-Agent (Android com ou sem "Mobile", iPhone, iPad que se apresenta como Mac);
- `maxTouchPoints`;
- `pointer`, `any-pointer`, `hover` e `any-hover`;
- o modo de exibição: `display-mode` standalone, fullscreen ou minimal-ui, `navigator.standalone` do iOS ou referrer `android-app://` (TWA).

Classificação:

| Caso | `tipo` | `movel` | Exige instalação | Controles de toque |
|---|---|---|---|---|
| Computador com teclado e mouse | computador | não | não | não |
| Notebook com tela de toque (híbrido: ponteiro fino principal) | computador | não | não | ligam no primeiro toque durante o jogo e desligam ao usar o teclado |
| Celular Android | celular | sim | sim, no navegador | sim |
| Tablet (Android sem "Mobile", iPad) | tablet | sim | sim, no navegador | sim |
| Celular com "versão para computador" (toque principal, sem hover nem ponteiro fino) | celular ou tablet | sim | sim | sim |
| App instalado (standalone) | o mesmo | o mesmo | não | sim, no celular e no tablet |
| Headset com navegador (Meta Quest Browser, Pico, Wolvic) | headset | não | não | não (o modo VR decide pelo `navigator.xr`; ver `docs/vr/INTEGRACAO-WEBXR.md`) |

Classes no `<html>`: `plataforma-*`, `movel`, `hibrido`, `instalado`, `exige-instalacao`, `toque`, `headset`. O Quest Browser se apresenta como Linux/Android sem "Mobile" e seria um tablet preso à instalação: por isso a detecção de headset vem antes. O CSS mobile depende delas, e no computador nada de `mobile.css` se aplica.

## Instalação obrigatória

- **Quando vale:** celular ou tablet no navegador. A tela de instalação substitui a tela inicial desde o primeiro quadro, pela classe `exige-instalacao` aplicada antes do CSS.
- **O que não acontece com ela:** a tela inicial não cria o avatar 3D e o jogo não abre.
- **Botão "Instalar Orvalho":** só aparece depois do `beforeinstallprompt`, ou seja, quando funciona. O toque chama `prompt()`; depois, o botão some e a tela explica como abrir o app.
- **Sem o evento**, ficam as instruções de instalação manual:
  - Chrome, Edge ou Opera: menu ⋮ → **Instalar app**;
  - Samsung Internet: menu ≡;
  - Firefox: menu ⋮ → **Instalar**;
  - iPhone/iPad: guia próprio (`guiaIos` em `src/mobile/instalacao.js`, estilos `.ios-*` em `css/mobile.css`, desde 10/12/2026). Cada passo mostra o botão como ele aparece no Safari:
    - Safari 26 ou mais novo (detectado por `Version/26`; o iOS 26 congela a versão do sistema no User-Agent): **⋯** → **Compartilhar** → **Adicionar à Tela de Início** → chave **Abrir como App Web** ligada → **Adicionar**;
    - Safari mais antigo: **Compartilhar** → **Adicionar à Tela de Início** → **Adicionar**;
    - no iPhone em pé, uma seta no pé da página aponta para a barra do Safari (canto direito no Safari 26, centro antes dele);
    - Chrome, Edge e Firefox do iOS: o mesmo caminho pelo Compartilhar do navegador, com o Safari como alternativa e **Copiar endereço**;
    - navegador de outro app no iPhone: manda abrir no Safari;
  - navegador de outro app (Instagram, Facebook): "abrir no navegador", com o link **Abrir no Chrome** (intent do Android) e **Copiar endereço**.
- **App já instalado:** depois do `appinstalled`, ou se o `getInstalledRelatedApps` indicar que o app já está no aparelho, a tela orienta abrir pelo ícone.
- **O que libera o jogo:** só o modo real de execução (`display-mode`). Um registro no `localStorage` não basta, e o teste confirma isso. Se o navegador passar a página para a janela do app, ela recarrega no modo certo.
- **Computador:** nada muda. Não há tela de instalação nem service worker. O `<link rel="manifest">` fica no HTML, então o Chrome do computador pode mostrar o ícone opcional de instalação na barra de endereço.

## Controles de toque

A camada fica sobre o canvas e não move nada por conta própria. Cada controle chama uma ação que já existia:

| Controle | Ação |
|---|---|
| Joystick (canto inferior esquerdo) | `O.jogo.mover(x, z, correr)` → o mesmo `passo()` do teclado, com física, colisão e escorregar nas bordas |
| Arrastar no resto da tela | `O.jogo.girarCamera` → `cam3.girar`, com os limites de inclinação de cada ambiente |
| Dois dedos (pinça) | `O.jogo.zoomCamera` → `cam3.zoom`, de 1,6 a 4,4 m como a roda do mouse |
| Botão de interação | `O.jogo.interagir()` → a mesma ação de E/Enter: a mesma validação de alcance e frente (`interacao.js`). Também levanta do assento |
| Botão de corrida | Liga e desliga o `CORRER` (3,0 m/s) do Shift. Desliga ao soltar o joystick |
| Botão de pulo | O mesmo pulo do Espaço |
| Provador, início e fechar | Os botões que já existiam no HUD e nos painéis |

Detalhes do joystick:

- **Analógico:** intensidade proporcional à inclinação, com zona morta de 14% do raio. A intensidade é limitada a 1, então a diagonal não ganha velocidade.
- **Base:** vai para onde o dedo encosta e volta ao lugar ao soltar.
- **Assento:** inclinar o joystick levanta o boneco, como as teclas de andar no computador.

Multitoque:

- cada dedo tem o seu `pointerId` e o seu papel (joystick, câmera ou botão), com `setPointerCapture`;
- tudo é solto em `pointerup`, `pointercancel`, `lostpointercapture`, `blur`, `visibilitychange`, `pagehide` e mudança de orientação, e também quando abre um painel, o elevador, o provador ou o véu;
- nenhum comando continua acionado sem dedo na tela.

Outros comportamentos:

- **Resposta dos botões:** agem no `pointerdown`, para responder na hora mesmo com outros dedos na tela. O `click` sintético do fim do mesmo toque é descartado. Sem isso, ele caía no fundo do painel recém-aberto e fechava o painel.
- **Gestos:** `touch-action: none` e sem seleção de texto na área de jogo. Painéis e elevador continuam roláveis (`pan-y`). O viewport não bloqueia o zoom da página nas telas de menu.
- **Textos de toque:**
  - instruções de teclado e mouse somem só no modo de toque;
  - a tela inicial e a dica do jogo explicam joystick, arrasto e botões;
  - a bolha sobre os objetos troca o E por uma mãozinha;
  - os rótulos acessíveis do canvas, do provador e do X do painel perdem "(P)" e "(Esc)";
  - a categoria "Mouse" do provador fica oculta.
- **Tela cheia (app instalado):**
  - o standalone deixava a barra de status e a de navegação do Android visíveis (pintadas com o `theme_color`) e não ocupava a área da câmera;
  - o manifest pede `fullscreen` por meio do `display_override`, com `standalone` de reserva; o Chrome só aplica isso quando atualiza o app instalado;
  - por isso o app também pede a tela cheia com a Fullscreen API (`navigationUI: 'hide'`) no primeiro toque (`pointerup`/`click`, porque a API exige um gesto); se o sistema tirar a tela cheia (gesto de voltar, troca de app), o próximo toque pede de novo;
  - o computador nunca pede tela cheia.
- **Orientação:**
  - o manifest pede a horizontal;
  - no app instalado, o jogo também chama `screen.orientation.lock('landscape')` ao entrar e logo depois de obter a tela cheia (a API só trava a orientação em tela cheia);
  - na vertical, durante o jogo, aparece "Gire o aparelho" e os controles soltam, sem perder posição nem reiniciar;
  - a tela de instalação e os menus funcionam na vertical;
  - áreas seguras são respeitadas com `env(safe-area-inset-*)`.
- **Telas existentes no celular deitado** (altura até 520 px, só no modo de toque): tela inicial, provador, painéis e conversas, e elevador (andares numa linha) ficam mais compactos, sem mudar o desenho.

## Desempenho

Atualizado em 11/12/2026: os perfis e a montagem da cena estão descritos em `DESEMPENHO.md`. Resumo do que vale para o celular:

- **Perfis** (menu → "Qualidade gráfica"): Automática (padrão), Ultraleve, Desempenho, Equilibrada e Alta qualidade.
- **Automática:** começa com ~1,6 milhão de pixels de desenho (num celular deitado, ~2 pixels por ponto) e sobe ou desce
  pela medição do próprio quadro, em degraus de 0,25, com espera crescente entre subidas (30 s → 2 min) para não oscilar;
  sob carga, primeiro reduz detalhe distante (nível 1 e 2: LOD, ocultação atrás de paredes, pose escalonada de quem está
  longe), depois a densidade (nunca abaixo de 0,85). Guarda o ponto estável do aparelho para a próxima visita.
- **Ultraleve:** até ~0,9 Mpx, sem antisserrilhado, detalhe reduzido desde o início.
- **Segundo plano:** o laço do jogo para quando a página fica oculta, como já acontecia.
- **Sem sombras:** não há shadow maps; as luzes são hemisférica e direcional.

## Cache e atualização (`sw.js`)

- **Cache por versão:** cada publicação tem o seu cache, `orvalho-app-<commit>`, com os 40 arquivos do jogo baixados juntos na instalação do service worker.
  - Os arquivos são baixados com `?v=<versão>` e `cache: 'reload'`, para não pegar cópia velha do navegador nem da CDN.
  - Se um arquivo falhar, a versão nova não instala e a anterior continua. Nunca há mistura.
- **Offline:** o jogo é servido só do cache da versão ativa. Arquivos fora da lista vão para a rede e não são guardados.
- **Fontes do Google:** cache separado, que entrega a cópia guardada e atualiza por trás, com limite de 40 entradas. Offline e sem cache, o CSS usa as fontes do sistema.
- **Versão nova:**
  1. instala em segundo plano e espera, sem `skipWaiting` automático;
  2. o aviso "Nova versão do Orvalho disponível" oferece **Atualizar** ou fechar;
  3. em "Atualizar", o jogo salva, o service worker novo assume e a página recarrega; sem isso, a versão nova entra quando o app é aberto de novo;
  4. ao ativar, os caches das versões antigas são apagados.
- **Procura de versão nova:** quando o app volta para a frente e a cada 30 minutos.
- **Dados do jogador:** `localStorage` (avatar, onde parou, preferências) não passa pelo service worker. Atualizar não apaga nada, e o usuário não precisa reinstalar.
- **Versão:** o workflow grava os 12 primeiros caracteres do commit publicado no lugar de `__VERSAO__`. Localmente, o arquivo fica com `__VERSAO__`.
- **Lista de arquivos:** `ARQUIVOS` em `sw.js` precisa acompanhar o `index.html`. O `teste:mobile` falha se algum script, CSS ou ícone ficar de fora.

## Testes (`npm run teste:mobile`, ~3 min)

Rodam em emulação do Chromium (Playwright) com perfis Pixel 7, Galaxy Tab S4 e iPhone 13. O site é montado como no workflow e servido em `/Inovale-Virtual/`.

Simulações:

- o modo instalado troca o resultado de `matchMedia('(display-mode: standalone)')`;
- o computador híbrido simula as media features, porque o Playwright não emula ponteiro fino e toque ao mesmo tempo;
- `beforeinstallprompt` e `appinstalled` são eventos sintéticos;
- os toques usam `Input.dispatchTouchEvent`: Pointer Events de toque reais, com um id por dedo.

Seções (`--so=estrutura,deteccao,desktop,instalacao,jogo,cache,desempenho`; `CORPOS=jujuba` limita os corpos):

- **estrutura:** manifest, ícones, lista do cache e site publicado;
- **deteccao:** 8 perfis;
- **desktop:** sem instalação nem service worker; dicas de teclado, resolução e WASD como antes;
- **instalacao:** retrato e paisagem, botão nativo, iPhone, Instagram e `localStorage` que não libera;
- **jogo**, nos três corpos:
  - joystick: velocidade, meia inclinação, zona morta, diagonal e direção;
  - corrida e multitoque: andar, correr e girar a câmera juntos;
  - câmera: sensibilidade, limites e pinça;
  - interrupções: `touchcancel`, perda de foco e troca de app;
  - colisão e pulo;
  - interações com o joystick seguro;
  - porta automática;
  - NPC, maquete, assento (botão e joystick) e elevador até o 3º andar;
  - rotação no meio do jogo;
  - provador e troca de corpo;
  - ausência de textos de teclado e mouse;
- **cache:** instalação da v1, offline e atualização v1 → v2 sem mistura, preservando o `localStorage`;
- **desempenho:** medido em emulação, e o ajuste baixa a resolução sob carga.

As capturas vão para `testes/mobile/`, fora do Git.

## Limitações conhecidas

- **Sem Android real:** não havia aparelho nem emulador Android. Nenhum resultado aqui vem de um aparelho; falta a validação manual.
- **Não emulado:**
  - o prompt nativo de instalação;
  - o bloqueio real de orientação;
  - a janela standalone verdadeira;
  - o comportamento térmico;
  - a GPU de um celular. Os quadros/s medidos usam a GPU do computador; as chamadas de desenho e os triângulos não dependem do aparelho.
- **iPhone/iPad:** não há `beforeinstallprompt`; a instalação é pelo Compartilhar, com o guia ilustrado acima. Não foi testado num aparelho real, só na emulação do Chromium com o User-Agent do Safari. O iOS também não respeita `orientation` do manifest, então vale o aviso "Gire o aparelho".
- **Manifest sem `screenshots`:** o Chrome do Android mostra o diálogo de instalação simples, não o enriquecido.
- **Lista do cache:** um arquivo novo no `index.html` precisa entrar também em `ARQUIVOS` (o teste avisa).
