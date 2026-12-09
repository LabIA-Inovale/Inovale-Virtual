/* Service worker do Inovale Virtual (escopo: a raiz de https://virtual.poloinovale.com.br/; funciona em qualquer pasta).
   - Cada versão publicada tem o seu cache (orvalho-app-<versão>) com TODOS os arquivos do jogo, baixados juntos na
     instalação do service worker. Se um falhar, a versão nova não instala e a anterior continua: nunca há mistura.
   - O jogo é servido só do cache da versão ativa (funciona offline). Arquivos fora da lista vão direto para a rede e não
     são guardados.
   - Versão nova: instala em segundo plano e espera. A página avisa; a troca acontece no "Atualizar" (mensagem
     pular-espera) ou quando o app é aberto de novo. Ao ativar, apaga os caches das versões antigas.
   - Fontes do Google: cache separado (usa o guardado e atualiza por trás), com limite de entradas. Sem conexão e sem
     cache, o CSS cai nas fontes do sistema.
   - localStorage (avatar, onde o boneco parou, preferências) não passa por aqui: atualizar não apaga nada.
   - Áudio (09/12/2026, docs/continuidade/IDENTIDADE-SONORA.md): NADA de áudio entra na instalação (a trilha tem ~15 MB).
     Músicas (assets/audio/music/) vão direto para a rede, sem respondWith: o navegador faz pedidos parciais (Range) e toca
     em streaming. Efeitos curtos (assets/audio/sfx/) ficam num cache próprio à medida que tocam (orvalho-audio-v1). Sem
     rede, o jogo funciona: os sons sintetizados (src/audio/sintese.js) e os efeitos já guardados continuam; a música espera. */
var VERSAO = '__VERSAO__';   // o workflow de publicação troca pelo commit publicado; servindo localmente fica assim
var PREFIXO = 'orvalho-app-', CACHE = PREFIXO + VERSAO, FONTES = 'orvalho-fontes-v1', MAX_FONTES = 40, AUDIO = 'orvalho-audio-v1';
/* arquivos do jogo (os mesmos do index.html; testes/mobile.js confere que nenhum ficou de fora) */
var ARQUIVOS = [
  './', 'index.html', 'manifest.webmanifest',
  'css/orvalho.css', 'css/mobile.css',
  'vendor/three-r149.min.js',
  'src/migracao.js', 'src/plataforma.js', 'src/orvalho.js',
  'src/boneco/paleta.js', 'src/boneco/gelatina.js', 'src/boneco/estudio.js', 'src/boneco/boneco.js', 'src/boneco/benben.js', 'src/boneco/vitrine.js',
  'src/dados/institucional.js',
  /* identidade sonora: só o código (poucos KB); os arquivos de áudio NÃO entram aqui (ver o cabeçalho) */
  'src/audio/dados.js', 'src/audio/sintese.js', 'src/audio/motor.js', 'src/audio/musica.js', 'src/audio/mundo.js', 'src/mundo/feedback.js',
  'src/mundo/colisao.js', 'src/mundo/fisica-moveis.js', 'src/mundo/formas.js', 'src/mundo/moveis.js', 'src/mundo/cabelos.js', 'src/mundo/npcs.js', 'src/mundo/detalhes.js',
  'src/mundo/sala.js', 'src/mundo/camera.js', 'src/mundo/interacao.js', 'src/mundo/elevador.js', 'src/mundo/jogo.js',
  'ambientes/lab-ia/lab-ia.js', 'ambientes/lab-ia/conteudo.js',
  'ambientes/hall-inovale/moveis-hall.js', 'ambientes/hall-inovale/hall-inovale.js', 'ambientes/hall-inovale/volume-externo.js', 'ambientes/hall-inovale/conteudo.js',
  'ambientes/terceiro-andar/moveis-terceiro.js', 'ambientes/terceiro-andar/terceiro-andar.js', 'ambientes/terceiro-andar/conteudo.js',
  'ambientes/segundo-andar/moveis-segundo.js', 'ambientes/segundo-andar/segundo-andar.js', 'ambientes/segundo-andar/conteudo.js',
  'src/mobile/toque.js', 'src/mobile/desempenho.js', 'src/mobile/diagnostico.js', 'src/mobile/instalacao.js',
  'src/app.js',
  /* modo VR (WebXR): só age num navegador com immersive-vr; o log vem antes do three no index.html */
  'src/xr/log.js', 'src/xr/opcoes.js', 'src/xr/rig.js', 'src/xr/desempenho.js', 'src/xr/botoes.js', 'src/xr/veu.js',
  'src/xr/locomocao.js', 'src/xr/maos.js', 'src/xr/painel.js', 'src/xr/raio.js', 'src/xr/elevador.js', 'src/xr/sessao.js',
  'src/dados/visita-guiada.js', 'src/visita/visita.js', 'src/visita/visita-vr.js',
  'src/audio/interface.js', 'src/audio/painel-vr.js',
  'src/perfil.js', 'src/perfil-ui.js', 'src/personalizar.js', 'src/boneco/acessorios.js', 'src/foto/composicao.js', 'src/foto/poses.js', 'src/foto/obstaculos.js', 'src/foto/modo-foto.js',
  /* logotipos oficiais (parede de parceiros e cards das empresas) */
  'logos/polo-inovale.webp',
  'logos/parceiros/acioc.webp',
  'logos/parceiros/ammoc.webp',
  'logos/parceiros/cdl-joacaba.webp',
  'logos/parceiros/epagri.webp',
  'logos/parceiros/fapesc.webp',
  'logos/parceiros/fiesc.webp',
  'logos/parceiros/governo-santa-catarina.webp',
  'logos/parceiros/ifc.webp',
  'logos/parceiros/joacaba.webp',
  'logos/parceiros/luzerna.webp',
  'logos/parceiros/rede-catarinense.webp',
  'logos/parceiros/cetepi.webp',
  'logos/parceiros/scti.webp',
  'logos/parceiros/sebrae.webp',
  'logos/parceiros/senac.webp',
  'logos/parceiros/sesc.webp',
  'logos/parceiros/sindimec.webp',
  'logos/parceiros/unoesc.webp',
  'logos/empresas/13-viagens-turismo-cientifico.webp',
  'logos/empresas/adaptare-software.webp',
  'logos/empresas/athostec.webp',
  'logos/empresas/aurum-engenharia.webp',
  'logos/empresas/b-side-social.webp',
  'logos/empresas/brm-grupo.webp',
  'logos/empresas/brde.webp',
  'logos/empresas/busqme.webp',
  'logos/empresas/diben.webp',
  'logos/empresas/farenzena.webp',
  'logos/empresas/finsafe.webp',
  'logos/empresas/imovago.webp',
  'logos/empresas/mocaplus.webp',
  'logos/empresas/myvos.webp',
  'logos/empresas/nexo-healthcare.webp',
  'logos/empresas/nexus.webp',
  'logos/empresas/pin-cafe-e-restaurante.webp',
  'logos/empresas/pioneiro-ecometais.webp',
  'logos/empresas/pronnus-tecnologia.webp',
  'logos/empresas/prontai.webp',
  'logos/empresas/quatroin.webp',
  'logos/empresas/rubens-acessoria-em-negocios.webp',
  'logos/empresas/salus-dermatoglifia.webp',
  'logos/empresas/sancon.webp',
  'logos/empresas/scl-automacao.webp',
  'logos/empresas/sicredi.webp',
  'logos/empresas/so-faar-so-good.webp',
  'logos/empresas/unimed-meio-oeste.webp',
  'icones/icone-192.png', 'icones/icone-512.png', 'icones/icone-maskable-512.png', 'icones/apple-touch-icon.png'
];
var ESCOPO = self.registration.scope;
function abs(u){ return new URL(u, ESCOPO).href; }

