# Identidade sonora, trilha e reações (09/12/2026)

O som do Orvalho segue a estética Frutiger Aero: ambiente aquático, sintetizadores cristalinos, eletrônica suave e nostalgia tecnológica dos anos 2000. Tudo é calmo e instrumental, sem voz. Licenças: `docs/audio/LICENCAS-AUDIO.md`.

## Arquivos

| Arquivo | O que faz |
|---|---|
| `src/audio/dados.js` | Registro único: faixas, pacotes de efeitos, licenças, faixas recusadas. Créditos e documentação saem daqui. |
| `src/audio/sintese.js` | Sons originais sintetizados (cristais, portas, elevador, obturador, pássaros e leitos ambientes em loop sem emenda). Cada buffer é gerado uma vez por contexto. Os leitos longos (vento, cidade, sala, café, lab) são geradores (`function*`) e a fila de `mundo.js` os gera em fatias de ~6 ms (`gerarAos`): o murmúrio do café levava ~160 ms de uma vez e travava a chegada ao Hall (11/12/2026). O som é idêntico amostra por amostra; ao criar um leito novo e longo, escreva-o como gerador, com `yield` entre as etapas. |
| `src/audio/motor.js` | `O.som`: um único `AudioContext`; barramentos música, efeitos e ambiente → mestre → limitador; ouvinte espacial; preferências; liberação no primeiro gesto; vozes com limite. |
| `src/audio/musica.js` | `O.somMusica`: playlist com dois decks e crossfade de potência constante (6 s), sorteio sem repetir a anterior, modo visita (faixas calmas, −15%), tratamento de falhas. |
| `src/audio/mundo.js` | `O.somMundo`: eventos do Benben, leitos ambientes por andar e por área (vento e pássaros fora, sala dentro, cafeteria, Lab), portas, elevador, teclado e obturador dos personagens. |
| `src/audio/interface.js` | Tela: chave no menu, botão e painel no HUD, créditos, sons dos botões por delegação. |
| `src/audio/painel-vr.js` | `O.som.criarPainelVR`: painel 3D de som no VR (grip esquerdo). |
| `src/mundo/feedback.js` | `O.feedback`: brilhos e ondulações das reações (poucos sprites aditivos; no VR, nada a menos de 0,8 m dos olhos). |
| `assets/audio/music/`, `assets/audio/sfx/` | Arquivos CC0 (ver licenças). |

Ganchos em código existente (somente avisos; quem decide o que tocar é o áudio):

- `jogo.js`: passos, pulo, pouso, sentar, contato, abrir e fechar card, `O.som.quadro` depois do render, `reagirNPC`.
- `benben.js`: `passos()`.
- `npcs.js`: reações, teclado e obturador.
- `elevador.js`: portas, viagem e chegada.
- `visita.js`: trilha calma e sons de avanço e retorno.
- `xr/*`: painel de som, consumo do gatilho, sons do card e dos assentos.

## Regras de comportamento

