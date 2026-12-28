/**
 * CELESTIALS — Módulo de Contadores em Tempo Real
 * Atualiza badges e métricas rápidas (posts ativos, matches, não lidas)
 * usando listeners Firestore (onSnapshot) em vez de depender só de polling.
 */
(function () {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const eu = () => (firebase.apps.length ? firebase.auth().currentUser?.uid : null);
  const db = () => firebase.firestore();
  const D = () => window.CEL?.data;
  const S = () => window.CEL?.state;

  let unsubPosts = null;
  let totalPostsAtivos = 0;

  function calcularMatches(frontId) {
    const data = D();
    if (!data || !frontId) return 0;
    const sw = data.swipes || {};
    const me = data.alters.find((a) => a.id === frontId);
    if (!me) return 0;
    return data.alters.filter(
      (a) =>
        a.id !== frontId &&
        a.status !== 'draft' &&
        sw[frontId]?.[a.id] === 'like' &&
        sw[a.id]?.[frontId] === 'like' &&
        window.ehMenor(a) === window.ehMenor(me)
    ).length;
  }

  function renderContadores() {
    const box = $('contadores');
    const state = S();
    if (!box || !state?.frontingId) return;

    const totalMatches = calcularMatches(state.frontingId);
    const totalRascunhos = (D()?.alters || []).filter(
      (a) => a.system === state.loggedSystem && a.status === 'draft'
    ).length;

    box.innerHTML =
      `<span>POSTS ATIVOS: <b>${totalPostsAtivos}</b></span> • ` +
      `<span>MATCHES: <b>${totalMatches}</b></span>` +
      (totalRascunhos > 0 ? ` • <span>RASCUNHOS: <b>${totalRascunhos}</b></span>` : '');
  }

  function iniciarListeners() {
    if (!eu() || unsubPosts) return;
    unsubPosts = db()
      .collection('posts')
      .limit(100)
      .onSnapshot(
        (snap) => {
          const agora = Date.now();
          totalPostsAtivos = snap.docs.filter((d) => {
            const p = d.data();
            const fim = (p.ts || 0) + (p.dur || 12) * 3600000;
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

  window.CEL_CONTADORES = {
    refresh: renderContadores,
    start: iniciarListeners
  };

  $('frontingSelect')?.addEventListener('change', renderContadores);

  setInterval(() => {
    if (!eu()) return;
    if (!unsubPosts) iniciarListeners();
    renderContadores();
  }, 2500);
})();
