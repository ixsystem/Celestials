/**
 * CELESTIALS — Módulo Pombal (Posts anônimos)
 * Comentários em sequência cronológica (thread linear) com resposta/menção
 * usando o emoji secreto do alter, compatibilidade com comentários legados,
 * tratamento claro de erros, locks anti-duplicação e integração com contadores.
 */
(function () {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
  const fim = (p) => Number(p.ts || 0) + Number(p.dur || 12) * 3600000;
  const norm = (t) => (typeof t === 'string' ? t.normalize('NFC') : '');

  let parar = null;
  let posts = [];
  let marca = '';
  let publicandoPost = false;
  const comentandoEm = new Set();
  const replyState = {};

  const eu = () => (firebase.apps?.length ? firebase.auth().currentUser?.uid || null : null);
  const col = () => firebase.firestore().collection('posts');
  const alter = (id) => window.CEL?.data?.alters?.find((a) => a.id === id) || null;

  const matches = (id) => {
    const sw = window.CEL?.data?.swipes || {};
    const me = alter(id);
    if (!me) return [];
    return (window.CEL?.data?.alters || []).filter(
      (a) =>
        a.id !== id &&
        (sw[id]?.[a.id] === 'like' || sw[id]?.[a.id] === 'super') &&
        (sw[a.id]?.[id] === 'like' || sw[a.id]?.[id] === 'super') &&
        (typeof window.ehMenor === 'function' ? window.ehMenor(a) === window.ehMenor(me) : true)
    );
  };

  // Emojis secretos (anonimato estrito, UTF-8 direto)
  const EMOJIS = [
    ...'🌙⭐🔥🌊🌵🌹🍒🍓🍋🍉🍇🍑🥝🍕🍩🍪🧁🍫🍬🍜🍣🥐☕🧋🔮🗝🕯💎🎲🎭🎧🎸🎹📷📚🧸🎈🎀👑💍🪐☄🌈❄⚡🌋🗻🌅🌌🏰⛺🚀⚓🧭⌛💌🪞🧪'
  ];
  let emojis = {};
  let pararEmojis = null;
  let sorteando = false;
  const rosto = (id) => (EMOJIS.includes(emojis[id]) ? emojis[id] : '❔');

  function cuidarEmojis() {
    const uid = eu();
    const cel = window.CEL;
    if (!uid || !cel?.data || !cel?.state) return;

    const ref = firebase.firestore().doc('mural/emojis');
    if (!pararEmojis) {
      pararEmojis = ref.onSnapshot(
        (d) => {
          emojis = d.data()?.de || {};
          marca = '';
        },
        () => {
          pararEmojis = null;
        }
      );
    }

    const meusSemEmoji = (cel.data.alters || []).filter(
      (a) => a.system === cel.state.loggedSystem && !EMOJIS.includes(emojis[a.id])
    );
    if (sorteando || !meusSemEmoji.length) return;

    sorteando = true;
    firebase
      .firestore()
      .runTransaction(async (t) => {
        const atual = (await t.get(ref)).data()?.de || {};
        const de = {};
        (cel.data.alters || []).forEach((a) => {
          if (EMOJIS.includes(atual[a.id])) de[a.id] = atual[a.id];
        });
        (cel.data.alters || [])
          .filter((a) => a.system === cel.state.loggedSystem && !de[a.id])
          .forEach((a) => {
            const usados = new Set(Object.values(de));
            const livres = EMOJIS.filter((e) => !usados.has(e));
            if (livres.length) de[a.id] = livres[(Math.random() * livres.length) | 0];
          });
        t.set(ref, { de });
      })
      .catch((e) => console.warn('[mural] emojis:', e))
      .finally(() => {
        setTimeout(() => {
          sorteando = false;
        }, 3000);
      });
  }

  function obterThread(p, idsPermitidos) {
    const lista = [];

    if (Array.isArray(p.commentsThread)) {
      p.commentsThread.forEach((c) => {
        if (c && idsPermitidos.includes(c.alterId) && alter(c.alterId)) {
          lista.push(c);
        }
      });
    }

    // Compatibilidade com comentários legados agrupados por alterId
    Object.entries(p.comments || {}).forEach(([id, val]) => {
      if (!idsPermitidos.includes(id) || !alter(id)) return;
      [].concat(val || []).forEach((txt, idx) => {
        if (!txt) return;
        lista.push({
          id: `legacy_${id}_${idx}`,
          alterId: id,
          text: String(txt),
          replyTo: null,
          ts: Number(p.ts || 0) + idx + 1,
          legacy: true
        });
      });
    });

    return lista.sort((a, b) => (a.ts || 0) - (b.ts || 0));
  }

  function formatarErroFirestore(err, fallback) {
    const code = err?.code || '';
    if (code === 'permission-denied') return `${fallback} (sem permissão no Firestore).`;
    if (code === 'unavailable' || code === 'network-request-failed') return `${fallback} (sem conexão).`;
    return code ? `${fallback} (${code}).` : fallback;
  }

  function desenhar() {
    const feed = $('feed');
    if (!feed) return;

    const meu = window.CEL?.state?.frontingId;
    const eumesmo = alter(meu);
    if (!eumesmo) return;

    const uid = eu();
    const ids = (window.CEL?.data?.alters || [])
      .filter((a) => (typeof window.ehMenor === 'function' ? window.ehMenor(a) === window.ehMenor(eumesmo) : true))
      .map((a) => a.id);

    const agora = Date.now();
    const lista = posts
      .filter((p) => fim(p) > agora && ids.includes(p.alter) && alter(p.alter))
      .sort((a, b) => Number(b.ts || 0) - Number(a.ts || 0));

    // Preserva rascunhos de inputs durante re-render (sem travar digitação)
    const rascunho = {};
    const activeEl = document.activeElement;
    const focoPostId = activeEl?.matches?.('.post input[type="text"]') ? activeEl.closest('.post')?.dataset.id : null;
    const selStart = focoPostId ? activeEl.selectionStart : null;
    const selEnd = focoPostId ? activeEl.selectionEnd : null;

    feed.querySelectorAll('.post').forEach((el) => {
      const inp = el.querySelector('input[type="text"]');
      if (inp && el.dataset.id) rascunho[el.dataset.id] = inp.value;
    });

    feed.innerHTML =
      lista
        .map((p) => {
          const likes = Array.isArray(p.likes) ? p.likes : [];
          const thread = obterThread(p, ids);
          const rep = replyState[p.id];
          const restMs = Math.max(0, fim(p) - agora);
          const restH = Math.floor(restMs / 3600000);
          const restM = Math.floor(restMs / 60000) % 60;

          const threadHtml = thread
            .map((c) => {
              const em = rosto(c.alterId);
              const targetEm = c.replyTo ? rosto(c.replyTo) : null;
              const prefix = targetEm ? `↳ <b>${esc(em)}</b> → <b>${esc(targetEm)}</b>` : `↳ <b>${esc(em)}</b>`;
              const canDel = c.alterId === meu || (uid && c.ownerUid === uid);
              return `
                <div class="item-last" style="white-space:normal;display:flex;align-items:flex-start;justify-content:space-between;gap:6px;padding:4px 6px;border-left:2px solid var(--green-sage);background:rgba(0,0,0,0.12);">
                  <div style="flex:1;min-width:0;word-break:break-word;">
                    ${prefix} ${esc(c.text)}
                  </div>
                  <div style="display:flex;gap:4px;flex-shrink:0;">
                    <button type="button" class="btn btn-sm" data-acao="responder" data-alvo="${esc(c.alterId)}" title="Responder a ${esc(em)}">↳</button>
                    ${
                      canDel
                        ? `<button type="button" class="btn btn-sm" data-acao="descomentar" data-cid="${esc(c.id)}" data-legacy="${c.legacy ? '1' : '0'}" title="Apagar">X</button>`
                        : ''
                    }
                  </div>
                </div>`;
            })
            .join('');

          const repBadge = rep
            ? `<div class="field-hint" style="display:flex;align-items:center;gap:6px;">
                 Respondendo a <b>${esc(rosto(rep.replyToAlterId))}</b>
                 <button type="button" class="btn btn-sm" data-acao="cancelar-resp">X</button>
               </div>`
            : '';

          return `
            <article class="post" data-id="${esc(p.id)}" data-fim="${fim(p)}">
              <div class="item-meta">
                <span style="font-size:22px">${esc(rosto(p.alter))}</span>
                ${p.alter === meu ? '(você) ' : ''}• ${new Date(Number(p.ts || 0)).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}
              </div>
              ${p.text ? `<p style="white-space:pre-wrap;word-break:break-word;">${esc(p.text)}</p>` : ''}
              ${p.img ? `<img referrerpolicy="no-referrer" loading="lazy" src="${esc(p.img)}" alt="Foto do post" style="width:100%;max-height:360px;object-fit:contain" />` : ''}
              <div class="field-hint">some em ${restH}h ${restM}min</div>
              <div style="display:flex;gap:8px">
                <button type="button" class="btn btn-sm ${likes.includes(meu) ? 'btn-primary' : ''}" data-acao="like">&#9829; ${likes.length}</button>
                ${uid && p.ownerUid === uid ? '<button type="button" class="btn btn-danger btn-sm" data-acao="apagar">APAGAR</button>' : ''}
              </div>
              <div style="display:flex;flex-direction:column;gap:5px;">${threadHtml}</div>
              ${repBadge}
              <div style="display:flex;gap:6px">
                <input type="text" maxlength="200" placeholder="${rep ? 'Responder...' : 'Comentar'}" />
                <button type="button" class="btn btn-sm" data-acao="comentar" ${comentandoEm.has(p.id) ? 'disabled' : ''}>↳</button>
              </div>
            </article>`;
        })
        .join('') || '<div class="empty-box">Nada por aqui ainda.</div>';

    feed.querySelectorAll('.post').forEach((el) => {
      const inp = el.querySelector('input[type="text"]');
      if (!inp) return;
      if (Object.prototype.hasOwnProperty.call(rascunho, el.dataset.id)) {
        inp.value = rascunho[el.dataset.id];
      }
      if (el.dataset.id === focoPostId) {
        inp.focus();
        if (typeof selStart === 'number' && typeof selEnd === 'number') {
          try { inp.setSelectionRange(selStart, selEnd); } catch (_) {}
        }
      }
    });

    const totalComentariosAtivos = lista.reduce((acc, p) => acc + obterThread(p, ids).length, 0);
    window.CEL_CONTADORES?.setComentariosCount?.(totalComentariosAtivos);
    window.CEL_CONTADORES?.refresh?.();
  }

  async function enviarComentario(card, p, meu) {
    const uid = eu();
    if (!uid) {
      alert('Faça login para comentar.');
      return;
    }
    if (comentandoEm.has(p.id)) return;

    const input = card.querySelector('input[type="text"]');
    const texto = norm(input?.value || '').trim();
    if (!texto) return;

    const rep = replyState[p.id] || null;
    const novoComentario = {
      id: `c_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      alterId: meu,
      ownerUid: uid,
      text: texto,
      replyTo: rep?.replyToAlterId || null,
      ts: Date.now()
    };

    comentandoEm.add(p.id);
    const btnComentar = card.querySelector('[data-acao="comentar"]');
    if (btnComentar) btnComentar.disabled = true;

    try {
      if (window.CEL_CLOUD?.addPostComment) {
        await window.CEL_CLOUD.addPostComment(p.id, novoComentario);
      } else {
        await col()
          .doc(p.id)
          .update({
            autor: meu,
            commentsThread: firebase.firestore.FieldValue.arrayUnion(novoComentario)
          });
      }

      delete replyState[p.id];
      if (input) input.value = '';
      window.registrar?.((w) => {
        w.comentou[p.alter] = (w.comentou[p.alter] || 0) + 1;
      });
      window.som?.('curtir');
      marca = '';
      desenhar();
    } catch (err) {
      console.warn('[mural] comentar:', err);
      alert(formatarErroFirestore(err, 'Não foi possível comentar'));
    } finally {
      comentandoEm.delete(p.id);
      if (btnComentar) btnComentar.disabled = false;
    }
  }

  $('feed')?.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-acao]');
    if (!b) return;
    const card = b.closest('.post');
    const p = posts.find((x) => x.id === card?.dataset.id);
    const meu = window.CEL?.state?.frontingId;
    if (!p || !meu) return;

    const acao = b.dataset.acao;

    if (acao === 'responder') {
      replyState[p.id] = { replyToAlterId: b.dataset.alvo };
      marca = '';
      desenhar();
      $('feed')?.querySelector(`.post[data-id="${CSS.escape(p.id)}"] input[type="text"]`)?.focus();
      return;
    }

    if (acao === 'cancelar-resp') {
      delete replyState[p.id];
      marca = '';
      desenhar();
      return;
    }

    if (acao === 'comentar') {
      await enviarComentario(card, p, meu);
      return;
    }

    if (acao === 'descomentar') {
      const isLegacy = b.dataset.legacy === '1';
      try {
        if (isLegacy) {
          await col()
            .doc(p.id)
            .update({ autor: meu, ['comments.' + meu]: firebase.firestore.FieldValue.delete() });
        } else {
          const cid = b.dataset.cid;
          const atualizado = (p.commentsThread || []).filter((c) => c.id !== cid);
          await col().doc(p.id).update({ autor: meu, commentsThread: atualizado });
        }
      } catch (err) {
        console.warn('[mural] descomentar:', err);
        alert(formatarErroFirestore(err, 'Não foi possível apagar o comentário'));
      }
      return;
    }

    if (acao === 'apagar') {
      if (!confirm('Apagar este post?')) return;
      try {
        await col().doc(p.id).delete();
      } catch (err) {
        console.warn('[mural] apagar:', err);
        alert(formatarErroFirestore(err, 'Não foi possível apagar o post'));
      }
      return;
    }

    if (acao === 'like') {
      const uid = eu();
      if (!uid) return;
      const F = firebase.firestore.FieldValue;
      const likes = Array.isArray(p.likes) ? p.likes : [];
      const jaCurtiu = likes.includes(meu);
      window.registrar?.((w) => {
        w.curtiu[p.alter] = jaCurtiu ? 0 : 1;
      });
      try {
        await col()
          .doc(p.id)
          .update({ likes: jaCurtiu ? F.arrayRemove(meu) : F.arrayUnion(meu) });
      } catch (err) {
        console.warn('[mural] like:', err);
      }
    }
  });

  $('feed')?.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' || e.shiftKey) return;
    const inp = e.target;
    if (!inp?.matches?.('.post input[type="text"]')) return;
    e.preventDefault();
    const card = inp.closest('.post');
    const p = posts.find((x) => x.id === card?.dataset.id);
    const meu = window.CEL?.state?.frontingId;
    if (card && p && meu) enviarComentario(card, p, meu);
  });

  $('postForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (publicandoPost) return;

    const text = norm($('postText')?.value || '').trim();
    const meu = window.CEL?.state?.frontingId;
    const uid = eu();
    const img = ($('postFoto')?.value || '').trim();
    const dur = Math.min(24, Math.max(1, Number($('postDur')?.value) || 12));

    if ((!text && !img) || !meu || !uid) return;
    if (img && !/^https?:\/\//i.test(img)) {
      alert('O link da foto precisa começar com http.');
      return;
    }

    publicandoPost = true;
    const submitBtn = $('postForm')?.querySelector('button[type="submit"]');
    if (submitBtn) submitBtn.disabled = true;

    const ts = Date.now();
    const docId = `${1e13 - ts}_${meu}`;
    const payload = {
      alter: meu,
      ownerUid: uid,
      text,
      ts,
      dur,
      img,
      likes: [],
      commentsThread: []
    };

    try {
      await col().doc(docId).set(payload);
      window.registrar?.((w) => {
        w.posts++;
      });
      if ($('postText')) $('postText').value = '';
      if ($('postFoto')) $('postFoto').value = '';
      window.som?.('novo');
      window.CEL_CONTADORES?.refresh?.();
    } catch (err) {
      console.warn('[mural] publicar:', err);
      alert(formatarErroFirestore(err, 'Não foi possível publicar'));
    } finally {
      publicandoPost = false;
      if (submitBtn) submitBtn.disabled = false;
    }
  });

  // Listener seguro do Mural (não dispara re-render se aba estiver oculta)
  setInterval(() => {
    const uid = eu();
    const muralHidden = $('tab-mural')?.classList.contains('hidden');
    if (!uid || muralHidden) return;

    if (!parar) {
      parar = col()
        .limit(50)
        .onSnapshot(
          (q) => {
            const agora = Date.now();
            q.docs
              .filter((d) => fim(d.data()) <= agora && d.data()?.ownerUid === uid)
              .forEach((d) => d.ref.delete().catch(() => {}));
            posts = q.docs.map((d) => ({ id: d.id, ...d.data() }));
            marca = '';
          },
          (err) => {
            console.warn('[mural] snapshot:', err);
            parar = null;
          }
        );
    }

    const meu = window.CEL?.state?.frontingId;
    cuidarEmojis();
    const nova = JSON.stringify([
      meu,
      emojis,
      Math.floor(Date.now() / 60000),
      posts.map((p) => ({
        id: p.id,
        ts: p.ts,
        dur: p.dur,
        likes: p.likes?.length || 0,
        c: p.commentsThread?.length || 0
      })),
      matches(meu).map((a) => a.id),
      replyState
    ]);
    if (nova === marca) return;
    marca = nova;
    desenhar();
  }, 1200);

  $('frontingSelect')?.addEventListener('change', () => {
    marca = '';
    desenhar();
  });

  window.CEL_MURAL = {
    emojiDe: (id) => rosto(id),
    refresh: () => {
      marca = '';
      desenhar();
    }
  };
})();
