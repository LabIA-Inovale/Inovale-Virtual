/* Perfil local do visitante (09/12/2026): por enquanto, só o username. Fica no navegador (localStorage['orvalho-perfil']),
   sem servidor, e é independente do ponto salvo da exploração (orvalho-jogo) e das preferências de áudio (orvalho-audio).
   Hoje o usa o modo foto (src/foto/); outras features podem ler O.perfil.nome() e ouvir O.perfil.aoMudar(fn).
   Regras do nome: até 20 caracteres; letras (com acento), números, espaço, _ . -; sem caracteres invisíveis ou de controle;
   espaços repetidos viram um; "@" no começo é ignorado (a arte já põe o @). Vazio = "Visitante".
   API: O.perfil = { nome(), definido(), perguntado(), definir(texto) → nome final, marcarPerguntado(), limpar(texto),
        PADRAO, MAX, aoMudar(fn) } */
(function(O){
  var CHAVE = 'orvalho-perfil', PADRAO = 'Visitante', MAX = 20, ouvintes = [];
  var dados = ler();

  function ler(){
    try { var d = JSON.parse(localStorage.getItem(CHAVE) || 'null'); if (d && typeof d === 'object') return { nome: limpar(d.nome || ''), perguntado: !!d.perguntado }; } catch (e) {}
    return { nome: '', perguntado: false };
  }
  function gravar(){ try { localStorage.setItem(CHAVE, JSON.stringify(dados)); } catch (e) {} }
  /* deixa só o que é permitido e corta em MAX caracteres (contando cada letra uma vez, mesmo fora do BMP) */
  function limpar(t){
    t = String(t == null ? '' : t);
    try { t = t.normalize('NFKC'); } catch (e) {}
    t = t.replace(/[\u0000-\u001f\u007f-\u009f\u00ad\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]/g, '');   // controle e invisíveis
    try { t = t.replace(/[^\p{L}\p{M}\p{N} _.\-]/gu, ''); } catch (e) { t = t.replace(/[^A-Za-zÀ-ÖØ-öø-ÿ0-9 _.\-]/g, ''); }
    t = t.replace(/\s+/g, ' ').replace(/^[\s.\-_]+/, '').trim();
    return Array.from(t).slice(0, MAX).join('').trim();
  }
  function avisar(){ ouvintes.forEach(function(f){ try { f(api.nome()); } catch (e) {} }); }

  var api = {
    PADRAO: PADRAO, MAX: MAX, limpar: limpar,
    nome: function(){ return dados.nome || PADRAO; },
    definido: function(){ return !!dados.nome; },
    perguntado: function(){ return dados.perguntado; },
    definir: function(t){ dados.nome = limpar(String(t || '').replace(/^@+/, '')); dados.perguntado = true; gravar(); avisar(); return api.nome(); },
    marcarPerguntado: function(){ if (!dados.perguntado) { dados.perguntado = true; gravar(); } },
    aoMudar: function(fn){ ouvintes.push(fn); }
  };
  O.perfil = api;
})(window.Orvalho);
