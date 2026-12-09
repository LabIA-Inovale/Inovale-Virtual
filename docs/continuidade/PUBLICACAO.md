# Publicação e trabalho em equipe

Data: 31/10/2026.

## Onde está

| | |
|---|---|
| Repositório | <https://github.com/LabIA-Inovale/Inovale-Virtual> (público, organização `LabIA-Inovale`; até 09/12/2026 era `millerinds/Orvalho` e depois `millerinds/Inovale-Virtual`) |
| Jogo online | <https://virtual.poloinovale.com.br/> (domínio personalizado do GitHub Pages, HTTPS obrigatório) |
| Endereços antigos | <https://millerinds.github.io/Orvalho/> (repositório `millerinds/Orvalho`, só redirecionamento) e <https://labia-inovale.github.io/Inovale-Virtual/> (o GitHub redireciona sozinho para o domínio) |
| Branch principal | `main` |
| Primeiro commit público | `f19239296926ead54708add08a42414653c40af8` ("Orvalho 1.0: primeira versão pública") |
| Publicação | GitHub Pages pelo workflow `.github/workflows/pages.yml` (fonte: GitHub Actions) |
| Colaboradores | `KalilMassignaniDaRosa` (admin desde a transferência; antes **write**, convite aceito em 31/10/2026) e `calleuanhaia` (leitura, pela organização) |
| Proprietário | organização `LabIA-Inovale` (admin: `millerinds`) |

## Como a publicação funciona

1. Um push ou merge na `main` dispara o workflow "Publicar no GitHub Pages". Também dá para rodá-lo pela aba Actions → "Run workflow".
2. O workflow copia só `index.html`, `css/`, `src/`, `ambientes/`, `vendor/` e, do PWA, `manifest.webmanifest`, `sw.js` e `icones/` para `_site/`. Em seguida grava o commit publicado como versão do service worker (`__VERSAO__` em `sw.js`) e publica no Pages. Não há build. Ver `MOBILE-PWA.md`.
3. O site atualiza em cerca de 1 minuto. Documentação, testes e o kit original não vão para o site.

Todos os caminhos do jogo são relativos, então ele funciona na raiz do domínio e em qualquer subdiretório sem ajuste. A persistência (`orvalho-avatar-*`, `orvalho-jogo`) fica no `localStorage` de cada visitante, por origem.

## Domínio virtual.poloinovale.com.br (09/12/2026)

Linha do tempo:

1. O repositório passou de `millerinds/Orvalho` para `millerinds/Inovale-Virtual`.
2. Ele foi transferido para a organização `LabIA-Inovale`.
3. O jogo ganhou o domínio definitivo.

O que foi configurado:

- **DNS:** a zona `poloinovale.com.br` fica no Registro.br (servidores `e.sec.dns.br` e `f.sec.dns.br`, DNSSEC ativo), com titular CETEPI. Foram **acrescentados** só dois registros, pelo painel do Registro.br em modo avançado. Nenhum registro existente foi alterado (site institucional, `www`, e-mail Skymail, DKIM e verificações do Google continuam iguais):
  - `virtual.poloinovale.com.br  CNAME  labia-inovale.github.io`
  - `_github-pages-challenge-LabIA-Inovale.virtual.poloinovale.com.br  TXT  d74020c7a3f043e21a641a842c1480` (valor fornecido pelo GitHub; manter, porque é o que mantém o domínio verificado)
- **GitHub:**
  - Domínio verificado na organização (Settings → Pages → Verified domains): só o subdomínio `virtual.poloinovale.com.br`, não o domínio institucional inteiro.
  - No repositório: Settings → Pages → Custom domain = `virtual.poloinovale.com.br`, com Enforce HTTPS. O certificado é emitido e renovado pelo próprio GitHub.
  - Como a publicação é por Actions, o domínio fica na configuração do Pages. Não há arquivo `CNAME` no repositório.
- **Endereços antigos:**
  - `labia-inovale.github.io/Inovale-Virtual/...` (e o antigo `millerinds.github.io/Inovale-Virtual/...`, pelo redirecionamento de transferência do GitHub) recebem 301 do próprio GitHub para o domínio.
  - `millerinds.github.io/Orvalho/...` é o repositório pequeno `millerinds/Orvalho` (Pages pela branch `main`). Ele leva ao domínio mantendo caminho, busca e âncora:
    - `index.html` e `404.html` redirecionam qualquer endereço.
    - `sw.js` é um service worker de transição para o app instalado no endereço antigo: ativa na hora, cancela o próprio registro e leva as janelas para o endereço novo. Não apaga caches.
