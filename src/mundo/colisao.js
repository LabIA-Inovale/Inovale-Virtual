/* Colisão 2D no chão (plano xz). A sala é ortogonal, então bastam caixas, círculos e segmentos (paredes).
   O boneco é um círculo do tamanho do tronco; os braços passam por baixo do tampo das mesas e encolhem quando aperta.
   Níveis: cada colisor vale numa faixa de altura do piso do boneco (y0..y1). Sem faixa, vale em todas (o Lab é todo assim).
   O térreo do hall usa [-1, 2] e o 1º andar [3, 99]: um móvel do térreo não barra quem anda no mezanino.
   raio() consulta a visibilidade no plano de circulação, também usada pelos NPCs. A câmera tem volumes próprios em 3D. */
(function(O){
  O.criarColisao = function(){
    var caixas = [], circulos = [], segs = [], nivelAtual = null;
    function vale(c, y){ return !c.off && (c.y0 == null || y == null || (y >= c.y0 && y <= c.y1)); }  // off: colisor desligado (ex.: porta aberta)
    function marca(c){ if (nivelAtual) { c.y0 = nivelAtual[0]; c.y1 = nivelAtual[1]; } return c; }

    function empurrar(p, qx, qz, r, segmento){
      var dx = p.x - qx, dz = p.z - qz, d = Math.hypot(dx, dz);
      if (d >= r) return false;
      if (d < 1e-6) {
        var sx = segmento ? segmento.bx - segmento.ax : 0, sz = segmento ? segmento.bz - segmento.az : -1;
        var L = Math.hypot(sx, sz);
        p.x = qx + (L ? -sz / L : 1) * r;
        p.z = qz + (L ? sx / L : 0) * r;
        return true;
      }
      var k = (r - d) / d; p.x += dx * k; p.z += dz * k; return true;
    }
    /* ponto do segmento mais perto de (px, pz), escrito num objeto reaproveitado (sem alocar por segmento a cada consulta,
       que é chamada várias vezes por quadro por pessoa); mesma conta de antes */
    var _q = { x: 0, z: 0 };
    function pertoSeg(px, pz, s){
      var vx = s.bx - s.ax, vz = s.bz - s.az, L = vx * vx + vz * vz;
      var t = L ? Math.max(0, Math.min(1, ((px - s.ax) * vx + (pz - s.az) * vz) / L)) : 0;
      _q.x = s.ax + vx * t; _q.z = s.az + vz * t;
      return _q;
    }

    return {
      /* cam = true: móvel alto (recepção, arco...) que também barra a câmera; ou { cam: true, topo: y } (altura absoluta) */
      caixa: function(x0, z0, x1, z1, cam){ var o = cam && typeof cam === 'object' ? cam : { cam: !!cam }; caixas.push(marca({ x0: Math.min(x0, x1), z0: Math.min(z0, z1), x1: Math.max(x0, x1), z1: Math.max(z0, z1), cam: !!o.cam, topo: o.topo })); },
      /* os colisores criados entre nivel([y0, y1]) e nivel(null) valem só nessa faixa de altura */
      nivel: function(faixa){ nivelAtual = faixa; },
      circulo: function(x, z, r){ var c = marca({ x: x, z: z, r: r }); circulos.push(c); return c; },   // devolve o círculo: móveis empurráveis o movem (c.x, c.z) e desligam (c.off)
      /* devolve o segmento: quem o criou pode ligá-lo e desligá-lo (s.off), como as portas que abrem.
         o (opcional): { cam: false } limite de navegação que não barra a câmera · { topo: y } peça baixa (altura absoluta) */
      segmento: function(ax, az, bx, bz, o){ var s = marca({ ax: ax, az: az, bx: bx, bz: bz }); if (o) { if (o.cam === false) s.semCam = true; if (o.topo != null) s.topo = o.topo; } segs.push(s); return s; },

      /* empurra o ponto p {x,z} para fora de tudo; um corpo móvel pode ignorar seu próprio círculo */
      resolver: function(p, r, y, ignorar){
        var hit = false;
        for (var it = 0; it < 4; it++) {
          var moved = false, i, b;
          for (i = 0; i < caixas.length; i++) {
            b = caixas[i]; if (!vale(b, y)) continue;
            var qx = Math.max(b.x0, Math.min(b.x1, p.x)), qz = Math.max(b.z0, Math.min(b.z1, p.z));
            if (qx === p.x && qz === p.z) { // centro dentro da caixa: sai pelo lado mais perto
              var l = p.x - b.x0, rr = b.x1 - p.x, t = p.z - b.z0, bo = b.z1 - p.z, m = Math.min(l, rr, t, bo);
              if (m === l) p.x = b.x0 - r; else if (m === rr) p.x = b.x1 + r; else if (m === t) p.z = b.z0 - r; else p.z = b.z1 + r;
              moved = true;
            } else if (empurrar(p, qx, qz, r)) moved = true;
          }
          for (i = 0; i < circulos.length; i++) { b = circulos[i]; if (b !== ignorar && vale(b, y) && empurrar(p, b.x, b.z, r + b.r)) moved = true; }
          for (i = 0; i < segs.length; i++) {
            var s = segs[i]; if (!vale(s, y)) continue;
            var q = pertoSeg(p.x, p.z, s); if (empurrar(p, q.x, q.z, r, s)) moved = true;
          }
          hit = hit || moved;
          if (!moved) break;
        }
        return hit;
      },

      /* distância do centro até a superfície mais próxima (para o "aperto" dos braços e a folga de corpos móveis) */
      folga: function(p, y, ignorar){
        var best = Infinity, i, b;
        for (i = 0; i < caixas.length; i++) {
          b = caixas[i]; if (!vale(b, y)) continue;
          var qx = Math.max(b.x0, Math.min(b.x1, p.x)), qz = Math.max(b.z0, Math.min(b.z1, p.z));
          best = Math.min(best, Math.hypot(p.x - qx, p.z - qz));
        }
        for (i = 0; i < circulos.length; i++) { b = circulos[i]; if (b !== ignorar && vale(b, y)) best = Math.min(best, Math.hypot(p.x - b.x, p.z - b.z) - b.r); }
        for (i = 0; i < segs.length; i++) { if (!vale(segs[i], y)) continue; var q = pertoSeg(p.x, p.z, segs[i]); best = Math.min(best, Math.hypot(p.x - q.x, p.z - q.z)); }
        return best;
      },

      /* Pilares participam também da consulta plana de visibilidade. */
      bloqueiaCamera: function(x, z, r){ circulos.push({ x: x, z: z, r: r, cam: true }); },
      /* Raio de visibilidade no chão contra paredes e pilares (Infinity se não bate).
         h0/dh (opcionais): altura absoluta do raio na origem e quanto sobe por metro; peças com "topo" abaixo dela não barram */
      raio: function(ox, oz, dx, dz, y, h0, dh){
        var best = Infinity, comAltura = h0 != null;
        function porCima(o, t){ return comAltura && o.topo != null && h0 + (dh || 0) * t > o.topo + 0.08; }
        for (var bi = 0; bi < caixas.length; bi++) { // caixas altas: interseção raio × retângulo (método das faixas), com margem
          var bx = caixas[bi]; if (!bx.cam || !vale(bx, y)) continue;
          var m = 0.15, tmin = -Infinity, tmax = Infinity, ok = true;
          [[ox, dx, bx.x0 - m, bx.x1 + m], [oz, dz, bx.z0 - m, bx.z1 + m]].forEach(function(e){
            if (Math.abs(e[1]) < 1e-9) { if (e[0] < e[2] || e[0] > e[3]) ok = false; return; }
            var t1 = (e[2] - e[0]) / e[1], t2 = (e[3] - e[0]) / e[1]; tmin = Math.max(tmin, Math.min(t1, t2)); tmax = Math.min(tmax, Math.max(t1, t2));
          });
          if (ok && tmax >= tmin && tmin > 0 && !porCima(bx, tmin)) best = Math.min(best, tmin);
        }
        for (var c = 0; c < circulos.length; c++) {
          var cc = circulos[c]; if (!cc.cam || !vale(cc, y)) continue;
          var fx = ox - cc.x, fz = oz - cc.z, bq = fx * dx + fz * dz, cq = fx * fx + fz * fz - (cc.r + 0.15) * (cc.r + 0.15), disc = bq * bq - cq;
          if (cq > 0 && disc > 0) { var tq = -bq - Math.sqrt(disc); if (tq > 0) best = Math.min(best, tq); }
        }
        for (var i = 0; i < segs.length; i++) {
          var s = segs[i]; if (s.semCam || !vale(s, y)) continue; var ex = s.bx - s.ax, ez = s.bz - s.az;
          var den = dx * ez - dz * ex; if (Math.abs(den) < 1e-9) continue;
          var wx = s.ax - ox, wz = s.az - oz;
          var t = (wx * ez - wz * ex) / den, u = (wx * dz - wz * dx) / den;
          if (t > 0 && u >= 0 && u <= 1 && !porCima(s, t)) best = Math.min(best, t);
        }
        return best;
      },
      contagem: function(){ return { caixas: caixas.length, circulos: circulos.length, paredes: segs.length }; }
    };
  };

  /* Volumes visíveis, independentes da navegação. A varredura expande caixas e cilindros pelo raio da câmera
     e devolve a fração livre do percurso, inclusive na vertical. */
  O.criarColisaoCamera = function(){
    var volumes = [], revisao = 0;

    function caixa(x, y, z, w, h, d, ang){
      var v = { y: y, hy: h / 2, hx: w / 2, hz: d / 2, posicionar: function(px, pz, a){
        a = a || 0;
        if (this.x === px && this.z === pz && this.ang === a) return;
        revisao++; this.ang = a;
        this.x = px; this.z = pz; this.c = Math.cos(a); this.s = Math.sin(a);
        this.mx = Math.abs(this.c) * this.hx + Math.abs(this.s) * this.hz;
        this.mz = Math.abs(this.s) * this.hx + Math.abs(this.c) * this.hz;
      } };
      v.posicionar(x, z, ang); volumes.push(v); return v;
    }

    return {
      caixa: caixa,
      revisao: function(){ return revisao; },
      pilar: function(x, y, z, r, h){ revisao++; volumes.push({ x: x, y: y, z: z, r: r, mx: r, mz: r, hy: h / 2 }); },
      parede: function(ax, az, bx, bz, y0, y1, esp){
        var dx = bx - ax, dz = bz - az, w = Math.hypot(dx, dz);
        if (w > 0.001 && y1 > y0) caixa((ax + bx) / 2, (y0 + y1) / 2, (az + bz) / 2, w, y1 - y0, esp || 0.025, Math.atan2(-dz, dx));
      },
      varrer: function(origem, destino, r){
        var dx = destino.x - origem.x, dy = destino.y - origem.y, dz = destino.z - origem.z, livre = 1;
        if (Math.abs(dx) + Math.abs(dy) + Math.abs(dz) < 1e-7) return livre;
        var minX = Math.min(origem.x, destino.x) - r, maxX = Math.max(origem.x, destino.x) + r;
        var minY = Math.min(origem.y, destino.y) - r, maxY = Math.max(origem.y, destino.y) + r;
        var minZ = Math.min(origem.z, destino.z) - r, maxZ = Math.max(origem.z, destino.z) + r;
        var velocidadeXZ = dx * dx + dz * dz;
        var entra, sai;
        function faixa(o, d, h){
          if (Math.abs(d) < 1e-8) return Math.abs(o) <= h;
          var a = (-h - o) / d, b = (h - o) / d;
          entra = Math.max(entra, Math.min(a, b)); sai = Math.min(sai, Math.max(a, b));
          return entra <= sai;
        }
        for (var i = 0; i < volumes.length && livre > 0; i++) {
          var v = volumes[i];
          if (minX > v.x + v.mx || maxX < v.x - v.mx || minZ > v.z + v.mz || maxZ < v.z - v.mz ||
              minY > v.y + v.hy || maxY < v.y - v.hy) continue;
          var x = origem.x - v.x, z = origem.z - v.z, oy = origem.y - v.y;
          entra = 0; sai = livre;
          if (v.r) {
            var d2 = x * x + z * z, b = x * dx + z * dz, c = d2 - (v.r + r) * (v.r + r);
            if (c <= 0 && Math.abs(oy) <= v.hy + r && d2 >= v.r * v.r && b >= 0) continue;
            if (!faixa(oy, dy, v.hy + r)) continue;
            if (velocidadeXZ < 1e-8) { if (c <= 0) livre = entra; continue; }
            var delta = b * b - velocidadeXZ * c;
            if (delta < 0) continue;
            var raiz = Math.sqrt(delta);
            entra = Math.max(entra, (-b - raiz) / velocidadeXZ);
            sai = Math.min(sai, (-b + raiz) / velocidadeXZ);
            if (entra <= sai) livre = entra;
            continue;
          }
          var ox = v.c * x - v.s * z, oz = v.s * x + v.c * z;
          var vx = v.c * dx - v.s * dz, vz = v.s * dx + v.c * dz;
          /* Se o pivô estiver na margem externa, pode recuar dela sem o braço colar na superfície. */
          var naMargem = Math.abs(ox) <= v.hx + r && Math.abs(oy) <= v.hy + r && Math.abs(oz) <= v.hz + r;
          if (naMargem && ((Math.abs(ox) >= v.hx && ox * vx >= 0) || (Math.abs(oy) >= v.hy && oy * dy >= 0) ||
              (Math.abs(oz) >= v.hz && oz * vz >= 0))) continue;
          if (faixa(ox, vx, v.hx + r) && faixa(oy, dy, v.hy + r) && faixa(oz, vz, v.hz + r)) livre = entra;
        }
        return livre;
      }
    };
  };
})(window.Orvalho);
