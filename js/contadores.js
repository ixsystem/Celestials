/**
 * CELESTIALS — Módulo de Contadores em Tempo Real
 * Atualiza badges e métricas rápidas por alter ativo (posts ativos, matches,
 * likes dados, super likes restantes [limite 5], partidas, comentários,
 * encontros às cegas ativos e rascunhos) com listeners Firestore e fallback 0.
 */
(function () {
  'use strict';

  const SUPER_LIMIT = 5;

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
  let unsubBlind = null;

  let totalPostsAtivos = 0;
  let totalSuperlikesGlobal = 0;
  let totalPartidas = 0;
  let totalBlindAtivos = 0;
  let totalComentariosExternos = null;
  let ultimoUid = null;
  let ultimoRenderAssinatura = '';

  function pararListeners() {
    [unsubPosts, unsubJogos, unsubPartidas, unsubFama, unsubBlind].forEach((fn) => {
      if (typeof fn === 'function') {
        try {
          fn();
        } catch (_) {}
      }
    });
    unsubPosts = null;
    unsubJogos = null;
    unsubPartidas = null;
    unsubFama = null;
    unsubBlind = null;
    totalPostsAtivos = 0;
    totalSuperlikesGlobal = 0;
    totalPartidas = 0;
    totalBlindAtivos = 0;
    totalComentariosExternos = null;
    ultimoRenderAssinatura = '';
  }

  function ehLikeOuSuper(acao) {
    return acao === 'like' || acao === 'super';
  }

  function calcularMatches(frontId) {
    const data = D();
    if (!data || !frontId) return 0;
    const sw = data.swipes || {};
    const alters = Array.isArray(data.alters) ? data.alters : [];
    const me = alters.find((a) => a.id === frontId);
    if (!me) return 0;

    return alters.filter((a) => {
      if (a.id === frontId || a.status === 'draft') return false;
      const meuVoto = sw[frontId]?.[a.id];
      const outroVoto = sw[a.id]?.[frontId];
      if (!ehLikeOuSuper(meuVoto) || !ehLikeOuSuper(outroVoto)) return false;
      const mesmoGrupo =
        typeof window.ehMenor === 'function' ? window.ehMenor(a) === window.ehMenor(me) : true;
      return mesmoGrupo;
    }).length;
  }

  function calcularLikesDados(frontId) {
    const row = D()?.swipes?.[frontId];
    if (!row || typeof row !== 'object') return 0;
    return Object.values(row).filter((v) => v === 'like').length;
  }

  function calcularSuperLikesUsados(frontId) {
    const row = D()?.swipes?.[frontId];
    if (!row || typeof row !== 'object') return 0;
    return Object.values(row).filter((v) => v === 'super').length;
  }

  function calcularSuperLikesRestantes(frontId) {
    return Math.max(0, SUPER_LIMIT - calcularSuperLikesUsados(frontId));
  }

  function calcularComentarios() {
    if (typeof totalComentariosExternos === 'number') return Math.max(0, num(totalComentariosExternos));
    const posts = D()?.posts;
    if (!Array.isArray(posts)) return 0;
    return posts.reduce((acc, p) => {
      if (Array.isArray(p?.commentsThread)) return acc + p.commentsThread.length;
      const c = p?.comments ?? p?.comentarios;
      if (Array.isArray(c)) return acc + c.length;
      if (c && typeof c === 'object') {
        return (
          acc +
          Object.values(c).reduce((s, v) => (Array.isArray(v) ? s + v.length : s + (v ? 1 : 0)), 0)
        );
      }
      return acc + num(p?.commentsCount ?? p?.comentariosCount);
    }, 0);
  }

  function calcularBlindAtivos(frontId) {
    const lista = D()?.blindDates;
    if (!Array.isArray(lista) || !lista.length) return num(totalBlindAtivos);
    const agora = Date.now();
    const ativos = lista.filter((b) => {
      if (!b || num(b.expiresAt) <= agora) return false;
      if (!frontId) return true;
      return b.alterA === frontId || b.alterB === frontId;
    });
    return ativos.length;
  }

  function renderContadores() {
    const box = $('contadores');
    const state = S();
    if (!box || !state?.frontingId) return;

    // Não re-renderiza se o usuário estiver digitando dentro do mural
    const ativo = document.activeElement;
    if (ativo && box.contains(ativo) && (ativo.tagName === 'INPUT' || ativo.tagName === 'TEXTAREA')) {
      return;
    }

    const frontId = state.frontingId;
    const alters = Array.isArray(D()?.alters) ? D().alters : [];
    const totalMatches = calcularMatches(frontId);
    const totalLikesDados = calcularLikesDados(frontId);
    const superRestantes = calcularSuperLikesRestantes(frontId);
    const totalComentarios = calcularComentarios();
    const totalBlind = calcularBlindAtivos(frontId);
    const totalRascunhos = alters.filter(
      (a) => a.system === state.loggedSystem && a.status === 'draft'
    ).length;

    const assinatura = [
      frontId,
      totalPostsAtivos,
      totalMatches,
      totalLikesDados,
      superRestantes,
      totalSuperlikesGlobal,
      totalPartidas,
      totalComentarios,
      totalBlind,
      totalRascunhos
    ].join('|');

    if (assinatura === ultimoRenderAssinatura) return;
    ultimoRenderAssinatura = assinatura;

    const partes = [
      `<span>POSTS: <b>${num(totalPostsAtivos)}</b></span>`,
      `<span>MATCHES: <b>${num(totalMatches)}</b></span>`,
      `<span>LIKES: <b>${num(totalLikesDados)}</b></span>`,
      `<span>SUPER REST.: <b>${num(superRestantes)}/${SUPER_LIMIT}</b></span>`,
      `<span>PARTIDAS: <b>${num(totalPartidas)}</b></span>`,
      `<span>COMENTÁRIOS: <b>${num(totalComentarios)}</b></span>`,
      `<span>CEGAS: <b>${num(totalBlind)}</b></span>`
    ];

    if (totalRascunhos > 0) {
      partes.push(`<span>RASCUNHOS: <b>${num(totalRascunhos)}</b></span>`);
    }

    box.innerHTML = partes.join(' • ');
  }

  function iniciarListeners() {
    const uid = eu();
    if (!uid) {
      if (ultimoUid !== null) {
        ultimoUid = null;
        pararListeners();
      }
      return;
    }

    if (ultimoUid !== uid) {
      ultimoUid = uid;
      pararListeners();
    }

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
            totalSuperlikesGlobal = soma;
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

    if (!unsubBlind) {
      unsubBlind = db()
        .collection('blind_dates')
        .limit(40)
        .onSnapshot(
          (snap) => {
            const agora = Date.now();
            const frontId = S()?.frontingId;
            totalBlindAtivos = snap.docs.filter((d) => {
              const b = d.data() || {};
              if (num(b.expiresAt) <= agora) return false;
              if (!frontId) return true;
              return b.alterA === frontId || b.alterB === frontId;
            }).length;
            renderContadores();
          },
          () => {
            unsubBlind = null;
          }
        );
    }
  }

  function setComentariosCount(total) {
    totalComentariosExternos = Math.max(0, num(total));
    renderContadores();
  }

  function getRankingWeightsForAlter(alterId) {
    const sw = D()?.swipes || {};
    let likes = 0;
    let supers = 0;
    Object.entries(sw).forEach(([fromId, targets]) => {
      if (fromId === alterId || !targets || typeof targets !== 'object') return;
      if (targets[alterId] === 'like') likes += 1;
      if (targets[alterId] === 'super') supers += 1;
    });
    return { likes, supers, score: likes + supers * 3 };
  }

  window.CEL_CONTADORES = {
    refresh: renderContadores,
    start: iniciarListeners,
    stop: pararListeners,
    setComentariosCount,
    getAlterMetrics: (alterId) => ({
      matches: calcularMatches(alterId),
      likesGiven: calcularLikesDados(alterId),
      superUsed: calcularSuperLikesUsados(alterId),
      superLeft: calcularSuperLikesRestantes(alterId),
      ranking: getRankingWeightsForAlter(alterId)
    })
  };

  $('frontingSelect')?.addEventListener('change', () => {
    ultimoRenderAssinatura = '';
    renderContadores();
  });

  setInterval(() => {
    if (!eu()) {
      if (ultimoUid !== null) {
        ultimoUid = null;
        pararListeners();
      }
      return;
    }
    iniciarListeners();
    renderContadores();
  }, 2500);
})();
