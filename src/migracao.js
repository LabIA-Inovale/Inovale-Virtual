/* Migração dos dados locais para o domínio definitivo (virtual.poloinovale.com.br), 09/12/2026.
   Os dados do visitante (nome, acessórios do Benben, som, qualidade gráfica, VR e onde a exploração parou) ficam no
   localStorage, que é separado por origem: o que foi salvo em millerinds.github.io não aparece no domínio novo.
   A página do endereço antigo (repositório millerinds/Orvalho, em millerinds.github.io/Orvalho/) lê essas chaves na origem
   antiga e as traz no fragmento da URL (#migrar=...). O fragmento nunca é enviado a servidor nenhum: tudo fica no aparelho.
   Aqui, antes de qualquer outro script ler o localStorage:
   - só entram as chaves conhecidas abaixo, como texto, com limite de tamanho;
   - nada que já exista neste domínio é sobrescrito;
   - o fragmento sai da barra de endereço e do histórico na hora (history.replaceState). */
(function(){
  var PREFIXO = '#migrar=', CHAVES = ['orvalho-perfil', 'orvalho-acessorios', 'orvalho-audio', 'orvalho-qualidade',
    'orvalho-jogo', 'orvalho-vr', 'orvalho-personagem'], MAX = 4000;
  var h = location.hash;
  if (!h || h.indexOf(PREFIXO) !== 0) return;
  try { history.replaceState(history.state, '', location.pathname + location.search); } catch (e) {}
  try {
    var b64 = h.slice(PREFIXO.length).replace(/-/g, '+').replace(/_/g, '/');
    var dados = JSON.parse(decodeURIComponent(escape(atob(b64))));
    if (!dados || typeof dados !== 'object') return;
    var n = 0;
    CHAVES.forEach(function(k){
      var v = dados[k];
      if (typeof v !== 'string' || v.length > MAX || localStorage.getItem(k) !== null) return;
      localStorage.setItem(k, v); n++;
    });
    if (n) console.info('[Inovale Virtual] dados locais trazidos do endereço antigo: ' + n);
  } catch (e) { /* fragmento inválido ou localStorage indisponível: segue sem migrar */ }
})();
