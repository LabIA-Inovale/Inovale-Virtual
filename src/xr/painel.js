/* Cards institucionais em VR (08/12/2026). O painel da tela (#painel, src/mundo/interacao.js) é DOM e não aparece numa sessão
   imersiva (o Quest não tem DOM overlay); este painel desenha o MESMO conteúdo em canvas, preso ao mundo, clicável pelo laser.
   - Conteúdo: O.cards.de(ambiente, ponto) → O.cards.resolver(c): a mesma ficha institucional (src/dados/institucional.js) e os
     mesmos textos dos ambientes. Nada é copiado aqui: diretórios (O.institucional.diretorio), parceiros e logotipos (logos/)
     vêm da mesma base.
   - Visual: card Aero de borda grossa, sombra dura e brilho de gota (docs/REGRAS-orvalho.md), como o rótulo do laser e o painel
     do elevador do Kalil. Cabeçalho fixo (categoria, título, voltar e fechar), corpo que rola e rodapé com subir/descer.
   - Leitura: abre ~1,1 m à frente, um pouco abaixo dos olhos, e fica parado no mundo. Só se reposiciona (deslizando) quando sai
     da vista ou fica longe/perto demais por um instante: não acompanha cada movimento da cabeça.
   - Interação: o laser mira; gatilho clica (empresa do diretório, voltar, fechar, subir/descer); o analógico direito para
     cima/baixo rola com o laser sobre o painel; B curto (ou ×) fecha. Links externos aparecem como texto (não se navega no VR).
   - Desempenho: 5 malhas (moldura, cabeçalho, corpo, rodapé, foco). O corpo é desenhado uma vez por card; rolar só desloca a
     textura (sem novo envio) e o foco num item do corpo é um véu verde por cima, sem redesenhar.
   API: O.xr.criarPainelCards(ctx) → { abrir(it, idAmbiente), mostrar(c), fechar(), aberto(), testar(p), focar(alvo), clicar(alvo),
        rolar(px), passo(dt), estado(), centroAlvo(id), dispose() }
   ctx: { cena, camera, botoes } */
