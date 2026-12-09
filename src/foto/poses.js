/* Poses do Benben para a selfie (09/12/2026). Cada pose ajusta só os braços (e um pouco o corpo) por cima da animação de
   sempre, depois do update do boneco: a respiração, o piscar e o olhar continuam. A troca é suave (mistura em ~0,35 s).
   As mãos do Benben são esferas (sem dedos): por isso não há "joinha"; as poses leem bem pela silhueta dos braços.
   Para acrescentar uma pose: um item em LISTA com nome e aplicar(b, t) → { L: [x, y, z], R: [x, y, z], pulo } (rotação dos
   pivôs dos braços, em radianos; L negativo em z abre o braço esquerdo).
   API: O.fotoPoses = { lista, aplicar(boneco, indice, mistura, t) } */
(function(O){
  var LISTA = [
    { id: 'aceno', nome: 'Aceno', aplicar: function(t){
      return { L: [0.05, 0, -0.32], R: [0, -0.15, 2.82 + 0.22 * Math.sin(t * 9)] }; } },
    { id: 'abracos', nome: 'Braços abertos', aplicar: function(t){
      var r = 0.04 * Math.sin(t * 2.2);
      return { L: [0.18, 0.1, -1.95 - r], R: [0.18, -0.1, 1.95 + r] }; } },
    { id: 'viva', nome: 'Viva!', aplicar: function(t){
      var b = Math.abs(Math.sin(t * 4.2));
      return { L: [0, 0.5, -2.62 - 0.08 * b], R: [0, -0.5, 2.62 + 0.08 * b], pulo: 0.045 * b }; } },
    { id: 'oi', nome: 'Oi, câmera!', aplicar: function(t){
      return { L: [-0.55, 0.25, -1.15], R: [0, -0.15, 2.7 + 0.16 * Math.sin(t * 7)], inclina: 0.12 }; } }
  ];
  function mix(a, b, k){ return a + (b - a) * k; }
  function aplicar(b, i, k, t){
    var p = LISTA[(i % LISTA.length + LISTA.length) % LISTA.length].aplicar(t);
    var L = b.armL.rotation, R = b.armR.rotation;
    L.set(mix(L.x, p.L[0], k), mix(L.y, p.L[1], k), mix(L.z, p.L[2], k));
    R.set(mix(R.x, p.R[0], k), mix(R.y, p.R[1], k), mix(R.z, p.R[2], k));
    if (p.pulo) b.fig.position.y += p.pulo * k;
    if (p.inclina) b.fig.rotation.z += p.inclina * k;
  }
  O.fotoPoses = { lista: LISTA, aplicar: aplicar };
})(window.Orvalho);
