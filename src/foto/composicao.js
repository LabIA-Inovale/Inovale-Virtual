/* Composição da selfie (09/12/2026): a arte por cima da cena, desenhada em canvas, sem depender do 3D.
   A mesma função desenha a moldura na prévia ao vivo (o visor do modo foto, em qualquer tamanho) e na imagem final
   (1080 × 1920, 9:16). Assim o que se vê no visor é o que sai no arquivo.
   Layout: topo com a marca discreta do Inovale Virtual; centro livre para o Benben (o @username vai na cena, flutuando sobre a
   cabeça dele, como o nome dos NPCs: src/foto/modo-foto.js); base com um cartão compacto "Selfie com o Benben" e a
   assinatura do Polo. Molduras de campanha futuras: acrescente um tema em TEMAS.
   API: O.fotoArte = { W, H, PERSONAGEM, desenhar(ctx, w, h, dados), compor(cenaCanvas, dados) → canvas, fontes() → Promise,
        nomeArquivo(nome, data), areaLivre(h) } */
(function(O){
  var W = 1080, H = 1920, PERSONAGEM = 'Benben';
  var NAVY = '#0b3a6e', INK = '#0c2c4a', INK2 = '#3c5d7a';
  var TEMAS = {
    padrao: { frase: 'Selfie com o ' + PERSONAGEM, assinatura: 'Inovale Virtual · Polo Inovale · Joaçaba (SC)' }
  };
  var D = 'Nunito, "Varela Round", system-ui, sans-serif', B = 'Figtree, "Segoe UI", system-ui, sans-serif';

  function rr(x, l, t, w, h, r){ x.beginPath(); x.moveTo(l + r, t); x.arcTo(l + w, t, l + w, t + h, r); x.arcTo(l + w, t + h, l, t + h, r); x.arcTo(l, t + h, l, t, r); x.arcTo(l, t, l + w, t, r); x.closePath(); }
  /* gota do Orvalho (a mesma ideia do ícone do HUD) */
  function gota(x, cx, cy, s){
    x.save(); x.translate(cx, cy); x.scale(s, s);
    x.beginPath(); x.moveTo(0, -1); x.bezierCurveTo(0.35, -0.45, 0.72, -0.05, 0.72, 0.32); x.arc(0, 0.32, 0.72, 0, Math.PI); x.bezierCurveTo(-0.72, -0.05, -0.35, -0.45, 0, -1); x.closePath();
    var g = x.createLinearGradient(0, -1, 0, 1); g.addColorStop(0, '#7fe3ff'); g.addColorStop(1, '#1a86e6'); x.fillStyle = g; x.fill();
    x.beginPath(); x.ellipse(-0.25, 0.15, 0.14, 0.26, -0.4, 0, Math.PI * 2); x.fillStyle = 'rgba(255,255,255,.75)'; x.fill();
    x.restore();
  }
  /* bolhas Aero discretas nos cantos */
  function bolha(x, cx, cy, r, a){
    var g = x.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.05, cx, cy, r);
    g.addColorStop(0, 'rgba(255,255,255,' + 0.85 * a + ')'); g.addColorStop(0.45, 'rgba(255,255,255,' + 0.18 * a + ')'); g.addColorStop(0.92, 'rgba(190,235,255,' + 0.14 * a + ')'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2); x.fill();
    x.lineWidth = Math.max(1, r * 0.03); x.strokeStyle = 'rgba(255,255,255,' + 0.45 * a + ')'; x.stroke();
  }
  /* cartão de borda grossa com sombra dura (assinatura visual do Orvalho) */
  function cartao(x, l, t, w, h, r, k){
    rr(x, l + 9 * k, t + 9 * k, w, h, r); x.fillStyle = NAVY; x.fill();
    rr(x, l, t, w, h, r); var g = x.createLinearGradient(0, t, 0, t + h); g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#d9f1ff');
    x.fillStyle = g; x.fill(); x.lineWidth = 6 * k; x.strokeStyle = NAVY; x.stroke();
    x.save(); rr(x, l + 14 * k, t + 8 * k, w - 28 * k, h * 0.42, r * 0.8); x.fillStyle = 'rgba(255,255,255,.55)'; x.fill(); x.restore();
  }
  function caber(x, texto, peso, max, min, larg, fam){
    var s = max; x.font = peso + ' ' + s + 'px ' + fam;
    while (s > min && x.measureText(texto).width > larg) { s -= 2; x.font = peso + ' ' + s + 'px ' + fam; }
    return s;
  }
  function dataBR(d){ try { return new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' }).format(d); } catch (e) { return ('0' + d.getDate()).slice(-2) + '/' + ('0' + (d.getMonth() + 1)).slice(-2) + '/' + d.getFullYear(); } }

  /* desenha a moldura num contexto de w × h (proporção 9:16). dados: { nome, data, tema, decoracao } */
  function desenhar(x, w, h, dados){
    dados = dados || {};
    var k = w / W, tema = TEMAS[dados.tema] || TEMAS.padrao, deco = dados.decoracao !== false;
    x.save();
    x.textBaseline = 'middle';
    /* leitura: céu um pouco mais escuro no topo e na base, sem pesar no centro */
    var gt = x.createLinearGradient(0, 0, 0, h * 0.16); gt.addColorStop(0, 'rgba(4,36,84,.5)'); gt.addColorStop(1, 'rgba(4,36,84,0)');
    x.fillStyle = gt; x.fillRect(0, 0, w, h * 0.16);
    var gb = x.createLinearGradient(0, h * 0.8, 0, h); gb.addColorStop(0, 'rgba(4,36,84,0)'); gb.addColorStop(1, 'rgba(4,36,84,.4)');
    x.fillStyle = gb; x.fillRect(0, h * 0.8, w, h * 0.2);
    if (deco) {
      bolha(x, w * 0.9, h * 0.21, 70 * k, 0.9); bolha(x, w * 0.83, h * 0.255, 26 * k, 0.8); bolha(x, w * 0.08, h * 0.66, 46 * k, 0.7);
      /* moldura fina */
      rr(x, 26 * k, 26 * k, w - 52 * k, h - 52 * k, 44 * k); x.lineWidth = 4 * k; x.strokeStyle = 'rgba(255,255,255,.7)'; x.stroke();
    }
    /* marca discreta */
    var my = 112 * k;
    gota(x, 104 * k, my, 26 * k);
    x.textAlign = 'left'; x.fillStyle = '#ffffff'; x.font = '900 ' + Math.round(46 * k) + 'px ' + D;
    x.shadowColor = 'rgba(0,30,70,.45)'; x.shadowBlur = 10 * k; x.fillText('Inovale Virtual', 146 * k, my + 2 * k);
    var lw = x.measureText('Inovale Virtual').width;
    x.font = '700 ' + Math.round(26 * k) + 'px ' + B; x.fillStyle = 'rgba(255,255,255,.88)';
    x.fillText('POLO INOVALE', 146 * k + lw + 22 * k, my + 4 * k);
    x.shadowBlur = 0; x.shadowColor = 'transparent';
    /* base: cartão compacto com a frase da campanha e a assinatura (o @username vai na cena, sobre a cabeça do Benben) */
    var ass = tema.assinatura + (dados.data ? '  ·  ' + dataBR(dados.data) : '');
    var fsF = caber(x, tema.frase, '900', 50 * k, 34 * k, w - 260 * k, D), twF = x.measureText(tema.frase).width;
    var fsA = caber(x, ass, '600', 23 * k, 17 * k, w - 260 * k, B), twA = x.measureText(ass).width;
    var bw = Math.min(w - 120 * k, Math.max(twF, twA) + 96 * k), bh = 138 * k, bl = (w - bw) / 2, bt = h - bh - 84 * k;
    cartao(x, bl, bt, bw, bh, 40 * k, k * 0.75);
    x.textAlign = 'center'; x.fillStyle = INK; x.font = '900 ' + fsF + 'px ' + D; x.fillText(tema.frase, w / 2, bt + 54 * k);
    x.font = '600 ' + fsA + 'px ' + B; x.fillStyle = INK2; x.fillText(ass, w / 2, bt + 102 * k);
    x.restore();
  }

  /* imagem final: a cena (já 9:16) ocupando tudo e a moldura por cima */
  function compor(cena, dados, c){
    if (!c) { c = document.createElement('canvas'); c.width = W; c.height = H; }
    var x = c.getContext('2d');
    x.fillStyle = '#7cc8f5'; x.fillRect(0, 0, W, H);
    if (cena) x.drawImage(cena, 0, 0, W, H);
    desenhar(x, W, H, dados);
    return c;
  }
  /* as fontes da página precisam estar carregadas antes de desenhar texto no canvas (sem rede, ficam as do sistema) */
  var carregandoFontes = null;
  function fontes(){
    if (!document.fonts || !document.fonts.load) return Promise.resolve();
    if (carregandoFontes) return carregandoFontes;
    carregandoFontes = Promise.all(['900 64px Nunito', '600 32px Figtree', '700 26px Figtree'].map(function(f){ return document.fonts.load(f).catch(function(){}); }))
      .then(function(){}, function(){});
    return carregandoFontes;
  }
  function slug(t){
    var s = String(t || 'visitante'); try { s = s.normalize('NFD').replace(/[̀-ͯ]/g, ''); } catch (e) {}
    return s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'visitante';
  }
  function nomeArquivo(nome, d){
    d = d || new Date(); var p = function(n){ return ('0' + n).slice(-2); };
    return 'selfie-' + slug(PERSONAGEM) + '-' + slug(nome) + '-' + d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + '-' + p(d.getHours()) + p(d.getMinutes()) + '.png';
  }
  /* faixa vertical livre para o personagem (entre a pílula do nome e o cartão da base), em fração da altura */
  function areaLivre(){ return { topo: 0.2, base: 0.78 }; }

  O.fotoArte = { W: W, H: H, PERSONAGEM: PERSONAGEM, TEMAS: TEMAS, desenhar: desenhar, compor: compor, fontes: fontes, nomeArquivo: nomeArquivo, areaLivre: areaLivre };
})(window.Orvalho);
