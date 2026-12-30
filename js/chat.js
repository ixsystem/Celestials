
(function () {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const INTENTIONS = ['Amizade', 'Relação platônica', 'QPR', 'Alterous', 'Namoro', 'Família', 'Algo casual'];
  const norm = (v) => (typeof v === 'string' ? v.normalize('NFC') : '');
  const chatKey = (a, b) => [String(a || ''), String(b || '')].sort().join('__');
  const eu = () => window.CEL_CLOUD?.uid?.() || null;
  const sb = () => window.SUPA || window.CEL_CLOUD?.sb || null;
  const D = () => window.CEL?.data || { alters: [], swipes: {}, chats: {} };
  const S = () => window.CEL?.state || {};
  const getAlter = (id) => D().alters.find((a) => a.id === id) || null;

  const chatForm = $('chatForm');
  let avisoDigitando = $('chatDigitandoAviso');
  if (!avisoDigitando && chatForm) {
    avisoDigitando = document.createElement('div');
    avisoDigitando.id = 'chatDigitandoAviso';
    avisoDigitando.className = 'digitando hidden';
    avisoDigitando.innerHTML = 'digitando<i>.</i><i>.</i><i>.</i>';
    chatForm.before(avisoDigitando);
  }

  let intentsBanner = $('chatIntentsBanner');
  if (!intentsBanner && $('chatModal') && $('recadoOutro')?.parentElement) {
    intentsBanner = document.createElement('div');
    intentsBanner.id = 'chatIntentsBanner';
    intentsBanner.className = 'humor-bar hidden';
    intentsBanner.style.cssText = 'gap:6px;flex-wrap:wrap;';
    $('recadoOutro').insertAdjacentElement('afterend', intentsBanner);
  }

  let chaveAtiva = null, unsubStatus = null, unsubChatDoc = null;
  let outroLido = 0, digitouEm = 0, ultimoSinal = null, meuEnvio = 0, meuLido = 0;
  let savingIntent = false, undoingMatch = false, alterAnterior = null;

  const lidos = {}, intentsCache = {}, statusPeerCache = {}, ouvindoStatusEu = {}, ouvindoChatDoc = {};
  const vistas = new Set();  const lidos = (() => {
    try { return JSON.parse(localStorage.getItem('celestials_lidos')) || {}; }
    catch { return {}; }
  })();
  const intentsCache = {}, statusPeerCache = {}, ouvindoStatusEu = {}, ouvindoChatDoc = {};
  const inicio = Date.now();
  const mensagens = (k = chaveAtiva) => (k ? D().chats[k] || [] : []);

  const gravarStatus = () => Promise.resolve();
    let canalStatus = null;
  const conectarCanalStatus = (k) => {
    const client = sb();
    if (canalStatus && client) {
      try { client.removeChannel(canalStatus); } catch {}
      canalStatus = null;
    }
    if (!k || !client) return;
    canalStatus = client.channel(`cel_status_${k}`, { config: { broadcast: { self: false } } })
      .on('broadcast', { event: 'status' }, ({ payload }) => {
        if (!payload || payload.sender === S().frontingId) return;
        if (payload.digitando) digitouEm = Number(payload.digitando) || Date.now();
        else if (payload.digitando === 0) digitouEm = 0;
        if (payload.lido && Number(payload.lido) > outroLido) {
          outroLido = Number(payload.lido);
          atualizarEstrelas();
        }
        avisoDigitando?.classList.toggle('hidden', !chaveAtiva || Date.now() - digitouEm > 4000);
      })
      .subscribe();
  };

  const gravarStatusReal = () => Promise.resolve();
  const garantirChatDoc = () => Promise.resolve();

  const atualizarEstrelas = () => {
    const c = $('chatMessagesContainer');
    if (!c || !chaveAtiva) return;
    const lista = mensagens();
    c.querySelectorAll('.chat-bubble').forEach((b, i) => {
      if (!b.classList.contains('me') || !lista[i] || lista[i].ts > outroLido || b.querySelector('.visto')) return;
      b.querySelector('.chat-time')?.insertAdjacentHTML('beforeend', '<span class="visto" title="Visto">★</span>');
    });
  };

  if ($('chatMessagesContainer')) {
    new MutationObserver(atualizarEstrelas).observe($('chatMessagesContainer'), { childList: true });
  }

  const renderIntentsBanner = (k) => {
    if (!intentsBanner) return;
    const map = intentsCache[k] || {};
    const me = S().frontingId, [a, b] = String(k || '').split('__'), peer = me === a ? b : a;
    const mine = Array.isArray(map[me]) ? map[me] : [];
    const outro = Array.isArray(map[peer]) ? map[peer] : [];
    if (!k || (!mine.length && !outro.length)) {
      intentsBanner.innerHTML = '';
      intentsBanner.classList.add('hidden');
      return;
    }
        const comuns = mine.filter((it) => outro.includes(it));
    if (mine.length && outro.length) {
      if (comuns.length) {
        intentsBanner.innerHTML = `<span class="field-label">EM COMUM:</span> ${comuns.map((it) => `<span class="status-tag">${esc(norm(it))}</span>`).join(' ')}`;
      } else {
        intentsBanner.innerHTML = '<span class="field-label">SEM INTENÇÕES EM COMUM</span>';
      }
    } else if (mine.length) {
      intentsBanner.innerHTML = '<span class="field-label">INTENÇÕES DEFINIDAS • AGUARDANDO OUTRO PERFIL</span>';
    } else {
      intentsBanner.innerHTML = '<span class="field-label">O OUTRO PERFIL JÁ DEFINIU • CLIQUE EM INTENÇÕES</span>';
    }
        intentsBanner.classList.remove('hidden');
  };

  const chaveEstado = () => `celestials_estado_${S().frontingId || 'none'}`;
  const lerEstado = () => { try { return JSON.parse(localStorage.getItem(chaveEstado())) || {}; } catch { return {}; } };

  const salvarEstado = () => {
    const me = S().frontingId;
    if (!me || !eu()) return;
    const d = { humor: norm($('meuHumor')?.value).trim(), recado: norm($('meuRecado')?.value) };
    try { localStorage.setItem(chaveEstado(), JSON.stringify(d)); } catch {}
    const sw = D().swipes || {}, meAlter = getAlter(me);
    D().alters.filter((a) =>
      a.id !== me &&
      (sw[me]?.[a.id] === 'like' || sw[me]?.[a.id] === 'super') &&
      (sw[a.id]?.[me] === 'like' || sw[a.id]?.[me] === 'super') &&
      (!meAlter || !window.ehMenor || window.ehMenor(a) === window.ehMenor(meAlter))
    ).forEach(async (a) => {
      const k = chatKey(me, a.id);
      await garantirChatDoc(k);
      await gravarStatus(d, k);
    });
  };

  $('meuRecado')?.addEventListener('change', salvarEstado);
  $('meuHumor')?.addEventListener('change', salvarEstado);

  function abrirModalIntencoes(peerId) {
    const me = S().frontingId, peer = getAlter(peerId);
    if (!me || !peer) return;
    const k = chatKey(me, peerId), atuais = new Set(intentsCache[k]?.[me] || []);
    const bd = document.createElement('div');
    bd.className = 'modal-backdrop';
    bd.innerHTML = `<div class="modal-panel" style="max-width:390px;"><div class="modal-header"><div><h3 class="modal-title">INTENÇÕES</h3><p class="modal-sub">Com ${esc(peer.name)} (mín. 1)</p></div><button type="button" class="btn btn-sm" data-close>X</button></div><div class="modal-body"><div class="chip-row" data-chips></div><div class="alert-error hidden" data-err></div></div><div class="modal-footer"><button type="button" class="btn btn-primary" style="flex:1;" data-save>SALVAR</button></div></div>`;

    const errEl = bd.querySelector('[data-err]');
    const showErr = (m) => { if (errEl) { errEl.textContent = m; errEl.classList.remove('hidden'); } };
    const chipsBox = bd.querySelector('[data-chips]');

    INTENTIONS.forEach((opt) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `chip ${atuais.has(opt) ? 'active' : ''}`;
      btn.textContent = opt;
      btn.onclick = () => {
        atuais.has(opt) ? atuais.delete(opt) : atuais.add(opt);
        btn.classList.toggle('active', atuais.has(opt));
        errEl?.classList.add('hidden');
      };
      chipsBox.appendChild(btn);
    });

    bd.querySelector('[data-close]').onclick = () => bd.remove();
    bd.querySelector('[data-save]').onclick = async () => {
      if (savingIntent) return;
      const lista = [...atuais];
      if (!lista.length) return showErr('Escolha ao menos 1 intenção.');
      savingIntent = true;
      const saveBtn = bd.querySelector('[data-save]');
      if (saveBtn) saveBtn.disabled = true;
      try {
        await garantirChatDoc(k);
        let resultado = { intents: lista, incompatible: false };
        if (window.CEL_CLOUD?.saveIntentions) {
          resultado = await window.CEL_CLOUD.saveIntentions(me, peerId, lista);
        } else {
          const [alterA, alterB] = k.split('__');
          const uids = [...new Set([getAlter(alterA)?.ownerUid, getAlter(alterB)?.ownerUid, eu()].filter(Boolean))];
          const ref = db().doc(`chats/${k}`);
          await ref.set({ alterA, alterB, uids, intents: lista, intentsByAlter: { [me]: lista }, updatedAt: Date.now() }, { merge: true });
          const snap = await ref.get();
          const map = snap.data()?.intentsByAlter || {};
          const mine = map[me] || [], peerList = map[peerId] || [];
          resultado.incompatible = mine.length && peerList.length && !mine.some((x) => peerList.includes(x));
          if (resultado.incompatible && window.CEL_CLOUD?.undoMatch) await window.CEL_CLOUD.undoMatch(me, peerId);
        }
        intentsCache[k] = { ...(intentsCache[k] || {}), [me]: lista };
        renderIntentsBanner(k);
        window.som?.('curtir');
        bd.remove();
        if (resultado.incompatible) {
          limparEstadoDoPar(me, peerId);
          $('chatModal')?.classList.add('hidden');
          const toast = $('toast');
          if (toast) {
            toast.textContent = 'MATCH DESFEITO — INTENÇÕES INCOMPATÍVEIS';
            toast.classList.remove('hidden');
            setTimeout(() => toast.classList.add('hidden'), 2600);
          }
        }
      } catch (err) {
        const isPerm = err?.code === 'permission-denied' || /permission/i.test(err?.message || '');
        showErr(isPerm ? 'Permissão negada ao salvar intenções.' : 'Falha ao salvar intenções.');
      } finally {
        savingIntent = false;
        if (saveBtn) saveBtn.disabled = false;
      }
    };
    document.body.appendChild(bd);
  }

  function limparEstadoDoPar(meId, peerId) {
    const k = chatKey(meId, peerId);
    if (ouvindoStatusEu[k]) { try { ouvindoStatusEu[k](); } catch {} delete ouvindoStatusEu[k]; }
    if (ouvindoChatDoc[k]) { try { ouvindoChatDoc[k](); } catch {} delete ouvindoChatDoc[k]; }
    if (chaveAtiva === k) {
      if (unsubStatus) { try { unsubStatus(); } catch {} unsubStatus = null; }
      if (unsubChatDoc) { try { unsubChatDoc(); } catch {} unsubChatDoc = null; }
      chaveAtiva = null;
    }
    delete lidos[k]; delete intentsCache[k]; delete statusPeerCache[k];
    const data = D();
    if (data.swipes) { delete data.swipes[meId]?.[peerId]; delete data.swipes[peerId]?.[meId]; }
    if (data.chats) delete data.chats[k];
    try {
      const raw = JSON.parse(localStorage.getItem('celestials_local_backup_v1') || 'null');
      if (raw && typeof raw === 'object') {
        delete raw.swipes?.[meId]?.[peerId];
        delete raw.swipes?.[peerId]?.[meId];
        delete raw.chats?.[k];
        localStorage.setItem('celestials_local_backup_v1', JSON.stringify(raw));
      }
    } catch {}
    if (window.CEL?.state) {
      if (window.CEL.state.activeChatPeerId === peerId) window.CEL.state.activeChatPeerId = null;
      window.CEL.state.deckIndex = 0;
      window.CEL.state.deckOrderSeed = String(Date.now());
    }
    window.dispatchEvent(new CustomEvent('celestials:match-undone', {
      detail: { alterA: meId, alterB: peerId, chatKey: k, swipeIds: [`${meId}__${peerId}`, `${peerId}__${meId}`] }
    }));
  }

  async function desfazerMatchAtual() {
    if (undoingMatch) return;
    const meId = S().frontingId, peerId = S().activeChatPeerId;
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
        const b = db().batch();
        b.delete(db().doc(`swipes/${meId}__${peerId}`));
        b.delete(db().doc(`swipes/${peerId}__${meId}`));
        b.delete(db().doc(`chats/${chatKey(meId, peerId)}`));
        await b.commit();
      }
      limparEstadoDoPar(meId, peerId);
      $('chatModal')?.classList.add('hidden');
      window.som?.('passar');
    } catch {
      alert('Não foi possível desfazer o match agora.');
    } finally {
      undoingMatch = false;
      if (btn) btn.disabled = false;
    }
  }

  $('btnDesfazer')?.addEventListener('click', desfazerMatchAtual);

  const somLigado = () => { try { return localStorage.getItem('celestials_som') === '1'; } catch { return false; } };
  const atualizarRotuloSom = () => { if ($('btnSom')) $('btnSom').textContent = `SOM: ${somLigado() ? 'LIGADO' : 'DESLIGADO'}`; };
  $('btnSom')?.addEventListener('click', () => {
    try { localStorage.setItem('celestials_som', somLigado() ? '0' : '1'); } catch {}
    atualizarRotuloSom();
    window.som?.('novo');
  });
  atualizarRotuloSom();

  setInterval(() => {
    if (!eu()) return;
    const state = S(), data = D();
    if (!state.frontingId) return;
    if (state.frontingId !== alterAnterior) {
      alterAnterior = state.frontingId;
      const est = lerEstado();
      if ($('meuHumor')) $('meuHumor').value = est.humor || '';
      if ($('meuRecado')) $('meuRecado').value = est.recado || '';
    }

    const meusIds = data.alters.filter((a) => a.system === state.loggedSystem).map((a) => a.id);
    let tocar = false;

        Object.entries(data.chats || {}).forEach(([k, lista]) => {
      (lista || []).forEach((m) => {
        const mid = `${k}_${m.ts}_${m.senderId}`;
        if (vistas.has(mid)) return;
        vistas.add(mid);
        if (m.ts > inicio && !meusIds.includes(m.senderId)) tocar = true;
      });
    });
    if (tocar) window.som?.('msg');

    let temNaoLida = false;
    $('matchesList')?.querySelectorAll('.open-chat-btn').forEach((btn) => {
      const peerId = btn.dataset.id, k = chatKey(state.frontingId, peerId);
      const ultimaPeer = (data.chats[k] || []).filter((m) => m.senderId === peerId && m.senderId !== state.frontingId).pop();
      const nova = !!ultimaPeer && Number(ultimaPeer.ts) > Number(lidos[k] || 0);
      temNaoLida = temNaoLida || nova;

      const card = btn.closest('.item-card'), nomeEl = card?.querySelector('.item-name');
      if (nomeEl) {
        const dot = nomeEl.querySelector('.nao-lida');
        if (nova && !dot) nomeEl.insertAdjacentHTML('beforeend', '<span class="nao-lida" title="Não lida"></span>');
        if (!nova && dot) dot.remove();
      }

      const metaEl = card?.querySelector('.item-meta'), st = statusPeerCache[k], ints = intentsCache[k];
      const parts = [];
      if (st?.humor) parts.push(`HUMOR: ${st.humor}`);
      if (st?.recado) parts.push(`RECADO: ${st.recado}`);
            const mine = Array.isArray(ints?.[state.frontingId]) ? ints[state.frontingId] : [];
      const outro = Array.isArray(ints?.[peerId]) ? ints[peerId] : [];
      const comuns = mine.filter((it) => outro.includes(it));
      if (comuns.length) parts.push(`EM COMUM: ${comuns.join(', ')}`);
      if (metaEl && parts.length) metaEl.textContent = parts.join(' • ');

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

    const aberto = !$('chatModal')?.classList.contains('hidden') && state.activeChatPeerId;
    const novaChave = aberto ? chatKey(state.frontingId, state.activeChatPeerId) : null;

    if (novaChave !== chaveAtiva) {
      unsubStatus = null;
      unsubChatDoc = null;
      chaveAtiva = novaChave; outroLido = 0; digitouEm = 0; ultimoSinal = null; meuLido = 0;
      if ($('humorOutro')) $('humorOutro').textContent = '';
      if ($('recadoOutro')) { $('recadoOutro').textContent = ''; $('recadoOutro').classList.add('hidden'); }
      renderIntentsBanner(null);
      // (desativado temp) conectarCanalStatus(chaveAtiva);
      if (chaveAtiva) { garantirChatDoc(chaveAtiva); gravarStatus(lerEstado()); renderIntentsBanner(chaveAtiva); }
    }

        if (chaveAtiva && !unsubChatDoc && sb()) {
      unsubChatDoc = chaveAtiva;
      const kReq = chaveAtiva;
      Promise.resolve(
        sb().from('chat_intents').select('alter_id, intents').eq('chat_key', kReq)
            ).then(({ data: rows, error }) => {
        if (error) throw error;
        if (chaveAtiva !== kReq) return;
        const map = {};
        (rows || []).forEach((r) => {
          map[r.alter_id] = Array.isArray(r.intents) ? r.intents.map((x) => norm(x)) : [];
        });
        const antes = JSON.stringify(intentsCache[kReq] || {});
        const depois = JSON.stringify(map);
        if (antes !== depois) {
          intentsCache[kReq] = map;
          renderIntentsBanner(kReq);
        }
      }).catch(() => { if (chaveAtiva === kReq) unsubChatDoc = null; });
    }

    avisoDigitando?.classList.toggle('hidden', !chaveAtiva || Date.now() - digitouEm > 4000);

        if (chaveAtiva && !document.hidden) {
      const ultimaRecebida = mensagens().filter((m) => m.senderId !== state.frontingId).pop();
      if (ultimaRecebida) {
        lidos[chaveAtiva] = Math.max(Number(lidos[chaveAtiva] || 0), Number(ultimaRecebida.ts));
            try { localStorage.setItem('celestials_lidos', JSON.stringify(lidos)); } catch {}
        if (ultimaRecebida.ts > meuLido) {
          meuLido = ultimaRecebida.ts;
          gravarStatusReal({ lido: ultimaRecebida.ts });
        }
      }
    }
  }, 2500);

  window.CEL_CHAT = { abrirModalIntencoes };

  $('chatMessageInput')?.addEventListener('input', () => {
    
    if (Date.now() - meuEnvio < 2000) return;
    meuEnvio = Date.now();
    gravarStatusReal({ digitando: meuEnvio });
  });

  chatForm?.addEventListener('submit', () => {
    meuEnvio = 0;
    gravarStatusReal({ digitando: 0 });
  });
        $('btnChatPriv')?.addEventListener('click', async () => {
    const peerId = S().activeChatPeerId;
    const peer = getAlter(peerId);
    if (!peerId || !peer) return;
    if (window.ehMenor?.(peer)) return alert('Não disponível para menores.');

    const bd = document.createElement('div');
    bd.className = 'modal-backdrop';
    bd.innerHTML = `<div class="modal-panel" style="max-width:390px;"><div class="modal-header"><div><h3 class="modal-title">DADOS PRIVADOS PÓS-MATCH (+18)</h3><p class="modal-sub">${esc(peer.name)}</p></div><button type="button" class="btn btn-sm" data-close>X</button></div><div class="modal-body" data-body><div class="field-hint">Carregando...</div></div></div>`;
    bd.querySelector('[data-close]').onclick = () => bd.remove();
    document.body.appendChild(bd);

    const body = bd.querySelector('[data-body]');
    try {
      let priv = await window.Nuvem?.getPrivateData?.(peerId);
      if ((!priv || !Object.keys(priv).length) && sb()) {
        const { data: row } = await sb()
          .from('alters_privado')
          .select('*')
          .eq('alter_id', peerId)
          .maybeSingle();
        if (row) priv = row.data && typeof row.data === 'object' ? row.data : row;
      }
      const adeptos = [
        ...(Array.isArray(priv?.adeptos) ? priv.adeptos.filter(Boolean) : []),
        String(priv?.adeptoOutro || '').trim() ? `Outro: ${String(priv.adeptoOutro).trim()}` : ''
      ].filter(Boolean).join(', ');
      const fotoUrl = String(priv?.privatePhoto || '').trim();
      const foto = /^https?:\/\//i.test(fotoUrl)
        ? `<img referrerpolicy="no-referrer" src="${esc(fotoUrl)}" alt="Foto privada" style="width:100%;max-height:280px;object-fit:contain;border-radius:6px;margin-bottom:8px;" />`
        : '';
      const safeword = priv?.safewordOn === true
        ? (String(priv?.safeword || '').trim() || 'Sim')
        : '';
      const avisos = String(priv?.avisos || '').trim();
      const limites = String(priv?.limites || '').trim();

      const temAlgo = Boolean(foto || avisos || adeptos || safeword || limites);
      if (!temAlgo) {
        body.innerHTML = '<div class="empty-box">Essu queride não deixou nada pra bisbilhotar :(</div>';
        return;
      }

      const row = (k, v) => (v ? `<div class="info-block"><div class="info-key">${esc(k)}</div><div class="info-val">${esc(v)}</div></div>` : '');
      body.innerHTML = [
        foto,
        row('Avisos importantes', avisos),
        row('Adepto de', adeptos),
        row('Palavra de segurança', safeword),
        row('AFAB, AMAB ou outro', limites)
      ].filter(Boolean).join('');
    } catch {
      body.innerHTML = '<div class="empty-box">Essu queride não deixou nada pra bisbilhotar :(</div>';
    }
  });
})();
