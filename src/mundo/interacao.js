/* Interação: perto de um equipamento aparece uma bolinha de gelatina flutuando sobre ele e, quando o Benben está
   de frente e ao alcance, a bolha "E · Ver projeto". E (ou clique na bolha) abre o painel Aero com o conteúdo.
   Um painel apresenta espaços, empresas, diretórios e conversas. As fichas institucionais vêm de O.institucional. */
(function(O){
  var G = O.gelatina;
  /* conteúdo de um card, o mesmo no painel da tela e no painel do VR (src/xr/painel.js): a ficha institucional (empresa ou
     ficha nomeada) por baixo e o que o ponto declara por cima. Nenhum texto é duplicado: os dois painéis leem daqui. */
  O.cards = {
    resolver: function(c){
      var ficha = c.empresa ? O.institucional.empresa(c.empresa) : O.institucional.fichas[c.ficha];
      return ficha ? Object.assign({ titulo: ficha.nome, kicker: ficha.categoria, texto: ficha.descricao }, ficha, c) : c;
    },
    /* o conteúdo bruto de um interativo no ambiente (antes de resolver) */
    de: function(idAmbiente, it){ var conteudo = O.conteudo[idAmbiente] || {}; return conteudo[it.conteudo] || { titulo: it.rotulo }; }
  };
  O.criarInteracao = function(o){
    var camera = o.camera, canvas = o.canvas, itens = o.itens || [], conteudo = o.conteudo || {};
    var aviso = document.getElementById('aviso'), avisoTxt = aviso.querySelector('span');
    var painel = document.getElementById('painel'), pk = document.getElementById('painel-k'), pt = document.getElementById('painel-t'),
        pc = document.getElementById('painel-c'), px = document.getElementById('painel-x'),
        cab = document.getElementById('painel-logo'), cartao = painel.querySelector('.painel');
    var eventos = new AbortController();
    var atual = null, aberto = false, lastFocus = null;

    /* marcadores: bolinhas de água-gelatina sobre cada equipamento */
    var grupo = new THREE.Group(), geo = new THREE.SphereGeometry(0.055, 24, 16), C = G.paleta(O.moveis.PAL.agua), mats = [];
    itens.forEach(function(it){
        if (it.assento || it.npc) return; // assentos e pessoas (já têm balão com o nome) não ganham marcador
      var m = G.jelly({ top: 0.02, bot: -0.055 }), mesh = new THREE.Mesh(geo, m), om = G.outline(mesh, 0.01);
      G.pintar(m, C, om); mats.push(m, om);
      mesh.position.set(it.x, it.y + 0.24, it.z); mesh.userData.it = it; it._mesh = mesh;
      grupo.add(mesh);
    });

    var tmp = new THREE.Vector3();
    function melhor(p, frente){
      var best = null, bd = Infinity;
      itens.forEach(function(it){
        var piso = it.piso != null ? it.piso : (it.y > 3 ? 4.2 : 0);
        if (Math.abs((p.y || 0) - piso) > 1.15) return;
        var dx = it.x - p.x, dz = it.z - p.z, d = Math.hypot(dx, dz);
        if (d > it.raio) return;
        /* com "alvo" (ex.: pessoa atrás do balcão), o alcance é medido até o ponto de atendimento e a frente, até a pessoa */
        var fx = it.alvo ? it.alvo[0] - p.x : dx, fz = it.alvo ? it.alvo[2] - p.z : dz, fd = Math.hypot(fx, fz);
        var f = fd > 0.01 ? (fx * frente.x + fz * frente.z) / fd : 1; // de frente para o equipamento?
        if (f < 0.15) return;
        var score = d - f * 0.4;
        if (score < bd) { bd = score; best = it; }
      });
      return best;
    }
    function posAviso(){
      if (!atual) return;
      if (atual.alvo) tmp.set(atual.alvo[0], atual.alvo[1] + 0.62, atual.alvo[2]).project(camera);
      else tmp.set(atual.x, atual.y + 0.42, atual.z).project(camera);
      /* fora da tela (ou atrás da câmera): a bolha fica presa na borda, do lado do equipamento, em vez de sumir */
      if (tmp.z > 1) { tmp.x = -tmp.x; tmp.y = -0.75; }
      tmp.x = Math.max(-0.88, Math.min(0.88, tmp.x)); tmp.y = Math.max(-0.75, Math.min(0.82, tmp.y));
      aviso.style.visibility = 'visible';
      var r = canvas.getBoundingClientRect();
      aviso.style.left = ((tmp.x + 1) / 2 * r.width) + 'px';
      aviso.style.top = ((1 - tmp.y) / 2 * r.height) + 'px';
    }
    function el(tag, cls, txt){ var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
    /* logotipo: quadro branco de tamanho fixo, a marca inteira dentro (contain), sem distorcer */
    function logoEl(src, nome, cls){
      var f = el('div', cls || 'card-logo'), im = el('img'); im.src = src; im.alt = nome; im.width = 360; im.height = 200; im.decoding = 'async';
      im.addEventListener('error', function(){ f.classList.add('sem-logo'); f.textContent = nome; });
      f.appendChild(im); return f;
    }
    function dataBR(iso){ var p = (iso || '').split('-'); return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0] : iso; }
    function link(url, classe, nome){
      var a = el('a', classe, nome);
      a.href = url; a.target = '_blank'; a.rel = 'noopener noreferrer';
      return a;
    }
    function fonteEl(url, consulta){
      var p = el('p', 'fonte', 'Fonte: ');
      p.appendChild(link(url, '', new URL(url).hostname.replace(/^www\./, '')));
      if (consulta) p.append(' · consulta em ' + dataBR(consulta));
      return p;
    }
    /* diretório: grade de marcas de uma categoria; cada uma abre o card da empresa, com volta para a grade */
    function diretorio(c, cat){
      var lista = O.institucional.diretorio(cat), g = el('div', 'card-grade');
      lista.forEach(function(e){
        var b = el('button', 'card-marca'); b.type = 'button'; b.setAttribute('aria-label', e.nome + ' · abrir card');
        b.appendChild(logoEl(e.logo, e.nome, 'card-marca-logo')); var nm = el('span', null, e.nome); nm.translate = false; b.appendChild(nm);
        b.addEventListener('click', function(){
          montar({ empresa: e.id }, null, { rotulo: c.titulo, fn: function(){ montar(c); var alvo = pc.querySelector('[data-id="' + e.id + '"]'); (alvo || px).focus(); } });
          (cab.querySelector('.card-voltar') || px).focus();
        });
        b.dataset.id = e.id; g.appendChild(b);
      });
      return g;
    }
    function gradeParceiros(){
      var f = document.createDocumentFragment(), lista = O.institucional.parceiros;
      ['Mantenedores', 'Parceiros', 'Apoio'].forEach(function(gr){
        var ps = lista.filter(function(p){ return p.grupo === gr; }); if (!ps.length) return;
        f.appendChild(el('h3', 'card-grupo', gr));
        var g = el('ul', 'card-grade parceiros');
        ps.forEach(function(p){ var li = el('li', 'card-marca'); li.appendChild(logoEl(p.logo, p.nome, 'card-marca-logo')); var nm = el('span', null, p.nome); nm.translate = false; li.appendChild(nm); g.appendChild(li); });
        f.appendChild(g);
      });
      return f;
    }
    function montar(c, it, voltar){
      c = O.cards.resolver(c);
      painel.classList.toggle('tipo-diretorio', !!(c.diretorio || c.parceiros));
      cab.replaceChildren(); pc.replaceChildren();
      cab.hidden = !voltar && !c.logo;
      if (voltar) {
        var bv = el('button', 'card-voltar', '← ' + voltar.rotulo); bv.type = 'button';
        bv.addEventListener('click', voltar.fn); cab.appendChild(bv);
      }
      if (c.logo) cab.appendChild(logoEl(c.logo, c.marca || c.titulo));
      pk.textContent = c.kicker || ''; pt.textContent = c.titulo || it?.rotulo || '';
      if (c.segmento) pc.appendChild(el('p', 'card-seg', c.segmento));
      if (c.texto) pc.appendChild(el('p', 'card-desc', c.texto));
      if (c.local) pc.appendChild(el('p', 'card-local', c.local));
      if (c.vinculo) pc.appendChild(el('p', 'card-vinculo', c.vinculo));
      if (c.itens && c.itens.length) {
        var ul = el('ul', 'card-itens');
        c.itens.forEach(function(row){ var li = el('li'); li.appendChild(el('b', null, row[0])); li.appendChild(el('span', null, row[1])); ul.appendChild(li); });
        pc.appendChild(ul);
      }
      if (c.contatos && c.contatos.length) {
        var contatos = el('ul', 'card-contatos');
        c.contatos.forEach(function(ct){ contatos.appendChild(el('li', null, ct)); }); pc.appendChild(contatos);
      }
      if (c.diretorio) pc.appendChild(diretorio(c, c.diretorio));
      if (c.parceiros) pc.appendChild(gradeParceiros());
      var acoes = el('div', 'card-acoes');
      if (c.site) {
        var a = link(c.site, 'btn leaf card-site');
        a.appendChild(el('span', null, c.rotuloSite || 'Visitar site'));
        a.appendChild(el('small', null, new URL(c.site).hostname.replace(/^www\./, '')));
        acoes.appendChild(a);
      }
      if (it && it.acao) {
        var bt = el('button', 'btn leaf card-site'); bt.type = 'button'; bt.appendChild(el('span', null, it.acao.rotulo || 'Ir'));
        bt.addEventListener('click', function(){ fechar(); if (o.aoAcao) o.aoAcao(it.acao); });
        acoes.appendChild(bt);
      }
      if (acoes.childElementCount) pc.appendChild(acoes);
      if (c.fonte) pc.appendChild(fonteEl(c.fonte, c.consulta || O.institucional.consulta));
      if (c.fonteComplementar && c.fonteComplementar !== c.fonte) pc.appendChild(fonteEl(c.fonteComplementar, c.consulta || O.institucional.consulta));
      cartao.scrollTop = 0;
    }
    function abrir(it){
      it = it || atual; if (!it) return;
      if (it.assento) { if (o.aoAssento) o.aoAssento(it.assento); return; } // assento: sentar em vez de abrir painel
      montar(conteudo[it.conteudo] || { titulo: it.rotulo }, it);
      lastFocus = document.activeElement;
      painel.classList.toggle('conversa', !!it.npc); // conversa: o diálogo desce para a base e a pessoa continua à vista
      painel.hidden = false; aviso.hidden = true; aberto = true; px.focus();
      if (o.aoAbrir) o.aoAbrir(it);
    }
    function fechar(){
      if (!aberto) return;
      painel.hidden = true; aberto = false;
      (lastFocus && lastFocus !== aviso && lastFocus.isConnected ? lastFocus : canvas).focus();
      if (o.aoFechar) o.aoFechar();
    }
    var opcoes = { signal: eventos.signal };
    px.addEventListener('click', fechar, opcoes);
    painel.addEventListener('click', function(e){ if (e.target === painel) fechar(); }, opcoes);
    painel.addEventListener('keydown', function(e){
      if (e.key !== 'Tab') return;
      var alvos = cartao.querySelectorAll('button:not([disabled]), a[href]');
      var primeiro = alvos[0], ultimo = alvos[alvos.length - 1];
      if (e.shiftKey ? document.activeElement === primeiro : document.activeElement === ultimo) {
        e.preventDefault(); (e.shiftKey ? ultimo : primeiro).focus();
      }
    }, opcoes);
    aviso.addEventListener('click', function(){ abrir(); }, opcoes);

    return {
      grupo: grupo,
      atualizar: function(t, p, frente){
        var novo = aberto ? atual : melhor(p, frente);
        if (novo !== atual) {
          atual = novo;
          if (atual) { avisoTxt.textContent = atual.rotulo || 'Interagir'; aviso.hidden = aberto; aviso.style.animation = 'none'; void aviso.offsetWidth; aviso.style.animation = ''; }
          else aviso.hidden = true;
        }
        /* as bolinhas flutuam; a do equipamento em foco cresce e sobe um pouco */
        itens.forEach(function(it, i){
          var m = it._mesh; if (!m) return;
          var piso = it.piso != null ? it.piso : (it.y > 3 ? 4.2 : 0), mesmoPiso = Math.abs((p.y || 0) - piso) <= 1.15;
          m.visible = mesmoPiso;
          var on = it === atual, d = Math.hypot(it.x - p.x, it.z - p.z), near = mesmoPiso && d < it.raio + 1.2;
          var s = on ? 1.5 : (near ? 1 : 0.7);
          m.scale.setScalar(m.scale.x + (s - m.scale.x) * 0.15);
          m.position.y = it.y + 0.24 + (on ? 0.06 : 0) + (O.still ? 0 : 0.03 * Math.sin(t * 2.2 + i));
        });
        if (atual && !aberto) posAviso();
        return atual;
      },
      abrir: abrir, fechar: fechar,
      aberto: function(){ return aberto; },
      /* esconde a bolha (ex.: enquanto o boneco está sentado) */
      limpar: function(){ atual = null; aviso.hidden = true; },
      atual: function(){ return atual; },
      dispose: function(){ eventos.abort(); geo.dispose(); mats.forEach(function(m){ m.dispose(); }); aviso.hidden = true; painel.hidden = true; }
    };
  };
})(window.Orvalho);
