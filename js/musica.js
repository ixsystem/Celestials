(function () {
  // MÚSICAS DE CADA TEMA: os nomes precisam ser iguais aos arquivos da pasta audio/
  const FAIXAS = {
    crt: ['crt.mp3', 'crt2.mp3', 'crt3.mp3'],
    aero: ['aero.mp3', 'aero2.mp3', 'aero3.mp3'],
    darksynth: ['darksynth.mp3', 'darksynth2.mp3', 'darksynth3.mp3'],
    bitwave: ['bitwave.mp3', 'bitwave2.mp3', 'bitwave3.mp3']
  };
  const btn = document.getElementById('btnMusica');            // botão dos Ajustes
  if (!btn) return;
  const skin = () => document.documentElement.dataset.skin || 'crt'; // tema atual
  const musica = new Audio();                                   // o "tocador"
  musica.volume = 0.3;                                          // de 0 a 1
  let ligada = false, atual = '', indice = 0;                   // estado do tocador
  try { ligada = localStorage.getItem('celestials_musica') === '1'; } catch {} // lembra a escolha

  const rotulo = () => { btn.textContent = `MÚSICA: ${ligada ? 'LIGADA' : 'DESLIGADA'}`; };
  const carregar = () => { musica.src = `audio/${FAIXAS[atual][indice]}`; };
  const tocar = () => {
    if (atual !== skin()) { atual = skin(); indice = 0; carregar(); } // tema mudou
    musica.play().catch(() => {});                              // ignora bloqueio do navegador
  };
  // quando a faixa acaba, vai para a próxima; depois da última, volta à primeira
  musica.addEventListener('ended', () => {
    indice = (indice + 1) % FAIXAS[atual].length;               // % = resto da divisão
    carregar();
    tocar();
  });
  btn.addEventListener('click', () => {
    ligada = !ligada;                                           // inverte ligado/desligado
    try { localStorage.setItem('celestials_musica', ligada ? '1' : '0'); } catch {}
    ligada ? tocar() : musica.pause();
    rotulo();
  });
  // o navegador só libera som após um toque na tela
  document.addEventListener('click', (e) => { if (ligada && musica.paused && e.target !== btn) tocar(); });
  // vigia a troca de tema
  new MutationObserver(() => { if (ligada && atual !== skin()) tocar(); })
    .observe(document.documentElement, { attributes: true, attributeFilter: ['data-skin'] });
  rotulo();
})();
