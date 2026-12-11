/* Sons originais do Orvalho, sintetizados em tempo real (09/12/2026). Nenhuma amostra de terceiros: cada som é calculado
   amostra a amostra num AudioBuffer (síncrono, ~1–8 ms por som), uma vez por sessão, e reaproveitado.
   Paleta: cristal e água (Frutiger Aero). Notas da escala pentatônica de Mi maior (E, F#, G#, B, C#), a mesma tonalidade
   clara da trilha. Tudo curto, com ataque macio, sem estalos (envelopes com rampa de 2–5 ms) e com pico ≤ 0,5.
   API: O.somSintese.gerar(ctx, nome) → AudioBuffer | null · O.somSintese.gerarAos(ctx, nome, fim) · O.somSintese.nomes() */
(function(O){
  var TAU = Math.PI * 2;
  /* notas (Hz) */
  var N = { E4: 329.63, Gs4: 415.30, B4: 493.88, Cs5: 554.37, E5: 659.25, Fs5: 739.99, Gs5: 830.61, B5: 987.77, Cs6: 1108.73,
            E6: 1318.51, Fs6: 1479.98, Gs6: 1661.22, B6: 1975.53 };

  /* gerador pseudoaleatório com semente: o mesmo som em toda sessão */
  function rng(seed){ var a = seed >>> 0; return function(){ a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  /* biquad RBJ aplicado num Float32Array (fc pode variar: função do índice, recalculada a cada 32 amostras) */
  function filtro(x, sr, tipo, fc, q){
    var b0, b1, b2, a1, a2, x1 = 0, x2 = 0, y1 = 0, y2 = 0, fcF = typeof fc === 'function' ? fc : null;
    function coef(f){
      f = Math.max(20, Math.min(sr * 0.45, f));
      var w = TAU * f / sr, c = Math.cos(w), s = Math.sin(w), al = s / (2 * (q || 0.707)), a0;
      if (tipo === 'lp') { b0 = (1 - c) / 2; b1 = 1 - c; b2 = b0; }
      else if (tipo === 'hp') { b0 = (1 + c) / 2; b1 = -(1 + c); b2 = b0; }
      else { b0 = al; b1 = 0; b2 = -al; }   // passa-faixa (ganho de pico 0 dB)
      a0 = 1 + al; a1 = -2 * c; a2 = 1 - al;
      b0 /= a0; b1 /= a0; b2 /= a0; a1 /= a0; a2 /= a0;
    }
    coef(fcF ? fcF(0) : fc);
    for (var i = 0; i < x.length; i++) {
      if (fcF && (i & 31) === 0) coef(fcF(i));
      var y = b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
      x2 = x1; x1 = x[i]; y2 = y1; y1 = y; x[i] = y;
    }
    return x;
  }
  function normalizar(x, pico){ var m = 0; for (var i = 0; i < x.length; i++) m = Math.max(m, Math.abs(x[i])); if (m > 0) { var k = pico / m; for (i = 0; i < x.length; i++) x[i] *= k; } return x; }
  /* rampas de entrada e saída (sem estalo) */
  function bordas(x, sr, ini, fim){ var a = Math.floor(sr * (ini || 0.003)), b = Math.floor(sr * (fim || 0.01)); for (var i = 0; i < a && i < x.length; i++) x[i] *= i / a; for (i = 0; i < b && i < x.length; i++) x[x.length - 1 - i] *= i / b; return x; }
  function ruido(n, r, cor){
    var x = new Float32Array(n), b0 = 0, b1 = 0, b2 = 0, ult = 0;
    for (var i = 0; i < n; i++) {
      var w = r() * 2 - 1;
      if (cor === 'rosa') { b0 = 0.99765 * b0 + w * 0.099046; b1 = 0.963 * b1 + w * 0.2965164; b2 = 0.57 * b2 + w * 1.0526913; x[i] = (b0 + b1 + b2 + w * 0.1848) * 0.2; }
      else if (cor === 'marrom') { ult = (ult + 0.02 * w) / 1.02; x[i] = ult * 3.5; }
      else x[i] = w;
    }
    return x;
  }
  /* sino de vidro: parciais levemente inarmônicos, cada um com o seu decaimento; um pouco de desafinação dá o brilho */
  var VIDRO = [[1, 1, 1], [2.0, 0.42, 0.62], [2.76, 0.22, 0.42], [4.07, 0.12, 0.28], [5.43, 0.06, 0.18]];
  function sino(x, sr, t0, f, dur, amp, parciais){
    var p = parciais || VIDRO, i0 = Math.floor(t0 * sr), n = Math.min(x.length - i0, Math.floor(dur * sr * 1.2));
    for (var k = 0; k < p.length; k++) {
      var fk = f * p[k][0], ak = amp * p[k][1], tau = dur * p[k][2], det = 1 + (k % 2 ? 0.0012 : -0.0009);
      if (fk > sr * 0.45) continue;
      for (var i = 0; i < n; i++) {
        var t = i / sr, env = Math.min(1, t / 0.004) * Math.exp(-t / tau);
        x[i0 + i] += ak * env * (Math.sin(TAU * fk * t) + 0.35 * Math.sin(TAU * fk * det * t + 0.7));
      }
    }
  }
  /* tom com glissando exponencial e envelope (gelatina, bolha, pássaro) */
  function gliss(x, sr, t0, f0, f1, dur, amp, o){
    o = o || {}; var i0 = Math.floor(t0 * sr), n = Math.min(x.length - i0, Math.floor(dur * sr)), fase = 0;
    for (var i = 0; i < n; i++) {
      var u = i / n, f = f0 * Math.pow(f1 / f0, o.curva ? Math.pow(u, o.curva) : u);
      if (o.vib) f *= 1 + o.vib[1] * Math.sin(TAU * o.vib[0] * i / sr) * (o.vibDecai ? 1 - u : 1);
      fase += TAU * f / sr;
      var env = Math.min(1, i / (sr * (o.ataque || 0.004))) * Math.pow(1 - u, o.queda || 2);
      x[i0 + i] += amp * env * (Math.sin(fase) + (o.harm || 0) * Math.sin(2 * fase));
    }
  }
  function buffer(ctx, canais){
    var n = canais[0].length, b = ctx.createBuffer(canais.length, n, ctx.sampleRate);
    for (var c = 0; c < canais.length; c++) { if (b.copyToChannel) b.copyToChannel(canais[c], c); else b.getChannelData(c).set(canais[c]); }
    return b;
  }
  /* laço sem emenda: o fim cruza com o começo (o som tem `dur` + `x` segundos e sai com `dur`) */
  function emendar(x, sr, cruz){
    var c = Math.floor(sr * cruz), n = x.length - c, y = new Float32Array(n);
    for (var i = 0; i < n; i++) y[i] = x[i];
    for (i = 0; i < c; i++) { var k = i / c, a = Math.sqrt(k), b = Math.sqrt(1 - k); y[i] = x[i] * a + x[n + i] * b; }
    return y;
  }

  var RECEITAS = {
    /* ---------- interface ---------- */
    'cristal-abrir': function(sr){ var x = new Float32Array(sr * 0.9); sino(x, sr, 0, N.Gs5, 0.5, 0.35); sino(x, sr, 0.07, N.E6, 0.6, 0.3); return [normalizar(bordas(x, sr), 0.45)]; },
    'cristal-fechar': function(sr){ var x = new Float32Array(sr * 0.7); sino(x, sr, 0, N.E6, 0.35, 0.28); sino(x, sr, 0.06, N.B5, 0.45, 0.3); return [normalizar(bordas(x, sr), 0.36)]; },
    'cristal-confirmar': function(sr){ var x = new Float32Array(sr * 1.1); sino(x, sr, 0, N.E5, 0.5, 0.3); sino(x, sr, 0.08, N.Gs5, 0.55, 0.28); sino(x, sr, 0.16, N.B5, 0.7, 0.3); return [normalizar(bordas(x, sr), 0.45)]; },
    'cristal-avancar': function(sr){ var x = new Float32Array(sr * 1.0); sino(x, sr, 0, N.B5, 0.45, 0.28); sino(x, sr, 0.09, N.E6, 0.7, 0.32); return [normalizar(bordas(x, sr), 0.4)]; },
    'cristal-voltar': function(sr){ var x = new Float32Array(sr * 1.0); sino(x, sr, 0, N.E6, 0.4, 0.26); sino(x, sr, 0.09, N.B5, 0.65, 0.3); return [normalizar(bordas(x, sr), 0.36)]; },
    /* passagem da visita e troca de andar: brilho que sobe devagar (sinos agudos espalhados + sopro filtrado) */
    'passagem': function(sr){
      var r = rng(11), d = 1.9, x = new Float32Array(sr * d), s = ruido(x.length, r, 'rosa');
      filtro(s, sr, 'bp', function(i){ return 900 + 2600 * (i / s.length); }, 0.9);
      for (var i = 0; i < x.length; i++) { var u = i / x.length; x[i] = s[i] * 0.22 * Math.sin(Math.PI * Math.min(1, u * 1.3)); }
      [N.E6, N.B5, N.Gs6, N.Cs6, N.B6].forEach(function(f, k){ sino(x, sr, 0.12 + k * 0.17, f, 0.6, 0.08 + 0.02 * (k % 2)); });
      return [normalizar(bordas(x, sr, 0.05, 0.3), 0.32)];
    },
    /* ---------- Benben ---------- */
    'pulo': function(sr){ var x = new Float32Array(sr * 0.26); gliss(x, sr, 0, 260, 620, 0.2, 0.5, { curva: 0.6, queda: 1.6, harm: 0.15 }); sino(x, sr, 0.04, N.E6, 0.12, 0.05); return [normalizar(bordas(x, sr), 0.42)]; },
    'gelatina': function(sr){
      var r = rng(5), x = new Float32Array(sr * 0.3);
      gliss(x, sr, 0, 190, 85, 0.22, 0.6, { queda: 2.2, vib: [22, 0.12], vibDecai: true });
      var s = filtro(ruido(x.length, r), sr, 'lp', 700, 0.8); for (var i = 0; i < x.length; i++) x[i] += s[i] * 0.25 * Math.exp(-i / (sr * 0.04));
      return [normalizar(bordas(x, sr), 0.4)];
    },
    /* clique de servo, quase inaudível: o "levemente robótico" dos passos */
    'servo': function(sr){
      var r = rng(9), x = filtro(ruido(Math.floor(sr * 0.05), r), sr, 'bp', 2300, 3.5);
      for (var i = 0; i < x.length; i++) x[i] *= Math.exp(-i / (sr * 0.008));
      gliss(x, sr, 0, 1800, 1500, 0.035, 0.12, { queda: 3 });
      return [normalizar(bordas(x, sr, 0.001, 0.005), 0.3)];
    },
    'sentar': function(sr){
      var r = rng(21), x = filtro(ruido(Math.floor(sr * 0.4), r, 'rosa'), sr, 'lp', function(i){ return 1400 - 1000 * Math.min(1, i / (sr * 0.3)); }, 0.7);
      for (var i = 0; i < x.length; i++) { var t = i / sr; x[i] *= Math.min(1, t / 0.02) * Math.exp(-t / 0.09); }
      gliss(x, sr, 0.01, 140, 90, 0.16, 0.5, { queda: 2.5 });
      return [normalizar(bordas(x, sr), 0.36)];
    },
    'levantar': function(sr){
      var r = rng(22), x = filtro(ruido(Math.floor(sr * 0.35), r, 'rosa'), sr, 'bp', function(i){ return 500 + 1600 * Math.min(1, i / (sr * 0.25)); }, 0.9);
      for (var i = 0; i < x.length; i++) { var t = i / sr; x[i] *= 0.6 * Math.sin(Math.PI * Math.min(1, t / 0.3)); }
      gliss(x, sr, 0.06, 420, 640, 0.14, 0.18, { queda: 1.5 });
      return [normalizar(bordas(x, sr), 0.3)];
    },
    /* ---------- pessoas ---------- */
    /* reação amigável: brilho de três notas, macio */
    'npc-ola': function(sr){ var x = new Float32Array(sr * 1.1); sino(x, sr, 0, N.Gs5, 0.4, 0.22); sino(x, sr, 0.09, N.B5, 0.45, 0.22); sino(x, sr, 0.18, N.E6, 0.7, 0.26); return [normalizar(bordas(x, sr), 0.36)]; },
    /* esbarrão: mola elástica (sobe e balança) + bolinha de surpresa */
    'npc-esbarrao': function(sr){
      var x = new Float32Array(sr * 0.6);
      gliss(x, sr, 0, 210, 330, 0.42, 0.5, { vib: [13, 0.16], vibDecai: true, queda: 1.8, curva: 0.4 });
      gliss(x, sr, 0.05, 700, 1050, 0.1, 0.12, { queda: 2 });
      return [normalizar(bordas(x, sr), 0.38)];
    },
    /* ---------- portas e elevador ---------- */
    'porta-abrir': function(sr){
      var r = rng(31), x = filtro(ruido(Math.floor(sr * 0.75), r, 'rosa'), sr, 'bp', function(i){ return 450 + 1100 * Math.min(1, i / (sr * 0.55)); }, 0.8);
      for (var i = 0; i < x.length; i++) { var t = i / sr; x[i] *= Math.sin(Math.PI * Math.min(1, t / 0.7)) * 0.8; }
      return [normalizar(bordas(x, sr, 0.03, 0.05), 0.3)];
    },
    'porta-fechar': function(sr){
      var r = rng(32), x = filtro(ruido(Math.floor(sr * 0.7), r, 'rosa'), sr, 'bp', function(i){ return 1300 - 800 * Math.min(1, i / (sr * 0.5)); }, 0.8);
      for (var i = 0; i < x.length; i++) { var t = i / sr; x[i] *= Math.sin(Math.PI * Math.min(1, t / 0.6)) * 0.7; }
      gliss(x, sr, 0.55, 120, 80, 0.12, 0.35, { queda: 3 });
      return [normalizar(bordas(x, sr, 0.03, 0.03), 0.3)];
    },
    /* carrilhão de duas notas (sol sustenido → mi): chegada do elevador */
    'elevador-chegada': function(sr){ var x = new Float32Array(sr * 1.8); sino(x, sr, 0, N.Gs5, 0.9, 0.32, [[1, 1, 1], [2, 0.3, 0.5], [3, 0.12, 0.3], [4.2, 0.05, 0.2]]); sino(x, sr, 0.38, N.E5, 1.2, 0.36, [[1, 1, 1], [2, 0.3, 0.5], [3, 0.12, 0.3], [4.2, 0.05, 0.2]]); return [normalizar(bordas(x, sr), 0.42)]; },
    /* portas do elevador: motor macio + deslizar */
    'elevador-portas': function(sr){
      var r = rng(41), d = 1.1, x = filtro(ruido(Math.floor(sr * d), r, 'rosa'), sr, 'bp', 700, 0.6);
      for (var i = 0; i < x.length; i++) { var t = i / sr, e = Math.sin(Math.PI * Math.min(1, t / d)); x[i] = x[i] * 0.5 * e + 0.25 * e * Math.sin(TAU * 96 * t) * (0.8 + 0.2 * Math.sin(TAU * 7 * t)); }
      return [normalizar(bordas(x, sr, 0.05, 0.08), 0.3)];
    },
    /* viagem: zumbido grave que sobe e desce (1,1 s) */
    'elevador-viagem': function(sr){
      var r = rng(42), d = 1.2, x = filtro(ruido(Math.floor(sr * d), r, 'marrom'), sr, 'lp', 260, 0.7);
      for (var i = 0; i < x.length; i++) { var t = i / sr, e = Math.sin(Math.PI * t / d); x[i] = (x[i] * 0.6 + 0.3 * Math.sin(TAU * (70 + 8 * e) * t)) * e; }
      return [normalizar(bordas(x, sr, 0.08, 0.1), 0.34)];
    },
    /* ---------- câmera da Karen: obturador (dois cliques e um respiro de mola) ---------- */
    'obturador': function(sr){
      var r = rng(51), x = new Float32Array(sr * 0.22);
      [0, 0.075].forEach(function(t0, k){
        var i0 = Math.floor(t0 * sr), s = filtro(ruido(Math.floor(sr * 0.03), r), sr, 'hp', 2500, 0.8);
        for (var i = 0; i < s.length; i++) x[i0 + i] += s[i] * (k ? 0.6 : 1) * Math.exp(-i / (sr * 0.004));
      });
      var w = filtro(ruido(x.length, r), sr, 'bp', 4200, 2); for (var i = 0; i < x.length; i++) x[i] += w[i] * 0.08 * Math.sin(Math.PI * Math.min(1, i / x.length));
      return [normalizar(bordas(x, sr, 0.001, 0.01), 0.4)];
    },
    /* ---------- Lab: bipes cristalinos dos equipamentos ---------- */
    'lab-bipe-1': function(sr){ var x = new Float32Array(sr * 0.35); sino(x, sr, 0, N.B6, 0.12, 0.3, [[1, 1, 1], [2, 0.2, 0.4]]); sino(x, sr, 0.09, N.E6, 0.16, 0.25, [[1, 1, 1], [2, 0.2, 0.4]]); return [normalizar(bordas(x, sr), 0.3)]; },
    'lab-bipe-2': function(sr){ var x = new Float32Array(sr * 0.3); sino(x, sr, 0, N.Fs6, 0.15, 0.3, [[1, 1, 1], [3, 0.1, 0.3]]); return [normalizar(bordas(x, sr), 0.26)]; },
    'lab-bipe-3': function(sr){ var x = new Float32Array(sr * 0.45); [N.E6, N.Gs6, N.B6].forEach(function(f, k){ sino(x, sr, k * 0.06, f, 0.1, 0.22, [[1, 1, 1]]); }); return [normalizar(bordas(x, sr), 0.26)]; },
    /* ---------- área externa: pássaros (três cantos curtos, de espécie nenhuma em particular) ---------- */
    'passaro-1': function(sr){ var x = new Float32Array(sr * 0.7); [0, 0.13, 0.26].forEach(function(t, k){ gliss(x, sr, t, 3200 + k * 150, 4300, 0.09, 0.35, { curva: 0.5, queda: 1.2 }); }); return [normalizar(filtro(bordas(x, sr), sr, 'hp', 1500, 0.7), 0.3)]; },
    'passaro-2': function(sr){ var x = new Float32Array(sr * 0.6); gliss(x, sr, 0, 4800, 2600, 0.18, 0.35, { queda: 1.4, vib: [38, 0.04] }); gliss(x, sr, 0.24, 2900, 3900, 0.12, 0.3, { queda: 1.3 }); return [normalizar(filtro(bordas(x, sr), sr, 'hp', 1500, 0.7), 0.28)]; },
    'passaro-3': function(sr){ var x = new Float32Array(sr * 0.9); for (var k = 0; k < 5; k++) gliss(x, sr, k * 0.11, 3600 - k * 120, 3000 - k * 100, 0.07, 0.3 - k * 0.03, { queda: 1.1 }); return [normalizar(filtro(bordas(x, sr), sr, 'hp', 1500, 0.7), 0.26)]; },

    /* ---------- leitos em laço (estéreo descorrelacionado, sem emenda audível) ---------- */
    /* vento suave: ruído rosa filtrado com o corte respirando devagar (ciclos inteiros no laço) */
    'vento': function*(sr){
      var L = 12, cr = 1.5, n = Math.floor(sr * (L + cr)), canais = [];
      for (var s = 1; s <= 2; s++) {
        var x = ruido(n, rng(60 + s), 'rosa'); yield;
        filtro(x, sr, 'lp', function(i){ var t = i / sr; return 420 + 260 * Math.sin(TAU * t / L + s) + 120 * Math.sin(TAU * 3 * t / L + 2 * s); }, 0.8); yield;
        filtro(x, sr, 'hp', 90, 0.7); yield;
        for (var i = 0; i < n; i++) { var t = i / sr; x[i] *= 0.75 + 0.25 * Math.sin(TAU * 2 * t / L + s); }
        yield;
        canais.push(normalizar(emendar(x, sr, cr), 0.32)); yield;
      }
      return canais;
    },
    /* cidade distante: rumor grave e largo */
    'cidade': function*(sr){
      var L = 10, cr = 1.5, n = Math.floor(sr * (L + cr)), canais = [];
      for (var s = 1; s <= 2; s++) {
        var x = ruido(n, rng(70 + s), 'marrom'); yield;
        filtro(x, sr, 'lp', 240, 0.6); yield;
        filtro(x, sr, 'hp', 45, 0.7); yield;
        canais.push(normalizar(emendar(x, sr, cr), 0.3)); yield;
      }
      return canais;
    },
    /* ambiente interno: ar-condicionado distante e a sala "respirando" */
    'sala': function*(sr){
      var L = 10, cr = 1.5, n = Math.floor(sr * (L + cr)), canais = [];
      for (var s = 1; s <= 2; s++) {
        var x = ruido(n, rng(80 + s), 'rosa'); yield;
        filtro(x, sr, 'lp', 520, 0.6); yield;
        filtro(x, sr, 'hp', 70, 0.7); yield;
        canais.push(normalizar(emendar(x, sr, cr), 0.26)); yield;
      }
      return canais;
    },
    /* murmúrio de cafeteria: ruído em faixas de voz modulado em sílabas aleatórias e bem filtrado: não forma palavras */
    'cafe': function*(sr){
      var L = 10, cr = 1.5, n = Math.floor(sr * (L + cr)), canais = [];
      for (var s = 1; s <= 2; s++) {
        var r = rng(90 + s), y = new Float32Array(n);
        for (var v = 0; v < 5; v++) {
          var x = ruido(n, r, 'rosa'); yield;
          filtro(x, sr, 'bp', 320 + v * 140 + r() * 80, 1.4); yield;
          var fm = 2.5 + r() * 2.5, ph = r() * TAU, fm2 = 0.3 + r() * 0.4;
          for (var i = 0; i < n; i++) {
            var t = i / sr, a = Math.max(0, Math.sin(TAU * fm * t + ph + 1.7 * Math.sin(TAU * fm2 * t))); y[i] += x[i] * a * a;
            if ((i & 131071) === 131071) yield;
          }
          yield;
        }
        filtro(y, sr, 'lp', 1200, 0.6); yield;
        canais.push(normalizar(emendar(y, sr, cr), 0.3)); yield;
      }
      return canais;
    },
    /* Lab: zumbido tecnológico bem macio (acorde de Mi em senos com batimento lento; frequências com ciclos inteiros no laço) */
    'lab': function*(sr){
      var L = 8, n = Math.floor(sr * L), parc = [[110, 0.5], [165, 0.32], [220.5, 0.22], [330, 0.08], [1650.5, 0.012], [3301, 0.006]], canais = [];
      for (var s = 0; s <= 1; s++) {
        var x = new Float32Array(n), r = rng(100 + s), z = ruido(n, r, 'rosa'); yield;
        filtro(z, sr, 'bp', 2400, 0.5); yield;
        for (var i = 0; i < n; i++) {
          var t = i / sr, v = 0;
          for (var k = 0; k < parc.length; k++) v += parc[k][1] * Math.sin(TAU * parc[k][0] * t + s * 0.9 * k) * (1 + 0.25 * Math.sin(TAU * (k + 1) * t / L));
          x[i] = v + z[i] * 0.03;
          if ((i & 32767) === 32767) yield;
        }
        canais.push(normalizar(x, 0.24)); yield;
      }
      return canais;
    }
  };

  /* Os leitos longos (vento, cidade, sala, cafe, lab) são geradores (function*): as mesmas contas, na mesma ordem, com pausas
     (yield) entre as etapas. gerar() os roda de uma vez; gerarAos() os roda em fatias de ~6 ms, uma por tarefa, para não
     travar o quadro (o murmúrio do café levava ~160 ms de uma vez num Apple M4, bem mais num notebook ou celular). O som
     resultante é idêntico, amostra por amostra (11/12/2026). */
  var cache = {}, FATIA = 6;
  function guardar(ctx, nome, canais){ var b = buffer(ctx, canais); cache[nome] = { ctx: ctx, buf: b }; return b; }
  function etapas(f, sr){ var g = f(sr); return g && typeof g.next === 'function' ? g : null; }
  O.somSintese = {
    gerar: function(ctx, nome){
      if (cache[nome] && cache[nome].ctx === ctx) return cache[nome].buf;
      var f = RECEITAS[nome]; if (!f) return null;
      var g = etapas(f, ctx.sampleRate), canais;
      if (g) { var e; do e = g.next(); while (!e.done); canais = e.value; } else canais = f(ctx.sampleRate);
      return guardar(ctx, nome, canais);
    },
    /* o mesmo, em fatias: fim(AudioBuffer | null) é chamado ao terminar */
    gerarAos: function(ctx, nome, fim){
      if (cache[nome] && cache[nome].ctx === ctx) { fim(cache[nome].buf); return; }
      var f = RECEITAS[nome]; if (!f) { fim(null); return; }
      var g = etapas(f, ctx.sampleRate);
      if (!g) { fim(guardar(ctx, nome, f(ctx.sampleRate))); return; }
      (function fatia(){
        var t0 = performance.now(), e;
        try {
          do e = g.next(); while (!e.done && performance.now() - t0 < FATIA);
        } catch (x) { console.warn("[Orvalho som] síntese", nome, x); fim(null); return; }
        if (e.done) fim(guardar(ctx, nome, e.value)); else setTimeout(fatia, 0);
      })();
    },
    nomes: function(){ return Object.keys(RECEITAS); }
  };
})(window.Orvalho);
