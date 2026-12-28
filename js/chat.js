/**
 * CELESTIALS — Módulo de Matches, Intenções e Chat
 * Fase 3: Gestão de intenções mútuas, humor/recado por alter na frente,
 * confirmação de leitura (★), indicador digitando..., não lidas e limpeza de listeners.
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

  const chatKey = (a, b) => [a, b].sort().join('__');
  const eu = () => (firebase.apps.length ? firebase.auth().currentUser?.uid : null);
  const db = () => firebase.firestore();
  const D = () => window.CEL.data;
  const S = () => window.CEL.state;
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

  let chaveAtiva = null;
  let unsubStatus = null;
  let outroLido = 0;
  let digitouEm = 0;
  let ultimoSinal = null;
  let meuEnvio = 0;
  let meuLido = 0;

  const lidos = {};
  const intentsCache = {};
  const ouvindoStatusEu = {};
  const vistas = new Set();
  const inicio = Date.now();
  let alterAnterior = null;

  const mensagens = (k = chaveAtiva) => (k ? D().chats[k] || [] : []);

  const gravarStatus = (dados, k = chaveAtiva) => {
    if (!k || !eu()) return;
    db()
      .doc(`chats/${k}/status/${eu()}`)
      .set(dados, { merge: true })
      .catch(() => {});
  };

  function garantirChatDoc(k) {
    if (!k || !eu()) return Promise.resolve();
    const [alterA, alterB] = k.split('__');
    const dono = (id) => getAlter(id)?.ownerUid;
    const uids = [dono(alterA), dono(alterB)].filter(Boolean);
    return db()
      .doc(`chats/${k}`)
      .set({ alterA, alterB, uids }, { merge: true })
      .catch(() => {});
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
      humor: ($('meuHumor')?.value || '').trim(),
      recado: $('meuRecado')?.value || ''
    };
    try {
      localStorage.setItem(chaveEstado(), JSON.stringify(d));
    } catch (_) {}

    const sw = D().swipes;
    D()
      .alters.filter((a) => sw[me]?.[a.id] === 'like' && sw[a.id]?.[me] === 'like')
      .forEach(async (a) => {
        const k = chatKey(me, a.id);
        await garantirChatDoc(k);
        gravarStatus(d, k);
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
        </div>
        <div class="modal-footer">
          <button type="button" class="btn btn-primary" style="flex:1;" data-save>SALVAR</button>
        </div>
      </div>`;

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
      };
      chipsBox.appendChild(btn);
    });

    backdrop.querySelector('[data-close]').onclick = () => backdrop.remove();
    backdrop.querySelector('[data-save]').onclick = async () => {
      const lista = Array.from(atuais);
      if (!lista.length) {
        alert('Escolha ao menos 1 intenção para este match.');
        return;
      }
      await garantirChatDoc(k);
      await db()
        .doc(`chats/${k}`)
        .set({ intents: lista }, { merge: true })
        .catch(() => {});
      intentsCache[k] = lista;
      window.som?.('curtir');
      backdrop.remove();
    };

    document.body.appendChild(backdrop);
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

  // ===== LOOP DE SINCRONIZAÇÃO LEVE =====
  setInterval(() => {
    if (!eu()) return;
    const state = S();
    const data = D();

    // Carrega humor/recado ao trocar alter na frente
    if (state.frontingId && state.frontingId !== alterAnterior) {
      alterAnterior = state.frontingId;
      const est = lerEstado();
      if ($('meuHumor')) $('meuHumor').value = est.humor || '';
      if ($('meuRecado')) $('meuRecado').value = est.recado || '';
    }

    // Monitora mensagens novas para som + bolinha de não lida
    const meusIds = data.alters.filter((a) => a.system === state.loggedSystem).map((a) => a.id);
    let tocar = false;

    Object.entries(data.chats).forEach(([k, lista]) => {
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
      lista.forEach((m) => {
        const mid = `${k}_${m.ts}_${m.senderId}`;
        if (vistas.has(mid)) return;
        vistas.add(mid);
        if (m.ts > inicio && !meusIds.includes(m.senderId)) tocar = true;
      });
    });

    if (tocar) window.som?.('msg');

    // Atualiza cards da lista de matches (não lidas + botão de intenções)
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
      if (unsubStatus) {
        unsubStatus();
        unsubStatus = null;
      }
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

      if (chaveAtiva) {
        garantirChatDoc(chaveAtiva);
        gravarStatus(lerEstado());
        db()
          .doc(`chats/${chaveAtiva}`)
          .get()
          .then((d) => {
            if (d.exists && Array.isArray(d.data().intents)) {
              intentsCache[chaveAtiva] = d.data().intents;
            }
          })
          .catch(() => {});
      }
    }

    if (chaveAtiva && !unsubStatus) {
      unsubStatus = db()
        .collection(`chats/${chaveAtiva}/status`)
        .onSnapshot(
          (q) => {
            q.forEach((d) => {
              if (d.id === eu()) return;
              const v = d.data() || {};
              if ($('recadoOutro')) {
                $('recadoOutro').textContent = v.recado ? `RECADO: ${v.recado}` : '';
                $('recadoOutro').classList.toggle('hidden', !v.recado);
              }
              if ($('humorOutro')) {
                $('humorOutro').textContent = v.humor ? `HUMOR: ${v.humor}` : '';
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
