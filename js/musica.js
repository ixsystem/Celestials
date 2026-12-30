(function () {
  const btn = document.getElementById('btnMusica');
  if (!btn) return;
  const skin = () => document.documentElement.dataset.skin || 'crt';
  const musica = new Audio();
  musica.loop = true;
  musica.volume = 0.3;
  let ligada = false;
  let atual = '';
  try { ligada = localStorage.getItem('celestials_musica') === '1'; } catch {}

  const rotulo = () => { btn.textContent = `MÚSICA: ${ligada ? 'LIGADA' : 'DESLIGADA'}`; };
  const tocar = () => {
    if (atual !== skin()) {
      atual = skin();
      musica.src = `audio/${atual}.mp3`;
    }
    musica.play().catch(() => {});
  };

  btn.addEventListener('click', () => {
    ligada = !ligada;
    try { localStorage.setItem('celestials_musica', ligada ? '1' : '0'); } catch {}
    ligada ? tocar() : musica.pause();
    rotulo();
  });
  document.addEventListener('click', (e) => {
    if (ligada && musica.paused && e.target !== btn) tocar();
  });
  new MutationObserver(() => {
    if (ligada && atual !== skin()) tocar();
  }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-skin'] });
  rotulo();
})();