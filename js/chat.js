/**
 * CELESTIALS — Módulo de Matches, Intenções e Chat
 * Fase 3: Gestão de intenções mútuas, humor/recado por alter na frente,
 * confirmação de leitura (★), indicador digitando..., não lidas, desfazer match
 * com devolução ao Discover, aviso MSN do Encontro às Cegas e limpeza de listeners.
 */
(function () {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const escapeHtml = (s) =>
    String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    }[c]));

  const INTENTIONS = [
    'Amizade',
    'Relação platônica',
    'QPR',
    'Alterous',
    'Namoro',
    'Família',
    'Algo casual'
  ];

  const BLIND_SYSTEMS = new Set(['ix', 'corvideus', 'leciel', 'IX / Nihility', 'Corvideus', 'Le Ciel']);

  const normalizeText = (v) => (typeof v === 'string' ? v.normalize('NFC') : '');
  const chatKey = (a, b) => [String(a || ''), String(b || '')].sort().join('__');
  const eu = () => (firebase.apps.length ? firebase.auth().currentUser?.uid : null);
  const db = () => firebase.firestore();
  const D = () => window.CEL?.data || { alters: [], swipes: {}, chats: {} };
  const S = () => window.CEL?.state || {};
  const getAlter = (id) => D().alters.find((a) => a.id === id) || null;

  // Injeta indicador "digitando..." acima do formulário do chat se não existir
  const chatForm = $('chatForm');
  let avisoDigitando = $('chatDigitandoAviso');
  if (!avisoDigitando && chatForm) {
    avisoDigitando = document.createElement('div');
    avisoDigitando.id = 'chatDigitandoAviso';
    avisoDigitando.className = 'digitando hidden';
    avisoDigitando.innerHTML = 'digitando<i>.</i><i>.</i><i>.</i>';
    chatForm.before(avisoDigitando);
  }

  // Injeta faixa de intenções no topo do modal de chat se não existir
  let intentsBanner = $('chatIntentsBanner');
  if (!intentsBanner && $('chatModal')) {
    const recadoEl = $('recadoOutro');
    intentsBanner = document.createElement('div');
    intentsBanner.id = 'chatIntentsBanner';
    intentsBanner.className = 'humor-bar hidden';
    intentsBanner.style.gap = '6px';
    intentsBanner.style.flexWrap = 'wrap';
    if (recadoEl && recadoEl.parentElement) {
      recadoEl.insertAdjacentElement('afterend', intentsBanner);
    }
  }

  let chaveAtiva = null;
  let unsubStatus = null;
  let unsubChatDoc = null;
  let unsubBlind = null;
  let outroLido = 0;
  let digitouEm = 0;
  let ultimoSinal = null;
  let meuEnvio = 0;
  let meuLido = 0;
  let savingIntent = false;
  let undoingMatch = false;
  let lastBlindFlashKey = '';

  const lidos = {};
  const intentsCache = {};
  const statusPeerCache = {};
  const ouvindoStatusEu = {};
  const ouvindoChatDoc = {};
  const vistas = new Set();
  const inicio = Date.now();
  let alterAnterior = null;

  const mensagens = (k = chaveAtiva) => (k ? D().chats[k] || [] : []);

  const gravarStatus = (dados, k = chaveAtiva) => {
    if (!k || !eu()) return Promise.resolve();
    const payload = {};
    if ('humor' in dados) payload.humor = normalizeText(dados.humor).slice(0, 60);
    if ('recado' in dados) payload.recado = normalizeText(dados.recado).slice(0, 60);
    if ('digitando' in dados) payload.digitando = Number(dados.digitando) || 0;
    if ('lido' in dados) payload.lido = Number(dados.lido) || 0;
    payload.updatedAt = Date.now();

    return db()
      .doc(`chats/${k}/status/${eu()}`)
      .set(payload, { merge: true })
      .catch((err) => {
        console.warn('[CELESTIALS] gravarStatus:', err);
      });
  };

  function garantirChatDoc(k) {
    if (!k || !eu()) return Promise.resolve();
    const [alterA, alterB] = k.split('__');
    const dono = (id) => getAlter(id)?.ownerUid;
    const uids = Array.from(new Set([dono(alterA), dono(alterB), eu()].filter(Boolean)));
    return db()
      .doc(`chats/${k}`)
      .set({ alterA, alterB, uids }, { merge: true })
      .catch((err) => {
        console.warn('[CELESTIALS] garantirChatDoc:', err);
      });
  }

  function atualizarEstrelas() {
    const container = $('chatMessagesContainer');
    if (!container || !chaveAtiva) return;
    const lista = mensagens();
    container.querySelectorAll('.chat-bubble').forEach((b, i) => {
      if (!b.classList.contains('me') || !lista[i] || lista[i].ts > outroLido || b.querySelector('.visto')) return;
      b.querySelector('.chat-time')?.insertAdjacentHTML(
        'beforeend',
        '<span class="visto" title="Visto">★</span>'
      );
    });
  }

  const msgContainer = $('chatMessagesContainer');
  if (msgContainer) {
    new MutationObserver(atualizarEstrelas).observe(msgContainer, { childList: true });
  }

  function renderIntentsBanner(k) {
    if (!intentsBanner) return;
    const list = Array.isArray(intentsCache[k]) ? intentsCache[k] : [];
    if (!k || !list.length) {
      intentsBanner.innerHTML = '';
      intentsBanner.classList.add('hidden');
      return;
    }
    intentsBanner.innerHTML =
      '<span class="field-label">INTENÇÕES:</span> ' +
      list.map((it) => `<span class="status-tag">${escapeHtml(normalizeText(it))}</span>`).join(' ');
    intentsBanner.classList.remove('hidden');
  }

  // ===== HUMOR E RECADO DO ALTER NA FRENTE =====
  const chaveEstado = () => `celestials_estado_${S().frontingId || 'none'}`;
  const lerEstado = () => {
    try {
      return JSON.parse(localStorage.getItem(chaveEstado())) || {};
    } catch (_) {
      return {};
    }
  };

  const salvarEstado = () => {
    const me = S().frontingId;
    if (!me || !eu()) return;
    const d = {
      humor: normalizeText($('meuHumor')?.value || '').trim(),
      recado: normalizeText($('meuRecado')?.value || '')
    };
    try {
      localStorage.setItem(chaveEstado(), JSON.stringify(d));
    } catch (_) {}

    const sw = D().swipes || {};
    const meAlter = getAlter(me);
    D()
      .alters.filter(
        (a) =>
          a.id !== me &&
          (sw[me]?.[a.id] === 'like' || sw[me]?.[a.id] === 'super') &&
          (sw[a.id]?.[me] === 'like' || sw[a.id]?.[me] === 'super') &&
          (!meAlter || !window.ehMenor || window.ehMenor(a) === window.ehMenor(meAlter))
      )
      .forEach(async (a) => {
        const k = chatKey(me, a.id);
        await garantirChatDoc(k);
        await gravarStatus(d, k);
      });
  };

  $('meuRecado')?.addEventListener('change', salvarEstado);
  $('meuHumor')?.addEventListener('change', salvarEstado);

  // ===== MODAL DE INTENÇÕES DO MATCH =====
  function abrirModalIntencoes(peerId) {
    const me = S().frontingId;
    const peer = getAlter(peerId);
    if (!me || !peer) return;
    const k = chatKey(me, peerId);
    const atuais = new Set(intentsCache[k] || []);

    const backdrop = document.createElement('div');
    backdrop.className = 'modal-backdrop';
    backdrop.innerHTML = `
      <div class="modal-panel" style="max-width:390px;">
        <div class="modal-header">
          <div>
            <h3 class="modal-title">INTENÇÕES</h3>
            <p class="modal-sub">Com ${escapeHtml(peer.name)} (escolha ao menos 1)</p>
          </div>
          <button type="button" class="btn btn-sm" data-close>X</button>
        </div>
        <div class="modal-body">
          <div class="chip-row" data-chips></div>
          <div class="alert-error hidden" data-err></div>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn btn-primary" style="flex:1;" data-save>SALVAR</button>
        </div>
      </div>`;

    const errEl = backdrop.querySelector('[data-err]');
    const showErr = (msg) => {
      if (!errEl) return;
      errEl.textContent = msg;
      errEl.classList.remove('hidden');
    };

    const chipsBox = backdrop.querySelector('[data-chips]');
    INTENTIONS.forEach((opt) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `chip ${atuais.has(opt) ? 'active' : ''}`;
      btn.textContent = opt;
      btn.onclick = () => {
        if (atuais.has(opt)) atuais.delete(opt);
        else atuais.add(opt);
        btn.classList.toggle('active', atuais.has(opt));
        errEl?.classList.add('hidden');
      };
      chipsBox.appendChild(btn);
    });

    backdrop.querySelector('[data-close]').onclick = () => backdrop.remove();
    backdrop.querySelector('[data-save]').onclick = async () => {
      if (savingIntent) return;
      const lista = Array.from(atuais);
      if (!lista.length) {
        showErr('Escolha ao menos 1 intenção para este match.');
        return;
      }
      savingIntent = true;
      const saveBtn = backdrop.querySelector('[data-save]');
      if (saveBtn) saveBtn.disabled = true;

      try {
        await garantirChatDoc(k);
        if (window.CEL_CLOUD?.saveIntentions) {
          await window.CEL_CLOUD.saveIntentions(me, peerId, lista);
        } else {
          const [alterA, alterB] = k.split('__');
          const uids = Array.from(new Set([getAlter(alterA)?.ownerUid, getAlter(alterB)?.ownerUid, eu()].filter(Boolean)));
          await db()
            .doc(`chats/${k}`)
            .set({ alterA, alterB, uids, intents: lista, updatedAt: Date.now() }, { merge: true });
        }
        intentsCache[k] = lista.slice();
        renderIntentsBanner(k);
        window.som?.('curtir');
        backdrop.remove();
      } catch (err) {
        const code = err?.code || '';
        const isPerm = code === 'permission-denied' || /permission/i.test(err?.message || '');
        showErr(
          isPerm
            ? 'Permissão negada ao salvar intenções (verifique regras do chat/match).'
            : 'Falha ao salvar intenções. Tente novamente.'
        );
      } finally {
        savingIntent = false;
        if (saveBtn) saveBtn.disabled = false;
      }
    };

    document.body.appendChild(backdrop);
  }

  // ===== DESFAZER MATCH + DEVOLVER AO DISCOVER =====
  function limparEstadoDoPar(meId, peerId) {
    const k = chatKey(meId, peerId);
    const idAB = `${meId}__${peerId}`;
    const idBA = `${peerId}__${meId}`;

    if (ouvindoStatusEu[k]) {
      try { ouvindoStatusEu[k](); } catch (_) {}
      delete ouvindoStatusEu[k];
    }
    if (ouvindoChatDoc[k]) {
      try { ouvindoChatDoc[k](); } catch (_) {}
      delete ouvindoChatDoc[k];
    }
    if (chaveAtiva === k) {
      if (unsubStatus) { try { unsubStatus(); } catch (_) {} unsubStatus = null; }
      if (unsubChatDoc) { try { unsubChatDoc(); } catch (_) {} unsubChatDoc = null; }
      chaveAtiva = null;
    }

    delete lidos[k];
    delete intentsCache[k];
    delete statusPeerCache[k];

    const data = D();
    if (data.swipes) {
      if (data.swipes[meId]) delete data.swipes[meId][peerId];
      if (data.swipes[peerId]) delete data.swipes[peerId][meId];
    }
    if (data.chats) delete data.chats[k];

    try {
      const raw = JSON.parse(localStorage.getItem('celestials_local_backup_v1') || 'null');
      if (raw && typeof raw === 'object') {
        if (raw.swipes) {
          if (raw.swipes[meId]) delete raw.swipes[meId][peerId];
          if (raw.swipes[peerId]) delete raw.swipes[peerId][meId];
        }
        if (raw.chats) delete raw.chats[k];
        localStorage.setItem('celestials_local_backup_v1', JSON.stringify(raw));
      }
    } catch (_) {}

    if (window.CEL?.state) {
      if (window.CEL.state.activeChatPeerId === peerId) {
        window.CEL.state.activeChatPeerId = null;
      }
      window.CEL.state.deckIndex = 0;
      window.CEL.state.deckOrderSeed = String(Date.now());
    }

    window.dispatchEvent(
      new CustomEvent('celestials:match-undone', {
        detail: { alterA: meId, alterB: peerId, chatKey: k, swipeIds: [idAB, idBA] }
      })
    );
  }

  async function desfazerMatchAtual() {
    if (undoingMatch) return;
    const meId = S().frontingId;
    const peerId = S().activeChatPeerId;
    if (!meId || !peerId) return;

    const peer = getAlter(peerId);
    if (!confirm(`Desfazer o match com ${peer?.name || 'este perfil'}? Ele voltará ao Discover.`)) return;

    undoingMatch = true;
    const btn = $('btnDesfazer');
    if (btn) btn.disabled = true;

    try {
      if (window.CEL_CLOUD?.undoMatch && eu()) {
        await window.CEL_CLOUD.undoMatch(meId, peerId);
      } else if (eu()) {
        const k = chatKey(meId, peerId);
        const batch = db().batch();
        batch.delete(db().doc(`swipes/${meId}__${peerId}`));
        batch.delete(db().doc(`swipes/${peerId}__${meId}`));
        batch.delete(db().doc(`chats/${k}`));
        await batch.commit();
      }
      limparEstadoDoPar(meId, peerId);
      $('chatModal')?.classList.add('hidden');
      window.som?.('passar');
    } catch (err) {
      console.warn('[CELESTIALS] desfazerMatch:', err);
      alert('Não foi possível desfazer o match agora.');
    } finally {
      undoingMatch = false;
      if (btn) btn.disabled = false;
    }
  }

  $('btnDesfazer')?.addEventListener('click', desfazerMatchAtual);

  // ===== NOTIFICAÇÃO MSN — ENCONTRO ÀS CEGAS =====
  function iniciarMonitorBlindMsn() {
    if (!eu() || unsubBlind) return;
    unsubBlind = db()
      .collection('blind_dates')
      .limit(30)
      .onSnapshot(
        (snap) => {
          const meId = S().frontingId;
          const me = getAlter(meId);
          if (!me || !BLIND_SYSTEMS.has(me.system)) return;

          const agora = Date.now();
          const ativo = snap.docs
            .map((d) => ({ id: d.id, ...d.data() }))
            .find((b) => (b.expiresAt || 0) > agora && (b.alterA === meId || b.alterB === meId));
          if (!ativo) return;

          const key = `${ativo.id}_${ativo.updatedAt || ativo.expiresAt}`;
          if (key === lastBlindFlashKey) return;
          lastBlindFlashKey = key;

          window.som?.('msg');
          const abaMural = document.querySelector('.nav-btn[data-tab="mural"]');
          if (abaMural && $('tab-mural')?.classList.contains('hidden')) {
            abaMural.classList.remove('msn-blink');
            void abaMural.offsetWidth;
            abaMural.classList.add('msn-blink');
            setTimeout(() => abaMural.classList.remove('msn-blink'), 4500);
          }

          const toastEl = $('toast');
          if (toastEl) {
            const ult = Array.isArray(ativo.emojis) && ativo.emojis.length ? ativo.emojis[ativo.emojis.length - 1] : '✦';
            toastEl.textContent = `MSN // Encontro às Cegas ${ult} (2h)`;
            toastEl.classList.remove('hidden');
            setTimeout(() => toastEl.classList.add('hidden'), 2600);
          }
        },
        () => {
          unsubBlind = null;
        }
      );
  }

  // ===== BOTÃO DE SOM =====
  const somLigado = () => {
    try {
      return localStorage.getItem('celestials_som') === '1';
    } catch (_) {
      return false;
    }
  };
  const atualizarRotuloSom = () => {
    const btn = $('btnSom');
    if (btn) btn.textContent = `SOM: ${somLigado() ? 'LIGADO' : 'DESLIGADO'}`;
  };
  $('btnSom')?.addEventListener('click', () => {
    try {
      localStorage.setItem('celestials_som', somLigado() ? '0' : '1');
    } catch (_) {}
    atualizarRotuloSom();
    window.som?.('novo');
  });
  atualizarRotuloSom();

  // ===== LOOP DE SINCRONIZAÇÃO LEVE (SEM RE-RENDER DE INPUTS) =====
  setInterval(() => {
    if (!eu()) return;
    const state = S();
    const data = D();
    if (!state.frontingId) return;

    iniciarMonitorBlindMsn();

    // Carrega humor/recado ao trocar alter na frente
    if (state.frontingId !== alterAnterior) {
      alterAnterior = state.frontingId;
      const est = lerEstado();
      if ($('meuHumor')) $('meuHumor').value = est.humor || '';
      if ($('meuRecado')) $('meuRecado').value = est.recado || '';
    }

    const meusIds = data.alters.filter((a) => a.system === state.loggedSystem).map((a) => a.id);
    let tocar = false;

    Object.entries(data.chats || {}).forEach(([k, lista]) => {
      if (!ouvindoStatusEu[k]) {
        ouvindoStatusEu[k] = db()
          .doc(`chats/${k}/status/${eu()}`)
          .onSnapshot(
            (d) => {
              lidos[k] = d.data()?.lido || 0;
            },
            () => {
              delete ouvindoStatusEu[k];
            }
          );
      }
      (lista || []).forEach((m) => {
        const mid = `${k}_${m.ts}_${m.senderId}`;
        if (vistas.has(mid)) return;
        vistas.add(mid);
        if (m.ts > inicio && !meusIds.includes(m.senderId)) tocar = true;
      });
    });

    if (tocar) window.som?.('msg');

    // Atualiza cards da lista de matches (não lidas + intenções + status)
    let temNaoLida = false;
    $('matchesList')
      ?.querySelectorAll('.open-chat-btn')
      .forEach((btn) => {
        const peerId = btn.dataset.id;
        const k = chatKey(state.frontingId, peerId);
        const ultimaPeer = (data.chats[k] || []).filter((m) => m.senderId === peerId).pop();
        const nova = !!ultimaPeer && lidos[k] !== undefined && ultimaPeer.ts > lidos[k];
        temNaoLida = temNaoLida || nova;

        const card = btn.closest('.item-card');
        const nomeEl = card?.querySelector('.item-name');
        if (nomeEl) {
          const dot = nomeEl.querySelector('.nao-lida');
          if (nova && !dot) nomeEl.insertAdjacentHTML('beforeend', '<span class="nao-lida" title="Não lida"></span>');
          if (!nova && dot) dot.remove();
        }

        const metaEl = card?.querySelector('.item-meta');
        const st = statusPeerCache[k];
        const ints = intentsCache[k];
        const parts = [];
        if (st?.humor) parts.push(`HUMOR: ${st.humor}`);
        if (st?.recado) parts.push(`RECADO: ${st.recado}`);
        if (Array.isArray(ints) && ints.length) parts.push(`INTENÇÕES: ${ints.join(', ')}`);
        if (metaEl && parts.length) {
          metaEl.textContent = parts.join(' • ');
        }

        const actions = card?.querySelector('.item-actions');
        if (actions && !actions.querySelector('.open-intents-btn')) {
          const iBtn = document.createElement('button');
          iBtn.type = 'button';
          iBtn.className = 'btn btn-sm open-intents-btn';
          iBtn.textContent = 'INTENÇÕES';
          iBtn.onclick = () => abrirModalIntencoes(peerId);
          actions.appendChild(iBtn);
        }
      });

    const abaMatches = document.querySelector('.nav-btn[data-tab="matches"]');
    if (abaMatches) {
      const marca = abaMatches.querySelector('.nao-lida');
      if (temNaoLida && !marca) abaMatches.insertAdjacentHTML('beforeend', '<span class="nao-lida"></span>');
      if (!temNaoLida && marca) marca.remove();
    }

    // Monitora o chat aberto no modal
    const aberto = !$('chatModal')?.classList.contains('hidden') && state.activeChatPeerId;
    const novaChave = aberto ? chatKey(state.frontingId, state.activeChatPeerId) : null;

    if (novaChave !== chaveAtiva) {
      if (unsubStatus) { try { unsubStatus(); } catch (_) {} unsubStatus = null; }
      if (unsubChatDoc) { try { unsubChatDoc(); } catch (_) {} unsubChatDoc = null; }
      chaveAtiva = novaChave;
      outroLido = 0;
      digitouEm = 0;
      ultimoSinal = null;
      meuLido = 0;

      if ($('humorOutro')) $('humorOutro').textContent = '';
      if ($('recadoOutro')) {
        $('recadoOutro').textContent = '';
        $('recadoOutro').classList.add('hidden');
      }
      renderIntentsBanner(null);

      if (chaveAtiva) {
        garantirChatDoc(chaveAtiva);
        gravarStatus(lerEstado());
        renderIntentsBanner(chaveAtiva);
      }
    }

    if (chaveAtiva && !unsubChatDoc) {
      unsubChatDoc = db()
        .doc(`chats/${chaveAtiva}`)
        .onSnapshot(
          (d) => {
            if (d.exists && Array.isArray(d.data().intents)) {
              intentsCache[chaveAtiva] = d.data().intents.map((x) => normalizeText(x));
              renderIntentsBanner(chaveAtiva);
            }
          },
          () => {
            unsubChatDoc = null;
          }
        );
    }

    if (chaveAtiva && !unsubStatus) {
      unsubStatus = db()
        .collection(`chats/${chaveAtiva}/status`)
        .onSnapshot(
          (q) => {
            q.forEach((d) => {
              if (d.id === eu()) return;
              const v = d.data() || {};
              statusPeerCache[chaveAtiva] = v;
              if ($('recadoOutro')) {
                $('recadoOutro').textContent = v.recado ? `RECADO: ${normalizeText(v.recado)}` : '';
                $('recadoOutro').classList.toggle('hidden', !v.recado);
              }
              if ($('humorOutro')) {
                $('humorOutro').textContent = v.humor ? `HUMOR: ${normalizeText(v.humor)}` : '';
              }
              outroLido = v.lido || 0;
              if (ultimoSinal !== null && v.digitando !== ultimoSinal) {
                digitouEm = v.digitando ? Date.now() : 0;
              }
              ultimoSinal = v.digitando || 0;
            });
            atualizarEstrelas();
          },
          () => {
            unsubStatus = null;
          }
        );
    }

    avisoDigitando?.classList.toggle('hidden', !chaveAtiva || Date.now() - digitouEm > 4000);

    if (chaveAtiva && !document.hidden) {
      const ultimaRecebida = mensagens().filter((m) => m.senderId !== state.frontingId).pop();
      if (ultimaRecebida && ultimaRecebida.ts > meuLido) {
        meuLido = ultimaRecebida.ts;
        gravarStatus({ lido: ultimaRecebida.ts });
      }
    }
  }, 1000);

  $('chatMessageInput')?.addEventListener('input', () => {
    if (Date.now() - meuEnvio < 2000) return;
    meuEnvio = Date.now();
    gravarStatus({ digitando: meuEnvio });
  });

  chatForm?.addEventListener('submit', () => {
    meuEnvio = 0;
    gravarStatus({ digitando: 0 });
  });
})();
