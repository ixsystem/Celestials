/**
 * CELESTIALS — Módulo de Contadores em Tempo Real
 * Atualiza badges e métricas rápidas (posts ativos, matches, superlikes,
 * partidas, comentários e rascunhos) com listeners Firestore e fallback 0.
 */
(function () {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const eu = () => (firebase.apps.length ? firebase.auth().currentUser?.uid : null);
  const db = () => firebase.firestore();
  const D = () => window.CEL?.data;
  const S = () => window.CEL?.state;
  const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);

  let unsubPosts = null;
  let unsubJogos = null;
  let unsubPartidas = null;
  let unsubFama = null;

  let totalPostsAtivos = 0;
  let totalSuperlikes = 0;
  let totalPartidas = 0;
  let totalComentariosExternos = null;

  function calcularMatches(frontId) {
    const data = D();
    if (!data || !frontId) return 0;
    const sw = data.swipes || {};
    const me = (data.alters || []).find((a) => a.id === frontId);
    if (!me) return 0;
    return (data.alters || []).filter(
      (a) =>
        a.id !== frontId &&
        a.status !== 'draft' &&
        sw[frontId]?.[a.id] === 'like' &&
        sw[a.id]?.[frontId] === 'like' &&
        window.ehMenor?.(a) === window.ehMenor?.(me)
    ).length;
  }

  function calcularComentarios() {
    if (typeof totalComentariosExternos === 'number') return num(totalComentariosExternos);
    const posts = D()?.posts;
    if (!Array.isArray(posts)) return 0;
    return posts.reduce((acc, p) => {
      const c = p?.comments ?? p?.comentarios;
      if (Array.isArray(c)) return acc + c.length;
      if (c && typeof c === 'object') return acc + Object.keys(c).length;
      return acc + num(p?.commentsCount ?? p?.comentariosCount);
    }, 0);
  }

  function renderContadores() {
    const box = $('contadores');
    const state = S();
    if (!box || !state?.frontingId) return;

    const totalMatches = calcularMatches(state.frontingId);
    const totalComentarios = calcularComentarios();
    const totalRascunhos = (D()?.alters || []).filter(
      (a) => a.system === state.loggedSystem && a.status === 'draft'
    ).length;

    const partes = [
      `<span>POSTS ATIVOS: <b>${num(totalPostsAtivos)}</b></span>`,
      `<span>MATCHES: <b>${num(totalMatches)}</b></span>`,
      `<span>SUPERLIKES: <b>${num(totalSuperlikes)}</b></span>`,
      `<span>PARTIDAS: <b>${num(totalPartidas)}</b></span>`,
      `<span>COMENTÁRIOS: <b>${num(totalComentarios)}</b></span>`
    ];

    if (totalRascunhos > 0) {
      partes.push(`<span>RASCUNHOS: <b>${num(totalRascunhos)}</b></span>`);
    }

    box.innerHTML = partes.join(' • ');
  }

  function iniciarListeners() {
    const uid = eu();
    if (!uid) return;

    if (!unsubPosts) {
      unsubPosts = db()
        .collection('posts')
        .limit(100)
        .onSnapshot(
          (snap) => {
            const agora = Date.now();
            totalPostsAtivos = snap.docs.filter((d) => {
              const p = d.data() || {};
              const fim = num(p.ts) + (num(p.dur) || 12) * 3600000;
              return fim > agora;
            }).length;
            renderContadores();
          },
          (err) => {
            console.warn('contadores posts:', err);
            unsubPosts = null;
          }
        );
    }

    if (!unsubFama) {
      unsubFama = db()
        .collection('fama')
        .limit(200)
        .onSnapshot(
          (snap) => {
            let soma = 0;
            snap.forEach((doc) => {
              const d = doc.data() || {};
              if (d.de && typeof d.de === 'object') {
                soma += Object.values(d.de).filter((v) => v === 'supers').length;
              } else {
                soma += num(d.supers ?? d.superLikes);
              }
            });
            totalSuperlikes = soma;
            renderContadores();
          },
          (err) => {
            console.warn('contadores fama:', err);
            unsubFama = null;
          }
        );
    }

    if (!unsubPartidas) {
      unsubPartidas = db()
        .collection('partidas')
        .where('uids', 'array-contains', uid)
        .limit(100)
        .onSnapshot(
          (snap) => {
            totalPartidas = snap.size;
            renderContadores();
          },
          () => {
            unsubPartidas = null;
          }
        );
    }

    if (!unsubJogos) {
      unsubJogos = db()
        .collection('jogos')
        .where('uids', 'array-contains', uid)
        .limit(100)
        .onSnapshot(
          (snap) => {
            if (!unsubPartidas) {
              totalPartidas = snap.size;
              renderContadores();
            }
          },
          () => {
            unsubJogos = null;
          }
        );
    }
  }

  function setComentariosCount(total) {
    totalComentariosExternos = num(total);
    renderContadores();
  }

  window.CEL_CONTADORES = {
    refresh: renderContadores,
    start: iniciarListeners,
    setComentariosCount
  };

  $('frontingSelect')?.addEventListener('change', renderContadores);

  setInterval(() => {
    if (!eu()) return;
    iniciarListeners();
    renderContadores();
  }, 2500);
})();
