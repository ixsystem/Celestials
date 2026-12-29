(function () {
  'use strict';

  const SUPER_LIMIT = 5;
  const $ = (id) => document.getElementById(id);
  const eu = () => (firebase.apps.length ? firebase.auth().currentUser?.uid : null);
  const db = () => firebase.firestore();
  const D = () => window.CEL?.data;
  const S = () => window.CEL?.state;
  const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
  const ehLike = (v) => v === 'like' || v === 'super';

  let unsubPosts = null, unsubJogos = null, unsubPartidas = null, unsubFama = null;
  let postsCache = [], totalSuperlikesGlobal = 0, totalPartidas = 0;
  let totalComentariosExternos = null, ultimoUid = null, ultimaAssinatura = '';

  function pararListeners() {
    [unsubPosts, unsubJogos, unsubPartidas, unsubFama].forEach((fn) => { try { fn?.(); } catch {} });
    unsubPosts = unsubJogos = unsubPartidas = unsubFama = null;
    postsCache = []; totalSuperlikesGlobal = totalPartidas = 0;
    totalComentariosExternos = null;
    ultimaAssinatura = '';
  }

  function calcularMatches(frontId) {
    const data = D(), sw = data?.swipes || {}, alters = data?.alters || [];
    const me = alters.find((a) => a.id === frontId);
    if (!me) return 0;
    return alters.filter((a) =>
      a.id !== frontId && a.status !== 'draft' &&
      ehLike(sw[frontId]?.[a.id]) && ehLike(sw[a.id]?.[frontId]) &&
      (typeof window.ehMenor !== 'function' || window.ehMenor(a) === window.ehMenor(me))
    ).length;
  }

  const calcularLikesDados = (id) => Object.values(D()?.swipes?.[id] || {}).filter((v) => v === 'like').length;
  const calcularDeslikesDados = (id) => Object.values(D()?.swipes?.[id] || {}).filter((v) => v === 'pass').length;
  const calcularSuperUsados = (id) => Object.values(D()?.swipes?.[id] || {}).filter((v) => v === 'super').length;
  const calcularSuperRestantes = (id) => Math.max(0, SUPER_LIMIT - calcularSuperUsados(id));

  function calcularPostsDoAlter(frontId) {
    const agora = Date.now();
    return postsCache.filter((p) => {
      const ativo = num(p.ts) + (num(p.dur) || 0.5) * 3600000 > agora;
      return ativo && p.alter === frontId;
    }).length;
  }

  function calcularComentarios(frontId) {
    if (!frontId) return 0;
    const agora = Date.now();
    return postsCache.reduce((acc, p) => {
      if (num(p.ts) + (num(p.dur) || 0.5) * 3600000 <= agora) return acc;
      let total = 0;
      if (Array.isArray(p?.commentsThread)) {
        total += p.commentsThread.filter((c) => c?.alterId === frontId).length;
      }
      const c = p?.comments ?? p?.comentarios;
      if (c && typeof c === 'object' && !Array.isArray(c) && c[frontId]) {
        total += Array.isArray(c[frontId]) ? c[frontId].length : 1;
      }
      return acc + total;
    }, 0);
  }

  function renderContadores() {
    const box = $('contadores'), state = S();
    if (!box || !state?.frontingId) return;
    const ativo = document.activeElement;
    if (ativo && box.contains(ativo) && (ativo.tagName === 'INPUT' || ativo.tagName === 'TEXTAREA')) return;

    const frontId = state.frontingId;
    const pCount = calcularPostsDoAlter(frontId);
    const m = calcularMatches(frontId);
    const l = calcularLikesDados(frontId);
    const dl = calcularDeslikesDados(frontId);
    const sr = calcularSuperRestantes(frontId);
    const c = calcularComentarios(frontId);
    const r = (D()?.alters || []).filter((a) => a.system === state.loggedSystem && a.status === 'draft').length;

    const sig = `${frontId}|${pCount}|${m}|${l}|${dl}|${sr}|${c}|${r}`;
    if (sig === ultimaAssinatura) return;
    ultimaAssinatura = sig;

    const partes = [
      `<span>MATCHES: <b>${num(m)}</b></span>`,
      `<span>LIKES: <b>${num(l)}</b></span>`,
      `<span>DESLIKES: <b>${num(dl)}</b></span>`,
      `<span>SUPER REST.: <b>${num(sr)}/${SUPER_LIMIT}</b></span>`,
      `<span>POSTS: <b>${num(pCount)}</b></span>`,
      `<span>COMENTÁRIOS: <b>${num(c)}</b></span>`
    ];
    if (r > 0) partes.push(`<span>RASCUNHOS: <b>${num(r)}</b></span>`);
    box.innerHTML = partes.join(' • ');
  }

  function iniciarListeners() {
    const uid = eu();
    if (!uid) { if (ultimoUid !== null) { ultimoUid = null; pararListeners(); } return; }
    if (ultimoUid !== uid) { ultimoUid = uid; pararListeners(); }

    if (!unsubPosts) {
      unsubPosts = db().collection('posts').limit(50).onSnapshot((snap) => {
        postsCache = snap.docs.map((d) => ({ id: d.id, ...(d.data() || {}) }));
        renderContadores();
      }, () => { unsubPosts = null; });
    }
  }

  window.CEL_CONTADORES = {
    refresh: renderContadores,
    start: iniciarListeners,
    stop: pararListeners,
    setComentariosCount: (t) => { totalComentariosExternos = Math.max(0, num(t)); renderContadores(); },
    getAlterMetrics: (id) => {
      const sw = D()?.swipes || {};
      let likes = 0, supers = 0;
      Object.entries(sw).forEach(([f, t]) => { if (f !== id && t) { if (t[id] === 'like') likes++; if (t[id] === 'super') supers++; } });
      return { matches: calcularMatches(id), likesGiven: calcularLikesDados(id), superUsed: calcularSuperUsados(id), superLeft: calcularSuperRestantes(id), ranking: { likes, supers, score: likes + supers * 3 } };
    }
  };

  $('frontingSelect')?.addEventListener('change', () => { ultimaAssinatura = ''; renderContadores(); });
  setInterval(() => {
    if (!eu()) { if (ultimoUid !== null) { ultimoUid = null; pararListeners(); } return; }
    iniciarListeners();
    renderContadores();
  }, 10000);
})();