- **Uma trilha só.** Os players são criados uma vez (`O.somMusica`). Trocar de andar ou de ambiente, abrir card, usar o elevador ou entrar e sair do VR não reinicia a música. A visita muda só a seleção da *próxima* faixa.
- **Autoplay.** Nada toca antes do primeiro gesto (pointerdown, keydown, touchend ou click). Se o navegador recusar, a trilha espera o próximo gesto. Com a aba oculta, o contexto suspende, exceto no VR.
- **Preferências** em `localStorage['orvalho-audio']` = `{ ligado, musica, efeitos, ambiente }`. O padrão é 35/65/25%. São separadas de `orvalho-jogo` e `orvalho-vr` e valem para tela, celular e VR. Mudo é imediato (rampa de 60 ms).
- **Espacial.** Panner HRTF (equalpower no celular), distância inversa. O ouvinte é a câmera; fora do VR fica 55% puxado para o Benben, e no VR é a cabeça. Sons de outro andar (diferença de cota > 2,6 m) não tocam. A música não é posicional.
- **Passos.** Um por pisada da animação (`player.passos()`), só com deslocamento real (> 0,45 m/s). Parado, empurrando parede, no ar, sentado, no elevador, com card aberto ou na visita, não há passos. No VR, um passo a cada 0,7 m de locomoção suave; teleporte não conta.
- **Contato.** Só no início do bloqueio (velocidade pedida > 1 m/s e real < 30%), com espera de 0,7 s. Perto de uma porta trancada (≤ 1,05 m), o som é de vidro e metal trancado.
- **Personagens** (`npcs.js`, `reagir`):
  - *Interação* (conversa na tela, laser no VR): a pessoa olha o Benben e acena, se estiver de pé com as mãos livres; dá um pulinho e vira um pouco o corpo; aparece um brilho acima da cabeça e toca um cristal curto.
  - *Esbarrão*: detectado no início do contato (sobreposição dos colisores + 6 cm, saída com histerese de 30 cm), com espera de 3 s por pessoa. A pessoa encolhe e volta como gelatina, olha um instante, há uma onda no piso e um som elástico.
  - Nenhuma reação move o colisor nem empurra a pessoa. O desvio que já existia nos personagens que caminham (`esbarrar`) foi preservado como estava.
  - **Sem voz e sem fala inventada.**
- **Ambientes.** Fora do prédio: vento, cidade distante e pássaros ocasionais. Dentro: sala discreta, com vento e cidade abafados. A cafeteria tem murmúrio ininteligível e louça; o 3º andar e o Lab têm zumbido e bipes. Os leitos só existem para o ambiente carregado e param se o laço parar.
- **Visita guiada.** O roteiro não mudou. A trilha continua e passa a sortear faixas calmas, mais baixas; os ambientes ficam 25% mais baixos. Há um cristal em avançar e voltar, sem narração.
- **Interface.** Um clique toca um som. Nada toca no hover nem enquanto um volume é arrastado (só ao soltar).

## Desempenho e PWA

- Áudio não entra no cache de instalação: somente os JS de `src/audio/` (cerca de 100 KB).
- A música vai direto para a rede com Range (streaming), e só a faixa atual e a próxima ficam carregadas (a próxima começa a carregar 25 s antes do fim da atual).
- Os efeitos essenciais (cerca de 40 KB) são baixados 0,4 s depois do primeiro gesto; os demais, no primeiro uso. Eles ficam num cache próprio do service worker (`orvalho-audio-v1`).
- **Offline:** os sons sintetizados e os efeitos já guardados funcionam; a música espera e o jogo segue normalmente.
- Limite de 28 vozes simultâneas (18 no celular). Cada som repetitivo tem intervalo mínimo e uma chave por fonte.
- Em `file://`, o fetch dos efeitos é pulado (só os sintetizados tocam) e a música usa `el.volume`, sem Web Audio.

## VR

- O **grip esquerdo** abre e fecha o painel de som: liga e desliga, os três volumes (−/+ de 10%), próxima faixa e fechar. **B curto** também fecha.
- O painel fica parado no mundo, a cerca de 0,7 m, um pouco abaixo e à esquerda, e fecha se a pessoa se afastar 2,5 m.
- O gatilho sobre o painel é consumido (`botoes.consumir`), para não acionar o mundo nem a visita.
- A dica "GRIP ESQUERDO · SOM" aparece uma vez por carregamento da página.
- Os efeitos visuais respeitam a distância mínima dos olhos. A locomoção não foi alterada.
- **Validação:** foi feita somente em emulação, não em headset físico. Antes de afirmar que funciona no Quest, teste lá: volume, posição do painel e conforto dos brilhos.

## Para acrescentar uma faixa ou um efeito

1. Confira a licença na página original e registre a data. Só CC0 ou domínio público, salvo decisão expressa do responsável.
2. Música: normalize com `ffmpeg -af loudnorm=I=-20:TP=-1.5:LRA=11` em duas passagens e converta para MP3 de 96 kbps. Efeito: MP3 mono de 64 kbps.
3. Acrescente a entrada em `src/audio/dados.js` e em `docs/audio/LICENCAS-AUDIO.md`.
