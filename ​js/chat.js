  (function () {
  const $ = (id) => document.getElementById(id);
  const aviso = document.createElement('div');
  aviso.className = 'digitando hidden';
  aviso.innerHTML = 'digitando<i>.</i><i>.</i><i>.</i>';
  $('chatForm').before(aviso);

  let chave = null, parar = null, outroLido = 0, digitouEm = 0, ultimoSinal = null, meuEnvio = 0, meuLido = 0;
  const eu = () => firebase.apps.length && firebase.auth().currentUser?.uid;
  const gravar = (dados) => {
    if (chave && eu()) firebase.firestore().doc(`chats/${chave}/status/${eu()}`)
      .set(dados, { merge: true }).catch(() => {});
  };
  const mensagens = () => window.CEL?.data.chats[chave] || [];

  function estrelas() {
    const lista = mensagens();
    $('chatMessagesContainer').querySelectorAll('.chat-bubble').forEach((b, i) => {
      if (!b.classList.contains('me') || !lista[i] || lista[i].ts > outroLido || b.querySelector('.visto')) return;
      b.querySelector('.chat-time').insertAdjacentHTML('beforeend', '<span class="visto" title="Visto">★</span>');
    });
  }
  new MutationObserver(estrelas).observe($('chatMessagesContainer'), { childList: true });

  const v0 = (d) => d.data();
  function criarChat() {
    const [alterA, alterB] = chave.split('__');
    const dono = (id) => window.CEL.data.alters.find((a) => a.id === id)?.ownerUid;
    firebase.firestore().doc('chats/' + chave).set({ alterA, alterB, uids: [dono(alterA), dono(alterB)] }).catch(() => {});
  }
  const paraChats = (dados) => {
    const { state, data } = window.CEL;
    const chats = new Set(Object.keys(data.chats).filter((k) => k.split('__').includes(state.frontingId)));
    if (chave) chats.add(chave);
    chats.forEach((k) => firebase.firestore().doc(`chats/${k}/status/${eu()}`).set(dados, { merge: true }).catch(() => {}));
  };
  const chaveEstado = () => 'celestials_estado_' + window.CEL.state.frontingId;
  const lerEstado = () => { try { return JSON.parse(localStorage.getItem(chaveEstado())) || {}; } catch (_) { return {}; } };
  const salvarEstado = () => {
    const d = { humor: $('meuHumor').value.trim(), recado: $('meuRecado').value };
    try { localStorage.setItem(chaveEstado(), JSON.stringify(d)); } catch (_) {}
    const { state, data } = window.CEL, me = state.frontingId, sw = data.swipes;
    data.alters.filter((a) => sw[me]?.[a.id] === 'like' && sw[a.id]?.[me] === 'like').forEach(async (a) => {
      const k = [me, a.id].sort().join('__'), dono = (id) => data.alters.find((x) => x.id === id)?.ownerUid, [alterA, alterB] = k.split('__');
      await firebase.firestore().doc('chats/' + k).set({ alterA, alterB, uids: [dono(alterA), dono(alterB)] }).catch(() => {});
      firebase.firestore().doc(`chats/${k}/status/${eu()}`).set(d, { merge: true }).catch(() => {});
    });
  };
  $('meuRecado').addEventListener('change', salvarEstado);
  $('meuHumor').addEventListener('change', salvarEstado);
  let deQuem = null;
  setInterval(() => {
    const id = window.CEL.state.frontingId;
    if (!id || id === deQuem) return;
    deQuem = id;
    const d = lerEstado();
    $('meuHumor').value = d.humor || ''; $('meuRecado').value = d.recado || '';
  }, 1000);

  // não lidas e som
  const lidos = {}, ouvindo = {}, vistas = new Set(), inicio = Date.now();
  const somLigado = () => { try { return localStorage.getItem('celestials_som') === '1'; } catch (_) { return false; } };
  const rotulo = () => { $('btnSom').textContent = 'SOM: ' + (somLigado() ? 'LIGADO' : 'DESLIGADO'); };
  $('btnSom').addEventListener('click', () => {
    try { localStorage.setItem('celestials_som', somLigado() ? '0' : '1'); } catch (_) {}
    rotulo(); som('novo');
  });
  rotulo();

  setInterval(() => {
    if (!eu()) return;
    const { state, data } = window.CEL;
    const meus = data.alters.filter((a) => a.system === state.loggedSystem).map((a) => a.id);
    let tocar = false;
    Object.entries(data.chats).forEach(([k, lista]) => {
      if (!ouvindo[k]) ouvindo[k] = firebase.firestore().doc(`chats/${k}/status/${eu()}`)
        .onSnapshot((d) => { lidos[k] = d.data()?.lido || 0; }, () => { delete ouvindo[k]; });
      lista.forEach((m) => {
        const id = k + m.ts + m.senderId;
        if (vistas.has(id)) return;
        vistas.add(id);
        if (m.ts > inicio && !meus.includes(m.senderId)) tocar = true;
      });
    });
    if (tocar) som('msg');
    let algum = false;
    $('matchesList').querySelectorAll('.open-chat-btn').forEach((b) => {
      const k = [state.frontingId, b.dataset.id].sort().join('__');
      const ultima = (data.chats[k] || []).filter((m) => m.senderId === b.dataset.id).pop();
      const nova = !!ultima && lidos[k] !== undefined && ultima.ts > lidos[k];
      algum = algum || nova;
      const nome = b.closest('.item-card').querySelector('.item-name');
      const ponto = nome.querySelector('.nao-lida');
      if (nova && !ponto) nome.insertAdjacentHTML('beforeend', '<span class="nao-lida" title="Não lida"></span>');
      if (!nova && ponto) ponto.remove();
    });
    const aba = document.querySelector('.nav-btn[data-tab="matches"]');
    const marca = aba.querySelector('.nao-lida');
    if (algum && !marca) aba.insertAdjacentHTML('beforeend', '<span class="nao-lida"></span>');
    if (!algum && marca) marca.remove();
  }, 1000);

  setInterval(() => {
    const s = window.CEL?.state;
    const aberto = s && !$('chatModal').classList.contains('hidden') && s.activeChatPeerId;
    const nova = aberto ? [s.frontingId, s.activeChatPeerId].sort().join('__') : null;
    if (nova !== chave) {
      if (parar) parar();
      chave = nova; parar = null; outroLido = 0; digitouEm = 0; ultimoSinal = null; meuLido = 0;
      $('humorOutro').textContent = '';
      if (chave) gravar(lerEstado());
      $('recadoOutro').textContent = ''; $('recadoOutro').classList.add('hidden');
      if (chave && !mensagens().length) criarChat();
    }
    if (chave && !parar && eu()) {
      parar = firebase.firestore().collection(`chats/${chave}/status`).onSnapshot((q) => {
        q.forEach((d) => {
          if (d.id === eu()) return;
          const v = d.data();
          $('recadoOutro').textContent = v.recado ? 'RECADO: ' + v.recado : '';
          $('recadoOutro').classList.toggle('hidden', !v.recado);
          $('humorOutro').textContent = v.humor ? 'HUMOR: ' + v.humor : '';
          outroLido = v.lido || 0;
          if (ultimoSinal !== null && v.digitando !== ultimoSinal) digitouEm = v.digitando ? Date.now() : 0;
          ultimoSinal = v.digitando || 0;
        });
        estrelas();
      }, () => { parar = null; });
    }
    aviso.classList.toggle('hidden', !chave || Date.now() - digitouEm > 4000);
    if (chave && !document.hidden) {
      const ultima = mensagens().filter((m) => m.senderId !== s.frontingId).pop();
      if (ultima && ultima.ts > meuLido) { meuLido = ultima.ts; gravar({ lido: ultima.ts }); }
    }
  }, 1000);

  $('chatMessageInput').addEventListener('input', () => {
    if (Date.now() - meuEnvio < 2000) return;
    meuEnvio = Date.now(); gravar({ digitando: meuEnvio });
  });
  $('chatForm').addEventListener('submit', () => { meuEnvio = 0; gravar({ digitando: 0 }); });
})();
  
