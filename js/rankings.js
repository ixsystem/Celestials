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

  const EMOJIS_FALLBACK = ['🌙', '⭐', '🔥', '🌊', '🔮', '🗝', '💎', '🪐'];

  let unsubPlacar = null;
  let unsubFama = null;
  let placares = [];
  let famaDocs = [];
  let cacheEmojis = {};
  let carregouEmojis = false;

  function emojiAnonimo(id) {
    const em = window.CEL_MURAL?.emojiDe?.(id) || cacheEmojis[id];
    if (em && em !== '❔') return em;
    let h = 0;
    for (const c of String(id || '')) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    return EMOJIS_FALLBACK[h % EMOJIS_FALLBACK.length];
  }

  function garantirContainer() {
    let box = $('rankingBox');
    if (box) return box;
    const host = $('sec-ranking') || $('sec-semana') || $('sec-quiz');
    if (!host) return null;
    box = document.createElement('div');
    box.id = 'rankingBox';
    box.className = 'pin-box';
    host.appendChild(box);
    return box;
  }

  function garantirAwardBox() {
    const secSemana = $('sec-semana');
    if (!secSemana) return null;
    let box = $('awardSemanalBox');
    if (!box) {
      box = document.createElement('div');
      box.id = 'awardSemanalBox';
      box.className = 'pin-box';
      secSemana.appendChild(box);
    }
    return box;
  }

  function calcularFama(f) {
    if (f?.de && typeof f.de === 'object') {
      const vals = Object.values(f.de);
      const likes = vals.filter((v) => v === 'likes').length;
      const supers = vals.filter((v) => v === 'supers').length;
      return { likes, supers, pts: likes + supers * 2 };
    }
    const likes = Number(f?.likes || 0);
    const supers = Number(f?.supers || f?.superLikes || 0);
    const pts = Number(f?.pontos ?? likes + supers * 2);
    return { likes, supers, pts };
  }

  function desenhar() {
    const box = garantirContainer();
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
      .map((f) => ({ id: f.id, ...calcularFama(f) }))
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
          .map(
            (x, i) =>
              `<div class="item-meta"><b>#${i + 1}</b> <span style="font-size:16px">${esc(emojiAnonimo(x.id))}</span> — ${x.pts} pts (♥ ${x.likes} • ★ ${x.supers})</div>`
          )
          .join('')
      : '<div class="field-hint">Sem pontuações de fama ainda.</div>';

    if (box) {
      box.innerHTML = `
        <div class="field-label">🏆 RANKING DA SEMANA (ARCADE)</div>
        <div style="display:flex;flex-direction:column;gap:4px;">${htmlJogos}</div>
        <div class="field-label" style="margin-top:8px;">✦ DESTAQUES (FAMA)</div>
        <div style="display:flex;flex-direction:column;gap:4px;">${htmlFama}</div>
      `;
    }

    const awardBox = garantirAwardBox();
    if (awardBox) {
      const liderFama = topFama[0];
      const liderArcade = topJogos[0];
      const famaTxt = liderFama
        ? `<b style="font-size:18px">${esc(emojiAnonimo(liderFama.id))}</b> (${liderFama.pts} pts)`
        : '<b>Sem dados</b>';
      const arcadeTxt = liderArcade
        ? `<b>${esc(nomeAlter(liderArcade.id))}</b> (${liderArcade.total} vit.)`
        : '<b>Sem dados</b>';
      awardBox.innerHTML = `
        <div class="field-label">🏅 AWARDS SEMANAIS (${esc(sem)})</div>
        <div class="item-meta">Destaque anônimo: ${famaTxt}</div>
        <div class="item-meta">Campeão arcade: ${arcadeTxt}</div>
      `;
    }
  }

  function iniciar() {
    if (!eu()) return;
    if (!carregouEmojis) {
      carregouEmojis = true;
      db()
        .doc('mural/emojis')
        .get()
        .then((d) => {
          cacheEmojis = d.data()?.de || {};
          desenhar();
        })
        .catch(() => {
          carregouEmojis = false;
        });
    }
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