self.addEventListener('install', function(e){
  e.waitUntil(caches.open(CACHE).then(function(cache){
    /* baixa tudo da rede (?v= fura o cache do navegador e da CDN) e só grava se todos vierem certos */
    return Promise.all(ARQUIVOS.map(function(u){
      return fetch(abs(u) + (u.indexOf('?') < 0 ? '?' : '&') + 'v=' + encodeURIComponent(VERSAO), { cache: 'reload' }).then(function(r){
        if (!r.ok) throw new Error('falhou ' + u + ' (' + r.status + ')');
        return [abs(u), r];
      });
    })).then(function(pares){ return Promise.all(pares.map(function(p){ return cache.put(p[0], p[1]); })); });
  }).catch(function(err){ return caches.delete(CACHE).then(function(){ throw err; }); }));
  /* sem skipWaiting: uma página aberta continua inteira na versão em que abriu */
});

self.addEventListener('activate', function(e){
  e.waitUntil(caches.keys().then(function(nomes){
    return Promise.all(nomes.filter(function(n){ return n.indexOf(PREFIXO) === 0 && n !== CACHE; }).map(function(n){ return caches.delete(n); }));
  }).then(function(){ return self.clients.claim(); }));
});

self.addEventListener('message', function(e){
  var d = e.data || {};
  if (d.tipo === 'pular-espera') self.skipWaiting();
  else if (d.tipo === 'versao' && e.ports && e.ports[0]) e.ports[0].postMessage({ versao: VERSAO, cache: CACHE });
});

/* efeitos curtos: guardados quando tocam pela primeira vez; sem rede e sem cópia, falha (o jogo segue sem aquele som) */
function efeito(req, url){
  var chave = url.origin + url.pathname;
  return caches.open(AUDIO).then(function(cache){
    return cache.match(chave).then(function(r){
      return r || fetch(req).then(function(rsp){ if (rsp && rsp.ok && rsp.status === 200) cache.put(chave, rsp.clone()); return rsp; });
    });
  });
}

function fontes(req){
  return caches.open(FONTES).then(function(cache){
    return cache.match(req).then(function(guardada){
      var rede = fetch(req).then(function(r){
        if (r && (r.ok || r.type === 'opaque')) {
          cache.put(req, r.clone()).then(function(){ return cache.keys(); }).then(function(ks){ if (ks.length > MAX_FONTES) return cache.delete(ks[0]); });
        }
        return r;
      });
      if (guardada) { rede.catch(function(){}); return guardada; }
      return rede;
    });
  });
}

self.addEventListener('fetch', function(e){
  var req = e.request; if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') { e.respondWith(fontes(req)); return; }
  if (url.origin !== self.location.origin || !req.url.startsWith(ESCOPO)) return;
  if (url.pathname.indexOf('/assets/audio/music/') >= 0) return;            // trilha: rede, streaming com Range
  if (url.pathname.indexOf('/assets/audio/') >= 0) { e.respondWith(efeito(req, url)); return; }
  e.respondWith(caches.open(CACHE).then(function(cache){
    /* abrir o app (ou qualquer página do escopo) entrega o index.html desta versão */
    if (req.mode === 'navigate') return cache.match(abs('index.html')).then(function(r){ return r || fetch(req); });
    return cache.match(url.origin + url.pathname).then(function(r){ return r || fetch(req); });
  }));
});
