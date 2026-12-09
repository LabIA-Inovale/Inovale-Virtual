# Registro de licenças de áudio do Orvalho

Consulta das fontes: **09/12/2026**, sempre na página original de cada autor ou pacote.
O registro que o jogo usa é `src/audio/dados.js`. A tela "Créditos musicais" é gerada a partir dele. Este documento repete os mesmos dados para revisão humana. **Mantenha os dois iguais.**

## Regra de entrada

- Um arquivo só entra no repositório se a licença permitir uso em jogo **e** redistribuição pública num repositório aberto. Hoje isso significa CC0 1.0 ou domínio público.
- Licenças com atribuição obrigatória (CC BY) exigem que o crédito apareça na experiência. Ainda não há nenhuma.
- Não ter reivindicação de direitos no YouTube **não** é licença.
- Licença dupla (por exemplo GPL junto com CC BY-SA) ou licença incerta: o arquivo fica fora.
- Recurso pago: o arquivo fica fora, salvo autorização expressa do responsável pelo projeto.
- O `.gitignore` ignora `*.mp3`, `*.ogg`, `*.wav` e afins. As exceções são somente `assets/audio/music/*.mp3` e `assets/audio/sfx/*.mp3`.

## Músicas: `assets/audio/music/`

Todas as faixas são instrumentais e vêm do OpenGameArt.org.