- **Dados locais:**
  - O `localStorage` é separado por origem, e o domínio novo começa vazio.
  - A página de `millerinds.github.io/Orvalho/` lê só as chaves conhecidas do jogo (`orvalho-perfil`, `orvalho-acessorios`, `orvalho-audio`, `orvalho-qualidade`, `orvalho-jogo`, `orvalho-vr`, `orvalho-personagem`) e as leva no fragmento `#migrar=...`, que nunca é enviado a servidor.
  - `src/migracao.js` grava essas chaves no domínio novo sem sobrescrever nada e apaga o fragmento da barra de endereço.
  - Quem entrou por `/Inovale-Virtual/` (endereço que existiu só por algumas horas) recebe o 301 do servidor e não traz os dados. O app instalado precisa ser instalado de novo pelo domínio.
- **Clones antigos:** `git remote set-url origin https://github.com/LabIA-Inovale/Inovale-Virtual.git`.

### Como desfazer, se for preciso

- **Tirar o jogo do domínio sem afetar nada do Polo:**
  1. No painel do Registro.br (Configurar zona DNS), remova só as duas linhas acima e salve.
  2. No repositório, apague o Custom domain em Settings → Pages. O jogo volta a `https://labia-inovale.github.io/Inovale-Virtual/`.
  3. Aponte o `millerinds/Orvalho` para esse endereço.
- O backup da zona inteira, anterior à mudança, está nos registros da sessão de configuração. São 15 registros: A, MX, 2 TXT do Google, DKIM `google._domainkey`, CNAME `4xzsyiei2kq2`, CNAMEs do Skymail (`autoconfig`, `autodiscover`, `imap`, `mail`, `pop`, `pop3`, `smtp`, `webmail`) e `www`.
- Nunca altere os servidores DNS, o DNSSEC, o `www`, o A da raiz nem os registros de e-mail para resolver algo do subdomínio.

## O que não é publicado

Pelo `.gitignore`, ficam só no computador local:

- `FOTOS HALL/` e `referencia/` (exceto `referencia/avatar-kit.html`);
- ZIPs, o PDF da planta e qualquer `.jpg`/`.jpeg`/`.heic`;
- as montagens foto × jogo (`docs/hall/comparacoes/`);
- as plantas geradas (`docs/hall/planta-hall-v*.{svg,png,json}`); recrie com `python3 docs/hall/gerar-planta-v2.py docs/hall`;
- relatórios e capturas dos testes, `node_modules/` e `.env`.

Publicar esse material exige autorização do Polo Inovale.

## Histórico

- O commit inicial antigo (`f8d4591`) continha fotos do Lab, esboços e prompts e foi assinado com um e-mail institucional. Ele **não foi publicado**: ficou preservado na branch local `historico-local`. Não envie essa branch.
- O histórico público começa no commit limpo `f192392`.
- O repositório local usa `user.email = 168568120+millerinds@users.noreply.github.com` (só neste repositório), para não expor e-mails pessoais nos commits.

## Auditoria antes do primeiro push

- Busca por tokens, chaves, senhas, `.env`, chaves privadas, e-mails, telefones e documentos nos 56 arquivos publicados: nada encontrado.
- Nomes que aparecem: as NPCs Keila, Dagliê e Danimara (primeiros nomes, definidos pelo responsável) e Juan e Kalil na documentação.
- Arquivos publicados: 56 (1,5 MB), sem nenhuma imagem, PDF ou ZIP.

## Testes da primeira publicação

- **Local:** `npm run teste:tudo` + `npm run teste:primeiro`. Passaram fluxo do avatar, Lab (Jujuba, Gota, Esguio), Hall + 1º andar (3 corpos) e matriz do 1º andar.
- **Online:** a mesma suíte com `ORVALHO_URL=https://millerinds.github.io/Orvalho/`. Passou inteira: 860 verificações, 0 falhas, console limpo e cerca de 121 fps no host de teste.
- **Carregamento online:** 58 requisições, nenhuma com erro ou 404. three.js r149 e os dois ambientes carregaram, e o provador abre na primeira visita.
- **Pela URL pública:** testes, documentação e fotos respondem 404 (o site contém só o jogo).

## Fluxo de trabalho recomendado

- Cada mudança fica numa branch própria (`git switch -c tipo/descricao`) e é enviada com `git push -u origin ...`. Depois vem o pull request, a revisão pela outra pessoa e o merge na `main`, que publica o site.
- Rode `npm run teste:tudo` antes do PR. Depois do merge, confira o site, se quiser com `ORVALHO_URL=... npm run teste:tudo`.
- **Proteção da `main`:** não foi configurada. Se for ativada (por exemplo, "exigir PR com 1 aprovação"), Kalil não poderá mais enviar direto para a `main`. Marcar "Do not allow bypassing" bloquearia também o proprietário. Decidir isso com o responsável antes de ativar.

## Pendências

- Os testes automatizados precisam de um Chromium com GPU e não rodam no GitHub Actions; rodam na máquina de quem desenvolve.
- O workflow usa as actions oficiais `checkout@v4`, `configure-pages@v5`, `upload-pages-artifact@v3` e `deploy-pages@v4`. O GitHub avisa que elas migrarão de Node 20; atualizar as versões quando houver novas majors.
