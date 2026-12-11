/* Sons do mundo (09/12/2026): ambientes de cada pavimento, emissores posicionais e os eventos do jogo (Benben, portas,
   elevador, pessoas). Tudo passa pelo motor (O.som); nada aqui cria contexto nem <audio>.
   - Leitos (sem posição, barramento "ambiente"): área externa = vento + cidade distante + pássaros ocasionais; interno = a sala
     respirando, bem baixo. A mistura segue onde o ouvinte está (dentro/fora, com transição suave); dentro, perto da fachada,
     o lado de fora chega abafado.
   - Emissores (posicionais, em laço): murmúrio da cafeteria (sem palavras) com utensílios ocasionais; zumbido do Lab com bipes
     dos equipamentos. Só no ambiente carregado e no mesmo pavimento; somem com a distância.
   - Pessoas: teclado de quem está digitando (no ritmo das mãos) e o obturador da Karen (no disparo do flash), avisados por
     src/mundo/npcs.js. Reações ao interagir e ao esbarrar: npc-ola e npc-esbarrao.
   - Portas: abrir, fechar (com o trinco) e porta trancada (quando o Benben encosta nela).
   - Sem chamadas do jogo por ~0,6 s (menu, troca de ambiente, aba oculta), os leitos somem.
   API: O.somMundo = { quadro(dt, ouvinte), contexto(c), evento(nome, d), npc(tipo, pos, piso, o), elevador(fase, pos),
        ligado(v), estado() } */
