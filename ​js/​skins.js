// skin guardada por aparelho; aplica antes de a tela aparecer
(function () {
  const ler = () => { try { return localStorage.getItem('celestials_skin') || 'crt'; } catch (_) { return 'crt'; } };
  const aplicar = (id) => { document.documentElement.dataset.skin = id; };
  aplicar(ler());
})();
