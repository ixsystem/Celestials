/**
 * CELESTIALS — Módulo de Rankings Semanais & Fama
 * Atualiza placares e rankings em tempo real via Firestore (onSnapshot),
 * preservando anonimato estrito (nunca expõe quem deu cada like/voto/ponto).
 */
(function () {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
  const eu = () => (firebase.apps.length ? firebase.auth().currentUser?.uid : null);
  const db = () => firebase.firestore();

  const semanaAtual = () => {
    const d = new Date();
    d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
    return d.toLocaleDateString('sv-SE');
  };

  const NOMES_JOGOS = {
    tetris: 'Tetris',
    minado: 'Campo Minado',
    damas: 'Damas'
  };

  let unsubPlacar = null;
  let unsubFama = null;
  let placares = [];
  let famaDocs = [];

  function garantirContainer() {
    let box = $('rankingBox');
    if (box) return box;
    const secQuiz = $('sec-quiz');
    if (!secQuiz) return null;
    box = document.createElement('div');
    box.id = 'rankingBox';
    box.className = 'pin-box';
    secQuiz.appendChild(box);
    return box;
  }

  function desenhar() {
    const box = garantirContainer();
    if (!box) return;
    const sem = semanaAtual();
    const alters = window.CEL?.data?.alters || [];
    const nomeAlter = (id) => alters.find((a) => a.id === id)?.name || 'Anônimo';

    const topJogos = placares
      .filter((p) => p.semana === sem)
      .map((p) => {
        const vit = p.vitorias || {};
        const total = Object.values(vit).reduce((s, n) => s + Number(n || 0), 0);
        const detalhe = Object.entries(vit)
          .filter(([, n]) => n > 0)
          .map(([j, n]) => `${NOMES_JOGOS[j] || j}: ${n}`)
          .join(' • ');
        return { id: p.id, total, detalhe };
      })
      .filter((x) => x.total > 0)
      .sort((a, b) => b.total - a.total)
      .slice(0, 5);

    const topFama = famaDocs
      .map((f) => ({ id: f.id, pts: Number(f.pontos || f.likes || 0) }))
      .filter((x) => x.pts > 0)
      .sort((a, b) => b.pts - a.pts)
      .slice(0, 5);

    const htmlJogos = topJogos.length
      ? topJogos
          .map(
            (x, i) =>
              `<div class="item-meta"><b>#${i + 1}</b> ${esc(nomeAlter(x.id))} — ${x.total} vit. ${
                x.detalhe ? `(${esc(x.detalhe)})` : ''
              }</div>`
          )
          .join('')
      : '<div class="field-hint">Sem vitórias registradas nesta semana ainda.</div>';

    const htmlFama = topFama.length
      ? topFama
          .map((x, i) => `<div class="item-meta"><b>#${i + 1}</b> ${esc(nomeAlter(x.id))} — ${x.pts} pts</div>`)
          .join('')
      : '<div class="field-hint">Sem pontuações de fama ainda.</div>';

    box.innerHTML = `
      <div class="field-label">🏆 RANKING DA SEMANA (ARCADE)</div>
      <div style="display:flex;flex-direction:column;gap:4px;">${htmlJogos}</div>
      <div class="field-label" style="margin-top:8px;">✦ DESTAQUES (FAMA)</div>
      <div style="display:flex;flex-direction:column;gap:4px;">${htmlFama}</div>
    `;
  }

  function iniciar() {
    if (!eu()) return;
    if (!unsubPlacar) {
      unsubPlacar = db()
        .collection('placar')
        .onSnapshot(
          (snap) => {
            placares = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
            desenhar();
          },
          () => {
            unsubPlacar = null;
          }
        );
    }
    if (!unsubFama) {
      unsubFama = db()
        .collection('fama')
        .onSnapshot(
          (snap) => {
            famaDocs = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
            desenhar();
          },
          () => {
            unsubFama = null;
          }
        );
    }
  }

  window.CEL_RANKINGS = { start: iniciar, refresh: desenhar };

  setInterval(() => {
    if (!eu() || $('tab-mural')?.classList.contains('hidden')) return;
    iniciar();
  }, 2000);
})();