(function(O){
  var S = function(){ return O.som; };
  /* o que cada ambiente toca. emissores: posição tirada de um ponto de interação do próprio ambiente (sem coordenada repetida) */
  var AMB = {
    'hall-inovale': { externo: true, sala: 0.55, emissores: [{ tipo: 'cafe', ponto: 'cafeteria', raio: 12, ganho: 0.75, dz: 0.6 }] },
    'segundo-andar': { sala: 0.45, emissores: [] },
    'terceiro-andar': { sala: 0.5, emissores: [{ tipo: 'lab', ponto: 'recarga', raio: 8, ganho: 0.55, dx: 1.2 }] },
    'lab-ia': { sala: 0.45, emissores: [{ tipo: 'lab', ponto: 'recarga', raio: 10, ganho: 0.55, dx: 1.2 }] }
  };
  var leitos = {}, emissores = [], ambId = null, amb = null, st = null, fora = 0, ultimoQuadro = 0, t = 0;
  var fila = [], gerando = false, timers = { passaro: 4, cafe: 3, lab: 5 }, portasEst = {}, tPortas = 0, ultimoNPC = -9, ultContato = -9;

  /* ---------- buffers dos leitos: gerados um por vez, fora do quadro (não engasga o jogo) ---------- */
  function buf(nome){
    var s = S(), c = s && s.contexto(); if (!c || !O.somSintese) return null;
    if (pronto[nome]) return pronto[nome];
    if (fila.indexOf(nome) < 0) fila.push(nome);
    if (!gerando) proximoDaFila();
    return null;
  }
  var pronto = {};
  function proximoDaFila(){
    if (!fila.length) { gerando = false; return; }
    gerando = true;
    /* em fatias de poucos ms (gerarAos): o murmúrio do café levava ~160 ms de uma vez e engasgava a chegada ao Hall */
    setTimeout(function(){
      var n = fila.shift(), c = S().contexto();
      if (!c) { proximoDaFila(); return; }
      try { O.somSintese.gerarAos(c, n, function(b){ if (b) pronto[n] = b; proximoDaFila(); }); }
      catch (e) { console.warn('[Orvalho som] leito', n, e); proximoDaFila(); }
    }, 30);
  }

  /* ---------- leito em laço: fonte → passa-baixa → ganho → [panner] → barramento ambiente ---------- */
  function criarLaco(nome, pos, o){
    var s = S(), c = s.contexto(), b = buf(nome); if (!b) return null;
    var src = c.createBufferSource(); src.buffer = b; src.loop = true;
    var f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 18000;
    var g = c.createGain(); g.gain.value = 0;
    src.connect(f); f.connect(g);
    var fim = g;
    if (pos) {
      var pn = c.createPanner(); pn.panningModel = O.plataforma && O.plataforma.movel ? 'equalpower' : 'HRTF'; pn.distanceModel = 'inverse';
      pn.refDistance = (o && o.ref) || 2.5; pn.rolloffFactor = 1; pn.maxDistance = 40;
      if (pn.positionX) { pn.positionX.value = pos.x; pn.positionY.value = pos.y; pn.positionZ.value = pos.z; } else pn.setPosition(pos.x, pos.y, pos.z);
      g.connect(pn); fim = pn;
    }
    fim.connect(s.barramento('ambiente'));
    src.start(c.currentTime, Math.random() * b.duration);   // cada vez de um ponto do laço
    return { src: src, f: f, g: g, fim: fim, v: 0 };
  }
  function pararLaco(L, seg){
    if (!L) return;
    var c = S().contexto(), tt = c.currentTime;
    L.g.gain.cancelScheduledValues(tt); L.g.gain.setTargetAtTime(0, tt, (seg || 0.3) / 3);
    setTimeout(function(){ try { L.src.stop(); } catch (e) {} try { L.fim.disconnect(); } catch (e) {} }, (seg || 0.3) * 1000 + 200);
  }
  function alvo(L, v, tc){ if (!L) return; var c = S().contexto(); if (Math.abs(v - L.v) < 0.002) return; L.v = v; L.g.gain.setTargetAtTime(v, c.currentTime, tc || 0.4); }
  function pararTudo(seg){
    Object.keys(leitos).forEach(function(k){ pararLaco(leitos[k], seg); delete leitos[k]; });
    emissores.forEach(function(e){ pararLaco(e.laco, seg); e.laco = null; });
  }

  /* ---------- troca de ambiente ---------- */
  function montar(a){
    pararTudo(0.6);
    amb = a; ambId = a ? a.def.id : null; emissores = []; portasEst = {};
    var cfg = AMB[ambId]; if (!cfg) return;
    (cfg.emissores || []).forEach(function(e){
      var it = (a.interativos || []).filter(function(i){ return i.id === e.ponto; })[0]; if (!it) return;
      var piso = it.piso != null ? it.piso : 0;
      emissores.push({ tipo: e.tipo, raio: e.raio, ganho: e.ganho, piso: piso, pos: { x: it.x + (e.dx || 0), y: piso + 1.3, z: it.z + (e.dz || 0) }, laco: null });
    });
  }
  function dentroDoPredio(x, z, y){
    if (!amb || !AMB[ambId] || !AMB[ambId].externo) return true;
    if (y > 2.5) return true;
    var L = amb.limites; return !!(L && L.dentroDaSala && L.dentroDaSala(x, z));
  }

  function quadro(dt, ouv){
    var s = S(); if (!s || !s.podeTocar() || !st) { if (Object.keys(leitos).length) pararTudo(0.3); return; }
    t += dt; ultimoQuadro = performance.now();
    var cfg = AMB[ambId] || { sala: 0.4 };
    /* dentro/fora (pelo jogador; na visita, pelo ponto) com transição de ~1,5 s */
    var alvoFora = dentroDoPredio(st.x, st.z, st.y) ? 0 : 1;
    fora += (alvoFora - fora) * Math.min(1, dt / 1.5);
    var visita = O.jogo && O.jogo.visita && O.jogo.visita.ativa(), calmo = visita ? 0.75 : 1;
    if (cfg.externo) {
      if (!leitos.vento) leitos.vento = criarLaco('vento');
      if (!leitos.cidade) leitos.cidade = criarLaco('cidade');
      var abafado = 1 - fora;
      alvo(leitos.vento, (0.12 + 0.88 * fora) * 0.9 * calmo); alvo(leitos.cidade, (0.1 + 0.9 * fora) * 0.55 * calmo);
      [leitos.vento, leitos.cidade].forEach(function(L){ if (L) L.f.frequency.setTargetAtTime(abafado > 0.5 ? 650 : 16000, s.contexto().currentTime, 0.5); });
      /* pássaros: só fora, de vez em quando, em volta e acima */
      timers.passaro -= dt;
      if (timers.passaro <= 0) {
        timers.passaro = 5 + Math.random() * 10;
        if (fora > 0.5) {
          var a = Math.random() * Math.PI * 2, d = 9 + Math.random() * 12;
          s.tocar('s:passaro-' + (1 + Math.floor(Math.random() * 3)), { pos: { x: ouv.x + Math.cos(a) * d, y: ouv.y + 4 + Math.random() * 5, z: ouv.z + Math.sin(a) * d },
            piso: ouv.piso, ganho: 0.55 * fora * calmo, barramento: 'ambiente', max: 40, ref: 4, varTom: 0.07, intervalo: 1 });
        }
      }
    }
    if (!leitos.sala) leitos.sala = criarLaco('sala');
    alvo(leitos.sala, cfg.sala * (1 - fora) * calmo);
    /* emissores posicionais (mesmo pavimento, até o raio) */
    emissores.forEach(function(e){
      var d = Math.hypot(e.pos.x - ouv.x, e.pos.z - ouv.z), mesmo = Math.abs(e.piso - ouv.piso) < 2.6, k = mesmo ? Math.max(0, Math.min(1, (e.raio - d) / (e.raio * 0.4))) : 0;
      if (k > 0 && !e.laco) e.laco = criarLaco(e.tipo, e.pos, { ref: 2.5 });
      if (e.laco) { alvo(e.laco, e.ganho * k * calmo, 0.5); if (k === 0 && d > e.raio + 6) { pararLaco(e.laco, 0.5); e.laco = null; } }
      if (k <= 0) return;
      if (e.tipo === 'cafe') {
        timers.cafe -= dt;
        if (timers.cafe <= 0) { timers.cafe = 2.2 + Math.random() * 5; s.tocar(Math.random() < 0.6 ? 'cafe-copo' : 'cafe-prato', { pos: { x: e.pos.x + (Math.random() - 0.5) * 3, y: e.piso + 1.0, z: e.pos.z + (Math.random() - 0.5) * 1.6 }, piso: e.piso, ganho: 0.32 * calmo, barramento: 'ambiente', max: e.raio, varTom: 0.1, intervalo: 0.4 }); }
      } else if (e.tipo === 'lab') {
        timers.lab -= dt;
        if (timers.lab <= 0) { timers.lab = 4 + Math.random() * 8; s.tocar('s:lab-bipe-' + (1 + Math.floor(Math.random() * 3)), { pos: { x: e.pos.x + (Math.random() - 0.5) * 2.5, y: e.piso + 1.0, z: e.pos.z + (Math.random() - 0.5) * 2.5 }, piso: e.piso, ganho: 0.4 * calmo, barramento: 'ambiente', max: e.raio, varTom: 0.02, intervalo: 1 }); }
      }
    });
    /* portas: abrir/fechar pelo ângulo (10×/s); só as próximas */
    tPortas -= dt;
    if (tPortas <= 0 && amb && amb.portas) {
      tPortas = 0.1;
      amb.portas().forEach(function(p){
        var e = portasEst[p.id] || (portasEst[p.id] = { a: p.aberta, aberta: p.aberta > 0.05, fechando: false, pico: p.aberta }), pos = { x: p.x, y: p.y + 1.1, z: p.z };
        var o = { pos: pos, piso: p.y, max: 16, ref: 1.6, chave: 'porta:' + p.id, intervalo: 0.4 }, sobe = p.aberta > e.a + 0.004, desce = p.aberta < e.a - 0.004;
        if (sobe && (!e.aberta || e.fechando) && p.aberta > 0.04) { e.aberta = true; e.fechando = false; e.pico = 0; s.tocar('s:porta-abrir', Object.assign({ ganho: 0.5 }, o)); }
        if (e.aberta) {
          e.pico = Math.max(e.pico, p.aberta);
          if (desce && !e.fechando && e.pico > 0.3) { e.fechando = true; s.tocar('s:porta-fechar', Object.assign({ ganho: 0.42 }, o)); }
          if (p.aberta <= 0.04) { if (e.fechando) s.tocar('porta-trinco', Object.assign({}, o, { ganho: 0.22, chave: 'trinco:' + p.id })); e.aberta = e.fechando = false; }
        }
        e.a = p.aberta;
      });
    }
  }
  /* sem quadros do jogo (menu, aba oculta, troca de ambiente): os leitos somem */
  setInterval(function(){ if (performance.now() - ultimoQuadro > 600 && (Object.keys(leitos).length || emissores.some(function(e){ return e.laco; }))) pararTudo(0.5); }, 300);

  /* ---------- eventos do jogo ---------- */
  function trancadaPerto(x, z, y){
    if (!amb || !amb.portas) return false;
    return amb.portas().some(function(p){ return p.trancada && Math.abs(p.y - y) < 1.2 && Math.hypot(p.x - x, p.z - z) < 1.05; });
  }
  function evento(nome, d){
    var s = S(); if (!s || !s.podeTocar()) return;
    d = d || {};
    switch (nome) {
      case 'passo':   // o próprio Benben: sem posição, macio e um pouco robótico
        s.tocar('passo', { ganho: (d.corre ? 0.34 : 0.24) * (d.forca || 1), tom: d.corre ? 1.32 : 1.22, varTom: 0.07, varGanho: 0.18, filtro: 3200, intervalo: 0.12 });
        s.tocar('s:servo', { ganho: 0.09 * (d.forca || 1), tom: 1, varTom: 0.12, intervalo: 0.12, atraso: 0.012 });
        break;
      case 'pulo': s.tocar('s:pulo', { ganho: 0.32, varTom: 0.05, intervalo: 0.2 }); break;
      case 'pouso':
        s.tocar('pouso', { ganho: 0.3 * (d.forca || 1), tom: 1.1, filtro: 2500, intervalo: 0.2 });
        s.tocar('s:gelatina', { ganho: 0.22 * (d.forca || 1), varTom: 0.06, intervalo: 0.2 });
        break;
      case 'sentar': s.tocar('s:sentar', { ganho: 0.45, intervalo: 0.3 }); s.tocar('pouso', { ganho: 0.14, tom: 0.8, filtro: 1500, intervalo: 0.3, atraso: 0.04 }); break;
      case 'levantar': s.tocar('s:levantar', { ganho: 0.36, intervalo: 0.3 }); break;
      case 'contato':   // encostou num obstáculo (início do contato); porta trancada tem o seu som; pessoas, o delas
        if (t - ultimoNPC < 0.6 || t - ultContato < 0.7) return;
        ultContato = t;
        if (trancadaPerto(d.x, d.z, d.y)) { s.tocar('trancada', { ganho: 0.4, varTom: 0.05, intervalo: 1.2 }); s.tocar('contato', { ganho: 0.12, filtro: 900, intervalo: 1.2 }); }
        else s.tocar('contato', { ganho: 0.26 * Math.min(1, d.forca || 1), tom: 1.15, filtro: 1600, intervalo: 0.7 });
        break;
      case 'abrir-card': s.ui('cristal-abrir'); s.ui('abrir'); break;
      case 'fechar-card': s.ui('fechar'); break;
      case 'npc-interacao': s.tocar('s:npc-ola', { pos: d.pos, piso: d.piso, ganho: 0.6, ref: 2, max: 14, varTom: 0.02, intervalo: 0.5 }); s.ui('abrir'); break;
      case 'npc-esbarrao': ultimoNPC = t; s.tocar('s:npc-esbarrao', { pos: d.pos, piso: d.piso, ganho: 0.55, ref: 2, max: 14, varTom: 0.08, intervalo: 0.3, chave: 'esb:' + (d.nome || '') }); break;
      case 'assento-vr': s.tocar('s:sentar', { ganho: 0.4, intervalo: 0.3 }); break;
      case 'visita-avancar': s.ui('cristal-avancar'); s.ui('passagem'); break;
      case 'visita-voltar': s.ui('cristal-voltar'); s.ui('passagem'); break;
      case 'visita-transicao': s.ui('passagem'); break;
    }
  }
  /* pessoas (src/mundo/npcs.js): teclado e obturador, sincronizados com a animação */
  function npc(tipo, pos, piso, o){
    var s = S(); if (!s || !s.podeTocar()) return;
    if (tipo === 'tecla') s.tocar('tecla', { pos: pos, piso: piso, ganho: 0.16, varTom: 0.1, varGanho: 0.3, barramento: 'ambiente', max: 7, ref: 1, intervalo: 0.035, chave: 'tecla:' + (o && o.id) });
    else if (tipo === 'obturador') s.tocar('s:obturador', { pos: pos, piso: piso, ganho: 0.75, varTom: 0.03, barramento: 'ambiente', max: 18, ref: 2, intervalo: 1 });
  }
  /* elevador (src/mundo/elevador.js): portas de cada parada (posicionais), viagem e chegada (na cabine, sem posição) */
  function elevador(fase, pos){
    var s = S(); if (!s || !s.podeTocar()) return;
    if (fase === 'portas') s.tocar('s:elevador-portas', { pos: pos, piso: pos.y - 1.1, ganho: 0.5, max: 18, ref: 1.8, intervalo: 0.3, chave: 'elev-portas:' + pos.y });
    else if (fase === 'botao') s.tocar('elevador-botao', { ganho: 0.4, intervalo: 0.2 });
    else if (fase === 'viagem') s.tocar('s:elevador-viagem', { ganho: 0.55, intervalo: 0.5 });
    else if (fase === 'chegada') s.tocar('s:elevador-chegada', { ganho: 0.5, intervalo: 0.8 });
  }

  O.somMundo = {
    quadro: quadro,
    /* o jogo informa, a cada quadro, o ambiente e o estado do jogador */
    contexto: function(a, estado){ if (a !== amb) montar(a); st = estado; },
    evento: evento, npc: npc, elevador: elevador,
    ligado: function(v){ if (!v) pararTudo(0.05); },
    estado: function(){
      return { ambiente: ambId, fora: +fora.toFixed(2), leitos: Object.keys(leitos).filter(function(k){ return leitos[k]; }).map(function(k){ return k + ':' + leitos[k].v.toFixed(2); }),
        emissores: emissores.map(function(e){ return e.tipo + (e.laco ? ':' + e.laco.v.toFixed(2) : ':—'); }), gerados: Object.keys(pronto) };
    }
  };
})(window.Orvalho);