(function(O){
  O.xr = O.xr || {};
  var CW = 1040, INSET = 30, IW = CW - 2 * INSET;              // canvas da moldura e largura útil (px)
  var HH = 200, WH = 680, FH = 112, CH = INSET + HH + WH + FH + INSET;   // cabeçalho, janela do corpo, rodapé, altura total
  var PW = 0.80, ESC = PW / CW, PH = CH * ESC;                  // tamanho no mundo (m)
  var DIST = 1.1, ABAIXO = 0.12, PAD = 40, TW = IW - 2 * PAD;   // distância de leitura e queda abaixo dos olhos; margens do texto
  var COR = { ink: '#0c2c4a', soft: '#3c5d7a', edge: '#0b3a6e', aqua: '#0b8a95', edgeAqua: '#06606a', leaf: '#71c935', edgeLeaf: '#2b6b0d', pale: '#d6f0ff' };
  var F = { titulo: 'Nunito, "Arial Rounded MT Bold", sans-serif', corpo: 'Figtree, "Segoe UI", Arial, sans-serif', mono: '"JetBrains Mono", Menlo, monospace' };
  var imagens = {};   // logotipo → Image (pré-carregados na primeira sessão)

  function img(src){
    if (!src || location.protocol === 'file:') return null;   // por file:// a imagem "sujaria" o canvas e o WebGL recusaria a textura
    var im = imagens[src];
    if (!im) { im = imagens[src] = new Image(); im.decoding = 'async'; im.src = src; }
    return im;
  }
  function pronta(im){ return !!(im && im.complete && im.naturalWidth > 0); }
  function host(url){ try { return new URL(url).hostname.replace(/^www\./, ''); } catch (e) { return url; } }
  function dataBR(iso){ var p = (iso || '').split('-'); return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0] : iso || ''; }
  function rr(g, x, y, w, h, r){ g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function fonte(peso, px, fam){ return peso + ' ' + px + 'px ' + fam; }
  function quebrar(g, texto, max){
    var palavras = String(texto || '').split(/\s+/), linhas = [], l = '';
    palavras.forEach(function(p){ var t = l ? l + ' ' + p : p; if (g.measureText(t).width > max && l) { linhas.push(l); l = p; } else l = t; });
    if (l) linhas.push(l);
    return linhas;
  }
  function textura(cv, mip){
    var t = new THREE.CanvasTexture(cv); t.encoding = THREE.sRGBEncoding;
    if (mip) { t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4; }
    else { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; }
    return t;
  }
  /* botão-pílula Aero (borda grossa, sombra dura, brilho de gota) */
  function pilula(g, x, y, w, h, texto, o){
    o = o || {};
    var borda = o.borda || COR.edge, r = Math.min(h / 2, o.raio || h / 2);
    rr(g, x + 6, y + 6, w, h, r); g.fillStyle = borda; g.fill();
    rr(g, x, y, w, h, r);
    var bg = g.createLinearGradient(0, y, 0, y + h);
    if (o.foco) { bg.addColorStop(0, '#f2ffe0'); bg.addColorStop(1, '#8fe04f'); }
    else { bg.addColorStop(0, '#ffffff'); bg.addColorStop(1, o.fundo || '#e6f8d4'); }
    g.fillStyle = bg; g.fill(); g.lineWidth = o.foco ? 8 : 5; g.strokeStyle = borda; g.stroke();
    rr(g, x + 10, y + 5, w - 20, h * 0.4, r * 0.7); g.fillStyle = 'rgba(255,255,255,.65)'; g.fill();
    if (texto) { g.fillStyle = COR.ink; g.font = fonte(800, o.px || 32, F.titulo); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(texto, x + w / 2, y + h / 2 + 2); }
  }
  function logoEm(g, src, nome, x, y, w, h){
    rr(g, x, y, w, h, 18); g.fillStyle = '#ffffff'; g.fill(); g.lineWidth = 3; g.strokeStyle = 'rgba(11,58,110,.25)'; g.stroke();
    var im = img(src);
    if (pronta(im)) {
      var k = Math.min((w - 24) / im.naturalWidth, (h - 20) / im.naturalHeight), iw = im.naturalWidth * k, ih = im.naturalHeight * k;
      g.drawImage(im, x + (w - iw) / 2, y + (h - ih) / 2, iw, ih);
    } else {
      g.fillStyle = COR.soft; g.font = fonte(800, 26, F.titulo); g.textAlign = 'center'; g.textBaseline = 'middle';
      var ls = quebrar(g, nome, w - 24).slice(0, 2); ls.forEach(function(l, i){ g.fillText(l, x + w / 2, y + h / 2 + (i - (ls.length - 1) / 2) * 30); });
    }
    return im;
  }

  O.xr.criarPainelCards = function(ctx){
    var cena = ctx.cena, camera = ctx.camera;
    var descartar = [];
    function guarda(o){ descartar.push(o); return o; }
    /* pré-carrega os logotipos da base institucional (pequenos, já estão no cache do navegador ou do PWA) */
    (function(){
      var I = O.institucional; if (!I) return;
      I.empresas.forEach(function(e){ img(e.logo); }); I.parceiros.forEach(function(p){ img(p.logo); });
      Object.keys(I.fichas).forEach(function(k){ img(I.fichas[k].logo); });
    })();

    var grupo = new THREE.Group(); grupo.name = 'xr-painel-cards'; grupo.visible = false; cena.add(grupo);
    function plano(w, h, mat, x, y, z, ordem){
      var m = new THREE.Mesh(guarda(new THREE.PlaneGeometry(w, h)), mat); m.position.set(x, y, z || 0); m.renderOrder = ordem || 20; grupo.add(m); return m;
    }
    function px2m(px, py){ return { x: (px - CW / 2) * ESC, y: (CH / 2 - py) * ESC }; }   // coordenadas do canvas da moldura → painel (m)

    /* moldura (estática) */
    var cvM = document.createElement('canvas'); cvM.width = CW; cvM.height = CH;
    (function(g){
      rr(g, 14, 14, CW - 22, CH - 22, 44); g.fillStyle = COR.edge; g.fill();                   // sombra dura
      rr(g, 6, 6, CW - 22, CH - 22, 44);
      var bg = g.createLinearGradient(0, 6, 0, CH); bg.addColorStop(0, '#ffffff'); bg.addColorStop(1, COR.pale);
      g.fillStyle = bg; g.fill(); g.lineWidth = 7; g.strokeStyle = COR.edge; g.stroke();
      rr(g, 24, 12, CW - 66, 70, 34); g.fillStyle = 'rgba(255,255,255,.75)'; g.fill();          // brilho de gota
      g.fillStyle = 'rgba(11,58,110,.18)'; g.fillRect(INSET, INSET + HH - 3, IW, 3); g.fillRect(INSET, INSET + HH + WH, IW, 3);
    })(cvM.getContext('2d'));
    var txM = guarda(textura(cvM, true));
    var moldura = plano(PW, PH, guarda(new THREE.MeshBasicMaterial({ map: txM, transparent: true, toneMapped: false })), 0, 0, 0, 20);
    moldura.name = 'xr-painel-moldura';

    /* cabeçalho e rodapé: canvases pequenos, redesenhados no foco */
    var cvH = document.createElement('canvas'); cvH.width = IW; cvH.height = HH; var gH = cvH.getContext('2d'), txH = guarda(textura(cvH));
    var cvF = document.createElement('canvas'); cvF.width = IW; cvF.height = FH; var gF = cvF.getContext('2d'), txF = guarda(textura(cvF));
    var pH = px2m(CW / 2, INSET + HH / 2), pF = px2m(CW / 2, INSET + HH + WH + FH / 2), pB = px2m(CW / 2, INSET + HH + WH / 2);
    var cab = plano(IW * ESC, HH * ESC, guarda(new THREE.MeshBasicMaterial({ map: txH, transparent: true, toneMapped: false })), pH.x, pH.y, 0.002, 21);
    var rod = plano(IW * ESC, FH * ESC, guarda(new THREE.MeshBasicMaterial({ map: txF, transparent: true, toneMapped: false })), pF.x, pF.y, 0.002, 21);
    var matB = guarda(new THREE.MeshBasicMaterial({ transparent: true, toneMapped: false }));
    var corpo = plano(IW * ESC, WH * ESC, matB, pB.x, pB.y, 0.002, 21); corpo.name = 'xr-painel-corpo';
    var foco = plano(1, 1, guarda(new THREE.MeshBasicMaterial({ color: 0x71c935, transparent: true, opacity: 0.28, depthWrite: false, toneMapped: false })), 0, 0, 0.004, 22);
    foco.visible = false;
    cab.name = 'xr-painel-cabecalho'; rod.name = 'xr-painel-rodape';

    var atual = null, pilha = [], rolagem = 0, alturaCorpo = WH, alvos = [], focoId = null, txB = null, cvB = null, faltam = [], redesenharEm = 0;
    var BT_FECHAR = { id: 'fechar', x: IW - 104, y: 22, w: 82, h: 82 }, BT_VOLTAR = { id: 'voltar', x: 0, y: 22, w: 0, h: 66 };
    var BT_SUBIR = { id: 'subir', x: 22, y: 18, w: 210, h: 70 }, BT_DESCER = { id: 'descer', x: IW - 232, y: 18, w: 210, h: 70 };

    function desenharCabecalho(){
      var g = gH, c = atual.c; g.clearRect(0, 0, IW, HH);
      var temVoltar = !!atual.voltar, y0 = temVoltar ? 100 : 46;
      if (temVoltar) {
        g.font = fonte(800, 28, F.titulo);
        var txt = '← ' + atual.voltar; BT_VOLTAR.w = Math.min(560, g.measureText(txt).width + 60); BT_VOLTAR.x = PAD - 14;
        pilula(g, BT_VOLTAR.x, BT_VOLTAR.y, BT_VOLTAR.w, BT_VOLTAR.h, txt, { foco: focoId === 'voltar', px: 28, borda: COR.edgeAqua, fundo: '#d6f6f8' });
      }
      g.textAlign = 'left'; g.textBaseline = 'alphabetic';
      if (c.kicker && !temVoltar) { g.fillStyle = COR.aqua; g.font = fonte(700, 24, F.mono); g.fillText(String(c.kicker).toUpperCase(), PAD, y0); }
      var tam = 52, titulo = c.titulo || '', maxW = IW - PAD - 140;
      g.fillStyle = COR.ink; g.font = fonte(900, tam, F.titulo);
      while (tam > 32 && g.measureText(titulo).width > maxW) { tam -= 2; g.font = fonte(900, tam, F.titulo); }
      var s = titulo; while (s.length > 3 && g.measureText(s).width > maxW) s = s.slice(0, -2) + '…';
      g.fillText(s, PAD, temVoltar ? 168 : 120 + (c.kicker ? 20 : 0));
      /* fechar: botão redondo de vidro */
      var b = BT_FECHAR, f = focoId === 'fechar';
      g.beginPath(); g.arc(b.x + b.w / 2 + 5, b.y + b.h / 2 + 5, b.w / 2, 0, 7); g.fillStyle = COR.edge; g.fill();
      g.beginPath(); g.arc(b.x + b.w / 2, b.y + b.h / 2, b.w / 2, 0, 7);
      var bg = g.createLinearGradient(0, b.y, 0, b.y + b.h); bg.addColorStop(0, f ? '#f2ffe0' : '#ffffff'); bg.addColorStop(1, f ? '#8fe04f' : '#d6f0ff');
      g.fillStyle = bg; g.fill(); g.lineWidth = f ? 8 : 5; g.strokeStyle = COR.edge; g.stroke();
      g.strokeStyle = COR.ink; g.lineWidth = 7; g.lineCap = 'round'; var m = 22;
      g.beginPath(); g.moveTo(b.x + m, b.y + m); g.lineTo(b.x + b.w - m, b.y + b.h - m); g.moveTo(b.x + b.w - m, b.y + m); g.lineTo(b.x + m, b.y + b.h - m); g.stroke();
      txH.needsUpdate = true;
    }
    function rolavel(){ return alturaCorpo > WH + 1; }
    function desenharRodape(){
      var g = gF; g.clearRect(0, 0, IW, FH);
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = COR.soft; g.font = fonte(600, 26, F.corpo);
      if (rolavel()) {
        pilula(g, BT_SUBIR.x, BT_SUBIR.y, BT_SUBIR.w, BT_SUBIR.h, '▲ Subir', { foco: focoId === 'subir', px: 28 });
        pilula(g, BT_DESCER.x, BT_DESCER.y, BT_DESCER.w, BT_DESCER.h, '▼ Descer', { foco: focoId === 'descer', px: 28 });
        var k = rolagem / Math.max(1, alturaCorpo - WH);
        g.fillStyle = COR.soft; g.fillText('Analógico direito ↕ rola', IW / 2, 40);
        rr(g, IW / 2 - 150, 70, 300, 12, 6); g.fillStyle = 'rgba(11,58,110,.15)'; g.fill();
        rr(g, IW / 2 - 150 + k * 240, 70, 60, 12, 6); g.fillStyle = COR.aqua; g.fill();
      } else g.fillText('B ou × fecha o card', IW / 2, FH / 2);
      txF.needsUpdate = true;
    }

    /* corpo: medido e desenhado pelo mesmo código (medir = sem desenhar), para o canvas ter a altura exata do conteúdo */
    function compor(g, c, desenhar){
      var y = 34, lista = [], pend = [];
      g.textAlign = 'left'; g.textBaseline = 'alphabetic';
      function par(texto, px, peso, cor, fam, entre){
        if (!texto) return;
        g.font = fonte(peso, px, fam || F.corpo); var ls = quebrar(g, texto, TW), lh = Math.round(px * 1.36);
        ls.forEach(function(l){ y += lh; if (desenhar) { g.fillStyle = cor; g.fillText(l, PAD, y - lh * 0.22); } });
        y += entre == null ? 18 : entre;
      }
      if (c.logo && !c.diretorio && !c.parceiros) {
        if (desenhar) { var im = logoEm(g, c.logo, c.marca || c.titulo, PAD, y, 340, 150); if (!pronta(im) && im) pend.push(im); }
        y += 150 + 26;
      }
      par(c.segmento, 32, 800, COR.aqua, F.titulo, 10);
      par(c.texto, 33, 500, COR.ink);
      if (c.local) par('Local · ' + c.local, 28, 600, COR.soft);
      if (c.vinculo) par(c.vinculo, 27, 500, COR.soft);
      (c.itens || []).forEach(function(row){ par(row[0], 30, 800, COR.ink, F.titulo, 2); par(row[1], 30, 500, COR.ink, null, 16); });
      if (c.contatos && c.contatos.length) { par('Contatos', 30, 800, COR.ink, F.titulo, 2); c.contatos.forEach(function(ct){ par('• ' + ct, 30, 500, COR.ink, null, 4); }); y += 12; }
      function grade(itens, clicavel){
        var cols = 3, gap = 22, w = Math.floor((TW - gap * (cols - 1)) / cols), h = 236;
        itens.forEach(function(e, i){
          var col = i % cols, lin = Math.floor(i / cols), x = PAD + col * (w + gap), yy = y + lin * (h + gap);
          if (desenhar) {
            rr(g, x + 5, yy + 5, w, h, 24); g.fillStyle = clicavel ? COR.edgeAqua : 'rgba(11,58,110,.35)'; g.fill();
            rr(g, x, yy, w, h, 24); var bg = g.createLinearGradient(0, yy, 0, yy + h); bg.addColorStop(0, '#ffffff'); bg.addColorStop(1, clicavel ? '#dff7f8' : '#eef6fb');
            g.fillStyle = bg; g.fill(); g.lineWidth = 4; g.strokeStyle = clicavel ? COR.edgeAqua : 'rgba(11,58,110,.35)'; g.stroke();
            var im = logoEm(g, e.logo, e.nome, x + 14, yy + 14, w - 28, 128); if (im && !pronta(im)) pend.push(im);
            g.fillStyle = COR.ink; g.font = fonte(800, 25, F.titulo); g.textAlign = 'center';
            quebrar(g, e.nome, w - 24).slice(0, 2).forEach(function(l, k){ g.fillText(l, x + w / 2, yy + 176 + k * 30); });
            g.textAlign = 'left';
          }
          if (clicavel) lista.push({ id: 'empresa:' + e.id, x: x, y: yy, w: w, h: h, rotulo: e.nome });
        });
        y += Math.ceil(itens.length / cols) * (h + gap) + 10;
      }
      if (c.diretorio) grade(O.institucional.diretorio(c.diretorio), true);
      if (c.parceiros) O.institucional.grupos.forEach(function(gr){
        var ps = O.institucional.parceiros.filter(function(p){ return p.grupo === gr; }); if (!ps.length) return;
        par(gr, 32, 900, COR.ink, F.titulo, 12); grade(ps, false);
      });
      if (c.site) par((c.rotuloSite || 'Site') + ': ' + host(c.site) + ' (abra fora do VR)', 27, 700, COR.edgeLeaf, F.titulo);
      if (c.fonte) par('Fonte: ' + host(c.fonte) + ' · consulta em ' + dataBR(c.consulta || O.institucional.consulta), 24, 500, COR.soft, null, 8);
      if (c.fonteComplementar && c.fonteComplementar !== c.fonte) par('Fonte: ' + host(c.fonteComplementar), 24, 500, COR.soft, null, 8);
      return { altura: Math.max(WH, Math.ceil(y + 30)), alvos: lista, pendentes: pend };
    }
    function desenharCorpo(){
      var medir = document.createElement('canvas').getContext('2d'), r = compor(medir, atual.c, false);
      alturaCorpo = Math.min(4096, r.altura);
      cvB = document.createElement('canvas'); cvB.width = IW; cvB.height = alturaCorpo;
      var g = cvB.getContext('2d'), d = compor(g, atual.c, true);
      alvos = d.alvos; faltam = d.pendentes;
      if (txB) txB.dispose();   // o tamanho muda de card para card: textura nova (a r149 não realoca uma textura imutável)
      txB = textura(cvB, true); matB.map = txB; matB.needsUpdate = true;
      aplicarRolagem();
    }
    function aplicarRolagem(){
      rolagem = Math.max(0, Math.min(rolagem, alturaCorpo - WH));
      if (!txB) return;
      txB.repeat.set(1, WH / alturaCorpo); txB.offset.set(0, 1 - (rolagem + WH) / alturaCorpo);
      posicionarFoco();
    }
    function desenharTudo(){ desenharCabecalho(); desenharCorpo(); desenharRodape(); }

    /* foco num item do corpo: véu verde sobre o retângulo (cortado na janela) */
    function posicionarFoco(){
      var a = focoId && focoId.indexOf('empresa:') === 0 ? alvos.filter(function(q){ return q.id === focoId; })[0] : null;
      if (!a) { foco.visible = false; return; }
      var y0 = Math.max(a.y - rolagem, 0), y1 = Math.min(a.y + a.h - rolagem, WH);
      if (y1 <= y0) { foco.visible = false; return; }
      var c = px2m(INSET + a.x + a.w / 2, INSET + HH + (y0 + y1) / 2);
      foco.position.set(c.x, c.y, 0.004); foco.scale.set(a.w * ESC, (y1 - y0) * ESC, 1); foco.visible = true;
    }

    /* posição: à frente da cabeça, na horizontal, um pouco abaixo dos olhos, de frente para ela */
    var cabV = new THREE.Vector3(), frenteV = new THREE.Vector3(), alvoPos = new THREE.Vector3(), alvoRot = 0, deslizando = 0, foraHa = 0;
    function poseIdeal(){
      camera.getWorldPosition(cabV); camera.getWorldDirection(frenteV); frenteV.y = 0;
      if (frenteV.lengthSq() < 1e-6) frenteV.set(0, 0, -1); frenteV.normalize();
      alvoPos.set(cabV.x + frenteV.x * DIST, cabV.y - ABAIXO, cabV.z + frenteV.z * DIST);
      alvoRot = Math.atan2(cabV.x - alvoPos.x, cabV.z - alvoPos.z);
    }
    function colocar(){ poseIdeal(); grupo.position.copy(alvoPos); grupo.rotation.set(0, alvoRot, 0); grupo.updateMatrixWorld(true); }

    var tirarB = null, rodapeSujo = 0;
    function desenharRodapeDepois(){ rodapeSujo = 0.12; }   // o indicador de rolagem redesenha no máximo ~8× por segundo
    function mostrar(c, voltar){
      atual = { c: O.cards.resolver(c), voltar: voltar || null };
      rolagem = 0; focoId = null; foco.visible = false;
      desenharTudo();
    }
    function abrirEmpresa(id){
      var e = O.institucional.empresa(id); if (!e || !atual) return;
      if (O.som) O.som.ui('selecao');   // som da interface (src/audio/): o mesmo da tela
      pilha.push({ c: atual.c, voltar: atual.voltar, rolagem: rolagem });
      atual = { c: O.cards.resolver({ empresa: id }), voltar: atual.c.titulo || 'Voltar' };
      rolagem = 0; focoId = null; desenharTudo();
      console.info('[Orvalho VR] card: empresa ' + id);
    }
    function voltar(){
      var p = pilha.pop(); if (!p) return;
      if (O.som) O.som.ui('voltar');
      atual = { c: p.c, voltar: p.voltar }; focoId = null; desenharCabecalho(); desenharCorpo(); rolagem = p.rolagem; aplicarRolagem(); desenharRodape();
    }
    function fechar(){
      if (!grupo.visible) return;
      grupo.visible = false; atual = null; pilha = []; focoId = null;
      if (O.som) O.som.ui('fechar');
      if (tirarB) { tirarB(); tirarB = null; }
      console.info('[Orvalho VR] card fechado');
    }

    return {
      /* abre o card de um ponto do ambiente (o mesmo conteúdo do painel da tela) */
      abrir: function(it, idAmbiente){
        pilha = [];
        mostrar(O.cards.de(idAmbiente, it), null);
        if (!atual.c.titulo) { atual.c.titulo = it.rotulo || ''; desenharCabecalho(); }
        colocar(); grupo.visible = true; deslizando = 0; foraHa = 0;
        /* pessoa: a reação dela (olhar, aceno, brilho e som); o resto: o cristal de abrir */
        if (!(it.npc && O.jogo.reagirNPC && O.jogo.reagirNPC(it.npc)) && O.somMundo) O.somMundo.evento('abrir-card');
        if (!tirarB && O.xr.sessao) tirarB = O.xr.sessao.aoBCurto(function(){ if (!grupo.visible) return false; if (pilha.length) voltar(); else fechar(); return true; });
        console.info('[Orvalho VR] card aberto: ' + (it.id || it.conteudo) + ' · ' + (atual.c.titulo || ''));
      },
      mostrar: function(c){ pilha = []; mostrar(c, null); colocar(); grupo.visible = true; },
      fechar: fechar,
      aberto: function(){ return grupo.visible; },
      /* raio { pos, dir } contra o painel: null se não acerta; senão { d, x, y, z, alvo (id ou null), rotulo } */
      testar: function(p){
        if (!grupo.visible) return null;
        grupo.updateMatrixWorld(true);
        var inv = new THREE.Matrix4().copy(grupo.matrixWorld).invert();
        var o = p.pos.clone().applyMatrix4(inv), d = p.dir.clone().transformDirection(inv);
        if (d.z >= -1e-4) return null;   // de costas ou paralelo
        var t = -o.z / d.z; if (t <= 0 || t > 5) return null;
        var lx = o.x + d.x * t, ly = o.y + d.y * t;
        if (Math.abs(lx) > PW / 2 || Math.abs(ly) > PH / 2) return null;
        var hit = new THREE.Vector3(lx, ly, 0).applyMatrix4(grupo.matrixWorld);
        var cx = lx / ESC + CW / 2 - INSET, cy = CH / 2 - ly / ESC - INSET, alvo = null, rot = '';
        function dentro(b, x, y){ return x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h; }
        if (cy >= 0 && cy < HH) {
          if (dentro(BT_FECHAR, cx, cy)) { alvo = 'fechar'; rot = 'Fechar'; }
          else if (atual && atual.voltar && dentro(BT_VOLTAR, cx, cy)) { alvo = 'voltar'; rot = 'Voltar'; }
        } else if (cy >= HH && cy < HH + WH) {
          var yc = cy - HH + rolagem;
          alvos.forEach(function(a){ if (dentro(a, cx, yc)) { alvo = a.id; rot = a.rotulo; } });
        } else if (cy >= HH + WH && rolavel()) {
          var yf = cy - HH - WH;
          if (dentro(BT_SUBIR, cx, yf)) { alvo = 'subir'; rot = 'Subir'; } else if (dentro(BT_DESCER, cx, yf)) { alvo = 'descer'; rot = 'Descer'; }
        }
        return { d: hit.distanceTo(p.pos), x: hit.x, y: hit.y, z: hit.z, alvo: alvo, rotulo: rot };
      },
      focar: function(id){
        if (id === focoId) return;
        var antes = focoId; focoId = id;
        if (antes === 'fechar' || antes === 'voltar' || id === 'fechar' || id === 'voltar') desenharCabecalho();
        if (antes === 'subir' || antes === 'descer' || id === 'subir' || id === 'descer') desenharRodape();
        posicionarFoco();
      },
      clicar: function(id){
        if (!id || !atual) return;
        if (id === 'fechar') return fechar();
        if (id === 'voltar') return voltar();
        if (id === 'subir') return this.rolar(-WH * 0.8);
        if (id === 'descer') return this.rolar(WH * 0.8);
        if (id.indexOf('empresa:') === 0) return abrirEmpresa(id.slice(8));
      },
      rolar: function(dpx){ if (!atual || !rolavel()) return; var antes = rolagem; rolagem += dpx; aplicarRolagem(); if (Math.round(antes) !== Math.round(rolagem)) desenharRodapeDepois(); },
      passo: function(dt){
        if (!grupo.visible) return;
        /* logotipos que chegaram depois do desenho: um redesenho só, quando todos chegarem (ou a cada 0,5 s) */
        if (faltam.length) { redesenharEm += dt; if (redesenharEm > 0.5 || faltam.every(pronta)) { redesenharEm = 0; var r = rolagem; desenharCorpo(); rolagem = r; aplicarRolagem(); } }
        if (rodapeSujo > 0 && (rodapeSujo -= dt) <= 0) desenharRodape();
        /* fora da vista, longe ou perto demais por um instante: desliza para a frente (não segue cada movimento da cabeça) */
        camera.getWorldPosition(cabV); camera.getWorldDirection(frenteV); frenteV.y = 0; frenteV.normalize();
        var dx = grupo.position.x - cabV.x, dz = grupo.position.z - cabV.z, dist = Math.hypot(dx, dz);
        var ang = Math.acos(Math.max(-1, Math.min(1, (dx * frenteV.x + dz * frenteV.z) / Math.max(1e-6, dist))));
        if (!deslizando) {
          foraHa = ang > 0.95 || dist > 2.6 || dist < 0.45 || Math.abs(grupo.position.y - (cabV.y - ABAIXO)) > 0.7 ? foraHa + dt : 0;
          if (foraHa > 0.8) { poseIdeal(); deslizando = 0.0001; foraHa = 0; }
        } else {
          deslizando += dt; var k = 1 - Math.exp(-dt * 7);
          grupo.position.lerp(alvoPos, k);
          var dr = alvoRot - grupo.rotation.y; dr = Math.atan2(Math.sin(dr), Math.cos(dr)); grupo.rotation.y += dr * k;
          if (grupo.position.distanceTo(alvoPos) < 0.01 || deslizando > 1.5) deslizando = 0;
        }
      },
      estado: function(){
        return { aberto: grupo.visible, titulo: atual ? atual.c.titulo : null, kicker: atual ? atual.c.kicker : null, voltar: atual ? atual.voltar : null,
          pilha: pilha.length, rolagem: Math.round(rolagem), altura: alturaCorpo, rolavel: rolavel(), alvos: alvos.map(function(a){ return a.id; }), foco: focoId,
          logosPendentes: faltam.filter(function(i){ return !pronta(i); }).length };
      },
      /* para testes: centro de um alvo no mundo ('fechar', 'voltar', 'subir', 'descer', 'empresa:<id>'), se visível */
      centroAlvo: function(id){
        var b = id === 'fechar' ? BT_FECHAR : id === 'voltar' ? BT_VOLTAR : null, pxx, pyy;
        if (b) { pxx = INSET + b.x + b.w / 2; pyy = INSET + b.y + b.h / 2; }
        else if (id === 'subir' || id === 'descer') { b = id === 'subir' ? BT_SUBIR : BT_DESCER; pxx = INSET + b.x + b.w / 2; pyy = INSET + HH + WH + b.y + b.h / 2; }
        else { var a = alvos.filter(function(q){ return q.id === id; })[0]; if (!a) return null; pxx = INSET + a.x + a.w / 2; pyy = INSET + HH + a.y + a.h / 2 - rolagem; if (pyy < INSET + HH + 10 || pyy > INSET + HH + WH - 10) return null; }
        var m = px2m(pxx, pyy), v = new THREE.Vector3(m.x, m.y, 0); grupo.updateMatrixWorld(true); v.applyMatrix4(grupo.matrixWorld);
        return [v.x, v.y, v.z];
      },
      dispose: function(){
        fechar(); cena.remove(grupo); if (txB) txB.dispose();
        descartar.forEach(function(o){ o.dispose(); });
      }
    };
  };
})(window.Orvalho);