- **Licença:** CC0 1.0 (<https://creativecommons.org/publicdomain/zero/1.0/>). A atribuição é opcional; o crédito é dado por cortesia.
- **Modificações em todas as faixas:** loudness normalizado para −20 LUFS integrados (pico real ≤ −1,5 dBTP, ffmpeg `loudnorm` em duas passagens), conversão para MP3 estéreo de 96 kbps e remoção de metadados.

| Arquivo | Título | Autor | Fonte | Duração | Tamanho | Visita¹ | Modificações extras |
|---|---|---|---|---:|---:|:-:|---|
| `01-exploration-theme.mp3` | Exploration Theme | Cleyton Kauffman | <https://opengameart.org/content/exploration-theme> | 2:14 | 1,6 MB | — | a partir do FLAC original |
| `02-underwater-theme-ii.mp3` | Underwater Theme II | Cleyton Kauffman | <https://opengameart.org/content/underwater-theme-ii> | 1:45 | 1,3 MB | ✔ | a partir do FLAC original |
| `03-vaporware.mp3` | Vaporware (Calm Piano 1) | The Cynic Project (cynicmusic) | <https://opengameart.org/content/calm-piano-1-vaporware> | 2:45 | 2,0 MB | ✔ | — |
| `04-lifewave-2k.mp3` | Lifewave 2k (Calm Ambient 3) | The Cynic Project (cynicmusic) | <https://opengameart.org/content/calm-ambient-3-lifewave-2k> | 3:07 | 2,2 MB | ✔ | — |
| `05-synthwave-421k.mp3` | Synthwave 421k (Calm Relax 1) | The Cynic Project (cynicmusic) | <https://opengameart.org/content/calm-relax-1-synthwave-421k> | 4:00 | 2,9 MB | ✔ | cortada de 7:54 para 4:00, fade-out de 10 s |
| `06-first-light-particles.mp3` | First Light Particles | Yoiyami | <https://opengameart.org/content/first-light-particles-%E2%80%93-cc0-atmospheric-pianoambient-track> | 2:12 | 1,6 MB | ✔ | a partir do WAV original |
| `07-aquaria.mp3` | Aquaria | The Cynic Project (cynicmusic) | <https://opengameart.org/content/aquaria> | 2:12 | 1,6 MB | ✔ | loop original de 44 s repetido 3 vezes, fade-out de 8 s |
| `08-crystal-beach.mp3` | Crystal Beach | iamoneabe | <https://opengameart.org/content/crystal-beach> | 2:48 | 2,0 MB | — | — |

**Total:** 8 faixas, cerca de 21 min (1263 s) e 15,2 MB. As faixas são baixadas sob demanda, uma de cada vez, e nunca entram no cache de instalação do PWA.

¹ Faixas marcadas com ✔ entram na trilha mais calma da visita guiada.

### Pesquisadas e recusadas

| Faixa | Motivo |
|---|---|
| **"New Look (Wii U Mii Maker Lofi Mix)"**, de Secret Potion, no álbum *Lofi Beats To Chill Study Sleep · Nostalgiacore / Frutiger Aero Remixes* (℗ Nostalgiacore, distribuído pela Danmark Music Group, lançado em 02/05/2025). Vídeo: <https://youtu.be/NoWJIeNtFds> | É um remix comercial da música do Mii Maker (Nintendo Wii U), composta por Kazumi Totaka. Não há licença para jogos nem para redistribuição; a ausência de reivindicação no YouTube não autoriza o uso. Serviu **apenas** como referência de estilo. |
| Synthwave 15k (cynicmusic) | O próprio autor diz não gostar do timbre de pluck; ficou de fora por qualidade. |
| November Snow, Osmotic Memory | Fora da estética: lo-fi de fita e batida marcada. |
| Chill Main Menu, Ice Shine Bells, Music Water Ambience | Licença dupla ou com atribuição e compartilhamento obrigatórios. Ficaram de fora para manter o repositório só com CC0. |
| Underwater Ambient Pad | Curta demais (16 s) para servir de faixa. |

## Efeitos em arquivo: `assets/audio/sfx/`

São 35 arquivos, 164 KB no total, em MP3 mono de 64 kbps (convertidos do Ogg original; o Safari não decodifica Ogg Vorbis em todas as versões).

- **Autor:** Kenney (Kenney Vleugels), <https://kenney.nl>.
- **Licença:** CC0 1.0, conferida no `License.txt` de cada pacote ("License (Creative Commons Zero, CC0)").

| Pacote | Página | Arquivo no jogo ← original |
|---|---|---|
| Interface Sounds | <https://kenney.nl/assets/interface-sounds> | `ui-clique` ← select_002 · `ui-abrir` ← maximize_004 · `ui-fechar` ← minimize_004 · `ui-selecao` ← select_004 · `ui-navegar` ← pluck_002 · `ui-voltar` ← back_002 · `ui-confirmar` ← confirmation_002 · `ui-ajuste` ← toggle_002 |
| UI Audio | <https://kenney.nl/assets/ui-audio> | `elevador-botao` ← switch7 · `tecla-1…5` ← click1…click5 |
| Impact Sounds | <https://kenney.nl/assets/impact-sounds> | `passo-1…5` ← footstep_concrete_000…004 · `pouso-1…3` ← impactSoft_medium_000…002 · `contato-1…2` ← impactSoft_heavy_000…001 · `trancada-1…2` ← impactMetal_light_000…001 · `cafe-copo-1…5` ← impactGlass_light_000…004 · `cafe-prato-1…3` ← impactPlate_light_000…002 · `porta-trinco` ← impactGeneric_light_000 |

No jogo, os efeitos são tocados com pequenas variações de altura e de volume, alguns com filtro. Os passos, por exemplo, ficam mais agudos e filtrados e recebem uma camada sintetizada de servo, para soar "robóticos".

## Sons originais (sem arquivo)

`src/audio/sintese.js` gera em tempo real, com Web Audio, os seguintes sons:

- cristais da interface e da visita guiada;
- portas de vidro;
- carrilhão, portas e viagem do elevador;
- obturador da câmera da Karen;
- pulo e gelatina do Benben, servo, sentar e levantar;
- reações dos personagens (cristal e som elástico, **sem voz**);
- bipes do Lab;
- pássaros;
- os leitos ambientes: vento, cidade distante, sala, murmúrio ininteligível da cafeteria e zumbido do Lab.

São composição original do projeto: notas da escala pentatônica de mi maior, ruído filtrado e parciais de sino, sem melodias protegidas e sem amostras de terceiros. Não há arquivo nem licença de terceiros envolvidos, e esses sons funcionam offline.
