/**
 * CELESTIALS — Módulo Pombal (Posts anônimos)
 * Fase 2: Comentários em sequência cronológica (thread linear) com resposta/menção
 * usando o emoji secreto do alter, mantendo compatibilidade com comentários antigos.
 */
(function () {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
  const fim = (p) => p.ts + (p.dur || 12) * 3600000;

  let parar = null;
  let posts = [];
  let marca = '';
  // Estado de resposta ativa: { postId, replyToAlterId, replyToText }
  const replyState = {};

  const eu = () => (firebase.apps.length ? firebase.auth().currentUser?.uid : null);
  const col = () => firebase.firestore().collection('posts');
  const alter = (id) => window.CEL?.data.alters.find((a) => a.id === id) || null;
  const matches = (id) => {
    const sw = window.CEL?.data.swipes || {};
    const me = alter(id);
    if (!me) return [];
    return window.CEL.data.alters.filter(
      (a) =>
        a.id !== id &&
        sw[id]?.[a.id] === 'like' &&
        sw[a.id]?.[id] === 'like' &&
        window.ehMenor(a) === window.ehMenor(me)
    );
  };

  // Emojis secretos (anonimato estrito)
  const EMOJIS = [
    ...'🌙⭐🔥🌊🌵🌹🍒🍓🍋🍉🍇🍑🥝🍕🍩🍪🧁🍫🍬🍜🍣🥐☕🧋🔮🗝🕯💎🎲🎭🎧🎸🎹📷📚🧸🎈🎀👑💍🪐☄🌈❄⚡🌋🗻🌅🌌🏰⛺🚀⚓🧭⌛💌🪞🧪'
  ];
  let emojis = {};
  let pararEmojis = null;
  let sorteando = false;
  const rosto = (id) => (EMOJIS.includes(emojis[id]) ? emojis[id] : '❔');

  function cuidarEmojis() {
    if (!eu()) return;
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
    const { data, state } = window.CEL;
    if (sorteando || !data.alters.some((a) => a.system === state.loggedSystem && !EMOJIS.includes(emojis[a.id]))) {
      return;
    }
    sorteando = true;
    firebase
      .firestore()
      .runTransaction(async (t) => {
        const atual = (await t.get(ref)).data()?.de || {};
        const de = {};
        data.alters.forEach((a) => {
          if (EMOJIS.includes(atual[a.id])) de[a.id] = atual[a.id];
        });
        data.alters
          .filter((a) => a.system === state.loggedSystem && !de[a.id])
          .forEach((a) => {
            const livres = EMOJIS.filter((e) => !Object.values(de).includes(e));
            if (livres.length) de[a.id] = livres[(Math.random() * livres.length) | 0];
          });
        t.set(ref, { de });
      })
      .catch((e) => console.warn(e))
      .finally(() => {
        setTimeout(() => {
          sorteando = false;
        }, 3000);
      });
  }

  // Normaliza comentários antigos (comments.<alterId>) + novos (commentsThread) em ordem cronológica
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
          ts: p.ts + idx + 1,
          legacy: true
        });
      });
    });

    return lista.sort((a, b) => (a.ts || 0) - (b.ts || 0));
  }

  function desenhar() {
    const feed = $('feed');
    if (!feed) return;
    const meu = window.CEL.state.frontingId;
    const eumesmo = alter(meu);
    if (!eumesmo) return;

    const ids = window.CEL.data.alters
      .filter((a) => window.ehMenor(a) === window.ehMenor(eumesmo))
      .map((a) => a.id);

    const lista = posts
      .filter((p) => fim(p) > Date.now() && ids.includes(p.alter) && alter(p.alter))
      .sort((a, b) => b.ts - a.ts);

    const rascunho = {};
    const foco = document.activeElement?.closest('.post')?.dataset.id;
    feed.querySelectorAll('.post input').forEach((i) => {
      rascunho[i.closest('.post').dataset.id] = i.value;
    });

    feed.innerHTML =
      lista
        .map((p) => {
          const likes = Array.isArray(p.likes) ? p.likes : [];
          const thread = obterThread(p, ids);
          const rep = replyState[p.id];

          const threadHtml = thread
            .map((c) => {
              const em = rosto(c.alterId);
              const targetEm = c.replyTo ? rosto(c.replyTo) : null;
              const prefix = targetEm ? `↳ <b>${em}</b> → <b>${targetEm}</b>` : `↳ <b>${em}</b>`;
              const canDel = c.alterId === meu;
              return `
                <div class="item-last" style="white-space:normal;display:flex;align-items:flex-start;justify-content:space-between;gap:6px;padding:4px 6px;border-left:2px solid var(--green-sage);background:rgba(0,0,0,0.12);">
                  <div style="flex:1;min-width:0;word-break:break-word;">
                    ${prefix} ${esc(c.text)}
                  </div>
                  <div style="display:flex;gap:4px;flex-shrink:0;">
                    <button type="button" class="btn btn-sm" data-acao="responder" data-alvo="${esc(c.alterId)}" title="Responder a ${em}">↳</button>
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
                 Respondendo a <b>${rosto(rep.replyToAlterId)}</b>
                 <button type="button" class="btn btn-sm" data-acao="cancelar-resp">X</button>
               </div>`
            : '';

          return `
            <article class="post" data-id="${esc(p.id)}" data-fim="${fim(p)}">
              <div class="item-meta">
                <span style="font-size:22px">${rosto(p.alter)}</span>
                ${p.alter === meu ? '(você) ' : ''}• ${new Date(p.ts).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}
              </div>
              ${p.text ? `<p>${esc(p.text)}</p>` : ''}
              ${p.img ? `<img referrerpolicy="no-referrer" loading="lazy" src="${esc(p.img)}" alt="Foto do post" style="width:100%;max-height:360px;object-fit:contain" />` : ''}
              <div class="field-hint">some em ${Math.floor((fim(p) - Date.now()) / 3600000)}h ${Math.floor((fim(p) - Date.now()) / 60000) % 60}min</div>
              <div style="display:flex;gap:8px">
                <button type="button" class="btn btn-sm ${likes.includes(meu) ? 'btn-primary' : ''}" data-acao="like">&#9829; ${likes.length}</button>
                ${p.ownerUid === eu() ? '<button type="button" class="btn btn-danger btn-sm" data-acao="apagar">APAGAR</button>' : ''}
              </div>
              <div style="display:flex;flex-direction:column;gap:5px;">${threadHtml}</div>
              ${repBadge}
              <div style="display:flex;gap:6px">
                <input type="text" maxlength="200" placeholder="${rep ? 'Responder...' : 'Comentar'}" />
                <button type="button" class="btn btn-sm" data-acao="comentar">↳</button>
              </div>
            </article>`;
        })
        .join('') || '<div class="empty-box">Nada por aqui ainda.</div>';

    feed.querySelectorAll('.post').forEach((el) => {
      const i = el.querySelector('input');
      if (!i) return;
      i.value = rascunho[el.dataset.id] || '';
      if (el.dataset.id === foco) i.focus();
    });

    const totalComentariosAtivos = lista.reduce(
      (acc, p) => acc + obterThread(p, ids).length,
      0
    );
    window.CEL_CONTADORES?.setComentariosCount?.(totalComentariosAtivos);
  }

  $('feed')?.addEventListener('click', (e) => {
    const b = e.target.closest('[data-acao]');
    if (!b) return;
    const card = b.closest('.post');
    const p = posts.find((x) => x.id === card?.dataset.id);
    const meu = window.CEL.state.frontingId;
    if (!p || !meu) return;

    const acao = b.dataset.acao;

    if (acao === 'responder') {
      replyState[p.id] = { replyToAlterId: b.dataset.alvo };
      marca = '';
      desenhar();
      $('feed')?.querySelector(`.post[data-id="${CSS.escape(p.id)}"] input`)?.focus();
      return;
    }

    if (acao === 'cancelar-resp') {
      delete replyState[p.id];
      marca = '';
      desenhar();
      return;
    }

    if (acao === 'comentar') {
      const input = card.querySelector('input');
      const texto = input?.value.trim();
      if (!texto) return;
      const rep = replyState[p.id] || null;
      const novoComentario = {
        id: `c_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        alterId: meu,
        text: texto,
        replyTo: rep?.replyToAlterId || null,
        ts: Date.now()
      };
      delete replyState[p.id];
      input.value = '';
      window.registrar?.((w) => {
        w.comentou[p.alter] = (w.comentou[p.alter] || 0) + 1;
      });
      col()
        .doc(p.id)
        .update({
          autor: meu,
          commentsThread: firebase.firestore.FieldValue.arrayUnion(novoComentario)
        })
        .catch((err) => {
          console.warn(err);
          alert('Não foi possível comentar.');
        });
      return;
    }

    if (acao === 'descomentar') {
      const isLegacy = b.dataset.legacy === '1';
      if (isLegacy) {
        col()
          .doc(p.id)
          .update({ autor: meu, ['comments.' + meu]: firebase.firestore.FieldValue.delete() })
          .catch((err) => console.warn(err));
      } else {
        const cid = b.dataset.cid;
        const atualizado = (p.commentsThread || []).filter((c) => c.id !== cid);
        col()
          .doc(p.id)
          .update({ autor: meu, commentsThread: atualizado })
          .catch((err) => console.warn(err));
      }
      return;
    }

    if (acao === 'apagar') {
      if (confirm('Apagar este post?')) col().doc(p.id).delete();
      return;
    }

    if (acao === 'like') {
      const F = firebase.firestore.FieldValue;
      const likes = Array.isArray(p.likes) ? p.likes : [];
      window.registrar?.((w) => {
        w.curtiu[p.alter] = likes.includes(meu) ? 0 : 1;
      });
      col()
        .doc(p.id)
        .update({ likes: likes.includes(meu) ? F.arrayRemove(meu) : F.arrayUnion(meu) });
    }
  });

  $('postForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const text = $('postText').value.trim();
    const meu = window.CEL.state.frontingId;
    const img = $('postFoto').value.trim();
    const dur = +$('postDur').value;
    if ((!text && !img) || !meu || !eu()) return;
    if (img && !/^https?:\/\//i.test(img)) {
      alert('O link da foto precisa começar com http.');
      return;
    }
    const ts = Date.now();
    col()
      .doc(1e13 - ts + '_' + meu)
      .set({ alter: meu, ownerUid: eu(), text, ts, dur, img, likes: [], commentsThread: [] })
      .catch((err) => {
        console.warn(err);
        alert('Não foi possível publicar.');
        $('postText').value = text;
      });
    window.registrar?.((w) => {
      w.posts++;
    });
    $('postText').value = '';
    $('postFoto').value = '';
  });

  setInterval(() => {
    if (!eu() || $('tab-mural')?.classList.contains('hidden')) return;
    if (!parar) {
      parar = col()
        .limit(50)
        .onSnapshot(
          (q) => {
            q.docs
              .filter((d) => fim(d.data()) <= Date.now())
              .forEach((d) => d.ref.delete().catch(() => {}));
            posts = q.docs.map((d) => ({ id: d.id, ...d.data() }));
            marca = '';
          },
          (err) => {
            console.warn(err);
            parar = null;
          }
        );
    }
    const meu = window.CEL.state.frontingId;
    cuidarEmojis();
    const nova = JSON.stringify([meu, emojis, Math.floor(Date.now() / 60000), posts, matches(meu).map((a) => a.id), replyState]);
    if (nova === marca) return;
    marca = nova;
    desenhar();
  }, 1000);

  window.CEL_MURAL = {
    emojiDe: (id) => rosto(id)
  };
})();
