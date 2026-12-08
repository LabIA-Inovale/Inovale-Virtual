/* Volume externo do prédio e entorno do Hall (referências: Street View jul/2025 e vista de satélite em referencia/entorno).
   Só casca: nenhum interior dos andares de cima é carregado. Do lado de fora o prédio aparece inteiro —
   térreo envidraçado com pilares, faixa do 2º andar com brises e varanda de vidro no canto do café, laje do 3º andar,
   3º andar recuado com janelas em fita e guarda-corpo, e a grande laje de cobertura em balanço, no cinza esverdeado do concreto.
   Entorno em camadas: ruas, lotes vizinhos e mata (sempre, em massas simples e mescladas por material);
   com ?cinema na URL (tomadas do vídeo) entra também o fundo ampliado. Nada aqui colide. */
(function(O){
  O.volumes = O.volumes || {};
  O.cinema = /[?&]cinema\b/.test(location.search);
  O.volumes['hall-inovale'] = function(k){
    var THREE = window.THREE, grupo = k.grupo, std = k.std, guarda = k.guarda;
    var caixaGeo = guarda(new THREE.BoxGeometry(1, 1, 1));
    function cx(x0, y0, z0, x1, y1, z1, m){ var b = new THREE.Mesh(caixaGeo, m); b.scale.set(x1 - x0, y1 - y0, z1 - z0); b.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); grupo.add(b); return b; }
    var concreto = std('#a7ad9f', { roughness: 0.85 }), sombra = std('#8f9589', { roughness: 0.9 }), parede = std('#bcc0b4', { roughness: 0.85 });
    var vidroEsc = std('#3f4e5a', { roughness: 0.18, metalness: 0.35 }), brise1 = std('#e4e6e2', { roughness: 0.5 }), brise2 = std('#a4a9a6', { roughness: 0.5 });
    var metal = std('#d4d7d4', { roughness: 0.4, metalness: 0.3 }), vidroGc = guarda(new THREE.MeshStandardMaterial({ color: 0xcfe6f0, transparent: true, opacity: 0.35, roughness: 0.1, depthWrite: false }));

    /* ---------- prédio: casca dos pavimentos superiores (o Hall ocupa térreo e 1º andar até y 7,95) ---------- */
    var X0 = -0.8, X1 = 55.8, ZF = -1.1, ZB = 20.9;
    cx(X0, 7.95, ZF, X1, 9.3, ZB, concreto);                         // faixa do 2º andar (laje + peitoril)
    cx(6.5, 9.3, -0.7, 55.4, 11.9, 20.5, vidroEsc);                  // 2º andar: pano de vidro atrás dos brises
    cx(-0.4, 9.3, 0.6, 6.5, 11.9, 20.5, vidroEsc);                   // canto da varanda (recuado)
    for (var x = 7.0, i = 0; x < 43.5; x += 0.36, i++) cx(x, 9.3, -1.0, x + 0.08, 11.9, -0.78, Math.floor(i / 9) % 2 ? brise2 : brise1);   // brises em painéis alternados
    cx(43.6, 9.3, -0.74, 55.4, 9.4, -0.7, metal);
    for (x = 44.5; x < 55; x += 1.6) cx(x, 9.4, -0.76, x + 0.07, 11.9, -0.7, metal);              // janelas da ala leste
    cx(X0 + 0.05, 10.32, -1.05, 6.5, 10.38, -0.98, metal); cx(X0 + 0.05, 9.3, -1.04, 6.5, 10.32, -1.0, vidroGc);    // varanda: guarda-corpo de vidro
    cx(X0 + 0.02, 9.3, -1.04, X0 + 0.06, 10.32, 0.6, vidroGc);
    cx(X0, 11.9, ZF, X1, 12.5, ZB, concreto);                        // laje do 3º andar
    cx(0.6, 12.5, 0.4, 54.4, 15.5, 19.9, parede);                    // 3º andar recuado
    cx(0.55, 13.0, 0.35, 54.45, 15.05, 19.95, vidroEsc);             // janelas em fita (todas as faces)
    for (x = 1.2; x < 54.4; x += 1.4) cx(x, 13.0, 0.3, x + 0.06, 15.05, 0.36, metal);
    for (x = X0 + 0.1; x < X1; x += 1.5) cx(x, 12.5, -1.02, x + 0.05, 13.6, -0.97, metal);       // guarda-corpo metálico na borda da laje
    cx(X0 + 0.1, 13.55, -1.04, X1 - 0.1, 13.62, -0.96, metal); cx(X0 + 0.1, 13.0, -1.02, X1 - 0.1, 13.04, -0.98, metal);
    cx(-2.2, 15.5, -2.8, 57.2, 16.5, 22.4, concreto);                // laje de cobertura em balanço
    cx(-2.18, 15.47, -2.78, 57.18, 15.5, 22.38, sombra);             // forro da laje (sombra)
    cx(6, 16.5, 6, 12, 18.1, 11, parede); cx(30, 16.5, 8, 34, 17.4, 12, sombra);                    // caixa d'água e casa de máquinas
    /* térreo: pilares redondos à frente do vidro e faces cegas (fundos e ala leste) */
    var pil = guarda(new THREE.CylinderGeometry(0.3, 0.3, 7.95, 18));
    [2, 10, 18, 26, 34, 42, 50].forEach(function(px){ var p = new THREE.Mesh(pil, concreto); p.position.set(px, 7.95 / 2, -0.75); grupo.add(p); });
    cx(-0.3, 0, 20.05, 55.45, 7.95, 20.45, parede); cx(55.05, 0, 0, 55.45, 7.95, 20.45, parede); cx(-0.45, 0, 15.05, -0.05, 7.95, 20.45, parede);
    for (x = 45.5; x < 55; x += 2.2) cx(x, 1.0, -0.02, x + 1.2, 2.2, 0.0, vidroEsc);               // janelinhas da ala leste no térreo

    /* ---------- entorno (satélite): ruas, vizinhos, mata e lago ---------- */
    var asfalto = std('#6b737b', { roughness: 0.95 }), calc = std('#cfd3d2', { roughness: 0.9 }), faixa = std('#f2f2ea', { roughness: 0.8 });
    var grama = std('#7fa565', { roughness: 0.95 }), mataChao = std('#5f8a4e', { roughness: 0.95 }), lago = std('#5f8b8a', { roughness: 0.15, metalness: 0.1 });
    var tetoMarrom = std('#8a5b48', { roughness: 0.9 }), tetoCinza = std('#a3a7aa', { roughness: 0.85 }), branco = std('#e7e6e0', { roughness: 0.8 }), bege = std('#d8cdb6', { roughness: 0.85 }), vidroV = std('#55636e', { roughness: 0.3, metalness: 0.2 });
    cx(-140, -0.03, -30, 64, -0.022, -23.4, asfalto); cx(64, -0.03, -30, 180, -0.022, -23.4, asfalto);   // R. Antônio Adolpho Maresch (continua)
    cx(-140, -0.02, -32.2, 180, 0.1, -30, calc);                                                          // calçada do outro lado
    for (x = -136; x < 178; x += 6) cx(x, -0.021, -26.8, x + 3, -0.018, -26.6, faixa);
    cx(88, -0.03, -23.4, 96, -0.022, 140, asfalto); cx(86.4, -0.02, -23.4, 88, 0.1, 140, calc); cx(96, -0.02, -23.4, 97.6, 0.1, 140, calc);   // R. Jaime Martins Alves
    for (var z = -20; z < 138; z += 6) cx(91.9, -0.021, z, 92.1, -0.018, z + 3, faixa);
    cx(56, -0.025, -18, 86, -0.02, 40, grama);                                                            // lote entre o Polo e a rua lateral
    cx(-14, -0.025, 21, 86, -0.02, 120, mataChao); cx(-140, -0.025, -23.4, -14, -0.02, 120, mataChao);    // mata atrás e a oeste
    cx(-24, -0.015, 34, 6, -0.01, 58, lago); cx(-36, -0.015, 64, -18, -0.01, 78, lago);                  // lagos atrás do prédio
    /* vizinhos: massas simples [x0, z0, x1, z1, altura, parede, teto] */
    var viz = [
      [62, -16, 74, -3, 7, branco, tetoCinza], [64, 2, 79, 15, 6, bege, tetoMarrom], [76, -14, 85, -4, 4.5, branco, tetoCinza],      // Pronnus e Cutucos House (rua lateral)
      [18, -70, 50, -38, 7, bege, tetoMarrom],                                                                                       // galpão de telhado marrom (Velvet)
      [-46, -62, -16, -38, 9, branco, tetoCinza], [-13, -74, 9, -40, 13, branco, tetoCinza], [-44, -86, -8, -66, 6, branco, tetoCinza], // complexo hospitalar (HUST)
      [54, -60, 66, -38, 5, bege, tetoMarrom], [69, -66, 84, -38, 6, branco, tetoCinza],
      [100, -20, 118, 6, 5, branco, tetoCinza], [104, 70, 140, 100, 9, branco, tetoCinza], [-62, 66, -46, 80, 5, bege, tetoMarrom], [-40, 84, -26, 96, 4.5, bege, tetoMarrom]
    ];
    if (O.cinema) viz = viz.concat([
      [-100, -70, -64, -40, 8, branco, tetoCinza], [-110, -110, -70, -80, 12, bege, tetoCinza], [-30, -120, 10, -92, 10, branco, tetoCinza],
      [20, -110, 60, -80, 8, bege, tetoMarrom], [70, -110, 100, -76, 11, branco, tetoCinza], [104, -70, 140, -40, 7, bege, tetoMarrom],
      [120, 20, 160, 60, 10, branco, tetoCinza], [146, -30, 176, 10, 6, bege, tetoMarrom], [-120, 40, -90, 70, 6, bege, tetoMarrom]
    ]);
    viz.forEach(function(v){
      cx(v[0], 0, v[1], v[2], v[4], v[3], v[5]); cx(v[0] - 0.3, v[4], v[1] - 0.3, v[2] + 0.3, v[4] + 0.35, v[3] + 0.3, v[6]);
      if (v[4] >= 6) for (var y = 2.2; y < v[4] - 1; y += 3.2) cx(v[0] - 0.05, y, v[1] - 0.05, v[2] + 0.05, y + 1.1, v[3] + 0.05, vidroV);   // faixas de janelas
    });
    cx(100, -0.025, 8, 170, -0.02, 66, std('#8b8f92', { roughness: 0.95 }));                              // pátio aberto além da rua lateral
    /* árvores: copas low poly instanciadas (mata atrás, beira das ruas e lotes) */
    var copaGeo = guarda(new THREE.IcosahedronGeometry(1, 1)), troncoGeo = guarda(new THREE.CylinderGeometry(0.12, 0.18, 1, 6));
    var pts = [], semente = 7; function rnd(){ semente = (semente * 16807) % 2147483647; return semente / 2147483647; }
    function mancha(x0, z0, x1, z1, n, s){ for (var j = 0; j < n; j++) pts.push([x0 + rnd() * (x1 - x0), z0 + rnd() * (z1 - z0), s * (0.7 + rnd() * 0.6)]); }
    mancha(-12, 24, 86, 34, 40, 3.4); mancha(8, 34, 86, 70, 50, 3.8); mancha(-60, 24, -26, 64, 30, 3.6); mancha(-80, -20, -16, 22, 40, 3.8);   // mata
    for (z = -18; z < 136; z += 7) { pts.push([86, z, 2.6]); pts.push([98.5, z + 3, 2.6]); }                   // fileiras da rua lateral
    for (x = -120; x < 170; x += 11) pts.push([x + rnd() * 3, -34, 2.4]);                                       // calçada do outro lado
    if (O.cinema) { mancha(-130, -22, -80, 110, 120, 4.2); mancha(-20, 70, 100, 130, 120, 4.2); mancha(140, 66, 180, 130, 40, 4); }
    var copa = new THREE.InstancedMesh(copaGeo, guarda(new THREE.MeshLambertMaterial({ color: 0xffffff })), pts.length), tronco = new THREE.InstancedMesh(troncoGeo, std('#7a5a40', { roughness: 0.9 }), pts.length);
    var M = new THREE.Matrix4(), q = new THREE.Quaternion(), cor = new THREE.Color(), verdes = ['#4f8f3a', '#5fa044', '#3f7a35', '#6aa84a', '#4a8540'];
    pts.forEach(function(p, j){
      var s = p[2];
      M.compose(new THREE.Vector3(p[0], s * 0.55, p[1]), q, new THREE.Vector3(0.6, s * 1.1, 0.6)); tronco.setMatrixAt(j, M);
      M.compose(new THREE.Vector3(p[0], s * 1.35, p[1]), q, new THREE.Vector3(s, s * 0.9, s)); copa.setMatrixAt(j, M);
      copa.setColorAt(j, cor.set(verdes[j % verdes.length]).convertSRGBToLinear());
    });
    grupo.add(tronco); grupo.add(copa);
  };
})(window.Orvalho);
