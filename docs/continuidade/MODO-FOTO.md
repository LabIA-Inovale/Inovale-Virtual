# Modo foto: "Selfie com o Benben"

Implementado em 09/12/2026. Gera, no navegador e sem servidor, uma imagem vertical 1080 × 1920 (PNG) com o
@username do visitante, o Benben em pose e o ambiente atual do Orvalho ao fundo.

## Arquivos

| Arquivo | Papel |
|---|---|
| `src/perfil.js` | `O.perfil`: username local (`localStorage['orvalho-perfil']`), limpeza (até 20 caracteres; letras, números, espaço, `_ . -`), padrão "Visitante". Reutilizável por outras funções. |
| `src/perfil-ui.js` | `O.perfilUI`: linha no menu inicial e diálogo de edição (`#perfil`). |
| `src/foto/composicao.js` | `O.fotoArte`: moldura da campanha em canvas 2D (marca, pílula do @nome, card da base), `compor()`, `nomeArquivo()`, `TEMAS` para futuros temas. |
| `src/foto/poses.js` | `O.fotoPoses`: Aceno, Braços abertos, Viva!, Oi, câmera! (aplicadas depois de `player.update`). |
| `src/foto/modo-foto.js` | `O.foto`: visor 9:16, câmera de selfie com colisão, gestos, captura e prévia. |
| `src/mundo/jogo.js` | `O.jogo.foto.ligar/desligar/ativa/contexto`: ganchos `antes`, `depois` e `camera` no laço (mesmo padrão da visita). |

## Como funciona

- Entradas: botão "Selfie com o Benben" no menu (entra no jogo e abre o modo) e o botão de câmera no HUD.
- O jogo continua rodando; o jogador não anda, as bolhas de interação somem, o Benben vira para a câmera e olha para ela.
- A câmera orbita o Benben e usa `amb.colisaoCamera.varrer`; se uma parede a puxa para perto, o ângulo do visor
  abre na mesma proporção (até 70°) para manter o tamanho do Benben no quadro.
- Captura: `camera.setViewOffset` com o retângulo do visor e `renderer.setSize(1080, 1920)` num único render; o canvas
  é copiado no mesmo quadro (não precisa de `preserveDrawingBuffer`) e o tamanho é restaurado.
- Arquivo: `selfie-benben-<nome>-AAAA-MM-DD-HHMM.png`. "Compartilhar" aparece só se `navigator.canShare({files})`.
- VR: não abre dentro da sessão imersiva (aviso). Visita guiada: não abre (aviso); a visita não foi alterada.
- O nome exibido do personagem vem de `O.fotoArte.PERSONAGEM` ("Benben", grafia oficial do projeto).

## Ao mexer

Arquivo novo entra também em `ARQUIVOS` do `sw.js`. O modo foto não grava o ponto salvo.
