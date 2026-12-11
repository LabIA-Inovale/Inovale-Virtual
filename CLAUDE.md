# Instruções para continuar o Orvalho

Antes de alterar código, leia integralmente:

1. `docs/continuidade/HANDOFF-CLAUDE.md`
2. `docs/continuidade/ESTADO-ATUAL.md`
3. `docs/continuidade/ARQUITETURA-TECNICA.md`
4. `docs/continuidade/CORRECOES-HALL.md`
5. `docs/continuidade/TESTES-E-VALIDACAO.md`

Depois leia `README.md`, `docs/DECISOES.md` e `docs/REGRAS-orvalho.md`.

Publicação: <https://virtual.poloinovale.com.br/> (domínio personalizado do GitHub Pages); repositório `LabIA-Inovale/Inovale-Virtual` (antigo `millerinds/Orvalho`; o repositório `Orvalho` atual só redireciona o endereço antigo do jogo), branch `main`, GitHub Pages por Actions. Leia `docs/continuidade/PUBLICACAO.md`. Trabalhe em branches e faça PR para a `main`; não envie a branch local `historico-local`.

Regras essenciais:

- Preserve three.js r149, o Avatar Kit, o provador e a estética Frutiger Aero.
- O 2º andar (ambiente `segundo-andar`) é só recepção e circulação, por privacidade: não modele interiores de sala, mantenha as portas das salas trancadas e as áreas privadas em `fechadas`. Planta: `python3 docs/segundo-andar/gerar-planta-2o-andar.py docs/segundo-andar`. Documentado em `docs/continuidade/EXPANSAO-SEGUNDO-ANDAR.md`.
- O 3º andar (ambiente `terceiro-andar`, com o Lab integrado) segue `docs/terceiro-andar/planta-3o-andar-v0.json` e está documentado em `docs/continuidade/EXPANSAO-TERCEIRO-ANDAR.md`.
- A planta atual do Hall é `docs/hall/planta-hall-v2.json`; mantenha JSON, SVG, PNG e cena consistentes. Os arquivos gerados ficam fora do Git: rode `python3 docs/hall/gerar-planta-v2.py docs/hall` para recriá-los.
- Fotos, PDF e demais referências institucionais nunca vão para o GitHub (ver `.gitignore`).
- Não invente salas/interiores sem referência fotográfica ou planta.
- Não remova a filtragem de colisão por altura nem a persistência de `y`.
- Mantenha os três raios de colisor derivados do corpo.
- Rode `npm run teste:tudo` após mudanças no motor, Hall, avatar, câmera ou persistência.
- VR (WebXR): `src/xr/` (porte do Orvalho-VR, de Kalil Massignani da Rosa; preserve os créditos), documentado em `docs/vr/INTEGRACAO-WEBXR.md`. Rode `npm run teste:vr` após mexer no laço, câmera, elevador, cards ou plataforma. Não altere o repositório Orvalho-VR.
- Celular e PWA: camada própria (`src/plataforma.js`, `src/mobile/`, `css/mobile.css`, `sw.js`), descrita em `docs/continuidade/MOBILE-PWA.md`. Arquivo novo no `index.html` entra também em `ARQUIVOS` do `sw.js`; rode `npm run teste:mobile`.
- Visita guiada: roteiro único em `src/dados/visita-guiada.js` (computador, celular e VR), código em `src/visita/`, documentado em `docs/continuidade/VISITA-GUIADA.md`. A visita nunca grava o ponto salvo e não cita empresas residentes ou incubadas pelo nome (os cards delas ficam na exploração livre); não use pontos em `fechadas` nem no interior das salas do 2º andar. Rode `npm run teste:visita` após mexer no roteiro, no laço, na câmera, no save ou no VR.
- Áudio: `src/audio/` e `assets/audio/`, documentado em `docs/continuidade/IDENTIDADE-SONORA.md`. Só entram arquivos CC0 ou de domínio público, registrados em `src/audio/dados.js` e em `docs/audio/LICENCAS-AUDIO.md`. Arquivos de áudio não entram em `ARQUIVOS` do `sw.js`. Não dê voz nem falas inventadas às pessoas representadas.
- Modo foto ("Selfie com o Benben", só na exploração livre), nome obrigatório do visitante e personalização do Benben (só acessórios, presos em `benben.head`; não altere `src/boneco/benben.js`): `src/foto/`, `src/perfil*.js`, `src/personalizar.js`, `src/boneco/acessorios.js`, documentado em `docs/continuidade/MODO-FOTO.md`. Grafia oficial: Benben.
- Desempenho (lotes estáticos, bonecos com ossos, perfis de qualidade, `?debug=performance`): `docs/continuidade/DESEMPENHO.md`. Peça nova de gelatina parada entra sozinha nos lotes; peça que se mexe fica num grupo próprio (ou marcada `userData.movel` num grupo `fundirFilhos`). Depois de mexer na montagem da cena, compare a imagem (`node testes/comparar-imagem.js --a=<cópia da main> --b=.`) e meça (`node testes/benchmark.js`).
- Preserve as alterações existentes no Git; não faça push nem commit sem pedido do usuário.
