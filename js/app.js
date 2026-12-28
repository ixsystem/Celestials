```javascript
/**
 * CELESTIALS — Núcleo da Aplicação (Vanilla JS + Firebase Compat)
 * Responsável por autenticação, sincronização de estado (window.CEL),
 * navegação, deck Discover, Matches, Biblioteca paginada, Pombal/Encontro às Cegas,
 * Dossiê, formulário de Alter (com lock anti-duplicação, rascunho e +18) e Chat.
 */
(function () {
  'use strict';

  const $ = (id) => document.getElementById(id);

  const SYSTEMS = {
    'ix@celestials.local': { id: 'ix', name: 'IX / NIHILITY', badge: 'SYS: IX / NIHILITY' },
    'corvideus@celestials.local': { id: 'corvideus', name: 'CORVIDEUS', badge: 'SYS: CORVIDEUS' },
    'leciel@celestials.local': { id: 'leciel', name: 'LE CIEL', badge: 'SYS: LE CIEL' }
  };

  const BLIND_ALLOWED_SYSTEMS = new Set(['ix', 'corvideus', 'leciel']);
  const BLIND_LABELS = {
    ix: 'X',
    leciel: 'Leciel',
    corvideus: 'Corvídeos'
  };

  const GENDERS = ['Homem', 'Mulher', 'Não Binário'];
  const SEXUALITIES = ['Multi', 'Homossexual', 'Hetero', 'Outro'];
  const LANGUAGES = ['Português', 'Inglês', 'Espanhol', 'Japonês', 'Coreano', 'Francês', 'Latim', 'Outros'];
  const TASTES = ['Música', 'Jogos', 'Arte', 'Leitura', 'Filmes', 'Anime', 'História', 'Tecnologia', 'Culinária', 'Ocultismo'];
  const INTERESTS_ADULT = ['Amizade', 'Família', 'Relação platônica', 'QPR', 'Alterous', 'Namoro', 'Algo casual', 'Sexual'];
  const INTERESTS_MINOR = ['Amizade', 'Família'];
  const MONO_OPTS = ['Mono', 'N-mono'];
  const OPEN_OPTS = ['Poli fechado', 'Poli aberto', 'Relacionamento aberto', 'Tanto faz'];
  const ABO_ROLES = ['Alfa', 'Beta', 'Ômega', 'Enigma', 'Outros'];
  const ABO_HEAT = ['Sim', 'Não', 'Depende'];
  const PEACE_COFFIN = ['🕊️', '⚰️'];
  const POSITIONS = ['Top', 'Bottom', 'Flex', 'Service'];
  const VANILLA_OPTS = ['Vanilla', 'BDSM', 'Ambos'];
  const BDSM_ROLES = ['Dom', 'Sub', 'Switch', 'Outros'];
  const INTENTIONS = ['Amizade', 'Relação platônica', 'QPR', 'Alterous', 'Namoro', 'Família', 'Algo casual'];

  const THEMES = {
    oliva: { label: 'Oliva CRT', rgb: '163, 173, 111', bright: '#dce5b8', main: '#93ba94', dim: '#7ea381', sage: '#566b59', border: '#2c3b2f' },
    fosforo: { label: 'Fósforo', rgb: '120, 224, 143', bright: '#c9ffd6', main: '#58c472', dim: '#3d9955', sage: '#2d5c39', border: '#193621' },
    ambar: { label: 'Âmbar', rgb: '212, 162, 92', bright: '#f5d59c', main: '#d4a25c', dim: '#a87d43', sage: '#6e5535', border: '#3b2e1e' },
    ciano: { label: 'Ciano', rgb: '102, 198, 212', bright: '#c7f4fa', main: '#66c6d4', dim: '#4c9aa6', sage: '#366770', border: '#1f3c42' },
    rosa: { label: 'Rosa', rgb: '214, 130, 164', bright: '#f7d0e0', main: '#d682a4', dim: '#ab6180', sage: '#704256', border: '#3d242f' }
  };

  const TAB_HELP = {
    discover: 'Avalie perfis publicados de outros sistemas. Super Likes têm limite de 5 por alter e peso 3 no ranking.',
    matches: 'Conexões mútuas do alter na frente. Atualize humor/recado, veja intenções e abra o chat.',
    mural: 'Pombal anônimo, Encontro às Cegas (2h, só emojis), Quiz, Arcade e Ranking.',
    library: 'Gerencie os alters do seu sistema em páginas de 5 perfis (Parte 1, Parte 2...).',
    settings: 'Estéticas, backup JSON, conta, som e diagnóstico do sistema.'
  };

  const TAB_TITLES = {
    discover: 'DESCOBRIR',
    matches: 'MATCHES',
    mural: 'POMBAL',
    library: 'BIBLIOTECA',
    settings: 'AJUSTES'
  };

  const STORAGE_LOCAL_KEY = 'celestials_local_backup_v1';
  const SUPER_LIMIT = 5;

  const state = {
    loggedSystem: null, frontingId: null, activeTab: 'discover', activeMuralSec: 'posts',
    photoIdx: 0, activeInfoId: null, activeInfoTab: 'sobre', activeFormTab: 'sobre',
    activeChatPeerId: null, lastMatchedPeerId: null, savingAlter: false,
    filters: { minAge: 0, maxAge: 100, gender: 'Todos', interest: 'Todos' },
    draftFilters: { minAge: 0, maxAge: 100, gender: 'Todos', interest: 'Todos' },
    form: {
      photos: [], monoType: '', openType: '', interests: ['Amizade'],
      aboRole: 'Beta', aboHeat: 'Não', peaceCoffin: [],
      position: 'Flex', vanillaBdsm: 'Vanilla', bdsmRole: 'Nenhum'
    }
  };

  window.CEL = { state, data };

  let superes = {};
  let extra = { sex: 'Todas', gosto: 'Todos' };
  let rasc = { ...extra };
  let semente = Math.random() * 2 ** 32 | 0;
  let deckGeracao = 0;
  let linguas = [];
  let gostos = [];
  let blindDates = [];
  let lastBlindNotifKey = '';

  const BLIND_ALLOWED_SYSTEMS = new Set(['IX / Nihility', 'Corvideus', 'Le Ciel']);
  const BLIND_LABELS = {
    'IX / Nihility': 'X',
    'Le Ciel': 'Leciel',
    'Corvideus': 'Corvídeos'
  };

  const getMyAlters = () => data.alters.filter((a) => a.system === state.loggedSystem);
  const getAlter = (id) => data.alters.find((a) => a.id === id) || null;
  const getFrontAlter = () => getAlter(state.frontingId) || data.alters.find((a) => a.system === state.loggedSystem) || null;
  const currentUid = () => (firebase.apps.length ? firebase.auth().currentUser?.uid || null : null);

  function toast(msg) {
    const el = $('toast');
    if (!el) return;
    el.textContent = String(msg || '');
    el.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.add('hidden'), 2400);
  }

  function showLoading(show, text) {
    const ov = $('loadingOverlay');
    if (!ov) return;
    if (text && $('loadingText')) $('loadingText').textContent = text;
    ov.classList.toggle('hidden', !show);
  }

  // ===== TEMA CRT (USADO POR skins.js) =====
  function lerTema() {
    try {
      return localStorage.getItem('celestials_crt_theme') || 'oliva';
    } catch (_) {
      return 'oliva';
    }
  }

  function aplicarTema(key) {
    const t = THEMES[key] || THEMES.oliva;
    const root = document.documentElement;
    root.style.setProperty('--rgb', t.rgb);
    root.style.setProperty('--green-bright', t.bright);
    root.style.setProperty('--green-main', t.main);
    root.style.setProperty('--green-dim', t.dim);
    root.style.setProperty('--green-sage', t.sage);
    root.style.setProperty('--green-border', t.border);
    try {
      localStorage.setItem('celestials_crt_theme', key);
    } catch (_) {}
    renderThemeButtons();
  }

  window.lerTema = lerTema;
  window.aplicarTema = aplicarTema;

  function renderThemeButtons() {
    const box = $('themeList');
    if (!box) return;
    const atual = lerTema();
    box.innerHTML = Object.entries(THEMES)
      .map(([k, info]) => `<button type="button" class="btn btn-sm ${atual === k ? 'btn-primary' : ''}" data-theme="${esc(k)}">${esc(info.label)}</button>`)
      .join('');
    box.querySelectorAll('[data-theme]').forEach((btn) => {
      btn.onclick = () => aplicarTema(btn.dataset.theme);
    });
  }

  // ===== STORAGE LOCAL + FIRESTORE =====
  const Storage = {
    loadLocal() {
      try {
        const raw = JSON.parse(localStorage.getItem(STORAGE_LOCAL_KEY) || 'null');
        if (raw && typeof raw === 'object') {
          data.alters = Array.isArray(raw.alters) ? raw.alters : [];
          data.swipes = raw.swipes && typeof raw.swipes === 'object' ? raw.swipes : {};
          data.chats = raw.chats && typeof raw.chats === 'object' ? raw.chats : {};
          data.blindDates = Array.isArray(raw.blindDates) ? raw.blindDates : [];
        }
      } catch (_) {}
    },
    saveLocal(snapshot) {
      try {
        localStorage.setItem(STORAGE_LOCAL_KEY, JSON.stringify(snapshot || data));
      } catch (_) {}
    },
    async save(snapshot) {
      Storage.saveLocal(snapshot || data);
      if (!firebase.apps.length || !currentUid()) return;
      const db = firebase.firestore();
      const batch = db.batch();
      const uid = currentUid();
      const sysAlters = (snapshot?.alters || data.alters).filter((a) => a.system === state.loggedSystem || a.ownerUid === uid);
      sysAlters.forEach((a) => {
        const ref = db.collection('alters').doc(a.id);
        batch.set(ref, { ...a, ownerUid: a.ownerUid || uid, updatedAt: Date.now() }, { merge: true });
      });
      await batch.commit();
    }
  };

  function cleanupListeners() {
    unsubs.forEach((fn) => {
      try { fn(); } catch (_) {}
    });
    unsubs = [];
  }

  function startFirestoreListeners() {
    cleanupListeners();
    if (!firebase.apps.length || !currentUid()) {
      if ($('syncStatusText')) $('syncStatusText').textContent = 'LOCAL';
      return;
    }
    const db = firebase.firestore();
    if ($('syncStatusText')) $('syncStatusText').textContent = 'SYNC';

    unsubs.push(
      db.collection('alters').onSnapshot(
        (snap) => {
          data.alters = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
          Storage.saveLocal();
          ensureFrontingValid();
          renderAll();
        },
        (err) => console.warn('alters snapshot:', err)
      )
    );

    unsubs.push(
      db.collection('swipes').onSnapshot(
        (snap) => {
          const map = {};
          snap.docs.forEach((d) => {
            map[d.id] = d.data() || {};
          });
          data.swipes = map;
          Storage.saveLocal();
          renderMatchesBadge();
          renderDeck();
          renderMatches();
        },
        (err) => console.warn('swipes snapshot:', err)
      )
    );

    unsubs.push(
      db.collection('chats').onSnapshot(
        (snap) => {
          snap.docs.forEach((d) => {
            const k = d.id;
            const docData = d.data() || {};
            if (Array.isArray(docData.messages)) {
              data.chats[k] = docData.messages;
            }
          });
          Storage.saveLocal();
          if (!$('chatModal')?.classList.contains('hidden') && state.activeChatPeerId) {
            renderChatMessages();
          }
          renderMatches();
        },
        (err) => console.warn('chats snapshot:', err)
      )
    );

    unsubs.push(
      db.collection('blind_dates').limit(40).onSnapshot(
        (snap) => {
          data.blindDates = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
          checkBlindDateNotifications();
          if (state.activeTab === 'mural' && state.activeMuralSec === 'blind') {
            renderBlindDates();
          }
        },
        (err) => console.warn('blind_dates snapshot:', err)
      )
    );
  }

  function ensureFrontingValid() {
    const sysAlters = data.alters.filter((a) => a.system === state.loggedSystem);
    if (!sysAlters.length) {
      state.frontingId = '';
      return;
    }
    if (!sysAlters.some((a) => a.id === state.frontingId)) {
      state.frontingId = sysAlters[0].id;
    }
  }

  // ===== CONTADORES POR ALTER ATIVO (ITEM 7) =====
  function countSuperLikesUsed(alterId) {
    const row = data.swipes[alterId] || {};
    return Object.values(row).filter((v) => v === 'super').length;
  }

  function computeMetricsForAlter(alterId) {
    const row = data.swipes[alterId] || {};
    const likesGiven = Object.values(row).filter((v) => v === 'like').length;
    const superUsed = countSuperLikesUsed(alterId);
    const superLeft = Math.max(0, SUPER_LIMIT - superUsed);
    const me = getAlter(alterId);
    const matchesCount = me
      ? data.alters.filter(
          (a) =>
            a.id !== alterId &&
            a.status !== 'draft' &&
            (row[a.id] === 'like' || row[a.id] === 'super') &&
            (data.swipes[a.id]?.[alterId] === 'like' || data.swipes[a.id]?.[alterId] === 'super') &&
            ehMenor(a) === ehMenor(me)
        ).length
      : 0;

    return { likesGiven, superUsed, superLeft, matchesCount };
  }

  // ===== RANKING ANÔNIMO COM PESO 1 SUPER = 3 LIKES (ITEM 8) =====
  function renderRankingSection() {
    const box = $('sec-ranking');
    if (!box) return;
    const published = data.alters.filter((a) => a.status !== 'draft');
    const scored = published
      .map((a) => {
        let likesRec = 0;
        let supersRec = 0;
        Object.entries(data.swipes).forEach(([fromId, targets]) => {
          if (fromId === a.id || !targets) return;
          const act = targets[a.id];
          if (act === 'like') likesRec += 1;
          if (act === 'super') supersRec += 1;
        });
        const score = likesRec + supersRec * 3;
        const emoji = Array.isArray(a.peaceCoffin) && a.peaceCoffin[0] ? a.peaceCoffin[0] : '✦';
        return { id: a.id, emoji, likesRec, supersRec, score };
      })
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 10);

    box.innerHTML = `
      <div class="pin-box">
        <div class="field-label">RANKING ANÔNIMO (1 SUPER = 3 LIKES)</div>
        ${
          scored.length
            ? scored
                .map(
                  (x, i) =>
                    `<div class="item-card" style="padding:8px 10px;justify-content:space-between;">
                      <span style="font-weight:700;">#${i + 1} <span style="font-size:18px;">${esc(x.emoji)}</span></span>
                      <span class="status-tag">${x.score} PTS (${x.likesRec}♥ / ${x.supersRec}★)</span>
                    </div>`
                )
                .join('')
            : '<div class="empty-box">Ainda não há pontos suficientes no ranking.</div>'
        }
      </div>
    `;
  }

  // ===== ENCONTRO ÀS CEGAS NO POMBAL (ITEM 14) =====
  function isBlindMutual(a, b) {
    if (!a || !b || a.system === b.system) return false;
    if (!BLIND_ALLOWED_SYSTEMS.has(a.system) || !BLIND_ALLOWED_SYSTEMS.has(b.system)) return false;
    const sw = data.swipes;
    const aLikesB = sw[a.id]?.[b.id] === 'like' || sw[a.id]?.[b.id] === 'super';
    const bLikesA = sw[b.id]?.[a.id] === 'like' || sw[b.id]?.[a.id] === 'super';
    return aLikesB && bLikesA && ehMenor(a) === ehMenor(b);
  }

  function checkBlindDateNotifications() {
    const me = getFrontAlter();
    if (!me) return;
    const agora = Date.now();
    const activeForMe = (data.blindDates || []).filter(
      (b) => (b.expiresAt || 0) > agora && (b.alterA === me.id || b.alterB === me.id)
    );
    if (!activeForMe.length) return;
    const latest = activeForMe[0];
    const key = `${latest.id}_${latest.expiresAt}`;
    if (key === lastBlindNotifKey) return;
    lastBlindNotifKey = key;
    window.som?.('msg');
    toast(`MSN // Encontro às Cegas ativo (${latest.emojiA || '✦'} ↔ ${latest.emojiB || '✦'}) — 2h`);
  }

  function renderBlindDates() {
    const box = $('sec-blind');
    if (!box) return;
    const me = getFrontAlter();
    if (!me) {
      box.innerHTML = '<div class="empty-box">Selecione um alter na frente para usar Encontro às Cegas.</div>';
      return;
    }

    const candidates = data.alters.filter((a) => a.id !== me.id && a.status !== 'draft' && isBlindMutual(me, a));
    const agora = Date.now();
    const activeList = (data.blindDates || []).filter(
      (b) => (b.expiresAt || 0) > agora && (b.alterA === me.id || b.alterB === me.id)
    );

    box.innerHTML = `
      <div class="pin-box">
        <div class="field-label">ENCONTRO ÀS CEGAS (2H • SÓ EMOJIS • 2 SISTEMAS)</div>
        <div class="field-hint">Disponível para matches mútuos entre X, Leciel e Corvídeos.</div>
        <select id="blindTargetSel">
          <option value="">Escolha um match de outro sistema...</option>
          ${candidates
            .map(
              (c) =>
                `<option value="${esc(c.id)}">${esc(BLIND_LABELS[c.system] || c.system.toUpperCase())} — ${esc(c.name)}</option>`
            )
            .join('')}
        </select>
        <div style="display:grid;grid-template-columns:1fr auto;gap:6px;">
          <input id="blindEmojiInput" type="text" maxlength="8" placeholder="Só emojis (ex.: 🌙✨)" />
          <button type="button" id="blindCreateBtn" class="btn btn-primary btn-sm">INICIAR 2H</button>
        </div>
      </div>
      <div id="blindActiveList" style="display:flex;flex-direction:column;gap:8px;">
        ${
          activeList.length
            ? activeList
                .map((b) => {
                  const restMin = Math.max(1, Math.ceil(((b.expiresAt || 0) - agora) / 60000));
                  const emojis = Array.isArray(b.emojis) ? b.emojis : [];
                  return `
                    <div class="post" data-bid="${esc(b.id)}">
                      <div class="item-meta">
                        <span>ENCONTRO ATIVO • ${restMin} min restantes</span>
                        <span class="status-tag">${esc(BLIND_LABELS[b.systemA] || '')} ↔ ${esc(BLIND_LABELS[b.systemB] || '')}</span>
                      </div>
                      <div style="font-size:20px;letter-spacing:4px;">${emojis.map((e) => esc(e)).join(' ') || '❔'}</div>
                      <div style="display:grid;grid-template-columns:1fr auto;gap:6px;">
                        <input type="text" maxlength="8" class="blind-reply-input" placeholder="Enviar emoji..." />
                        <button type="button" class="btn btn-sm blind-reply-btn">ENVIAR</button>
                      </div>
                    </div>`;
                })
                .join('')
            : '<div class="empty-box">Nenhum encontro às cegas ativo no momento.</div>'
        }
      </div>
    `;

    const onlyEmoji = (txt) => {
      const clean = String(txt || '').replace(/[\s\u200d\uFE0F]/g, '');
      if (!clean) return '';
      const matchesEmoji = clean.match(/\p{Extended_Pictographic}/gu);
      return matchesEmoji ? matchesEmoji.slice(0, 3).join('') : '';
    };

    $('blindCreateBtn')?.addEventListener('click', async () => {
      const targetId = $('blindTargetSel')?.value || '';
      const target = getAlter(targetId);
      const em = onlyEmoji($('blindEmojiInput')?.value || '') || '🌙';
      if (!target || !isBlindMutual(me, target)) {
        toast('Selecione um match mútuo de outro sistema.');
        return;
      }
      const docId = `blind_${[me.id, target.id].sort().join('__')}`;
      const payload = {
        id: docId,
        alterA: me.id,
        alterB: target.id,
        systemA: me.system,
        systemB: target.system,
        emojiA: em,
        emojiB: '❔',
        emojis: [em],
        createdAt: Date.now(),
        expiresAt: Date.now() + 2 * 3600 * 1000
      };
      data.blindDates = data.blindDates.filter((x) => x.id !== docId).concat(payload);
      if (firebase.apps.length && currentUid()) {
        await firebase.firestore().collection('blind_dates').doc(docId).set(payload, { merge: true }).catch(() => {});
      }
      window.som?.('msg');
      toast('Encontro às Cegas iniciado (2h)!');
      renderBlindDates();
    });

    box.querySelectorAll('.blind-reply-btn').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const card = btn.closest('[data-bid]');
        const bid = card?.dataset.bid;
        const inp = card?.querySelector('.blind-reply-input');
        const em = onlyEmoji(inp?.value || '');
        if (!bid || !em) {
          toast('Use apenas emojis.');
          return;
        }
        const entry = data.blindDates.find((x) => x.id === bid);
        if (!entry) return;
        entry.emojis = (entry.emojis || []).concat(em).slice(-24);
        if (entry.alterB === me.id) entry.emojiB = em;
        else entry.emojiA = em;
        if (inp) inp.value = '';
        if (firebase.apps.length && currentUid()) {
          await firebase
            .firestore()
            .collection('blind_dates')
            .doc(bid)
            .set(
              {
                emojis: entry.emojis,
                emojiA: entry.emojiA,
                emojiB: entry.emojiB
              },
              { merge: true }
            )
            .catch(() => {});
        }
        window.som?.('curtir');
        renderBlindDates();
      });
    });
  }

  // ===== NAVEGAÇÃO & ABAS =====
  function switchTab(tab) {
    state.activeTab = tab;
    document.querySelectorAll('.bottom-nav .nav-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.tab === tab);
    });
    document.querySelectorAll('.main-content .tab-panel').forEach((p) => {
      p.classList.toggle('hidden', p.id !== `tab-${tab}`);
    });
    if ($('abaTitulo')) $('abaTitulo').textContent = TAB_TITLES[tab] || tab.toUpperCase();
    if ($('abaAjuda')) {
      $('abaAjuda').textContent = TAB_HELP[tab] || '';
      $('abaAjuda').classList.add('hidden');
    }
    if (tab === 'discover') renderDeck();
    if (tab === 'matches') renderMatches();
    if (tab === 'library') renderLibrary();
    if (tab === 'mural') switchMuralSec(state.activeMuralSec);
    if (tab === 'settings') renderSettings();
  }

  function switchMuralSec(sec) {
    state.activeMuralSec = sec || 'posts';
    document.querySelectorAll('#tab-mural [data-sec]').forEach((b) => {
      b.classList.toggle('btn-primary', b.dataset.sec === state.activeMuralSec);
    });
    ['posts', 'blind', 'quiz', 'jogo', 'arcade', 'ranking'].forEach((s) => {
      const el = $(`sec-${s}`);
      if (el) el.classList.toggle('hidden', s !== state.activeMuralSec);
    });
    if (state.activeMuralSec === 'blind') renderBlindDates();
    if (state.activeMuralSec === 'ranking') renderRankingSection();
    if (state.activeMuralSec === 'quiz') window.CEL_QUIZ?.renderQuiz?.();
  }

  // ===== FRONTING SELECT & BADGES =====
  function renderFrontingSelect() {
    const sel = $('frontingSelect');
    if (!sel) return;
    const sysAlters = data.alters.filter((a) => a.system === state.loggedSystem);
    sel.innerHTML = sysAlters
      .map((a) => `<option value="${esc(a.id)}" ${a.id === state.frontingId ? 'selected' : ''}>${esc(a.name)} (${Number(a.age || 0)})</option>`)
      .join('');
    if ($('loggedSystemBadge')) {
      const info = Object.values(SYSTEMS).find((s) => s.id === state.loggedSystem);
      $('loggedSystemBadge').textContent = info ? info.badge : `SYS: ${state.loggedSystem.toUpperCase()}`;
    }
    if ($('matchesOwnerName')) {
      const me = getFrontAlter();
      $('matchesOwnerName').textContent = me ? me.name : '...';
    }
    if ($('librarySystemName')) {
      $('librarySystemName').textContent = state.loggedSystem.toUpperCase();
    }
  }

  function renderMatchesBadge() {
    const badge = $('matchesBadge');
    if (!badge) return;
    const me = getFrontAlter();
    if (!me) {
      badge.classList.add('hidden');
      return;
    }
    const { matchesCount } = computeMetricsForAlter(me.id);
    badge.textContent = String(matchesCount);
    badge.classList.toggle('hidden', matchesCount <= 0);
  }

  // ===== FILTROS =====
  function isFilterActive() {
    const f = state.filters;
    return (
      f.minAge > 0 ||
      f.maxAge < 100 ||
      f.genders.length > 0 ||
      f.sexualities.length > 0 ||
      f.tastes.length > 0 ||
      f.interests.length > 0
    );
  }

  function renderFilterChips() {
    const makeChips = (containerId, list, key) => {
      const box = $(containerId);
      if (!box) return;
      box.innerHTML = list
        .map((item) => {
          const active = state.filters[key].includes(item);
          return `<button type="button" class="chip ${active ? 'active' : ''}" data-fval="${esc(item)}">${esc(item)}</button>`;
        })
        .join('');
      box.querySelectorAll('[data-fval]').forEach((btn) => {
        btn.onclick = () => {
          const val = btn.dataset.fval;
          const arr = state.filters[key];
          const idx = arr.indexOf(val);
          if (idx >= 0) arr.splice(idx, 1);
          else arr.push(val);
          btn.classList.toggle('active');
        };
      });
    };

    makeChips('filterGenderChips', GENDERS, 'genders');
    makeChips('filtroSex', SEXUALITIES, 'sexualities');
    makeChips('filtroGosto', TASTES, 'tastes');
    makeChips('filterInterestChips', INTERESTS_ADULT, 'interests');
    if ($('filterMinAge')) $('filterMinAge').value = String(state.filters.minAge);
    if ($('filterMaxAge')) $('filterMaxAge').value = String(state.filters.maxAge);
    if ($('filterAgeLabel')) {
      $('filterAgeLabel').textContent = `${state.filters.minAge} — ${state.filters.maxAge >= 100 ? '100+' : state.filters.maxAge}`;
    }
  }

  // ===== DISCOVER (DECK) =====
  function getDiscoverCandidates() {
    const me = getFrontAlter();
    if (!me) return [];
    const mySwipes = data.swipes[me.id] || {};
    const f = state.filters;

    const filtered = data.alters.filter((a) => {
      if (a.id === me.id) return false;
      if (a.system === state.loggedSystem) return false;
      if (a.status === 'draft') return false;
      if (mySwipes[a.id]) return false;
      if (ehMenor(a) !== ehMenor(me)) return false;

      const age = Number(a.age || 0);
      if (age < f.minAge) return false;
      if (f.maxAge < 100 && age > f.maxAge) return false;
      if (f.genders.length && !f.genders.includes(a.gender)) return false;
      if (f.sexualities.length && !f.sexualities.includes(a.sexuality)) return false;
      if (f.tastes.length) {
        const g = Array.isArray(a.gostos) ? a.gostos : [];
        if (!f.tastes.some((t) => g.includes(t))) return false;
      }
      if (f.interests.length) {
        const inter = Array.isArray(a.interests) ? a.interests : [];
        if (!f.interests.some((t) => inter.includes(t))) return false;
      }
      return true;
    });

    if (window.CEL_CLOUD?.shuffleWithSeed) {
      return window.CEL_CLOUD.shuffleWithSeed(filtered, `${state.deckOrderSeed}_${me.id}`);
    }
    return filtered;
  }

  function renderDeck() {
    const container = $('deckContainer');
    const actions = $('actionButtons');
    if (!container) return;

    const me = getFrontAlter();
    if (!me) {
      container.innerHTML = '<div class="empty-box">Crie ou selecione um alter do seu sistema para começar.</div>';
      actions?.classList.add('hidden');
      return;
    }

    const metrics = computeMetricsForAlter(me.id);
    const candidates = getDiscoverCandidates();
    const card = candidates[state.deckIndex % Math.max(1, candidates.length)];

    if (!candidates.length || !card) {
      container.innerHTML = `
        <div class="empty-box">
          <div>Sem novos perfis neste filtro para <b>${esc(me.name)}</b>.</div>
          <div class="field-hint">Super Likes restantes: ${metrics.superLeft}/${SUPER_LIMIT} • Likes dados: ${metrics.likesGiven}</div>
          <button type="button" id="resetDeckSeedBtn" class="btn btn-sm">RECARREGAR DECK</button>
        </div>`;
      actions?.classList.add('hidden');
      $('resetDeckSeedBtn')?.addEventListener('click', () => {
        state.deckOrderSeed = String(Date.now());
        state.deckIndex = 0;
        renderDeck();
      });
      return;
    }

    actions?.classList.remove('hidden');
    const photo = Array.isArray(card.photos) && card.photos[0] ? card.photos[0] : '';
    const interests = Array.isArray(card.interests) ? card.interests : [];

    container.innerHTML = `
      <article class="deck-card">
        <div class="deck-photo-area">
          ${
            photo
              ? `<img referrerpolicy="no-referrer" loading="lazy" src="${esc(photo)}" alt="${esc(card.name)}" />`
              : `<div class="deck-avatar-art"><div class="deck-avatar-glyph">✦</div><div class="field-hint">${esc(card.bio || 'Sem bio')}</div></div>`
          }
        </div>
        <div class="deck-footer">
          <div>
            <h3 class="deck-name">${esc(card.name)}, ${Number(card.age || 0)}</h3>
            <p class="deck-sys">SYS: ${esc((card.system || '').toUpperCase())} • ${esc(card.gender || '')}</p>
            <div class="chip-row" style="margin-top:6px;">
              ${interests.slice(0, 3).map((i) => `<span class="chip active">${esc(i)}</span>`).join('')}
            </div>
          </div>
          <button type="button" id="btnOpenDeckDossier" class="btn btn-sm">DOSSIÊ</button>
        </div>
      </article>
      <div class="field-hint" style="text-align:center;">
        Super Likes restantes (${esc(me.name)}): <b>${metrics.superLeft}/${SUPER_LIMIT}</b>
      </div>
    `;

    $('btnOpenDeckDossier')?.addEventListener('click', () => openInfoModal(card.id));
    if ($('btnSuper')) $('btnSuper').disabled = metrics.superLeft <= 0;
  }

  async function handleSwipe(action) {
    if (state.swiping) return;
    const me = getFrontAlter();
    const candidates = getDiscoverCandidates();
    const target = candidates[state.deckIndex % Math.max(1, candidates.length)];
    if (!me || !target) return;

    if (action === 'super' && countSuperLikesUsed(me.id) >= SUPER_LIMIT) {
      toast('Limite de 5 Super Likes atingido para este alter.');
      return;
    }

    state.swiping = true;
    try {
      data.swipes[me.id] = data.swipes[me.id] || {};
      data.swipes[me.id][target.id] = action;
      Storage.saveLocal();

      if (window.CEL_CLOUD?.setSwipe && firebase.apps.length && currentUid()) {
        await window.CEL_CLOUD.setSwipe(me.id, target.id, action).catch(() => {});
      }

      if (action === 'pass') window.som?.('passar');
      else if (action === 'super') window.som?.('match');
      else window.som?.('curtir');

      const mutual =
        (action === 'like' || action === 'super') &&
        (data.swipes[target.id]?.[me.id] === 'like' || data.swipes[target.id]?.[me.id] === 'super');

      if (mutual) {
        if ($('matchModalText')) {
          $('matchModalText').textContent = `${me.name} e ${target.name} se conectaram!`;
        }
        state.activeChatPeerId = target.id;
        $('matchModal')?.classList.remove('hidden');
        window.som?.('match');
      }

      state.deckIndex = 0;
      renderDeck();
      renderMatchesBadge();
      window.CEL_CONTADORES?.refresh?.();
    } finally {
      state.swiping = false;
    }
  }

  // ===== MATCHES & DESFAZER (ITEM 11 & 13) =====
  function renderMatches() {
    const list = $('matchesList');
    if (!list) return;
    const me = getFrontAlter();
    if (!me) {
      list.innerHTML = '<div class="empty-box">Selecione um alter na frente.</div>';
      return;
    }

    const mySw = data.swipes[me.id] || {};
    const peers = data.alters.filter(
      (a) =>
        a.id !== me.id &&
        a.status !== 'draft' &&
        (mySw[a.id] === 'like' || mySw[a.id] === 'super') &&
        (data.swipes[a.id]?.[me.id] === 'like' || data.swipes[a.id]?.[me.id] === 'super') &&
        ehMenor(a) === ehMenor(me)
    );

    if (!peers.length) {
      list.innerHTML = '<div class="empty-box">Ainda não há conexões mútuas para este alter.</div>';
      return;
    }

    list.innerHTML = peers
      .map((peer) => {
        const k = chatKey(me.id, peer.id);
        const msgs = data.chats[k] || [];
        const last = msgs[msgs.length - 1];
        const statusTxt = [peer.humor ? `HUMOR: ${peer.humor}` : '', peer.recado ? `RECADO: ${peer.recado}` : '']
          .filter(Boolean)
          .join(' • ');
        return `
          <div class="item-card">
            <div class="item-avatar">✦</div>
            <div class="item-info">
              <div class="item-name">${esc(peer.name)} <span class="status-tag">${esc((peer.system || '').toUpperCase())}</span></div>
              <div class="item-meta">${esc(statusTxt || 'Conexão mútua')}</div>
              <div class="item-last">${esc(last?.text || 'Sem mensagens ainda.')}</div>
            </div>
            <div class="item-actions">
              <button type="button" class="btn btn-primary btn-sm open-chat-btn" data-id="${esc(peer.id)}">CHAT</button>
              <button type="button" class="btn btn-sm open-dossier-btn" data-id="${esc(peer.id)}">DOSSIÊ</button>
            </div>
          </div>`;
      })
      .join('');

    list.querySelectorAll('.open-chat-btn').forEach((b) => {
      b.onclick = () => openChatModal(b.dataset.id);
    });
    list.querySelectorAll('.open-dossier-btn').forEach((b) => {
      b.onclick = () => openInfoModal(b.dataset.id);
    });
  }

  // ===== BIBLIOTECA PAGINADA DE 5 EM 5 (ITEM 10) =====
  function renderLibrary() {
    const list = $('libraryList');
    const pag = $('libraryPagination');
    if (!list) return;

    const sysAlters = data.alters.filter((a) => a.system === state.loggedSystem);
    const pageSize = 5;
    const totalPages = Math.max(1, Math.ceil(sysAlters.length / pageSize));
    if (state.libraryPage > totalPages) state.libraryPage = totalPages;

    const start = (state.libraryPage - 1) * pageSize;
    const slice = sysAlters.slice(start, start + pageSize);

    if (!slice.length) {
      list.innerHTML = '<div class="empty-box">Nenhum perfil cadastrado neste sistema.</div>';
      if (pag) pag.innerHTML = '';
      return;
    }

    list.innerHTML = slice
      .map((a) => {
        const isDraft = a.status === 'draft';
        const m = computeMetricsForAlter(a.id);
        return `
          <div class="item-card">
            <div class="item-avatar">${isDraft ? '✎' : '✦'}</div>
            <div class="item-info">
              <div class="item-name">
                ${esc(a.name)}, ${Number(a.age || 0)}
                <span class="status-tag">${isDraft ? 'RASCUNHO' : 'PUBLICADO'}</span>
              </div>
              <div class="item-meta">♥ ${m.likesGiven} • ★ ${m.superLeft}/${SUPER_LIMIT} • MATCHES ${m.matchesCount}</div>
              <div class="item-last">${esc(a.bio || 'Sem bio.')}</div>
            </div>
            <div class="item-actions">
              <button type="button" class="btn btn-sm" data-edit="${esc(a.id)}">EDITAR</button>
              <button type="button" class="btn btn-danger btn-sm" data-del="${esc(a.id)}">APAGAR</button>
            </div>
          </div>`;
      })
      .join('');

    list.querySelectorAll('[data-edit]').forEach((b) => {
      b.onclick = () => openAlterForm(b.dataset.edit);
    });
    list.querySelectorAll('[data-del]').forEach((b) => {
      b.onclick = () => deleteAlter(b.dataset.del);
    });

    if (pag) {
      pag.innerHTML = Array.from({ length: totalPages }, (_, i) => i + 1)
        .map(
          (p) =>
            `<button type="button" class="chip ${p === state.libraryPage ? 'active' : ''}" data-page="${p}">Parte ${p}</button>`
        )
        .join('');
      pag.querySelectorAll('[data-page]').forEach((b) => {
        b.onclick = () => {
          state.libraryPage = Number(b.dataset.page);
          renderLibrary();
        };
      });
    }
  }

  // ===== DOSSIÊ =====
  async function openInfoModal(alterId) {
    const a = getAlter(alterId);
    if (!a) return;
    state.infoAlterId = alterId;
    state.infoSubtab = 'sobre';

    if ($('infoModalTitle')) $('infoModalTitle').textContent = `DOSSIÊ // ${a.name}`;
    if ($('infoModalSystem')) $('infoModalSystem').textContent = `SYS: ${(a.system || '').toUpperCase()}`;

    const tabs = ['sobre', 'favs', 'relacoes', 'abo'];
    if (!ehMenor(a)) tabs.push('privado');

    const subtabsEl = $('infoSubtabs');
    if (subtabsEl) {
      subtabsEl.innerHTML = tabs
        .map((t) => `<button type="button" class="subtab-btn ${t === state.infoSubtab ? 'active' : ''}" data-itab="${t}">${t.toUpperCase()}</button>`)
        .join('');
      subtabsEl.querySelectorAll('[data-itab]').forEach((btn) => {
        btn.onclick = () => {
          state.infoSubtab = btn.dataset.itab;
          openInfoModal(alterId);
        };
      });
    }

    const body = $('infoModalBody');
    if (!body) return;

    if (state.infoSubtab === 'sobre') {
      body.innerHTML = `
        <div class="info-block">
          <div class="field-label">IDENTIDADE</div>
          <div><b>Nome:</b> ${esc(a.name)} • <b>Idade:</b> ${Number(a.age || 0)}</div>
          <div><b>Gênero:</b> ${esc(a.gender || '—')} • <b>Pronomes:</b> ${esc(a.pronouns || '—')}</div>
          <div><b>Sexualidade:</b> ${esc(a.sexuality || '—')}</div>
          <div><b>Bio:</b> ${esc(a.bio || '—')}</div>
        </div>`;
    } else if (state.infoSubtab === 'favs') {
      body.innerHTML = `
        <div class="info-block">
          <div class="field-label">PREFERÊNCIAS</div>
          <div><b>Pet:</b> ${esc(a.pet || '—')} • <b>Música:</b> ${esc(a.song || '—')}</div>
          <div><b>Conforto:</b> ${esc(a.comfort || '—')}</div>
          <div><b>Limites:</b> ${esc(a.boundaries || '—')}</div>
        </div>`;
    } else if (state.infoSubtab === 'relacoes') {
      body.innerHTML = `
        <div class="info-block">
          <div class="field-label">DINÂMICA</div>
          <div><b>Comunicação:</b> ${esc(a.commPref || '—')} • <b>Afeto:</b> ${esc(a.loveLang || '—')}</div>
          <div><b>Interesses:</b> ${esc((a.interests || []).join(', ') || '—')}</div>
        </div>`;
    } else if (state.infoSubtab === 'abo') {
      body.innerHTML = `
        <div class="info-block">
          <div class="field-label">ABO</div>
          <div><b>Role:</b> ${esc(a.aboRole || '—')} • <b>Cio:</b> ${esc(a.aboHeat || '—')}</div>
        </div>`;
    } else if (state.infoSubtab === 'privado') {
      body.innerHTML = `
        <div class="info-block">
          <div class="field-label">+18 / DINÂMICA</div>
          <div><b>Posição:</b> ${esc(a.position || '—')} • <b>Estilo:</b> ${esc(a.vanillaBdsm || '—')}</div>
          <div><b>Fetiches:</b> ${esc(a.fetiches || '—')}</div>
          <div><b>Aftercare:</b> ${esc(a.aftercare || '—')}</div>
        </div>`;
      await window.CEL_PERFIL?.renderSecaoPrivadaNoDossie?.(body, a);
    }

    $('infoModal')?.classList.remove('hidden');
  }

  // ===== FORMULÁRIO DE ALTER (COM CHIPS +18, RASCUNHO E LOCK ANTI-DUPLICAÇÃO) =====
  function renderChipGroup(containerId, items, activeListOrValue, onToggle) {
    const box = $(containerId);
    if (!box) return;
    const isArray = Array.isArray(activeListOrValue);
    box.innerHTML = items
      .map((item) => {
        const active = isArray ? activeListOrValue.includes(item) : activeListOrValue === item;
        return `<button type="button" class="chip ${active ? 'active' : ''}" data-cval="${esc(item)}">${esc(item)}</button>`;
      })
      .join('');
    box.querySelectorAll('[data-cval]').forEach((btn) => {
      btn.onclick = () => onToggle(btn.dataset.cval);
    });
  }

  function switchFormTab(ftab) {
    state.formTab = ftab;
    document.querySelectorAll('#formSubtabs .subtab-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.ftab === ftab);
    });
    ['sobre', 'favs', 'relacoes', 'abo', 'privado'].forEach((p) => {
      $(`fpane-${p}`)?.classList.toggle('hidden', p !== ftab);
    });
  }

  function refreshFormChips() {
    const age = Number($('fAge')?.value || 0);
    const interestOpts = age < 18 ? INTERESTS_MINOR : INTERESTS_ADULT;

    renderChipGroup('fLinguas', LANGUAGES, state.form.languages || [], (v) => {
      const arr = state.form.languages || [];
      const i = arr.indexOf(v);
      if (i >= 0) arr.splice(i, 1);
      else arr.push(v);
      state.form.languages = arr;
      $('fLinguaOutra')?.classList.toggle('hidden', !arr.includes('Outros'));
      refreshFormChips();
    });

    renderChipGroup('fGostos', TASTES, state.form.tastes || [], (v) => {
      const arr = state.form.tastes || [];
      const i = arr.indexOf(v);
      if (i >= 0) arr.splice(i, 1);
      else arr.push(v);
      state.form.tastes = arr;
      refreshFormChips();
    });

    renderChipGroup('fMonoChips', MONO_OPTS, state.form.monoType, (v) => {
      state.form.monoType = v;
      $('fOpenChips')?.parentElement?.classList.toggle('hidden', v !== 'N-mono');
      refreshFormChips();
    });

    renderChipGroup('fOpenChips', OPEN_OPTS, state.form.openType, (v) => {
      state.form.openType = v;
      refreshFormChips();
    });

    renderChipGroup('fInterestChips', interestOpts, state.form.interests || [], (v) => {
      const arr = state.form.interests || [];
      const i = arr.indexOf(v);
      if (i >= 0) arr.splice(i, 1);
      else arr.push(v);
      state.form.interests = arr;
      refreshFormChips();
    });

    renderChipGroup('fAboRoleChips', ABO_ROLES, state.form.aboRole, (v) => {
      state.form.aboRole = v;
      $('fAboOutro')?.classList.toggle('hidden', v !== 'Outros');
      refreshFormChips();
    });

    renderChipGroup('fAboHeatChips', ABO_HEAT, state.form.aboHeat, (v) => {
      state.form.aboHeat = v;
      refreshFormChips();
    });

    renderChipGroup('fPeaceCoffinChips', PEACE_COFFIN, state.form.peaceCoffin || [], (v) => {
      const arr = state.form.peaceCoffin || [];
      const i = arr.indexOf(v);
      if (i >= 0) arr.splice(i, 1);
      else arr.push(v);
      state.form.peaceCoffin = arr;
      refreshFormChips();
    });

    renderChipGroup('fPositionChips', POSITIONS, state.form.position, (v) => {
      state.form.position = v;
      refreshFormChips();
    });

    renderChipGroup('fVanillaChips', VANILLA_OPTS, state.form.vanillaBdsm, (v) => {
      state.form.vanillaBdsm = v;
      $('bdsmSubGroup')?.classList.toggle('hidden', v === 'Vanilla');
      refreshFormChips();
    });

    renderChipGroup('fBdsmRoleChips', BDSM_ROLES, state.form.bdsmRole, (v) => {
      state.form.bdsmRole = v;
      $('fBdsmOutro')?.classList.toggle('hidden', v !== 'Outros');
      refreshFormChips();
    });
  }

  function openAlterForm(editId) {
    $('alterFormError')?.classList.add('hidden');
    window.CEL_PERFIL?.garantirCamposPrivadosNoForm?.();

    const existing = editId ? getAlter(editId) : null;
    if (existing && existing.system !== state.loggedSystem) return;

    if ($('alterFormTitle')) $('alterFormTitle').textContent = existing ? 'EDITAR PERFIL' : 'NOVO PERFIL';
    if ($('editAlterId')) $('editAlterId').value = existing ? existing.id : '';
    if ($('editAlterStatus')) $('editAlterStatus').value = existing?.status === 'draft' ? 'draft' : 'published';

    $('fName').value = existing?.name || '';
    $('fAge').value = existing?.age != null ? String(existing.age) : '';
    $('fNiver').value = existing?.niver || '';
    $('fGender').value = existing?.gender || '';
    $('fPronouns').value = existing?.pronouns || '';

    const sx = existing?.sexuality || '';
    if (SEXUALITIES.includes(sx)) {
      $('fSexTipo').value = sx;
      $('fSexuality').value = '';
      $('fSexuality').classList.add('hidden');
    } else {
      $('fSexTipo').value = sx ? 'Outro' : '';
      $('fSexuality').value = sx;
      $('fSexuality').classList.toggle('hidden', !sx);
    }

    $('fAltura').value = existing?.altura || '';
    $('fEspTipo').value = existing?.especie && existing.especie !== 'Humano' ? 'Não humano' : existing?.especie || '';
    $('fEspecie').value = existing?.especie && existing.especie !== 'Humano' ? existing.especie : '';
    $('fEspecie').classList.toggle('hidden', $('fEspTipo').value !== 'Não humano');

    $('fBio').value = existing?.bio || '';
    $('fAppearance').value = existing?.appearance || '';
    $('fSystemRole').value = existing?.systemRole || '';
    $('fSymptomHolder').value = existing?.symptomHolder || '';
    $('fHasFamily').value = existing?.hasFamily || 'Não';
    $('fFamilyNames').value = existing?.familyNames || '';
    $('fFavColor').value = existing?.favColor || '#93ba94';
    if ($('fFavColorHex')) $('fFavColorHex').textContent = $('fFavColor').value;
    $('fPet').value = existing?.pet || 'Gato';
    $('fSong').value = existing?.song || '';
    $('fSongUrl').value = existing?.songUrl || '';
    $('fComfort').value = existing?.comfort || '';
    $('fPetPeeve').value = existing?.petPeeve || '';
    $('fBoundaries').value = existing?.boundaries || '';
    $('fCommPref').value = existing?.commPref || 'Texto';
    $('fLoveLang').value = existing?.loveLang || 'Tempo de qualidade';
    $('fHasInsys').value = existing?.hasInsys || 'Não';
    $('fInsysDesc').value = existing?.insysDesc || '';
    $('fXeno').value = existing?.xeno || 'Não';
    $('fXenoDesc').value = existing?.xenoDesc || '';
    $('fXenoDesc').classList.toggle('hidden', $('fXeno').value !== 'Sim');
    $('fAboHomo').value = existing?.aboHomo || '';
    $('fPrivatePublic').checked = Boolean(existing?.privatePublic);
    $('fDinTexto').value = existing?.dinamicaTexto || '';
    $('fFetiches').value = existing?.fetiches || '';
    $('fAfterSim').value = existing?.aftercare ? 'Sim' : 'Não';
    $('fAftercare').value = existing?.aftercare || '';
    $('fGostoOutro').value = existing?.gostoOutro || '';
    $('fLinguaOutra').value = existing?.linguaOutra || '';
    $('fAboOutro').value = existing?.aboOutro || '';
    $('fBdsmOutro').value = existing?.bdsmOutro || '';
    $('fPhotoUrl1').value = existing?.photos?.[0] || '';
    $('fPhotoUrl2').value = existing?.photos?.[1] || '';

    state.form = {
      photos: Array.isArray(existing?.photos) ? existing.photos.slice(0, 2) : [],
      languages: Array.isArray(existing?.linguas) ? existing.linguas.slice() : ['Português'],
      tastes: Array.isArray(existing?.gostos) ? existing.gostos.slice() : [],
      monoType: existing?.monoType || '',
      openType: existing?.openType || '',
      interests: Array.isArray(existing?.interests) && existing.interests.length ? existing.interests.slice() : ['Amizade'],
      aboRole: existing?.aboRole || 'Beta',
      aboHeat: existing?.aboHeat || 'Não',
      peaceCoffin: Array.isArray(existing?.peaceCoffin) ? existing.peaceCoffin.slice() : [],
      position: existing?.position || 'Flex',
      vanillaBdsm: existing?.vanillaBdsm || 'Vanilla',
      bdsmRole: existing?.bdsmRole || 'Nenhum'
    };

    $('bdsmSubGroup')?.classList.toggle('hidden', state.form.vanillaBdsm === 'Vanilla');
    refreshFormChips();
    switchFormTab('sobre');
    $('alterFormModal')?.classList.remove('hidden');
  }

  async function saveAlterForm(statusOverride) {
    if (state.savingAlter) return;
    state.savingAlter = true;

    const btnPub = $('submitAlterFormBtn');
    const btnDraft = $('saveDraftAlterBtn');
    if (btnPub) btnPub.disabled = true;
    if (btnDraft) btnDraft.disabled = true;

    try {
      const name = ($('fName')?.value || '').trim();
      const ageRaw = ($('fAge')?.value || '').trim();
      const gender = $('fGender')?.value || '';
      const sexTipo = $('fSexTipo')?.value || '';
      const sexualidade = sexTipo === 'Outro' ? ($('fSexuality')?.value || '').trim() : sexTipo;
      const idade = ageRaw === '' ? NaN : Number(ageRaw);
      const statusFinal =
        statusOverride === 'draft' || statusOverride === 'published'
          ? statusOverride
          : $('editAlterStatus')?.value === 'draft'
          ? 'draft'
          : 'published';

      const faltando = [];
      if (!name) faltando.push('Nome');
      if (statusFinal === 'published') {
        if (!Number.isInteger(idade) || idade < 0) faltando.push('Idade');
        if (!gender) faltando.push('Gênero');
        if (!sexualidade) faltando.push('Sexualidade');
      }

      if (faltando.length) {
        if ($('alterFormError')) {
          $('alterFormError').textContent = `Falta preencher: ${faltando.join(', ')}.`;
          $('alterFormError').classList.remove('hidden');
        }
        switchFormTab('sobre');
        return;
      }

      const idadeSegura = Number.isInteger(idade) && idade >= 0 ? idade : 0;
      const urls = [($('fPhotoUrl1')?.value || '').trim(), ($('fPhotoUrl2')?.value || '').trim()].filter(Boolean);
      const editId = ($('editAlterId')?.value || '').trim();
      const existing = editId ? getAlter(editId) : null;
      const finalId = editId || `alt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

      const interestsFiltered =
        idadeSegura < 18
          ? (state.form.interests || []).filter((v) => INTERESTS_MINOR.includes(v))
          : (state.form.interests || []).slice();

      const payload = {
        id: finalId,
        system: state.loggedSystem,
        ownerUid: existing?.ownerUid || currentUid() || null,
        name,
        age: idadeSegura,
        gender: gender || 'Não Binário',
        status: statusFinal,
        pronouns: ($('fPronouns')?.value || '').trim(),
        sexuality: sexualidade || 'Não informado',
        altura: ($('fAltura')?.value || '').trim(),
        especie: $('fEspTipo')?.value === 'Não humano' ? ($('fEspecie')?.value || '').trim() || 'Não humano' : $('fEspTipo')?.value || '',
        linguas: state.form.languages || [],
        linguaOutra: ($('fLinguaOutra')?.value || '').trim(),
        gostos: state.form.tastes || [],
        gostoOutro: ($('fGostoOutro')?.value || '').trim(),
        xeno: $('fXeno')?.value || 'Não',
        xenoDesc: ($('fXenoDesc')?.value || '').trim(),
        systemRole: ($('fSystemRole')?.value || '').trim(),
        symptomHolder: ($('fSymptomHolder')?.value || '').trim(),
        hasFamily: $('fHasFamily')?.value || 'Não',
        familyNames: ($('fFamilyNames')?.value || '').trim(),
        bio: ($('fBio')?.value || '').trim(),
        appearance: ($('fAppearance')?.value || '').trim(),
        favColor: $('fFavColor')?.value || '#93ba94',
        pet: $('fPet')?.value || 'Gato',
        song: ($('fSong')?.value || '').trim(),
        songUrl: ($('fSongUrl')?.value || '').trim(),
        niver: $('fNiver')?.value || '',
        comfort: ($('fComfort')?.value || '').trim(),
        petPeeve: ($('fPetPeeve')?.value || '').trim(),
        boundaries: ($('fBoundaries')?.value || '').trim(),
        commPref: $('fCommPref')?.value || 'Texto',
        loveLang: $('fLoveLang')?.value || 'Tempo de qualidade',
        hasInsys: $('fHasInsys')?.value || 'Não',
        insysDesc: ($('fInsysDesc')?.value || '').trim(),
        monoType: idadeSegura < 18 ? '' : state.form.monoType,
        openType: idadeSegura >= 18 && state.form.monoType === 'N-mono' ? state.form.openType : '',
    ['discover', 'matches', 'mural', 'library', 'settings'].forEach((t) => $(`tab-${t}`)?.classList.toggle('hidden', t !== tab));
    document.querySelectorAll('.nav-btn').forEach((b) => b.classList.toggle('active', b.dataset.tab === tab));
    if (tab === 'mural') switchMuralSec(state.activeMuralSec);
    renderAll();
  }

  function switchMuralSec(sec) {
    state.activeMuralSec = sec || 'posts';
    document.querySelectorAll('#tab-mural [data-sec]').forEach((b) => {
      b.classList.toggle('btn-primary', b.dataset.sec === state.activeMuralSec);
    });
    ['posts', 'blind', 'quiz', 'jogo', 'arcade', 'semana', 'ranking'].forEach((s) => {
      $(`sec-${s}`)?.classList.toggle('hidden', s !== state.activeMuralSec);
    });
    if (state.activeMuralSec === 'blind') renderBlindDates();
    if (state.activeMuralSec === 'ranking') renderRankingSection();
  }

  function isBlindMutual(a, b) {
    if (!a || !b || a.system === b.system) return false;
    if (!BLIND_ALLOWED_SYSTEMS.has(a.system) || !BLIND_ALLOWED_SYSTEMS.has(b.system)) return false;
    const sw = data.swipes || {};
    const aLikesB = sw[a.id]?.[b.id] === 'like' || sw[a.id]?.[b.id] === 'super';
    const bLikesA = sw[b.id]?.[a.id] === 'like' || sw[b.id]?.[a.id] === 'super';
    return aLikesB && bLikesA && window.ehMenor?.(a) === window.ehMenor?.(b);
  }

  function renderBlindDates() {
    const box = $('sec-blind');
    if (!box) return;
    const me = getAlter(state.frontingId);
    if (!me) {
      box.innerHTML = '<div class="empty-box">Selecione um alter na frente.</div>';
      return;
    }
    const candidates = data.alters.filter((a) => a.id !== me.id && a.status !== 'draft' && isBlindMutual(me, a));
    const agora = Date.now();
    const active = blindDates.filter((b) => (b.expiresAt || 0) > agora && (b.alterA === me.id || b.alterB === me.id));

    box.innerHTML = `
      <div class="pin-box">
        <div class="field-label">ENCONTRO ÀS CEGAS (2H • SÓ EMOJIS)</div>
        <select id="blindTargetSel">
          <option value="">Escolha um match de outro sistema...</option>
          ${candidates.map((c) => `<option value="${escapeHtml(c.id)}">${escapeHtml(BLIND_LABELS[c.system] || c.system)} — ${escapeHtml(c.name)}</option>`).join('')}
        </select>
        <div style="display:grid;grid-template-columns:1fr auto;gap:6px;">
          <input id="blindEmojiInput" type="text" maxlength="8" placeholder="Só emojis (ex.: 🌙✨)" />
          <button type="button" id="blindCreateBtn" class="btn btn-primary btn-sm">INICIAR 2H</button>
        </div>
      </div>
      <div style="display:flex;flex-direction:column;gap:8px;">
        ${
          active.length
            ? active
                .map((b) => {
                  const restMin = Math.max(1, Math.ceil(((b.expiresAt || 0) - agora) / 60000));
                  const emojis = Array.isArray(b.emojis) ? b.emojis : [];
                  return `
                    <div class="post" data-bid="${escapeHtml(b.id)}">
                      <div class="item-meta"><span>ATIVO • ${restMin} min</span><span class="status-tag">${escapeHtml(BLIND_LABELS[b.systemA] || '')} ↔ ${escapeHtml(BLIND_LABELS[b.systemB] || '')}</span></div>
                      <div style="font-size:20px;letter-spacing:4px;">${emojis.map((e) => escapeHtml(e)).join(' ') || '❔'}</div>
                      <div style="display:grid;grid-template-columns:1fr auto;gap:6px;">
                        <input type="text" maxlength="8" class="blind-reply-input" placeholder="Enviar emoji..." />
                        <button type="button" class="btn btn-sm blind-reply-btn">ENVIAR</button>
                      </div>
                    </div>`;
                })
                .join('')
            : '<div class="empty-box">Nenhum encontro às cegas ativo.</div>'
        }
      </div>
    `;

    const onlyEmoji = (txt) => {
      const clean = String(txt || '').replace(/[\s\u200d\uFE0F]/g, '');
      const found = clean.match(/\p{Extended_Pictographic}/gu);
      return found ? found.slice(0, 3).join('') : '';
    };

    $('blindCreateBtn')?.addEventListener('click', () => {
      const target = getAlter($('blindTargetSel')?.value || '');
      const em = onlyEmoji($('blindEmojiInput')?.value || '') || '🌙';
      if (!target || !isBlindMutual(me, target)) {
        UI.toast('Selecione um match mútuo de outro sistema.');
        return;
      }
      const id = `blind_${[me.id, target.id].sort().join('__')}`;
      const payload = {
        id,
        alterA: me.id,
        alterB: target.id,
        systemA: me.system,
        systemB: target.system,
        emojis: [em],
        expiresAt: Date.now() + 2 * 3600 * 1000
      };
      blindDates = blindDates.filter((x) => x.id !== id).concat(payload);
      firebase.firestore().collection('blind_dates').doc(id).set(payload, { merge: true }).catch(() => {});
      window.som?.('msg');
      renderBlindDates();
    });

    box.querySelectorAll('.blind-reply-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const card = btn.closest('[data-bid]');
        const bid = card?.dataset.bid;
        const inp = card?.querySelector('.blind-reply-input');
        const em = onlyEmoji(inp?.value || '');
        if (!bid || !em) {
          UI.toast('Use apenas emojis.');
          return;
        }
        const entry = blindDates.find((x) => x.id === bid);
        if (!entry) return;
        entry.emojis = (entry.emojis || []).concat(em).slice(-24);
        if (inp) inp.value = '';
        firebase.firestore().collection('blind_dates').doc(bid).set({ emojis: entry.emojis }, { merge: true }).catch(() => {});
        window.som?.('curtir');
        renderBlindDates();
      });
    });
  }

  function renderRankingSection() {
    const box = $('sec-ranking');
    if (!box) return;
    const scored = data.alters
      .filter((a) => a.status !== 'draft')
      .map((a) => {
        let likesRec = 0;
        let supersRec = 0;
        Object.entries(data.swipes || {}).forEach(([fromId, targets]) => {
          if (fromId === a.id || !targets) return;
          if (targets[a.id] === 'like') likesRec += 1;
          if (targets[a.id] === 'super') supersRec += 1;
        });
        const score = likesRec + supersRec * 3;
        const emoji = Array.isArray(a.peaceCoffin) && a.peaceCoffin[0] ? a.peaceCoffin[0] : '✦';
        return { id: a.id, emoji, likesRec, supersRec, score };
      })
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 10);

    box.innerHTML = `
      <div class="pin-box">
        <div class="field-label">RANKING ANÔNIMO (1 SUPER = 3 LIKES)</div>
        ${
          scored.length
            ? scored.map((x, i) => `<div class="item-card" style="padding:8px 10px;justify-content:space-between;"><span>#${i + 1} <span style="font-size:18px;">${escapeHtml(x.emoji)}</span></span><span class="status-tag">${x.score} PTS (${x.likesRec}♥ / ${x.supersRec}★)</span></div>`).join('')
            : '<div class="empty-box">Sem pontos no ranking ainda.</div>'
        }
      </div>
    `;
  }

  function renderAll() {
  async function saveAlterForm(statusOverride) {
    if (state.savingAlter) return;
    state.savingAlter = true;
    const btnPub = $('submitAlterFormBtn');
    const btnDraft = $('saveDraftAlterBtn');
    if (btnPub) btnPub.disabled = true;
    if (btnDraft) btnDraft.disabled = true;

    try {
      const name = $('fName').value.trim();
      const ageRaw = $('fAge').value.trim();
      const gender = $('fGender').value;
      const sexTipo = $('fSexTipo').value;
      const sexualidade = sexTipo === 'Outro' ? $('fSexuality').value.trim() : sexTipo;
      const idade = ageRaw === '' ? NaN : Number(ageRaw);
      const statusFinal = statusOverride === 'draft' ? 'draft' : 'published';
      const interesses = Array.isArray(state.form.interests) && state.form.interests.length
        ? state.form.interests
        : ['Amizade'];

      const faltando = [];
      if (!name) faltando.push('Nome');
      if (statusFinal === 'published') {
        if (!Number.isInteger(idade) || idade < 0) faltando.push('Idade');
        if (!gender) faltando.push('Gênero');
        if (!sexualidade) faltando.push('Sexualidade');
      }

      if (faltando.length) {
        if ($('alterFormError')) {
          $('alterFormError').textContent = `Falta preencher: ${faltando.join(', ')}.`;
          $('alterFormError').classList.remove('hidden');
        }
        switchFormTab('sobre');
        return;
      }
      state.form.interests = interesses;

      const urls = [$('fPhotoUrl1').value.trim(), $('fPhotoUrl2').value.trim()].filter(Boolean);
      const editId = $('editAlterId').value;
      const idadeSegura = Number.isInteger(idade) && idade >= 0 ? idade : 0;
      const payload = {
        id: editId || ('alt-' + Date.now()), system: state.loggedSystem, status: statusFinal, name, age: idadeSegura, gender: gender || 'Não Binário',
        pronouns: $('fPronouns').value.trim(), sexuality: sexualidade || 'Não informado', altura: $('fAltura').value.trim(),
        especie: $('fEspTipo').value === 'Não humano' ? $('fEspecie').value.trim() || 'Não humano' : $('fEspTipo').value,
        linguas: [...linguas], linguaOutra: linguas.includes('Outros') ? $('fLinguaOutra').value.trim() : '',
        gostos: [...gostos], xeno: $('fXeno').value, xenoDesc: $('fXeno').value === 'Sim' ? $('fXenoDesc').value.trim() : '',
        systemRole: $('fSystemRole').value.trim(), symptomHolder: $('fSymptomHolder').value.trim(),
        hasFamily: $('fHasFamily').value, familyNames: $('fHasFamily').value === 'Sim' ? $('fFamilyNames').value.trim() : '',
        bio: $('fBio').value.trim(), appearance: $('fAppearance').value.trim(), favColor: $('fFavColor').value, pet: $('fPet').value,
        song: $('fSong').value.trim(), songUrl: $('fSongUrl').value.trim(), niver: $('fNiver').value,
        comfort: $('fComfort').value.trim(), petPeeve: $('fPetPeeve').value.trim(),
        commPref: $('fCommPref').value, loveLang: $('fLoveLang').value, hasInsys: $('fHasInsys').value,
        insysDesc: $('fHasInsys').value === 'Sim' ? $('fInsysDesc').value.trim() : '',
        monoType: idadeSegura < 18 ? '' : state.form.monoType,
        openType: idadeSegura >= 18 && state.form.monoType === 'N-mono' ? state.form.openType : '',
        interests: idadeSegura < 18 ? state.form.interests.filter((v) => ['Amizade', 'Família'].includes(v)) : [...state.form.interests],
        boundaries: $('fBoundaries').value.trim(),
        aboRole: idadeSegura < 18 ? '' : state.form.aboRole,
        aboOutro: idadeSegura < 18 ? '' : (state.form.aboRole === 'Outros' ? $('fAboOutro').value.trim() : ''),
        aboHeat: idadeSegura < 18 ? '' : state.form.aboHeat,
        privatePublic: idadeSegura >= 18 && $('fPrivatePublic').checked,
        peaceCoffin: [...state.form.peaceCoffin], position: state.form.position, vanillaBdsm: state.form.vanillaBdsm,
        bdsmRole: state.form.vanillaBdsm === 'BDSM' ? state.form.bdsmRole : 'Nenhum',
        aftercare: state.form.vanillaBdsm === 'BDSM' && $('fAfterSim').value === 'Sim' ? $('fAftercare').value.trim() || 'Sim' : '',
        gostoOutro: $('fGostoOutro').value.trim(), aboHomo: $('fAboHomo').value,
        bdsmOutro: state.form.bdsmRole === 'Outros' ? $('fBdsmOutro').value.trim() : '',
        dinamicaTexto: $('fDinTexto').value.trim(), fetiches: $('fFetiches').value.trim(),
        photos: urls
      };
      if (idadeSegura < 18 && !payload.interests.length) payload.interests = ['Amizade'];
      if (editId) { const i = data.alters.findIndex((a) => a.id === editId); if (i !== -1) data.alters[i] = payload; }
      else { data.alters.push(payload); if (!state.frontingId) state.frontingId = payload.id; }

      try {
        await Storage.save(data);
      } catch (err) {
        console.warn('[CELESTIALS] Falha ao salvar perfil:', err);
        UI.toast('NÃO SALVOU: ' + (err?.code || 'erro'));
        return;
      }
      try {
        if (typeof Nuvem.salvarDadosPosMatch === 'function') {
          await Nuvem.salvarDadosPosMatch(payload.id, window.CEL_PERFIL?.lerDadosPrivadosDoForm?.() || {});
        }
      } catch (err) {
        console.warn('[CELESTIALS] Falha ao salvar dados pós-match:', err);
        UI.toast('PERFIL SALVO (DADOS PRIVADOS PENDENTES)');
      }
      $('alterFormModal')?.classList.add('hidden');
      renderAll();
      UI.toast(statusFinal === 'draft' ? 'RASCUNHO SALVO' : 'SALVO');
    } finally {
      state.savingAlter = false;
      if (btnPub) btnPub.disabled = false;
      if (btnDraft) btnDraft.disabled = false;
    }
  }

  function deleteAlter(id) {
    if (getMyAlters().length <= 1) { UI.toast('Mantenha ao menos 1 perfil.'); return; }
    if (!confirm('Apagar este perfil?')) return;
    data.alters = data.alters.filter((a) => a.id !== id);
    Storage.save(data);
    renderAll();
    UI.toast('REMOVIDO');
  }

  function initLibraryAndModals() {
    if ($('openCreateAlterBtn')) $('openCreateAlterBtn').onclick = () => openAlterForm(null);
    if ($('closeAlterFormBtn')) $('closeAlterFormBtn').onclick = () => $('alterFormModal')?.classList.add('hidden');
    if ($('cancelAlterFormBtn')) $('cancelAlterFormBtn').onclick = () => $('alterFormModal')?.classList.add('hidden');
    if ($('saveDraftAlterBtn')) $('saveDraftAlterBtn').onclick = () => saveAlterForm('draft');
    if ($('submitAlterFormBtn')) $('submitAlterFormBtn').onclick = () => saveAlterForm('published');
    if ($('closeInfoModalBtn')) $('closeInfoModalBtn').onclick = () => $('infoModal')?.classList.add('hidden');
    document.querySelectorAll('#tab-mural [data-sec]').forEach((b) => {
      b.addEventListener('click', () => {
        window.som?.('aba');
        switchMuralSec(b.dataset.sec);
      });
    });
    document.querySelectorAll('#formSubtabs .subtab-btn').forEach((b) => (b.onclick = () => switchFormTab(b.dataset.ftab)));
    if ($('fFavColor')) $('fFavColor').oninput = (e) => { if ($('fFavColorHex')) $('fFavColorHex').textContent = e.target.value; };
    if ($('fGalleryInput')) {
      $('fGalleryInput').onchange = async (e) => {
        for (const file of Array.from(e.target.files || [])) {
          if (state.form.photos.length >= 2) break;
          state.form.photos.push(await compressImageFile(file));
        }
        e.target.value = '';
        renderFormPhotosPreview();
      };
    }
  }

  Nuvem.iniciar(firebaseConfig, data, () => {
    if (!state.loggedSystem) return;
    renderAll();
    if (!$('chatModal')?.classList.contains('hidden')) renderChatMessages();
  }, (e) => UI.toast('NÃO SALVOU: ' + (e?.code || 'erro')));

  if (firebase.apps?.length) {
    firebase.firestore().collection('blind_dates').limit(40).onSnapshot(
      (snap) => {
        blindDates = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        const me = getAlter(state.frontingId);
        const active = me
          ? blindDates.filter((b) => (b.expiresAt || 0) > Date.now() && (b.alterA === me.id || b.alterB === me.id))
          : [];
        if (active.length) {
          const latest = active[0];
          const key = `${latest.id}_${latest.expiresAt}`;
          if (key !== lastBlindNotifKey) {
            lastBlindNotifKey = key;
            window.som?.('msg');
            UI.toast('MSN // Encontro às Cegas ativo (2h)');
          }
        }
        if (state.activeTab === 'mural' && state.activeMuralSec === 'blind') renderBlindDates();
      },
      () => {}
    );
  }

  // ===== AUTH & INIT =====
  function enterApp(systemId, email) {
    state.loggedSystem = systemId || 'ix';
    state.loggedEmail = email || '';
    ensureFrontingValid();
    $('loginScreen')?.classList.add('hidden');
    $('appShell')?.classList.remove('hidden');
    startFirestoreListeners();
    switchTab('discover');
    renderAll();
  }

  function bindEvents() {
    if ($('loginEmail') && window.CEL_CLOUD?.getSavedEmail) {
      $('loginEmail').value = window.CEL_CLOUD.getSavedEmail();
    }

    $('loginForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const email = ($('loginEmail')?.value || '').trim().toLowerCase();
      const pass = $('loginPinInput')?.value || '';
      const remember = Boolean($('lembrar')?.checked);
      const errBox = $('loginError');
      errBox?.classList.add('hidden');

      if (!pass) {
        if (errBox) {
          errBox.textContent = 'Digite a senha.';
          errBox.classList.remove('hidden');
        }
        return;
      }

      const sysInfo = SYSTEMS[email] || { id: 'ix' };
      if (firebase.apps.length && email) {
        showLoading(true, 'AUTENTICANDO...');
        try {
          if (window.CEL_CLOUD?.login) {
            await window.CEL_CLOUD.login(email, pass, remember);
          } else {
            await firebase.auth().signInWithEmailAndPassword(email, pass);
          }
          enterApp(sysInfo.id, email);
        } catch (err) {
          if (errBox) {
            errBox.textContent = err?.message || 'Falha no login.';
            errBox.classList.remove('hidden');
          }
        } finally {
          showLoading(false);
        }
      } else {
        enterApp(sysInfo.id, email);
      }
    });

    $('logoutBtn')?.addEventListener('click', async () => {
      cleanupListeners();
      if (firebase.apps.length && window.CEL_CLOUD?.logout) {
        await window.CEL_CLOUD.logout().catch(() => {});
      }
      $('appShell')?.classList.add('hidden');
      $('loginScreen')?.classList.remove('hidden');
    });

    $('frontingSelect')?.addEventListener('change', (e) => {
      state.frontingId = e.target.value;
      state.deckOrderSeed = String(Date.now());
      state.deckIndex = 0;
      renderAll();
    });

    document.querySelectorAll('.bottom-nav .nav-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        window.som?.('aba');
        switchTab(btn.dataset.tab);
      });
    });

    $('btnAbaInfo')?.addEventListener('click', () => {
      $('abaAjuda')?.classList.toggle('hidden');
    });

    $('btnPass')?.addEventListener('click', () => handleSwipe('pass'));
    $('btnSuper')?.addEventListener('click', () => handleSwipe('super'));
    $('btnLike')?.addEventListener('click', () => handleSwipe('like'));

    // Filtros
    $('openFilterBtn')?.addEventListener('click', () => {
      renderFilterChips();
      $('filterModal')?.classList.remove('hidden');
    });
    $('closeFilterModalBtn')?.addEventListener('click', () => $('filterModal')?.classList.add('hidden'));
    $('filterMinAge')?.addEventListener('input', (e) => {
      state.filters.minAge = Number(e.target.value);
      if ($('filterAgeLabel')) {
        $('filterAgeLabel').textContent = `${state.filters.minAge} — ${state.filters.maxAge >= 100 ? '100+' : state.filters.maxAge}`;
      }
    });
    $('filterMaxAge')?.addEventListener('input', (e) => {
      state.filters.maxAge = Number(e.target.value);
      if ($('filterAgeLabel')) {
        $('filterAgeLabel').textContent = `${state.filters.minAge} — ${state.filters.maxAge >= 100 ? '100+' : state.filters.maxAge}`;
      }
    });
    $('clearFiltersBtn')?.addEventListener('click', () => {
      state.filters = { minAge: 0, maxAge: 100, genders: [], sexualities: [], tastes: [], interests: [] };
      renderFilterChips();
    });
    $('applyFiltersBtn')?.addEventListener('click', () => {
      $('filterModal')?.classList.add('hidden');
      $('filterActiveDot')?.classList.toggle('hidden', !isFilterActive());
      state.deckIndex = 0;
      renderDeck();
    });

    // Sub-abas do Mural (inclui Encontro às Cegas e Ranking)
    document.querySelectorAll('#tab-mural [data-sec]').forEach((btn) => {
      btn.addEventListener('click', () => {
        window.som?.('aba');
        switchMuralSec(btn.dataset.sec);
      });
    });

    // Formulário de Alter
    $('openCreateAlterBtn')?.addEventListener('click', () => openAlterForm(null));
    $('closeAlterFormBtn')?.addEventListener('click', () => $('alterFormModal')?.classList.add('hidden'));
    $('cancelAlterFormBtn')?.addEventListener('click', () => $('alterFormModal')?.classList.add('hidden'));
    $('saveDraftAlterBtn')?.addEventListener('click', () => saveAlterForm('draft'));
    $('submitAlterFormBtn')?.addEventListener('click', () => saveAlterForm('published'));
    $('closeInfoModalBtn')?.addEventListener('click', () => $('infoModal')?.classList.add('hidden'));

    document.querySelectorAll('#formSubtabs .subtab-btn').forEach((btn) => {
      btn.addEventListener('click', () => switchFormTab(btn.dataset.ftab));
    });

    $('fSexTipo')?.addEventListener('change', (e) => {
      $('fSexuality')?.classList.toggle('hidden', e.target.value !== 'Outro');
    });
    $('fEspTipo')?.addEventListener('change', (e) => {
      $('fEspecie')?.classList.toggle('hidden', e.target.value !== 'Não humano');
    });
    $('fXeno')?.addEventListener('change', (e) => {
      $('fXenoDesc')?.classList.toggle('hidden', e.target.value !== 'Sim');
    });
    $('fFavColor')?.addEventListener('input', (e) => {
      if ($('fFavColorHex')) $('fFavColorHex').textContent = e.target.value;
    });
    $('fAge')?.addEventListener('change', refreshFormChips);

    // Match modal & Chat
    $('closeMatchModalBtn')?.addEventListener('click', () => $('matchModal')?.classList.add('hidden'));
    $('matchOpenChatBtn')?.addEventListener('click', () => {
      $('matchModal')?.classList.add('hidden');
      if (state.activeChatPeerId) openChatModal(state.activeChatPeerId);
    });
    $('closeChatModalBtn')?.addEventListener('click', () => $('chatModal')?.classList.add('hidden'));
    $('btnDesfazer')?.addEventListener('click', undoCurrentMatch);

    $('chatForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const me = getFrontAlter();
      const peerId = state.activeChatPeerId;
      const inp = $('chatMessageInput');
      const text = (inp?.value || '').trim();
      if (!me || !peerId || !text) return;

      const k = chatKey(me.id, peerId);
      const msg = { senderId: me.id, text, ts: Date.now() };
      data.chats[k] = (data.chats[k] || []).concat(msg);
      inp.value = '';
      Storage.saveLocal();
      renderChatMessages();
      window.som?.('curtir');

      if (firebase.apps.length && currentUid()) {
        await firebase
          .firestore()
          .collection('chats')
          .doc(k)
          .set(
            {
              alterA: k.split('__')[0],
              alterB: k.split('__')[1],
              messages: firebase.firestore.FieldValue.arrayUnion(msg),
              updatedAt: Date.now()
            },
            { merge: true }
          )
          .catch(() => {});
      }
    });

    // Ajustes & Diagnóstico
    $('btnExportJson')?.addEventListener('click', exportBackupJson);
    $('btnImportJson')?.addEventListener('click', () => $('inputImportJson')?.click());
    $('inputImportJson')?.addEventListener('change', (e) => {
      const f = e.target.files?.[0];
      if (f) importBackupJson(f);
      e.target.value = '';
    });
    $('btnTeste')?.addEventListener('click', () => {
      const info = window.CEL_DIAG?.coletarStatus?.();
      if ($('testeSaida') && info) {
        $('testeSaida').textContent = JSON.stringify(info, null, 2);
      }
    });
    $('btnApagarTudo')?.addEventListener('click', async () => {
      if (!confirm('Apagar TODOS os dados locais deste sistema?')) return;
      data.alters = data.alters.filter((a) => a.system !== state.loggedSystem);
      Storage.saveLocal();
      renderAll();
      toast('DADOS LOCAIS APAGADOS');
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    Storage.loadLocal();
    bindEvents();
    window.renderSkinUI?.();
    renderThemeButtons();
  });
})();
```
