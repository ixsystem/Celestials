  (function () {
    const $ = (id) => document.getElementById(id);
    const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
    const DOZE = 12 * 3600 * 1000;
    const fim = (p) => p.ts + (p.dur || 12) * 3600000;
    let parar = null, posts = [], marca = '';
    const eu = () => firebase.apps.length && firebase.auth().currentUser?.uid;
    const col = () => firebase.firestore().collection('posts');
    const alter = (id) => window.CEL.data.alters.find((a) => a.id === id);
    const matches = (id) => {
      const sw = window.CEL.data.swipes;
      return window.CEL.data.alters.filter((a) => sw[id]?.[a.id] === 'like' && sw[a.id]?.[id] === 'like' && ehMenor(a) === ehMenor(alter(id)));
    };

    // um emoji secreto e sem repetição para cada alter
    const EMOJIS = [...'🌙⭐🔥🌊🌵🌹🍒🍓🍋🍉🍇🍑🥝🍕🍩🍪🧁🍫🍬🍜🍣🥐☕🧋🔮🗝🕯💎🎲🎭🎧🎸🎹📷📚🧸🎈🎀👑💍🪐☄🌈❄⚡🌋🗻🌅🌌🏰⛺🚀⚓🧭⌛💌🪞🧪'];
    let emojis = {}, pararEmojis = null, sorteando = false;
    const rosto = (id) => EMOJIS.includes(emojis[id]) ? emojis[id] : '❔';
    function cuidarEmojis() {
      const ref = firebase.firestore().doc('mural/emojis');
      if (!pararEmojis) pararEmojis = ref.onSnapshot((d) => { emojis = d.data()?.de || {}; marca = ''; }, () => { pararEmojis = null; });
      const { data, state } = window.CEL;
      if (sorteando || !data.alters.some((a) => a.system === state.loggedSystem && !EMOJIS.includes(emojis[a.id]))) return;
      sorteando = true;
      firebase.firestore().runTransaction(async (t) => {
        const atual = (await t.get(ref)).data()?.de || {}, de = {};
        data.alters.forEach((a) => { if (EMOJIS.includes(atual[a.id])) de[a.id] = atual[a.id]; });
        data.alters.filter((a) => a.system === state.loggedSystem && !de[a.id]).forEach((a) => {
          const livres = EMOJIS.filter((e) => !Object.values(de).includes(e));
          if (livres.length) de[a.id] = livres[Math.random() * livres.length | 0];
        });
        t.set(ref, { de });
      }).catch((e) => console.warn(e)).finally(() => { setTimeout(() => { sorteando = false; }, 3000); });
    }

    function desenhar() {
      const meu = window.CEL.state.frontingId;
      const eumesmo = alter(meu);
      const ids = window.CEL.data.alters.filter((a) => ehMenor(a) === ehMenor(eumesmo)).map((a) => a.id);
      const lista = posts.filter((p) => fim(p) > Date.now() && ids.includes(p.alter) && alter(p.alter));
      const rascunho = {}, foco = document.activeElement?.closest('.post')?.dataset.id;
      $('feed').querySelectorAll('.post input').forEach((i) => { rascunho[i.closest('.post').dataset.id] = i.value; });
      $('feed').innerHTML = lista.map((p) => `<article class="post" data-id="${esc(p.id)}" data-fim="${fim(p)}">
        <div class="item-meta"><span style="font-size:22px">${rosto(p.alter)}</span> ${p.alter === meu ? '(você) ' : ''}• ${new Date(p.ts).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}</div>
        ${p.text ? `<p>${esc(p.text)}</p>` : ''}
        ${p.img ? `<img referrerpolicy="no-referrer" loading="lazy" src="${esc(p.img)}" alt="Foto do post" style="width:100%;max-height:360px;object-fit:contain" />` : ''}
        <div class="field-hint">some em ${Math.floor((fim(p) - Date.now()) / 3600000)}h ${Math.floor((fim(p) - Date.now()) / 60000) % 60}min</div>
        <div style="display:flex;gap:8px">
          <button type="button" class="btn btn-sm ${p.likes.includes(meu) ? 'btn-primary' : ''}" data-acao="like">&#9829; ${p.likes.length}</button>
          ${p.ownerUid === eu() ? '<button type="button" class="btn btn-danger btn-sm" data-acao="apagar">APAGAR</button>' : ''}
        </div>
        ${Object.entries(p.comments || {}).filter(([id]) => ids.includes(id) && alter(id)).map(([id, t]) => `<div class="item-last" style="white-space:normal">↳ <b>${rosto(id)}</b> ${[].concat(t).map(esc).join('<br>↳ ')}${id === meu ? ' <button type="button" class="btn btn-sm" data-acao="descomentar">X</button>' : ''}</div>`).join('')}
        <div style="display:flex;gap:6px"><input type="text" maxlength="200" placeholder="Comentar" /><button type="button" class="btn btn-sm" data-acao="comentar">↳</button></div>
        </article>`).join('') || '<div class="empty-box">Nada por aqui ainda.</div>';
      $('feed').querySelectorAll('.post').forEach((el) => {
        const i = el.querySelector('input');
        if (!i) return;
        i.value = rascunho[el.dataset.id] || '';
        if (el.dataset.id === foco) i.focus();
      });
    }

    $('feed').addEventListener('click', (e) => {
      const b = e.target.closest('[data-acao]');
      if (!b) return;
      const p = posts.find((x) => x.id === b.closest('.post').dataset.id);
      const meu = window.CEL.state.frontingId;
      if (b.dataset.acao === 'comentar' || b.dataset.acao === 'descomentar') {
        const texto = b.dataset.acao === 'comentar' ? b.parentElement.querySelector('input').value.trim() : null;
        if (texto === '') return;
        if (texto !== null) window.registrar?.((w) => { w.comentou[p.alter] = (w.comentou[p.alter] || 0) + 1; });
        col().doc(p.id).update({ autor: meu, ['comments.' + meu]: texto === null ? firebase.firestore.FieldValue.delete() : [...[].concat(p.comments?.[meu] || []), texto].slice(-200) })
          .catch((err) => { console.warn(err); alert('Não foi possível comentar.'); });
      } else if (b.dataset.acao === 'apagar') {
        if (confirm('Apagar este post?')) col().doc(p.id).delete();
      } else {
        const F = firebase.firestore.FieldValue;
        window.registrar?.((w) => { w.curtiu[p.alter] = p.likes.includes(meu) ? 0 : 1; });
        col().doc(p.id).update({ likes: p.likes.includes(meu) ? F.arrayRemove(meu) : F.arrayUnion(meu) });
      }
    });

    $('postForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const text = $('postText').value.trim(), meu = window.CEL.state.frontingId;
      const img = $('postFoto').value.trim(), dur = +$('postDur').value;
      if ((!text && !img) || !meu || !eu()) return;
      if (img && !/^https?:\/\//i.test(img)) { alert('O link da foto precisa começar com http.'); return; }
      const ts = Date.now();
      // id invertido: os mais novos vêm primeiro, sem precisar criar índice
      col().doc((1e13 - ts) + '_' + meu).set({ alter: meu, ownerUid: eu(), text, ts, dur, img, likes: [] })
        .catch((err) => { console.warn(err); alert('Não foi possível publicar.'); $('postText').value = text; });
      window.registrar?.((w) => { w.posts++; });
      $('postText').value = ''; $('postFoto').value = '';
    });

    setInterval(() => {
      if (!eu() || $('tab-mural').classList.contains('hidden')) return;
      if (!parar) parar = col().limit(50).onSnapshot((q) => {
        q.docs.filter((d) => fim(d.data()) <= Date.now()).forEach((d) => d.ref.delete().catch(() => {}));
        posts = q.docs.map((d) => ({ id: d.id, ...d.data() }));
        marca = '';
      }, (err) => { console.warn(err); parar = null; });
      const meu = window.CEL.state.frontingId;
      cuidarEmojis();
      const nova = JSON.stringify([meu, emojis, Math.floor(Date.now() / 60000), posts, matches(meu).map((a) => a.id)]);
      if (nova === marca) return;
      marca = nova;
      desenhar();
      // quem deu match depois passa a ver os posts antigos
    }, 1000);
  })();
  
