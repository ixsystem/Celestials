(function () {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  const eu = () => window.CEL_CLOUD?.uid?.() || null;
  const SUPER_WEIGHT = 3;
  const NOMES_JOGOS = { tetris: 'Tetris', minado: 'Campo Minado', damas: 'Damas' };
  const EMOJIS_FALLBACK = ['🌙', '⭐', '🔥', '🌊', '🔮', '🗝', '💎', '🪐'];

    // Helper para pegar data/hora atual no fuso de Brasília (America/Sao_Paulo)
  function agoraBrasilia() {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/Sao_Paulo',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      weekday: 'short',
      hour12: false
    }).formatToParts(new Date());
    const map = {};
    parts.forEach((p) => { map[p.type] = p.value; });
    const hour = Number(map.hour) === 24 ? 0 : Number(map.hour);
    const weekdayMap = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
    const dow = weekdayMap[map.weekday] ?? new Date().getDay();
    return {
      year: Number(map.year),
      month: Number(map.month),
      day: Number(map.day),
      hour,
      minute: Number(map.minute),
      dow, // 0 = domingo, 1 = segunda ... 6 = sábado
      diaStr: `${map.year}-${map.month}-${map.day}`
    };
  }

  // Início (segunda 00:00 BRT) em timestamp UTC
  function inicioSemanaBrasiliaMs() {
    const b = agoraBrasilia();
    const diffDias = (b.dow + 6) % 7; // segunda = 0 ... domingo = 6
    const seg = new Date(Date.UTC(b.year, b.month - 1, b.day - diffDias, 3, 0, 0));
    return seg.getTime();
  }

  const semanaAtual = () => {
    const d = new Date(inicioSemanaBrasiliaMs());
    return d.toISOString().slice(0, 10);
  };

  // Resultado do Awards sai apenas no domingo, a partir das 12h (Brasília)
  function podeMostrarAwards() {
    const b = agoraBrasilia();
    return b.dow === 0 && b.hour >= 12;
  }

  let placares = [], famaDocs = [], postsSemana = [], cacheEmojis = {}, ultimoUid = null, ultimaAssinatura = '';
  let carregandoFama = false, carregandoPosts = false;

  function normalizarEmoji(v) {
    if (typeof v !== 'string') return '';
    const m = v.normalize('NFC').replace(/\uFFFD/g, '').trim().match(/\p{Extended_Pictographic}/gu);
    return m ? m[0] : '';
  }

  function emojiAnonimo(id) {
    const ext = normalizarEmoji(window.CEL_MURAL?.emojiDe?.(id) || '');
    if (ext && ext !== '❔') return ext;
    const cached = normalizarEmoji(cacheEmojis[id] || '');
    if (cached && cached !== '❔') return cached;
    let h = 0;
    for (const c of String(id || '')) h = (h * 31 + c.codePointAt(0)) >>> 0;
    return EMOJIS_FALLBACK[h % EMOJIS_FALLBACK.length];
  }

  function garantirBox(id, host) {
    let box = $(id);
    if (box || !host) return box;
    box = document.createElement('div');
    box.id = id;
    box.className = 'pin-box';
    host.appendChild(box);
    return box;
  }

  function calcularFamaDoc(f) {
    if (f?.de && typeof f.de === 'object') {
      const vals = Object.values(f.de);
      const likes = vals.filter((v) => v === 'likes' || v === 'like').length;
      const supers = vals.filter((v) => v === 'supers' || v === 'super').length;
      return { likes, supers, pts: likes + supers * SUPER_WEIGHT };
    }
    const likes = Math.max(0, Number(f?.likes || 0));
    const supers = Math.max(0, Number(f?.supers || f?.superLikes || 0));
    return { likes, supers, pts: likes + supers * SUPER_WEIGHT };
  }

  function obterTopFama() {
    const mapa = new Map(), sw = window.CEL?.data?.swipes, alters = Array.isArray(window.CEL?.data?.alters) ? window.CEL.data.alters : [];
    if (sw && typeof sw === 'object') {
      alters.filter((a) => a && a.status !== 'draft').forEach((a) => {
        let likes = 0, supers = 0;
        Object.entries(sw).forEach(([f, t]) => {
          if (f === a.id || !t) return;
          if (t[a.id] === 'like') likes++;
          else if (t[a.id] === 'super') supers++;
        });
        const pts = likes + supers * SUPER_WEIGHT;
        if (pts > 0) mapa.set(a.id, { id: a.id, likes, supers, pts });
      });
    }
    famaDocs.forEach((doc) => {
      const calc = calcularFamaDoc(doc);
      if (calc.pts <= 0) return;
      const atual = mapa.get(doc.id);
      const likes = atual ? Math.max(atual.likes, calc.likes) : calc.likes;
      const supers = atual ? Math.max(atual.supers, calc.supers) : calc.supers;
      mapa.set(doc.id, { id: doc.id, likes, supers, pts: likes + supers * SUPER_WEIGHT });
    });
    return [...mapa.values()].sort((a, b) => b.pts - a.pts || b.supers - a.supers || b.likes - a.likes).slice(0, 5);
  }

  function topUm(mapaContagem) {
    let melhorId = null, melhorVal = 0;
    mapaContagem.forEach((val, id) => {
      if (val > melhorVal) { melhorVal = val; melhorId = id; }
    });
    return melhorId ? { id: melhorId, total: melhorVal } : null;
  }

  function calcularAwardsSemanais(semStartMs, sem) {
    const goat = new Map();
    const conversante = new Map();
    const gamer = new Map();
    const comentarista = new Map();
    const attention = new Map();

    const add = (m, id, n = 1) => {
      if (!id || !n) return;
      m.set(id, (m.get(id) || 0) + n);
    };

    // Posts da semana: Attention pleaser, Comentarista e parte do G.O.A.T.
    (postsSemana || []).forEach((p) => {
      const ts = Number(p.ts || 0);
      if (ts >= semStartMs) {
        add(attention, p.alter_id, 1);
        const likesPost = Array.isArray(p.likes) ? p.likes.length : 0;
        const reacoesPost = Array.isArray(p.reactions) ? p.reactions.length : 0;
        add(goat, p.alter_id, likesPost + reacoesPost);
      }
      const thread = Array.isArray(p.comments_thread) ? p.comments_thread : [];
      thread.forEach((c) => {
        if (Number(c?.ts || 0) >= semStartMs) {
          add(comentarista, c.alterId, 1);
          add(goat, p.alter_id, 1);
        }
      });
    });

    // Likes e Superlikes recebidos (soma no G.O.A.T.)
    obterTopFama().forEach((f) => {
      add(goat, f.id, f.likes + f.supers * SUPER_WEIGHT);
    });

    // Conversante da semana: mensagens enviadas + recebidas na semana
    const chats = window.CEL?.data?.chats || {};
    Object.entries(chats).forEach(([chatKey, msgs]) => {
      const participantes = String(chatKey || '').split('__').filter(Boolean);
      (Array.isArray(msgs) ? msgs : []).forEach((m) => {
        if (Number(m?.ts || 0) < semStartMs) return;
        const sender = m.senderId;
        if (sender) add(conversante, sender, 1);
        participantes.forEach((pid) => {
          if (pid && pid !== sender) add(conversante, pid, 1);
        });
      });
    });

    // Gamer da semana: vitórias em jogos na semana
    (placares || []).filter((p) => p.semana === sem).forEach((p) => {
      const vit = p.vitorias_dia && typeof p.vitorias_dia === 'object' ? p.vitorias_dia : {};
      const total = Object.values(vit).reduce((s, n) => s + Math.max(0, Number(n || 0)), 0);
      add(gamer, p.id, total);
    });

    return {
      goat: topUm(goat),
      conversante: topUm(conversante),
      gamer: topUm(gamer),
      comentarista: topUm(comentarista),
      attention: topUm(attention)
    };
  }

    function desenhar(forcar) {
    const box = garantirBox('rankingBox', $('sec-ranking') || $('sec-semana'));
    const awardBox = garantirBox('awardSemanalBox', $('sec-semana'));
    const sem = semanaAtual();
    const semStartMs = inicioSemanaBrasiliaMs();
    const hoje = agoraBrasilia().diaStr;
    const alters = Array.isArray(window.CEL?.data?.alters) ? window.CEL.data.alters : [];
    const nomeAlter = (id) => alters.find((a) => a.id === id)?.name || 'Anônimo';

    // Arcade diário (vira às 00h de Brasília)
    const topJogos = placares.filter((p) => p.dia === hoje).map((p) => {
      const vit = p.vitorias && typeof p.vitorias === 'object' ? p.vitorias : {};
      const total = Object.values(vit).reduce((s, n) => s + Math.max(0, Number(n || 0)), 0);
      const detalhe = Object.entries(vit).filter(([, n]) => Number(n || 0) > 0).map(([j, n]) => `${NOMES_JOGOS[j] || j}: ${Number(n)}`).join(' • ');
      return { id: p.id, total, detalhe };
    }).filter((x) => x.total > 0).sort((a, b) => b.total - a.total).slice(0, 5);

    const topFama = obterTopFama();
    const mostrarAwards = podeMostrarAwards();
    const awards = mostrarAwards ? calcularAwardsSemanais(semStartMs, sem) : null;

    const sig = JSON.stringify({
      sem,
      hoje,
      mostrarAwards,
      topJogos,
      topFama,
      awards,
      nomes: alters.map((a) => [a.id, a.name || '']),
      e: Object.keys(cacheEmojis).length
    });
    if (!forcar && sig === ultimaAssinatura) return;
    ultimaAssinatura = sig;

    const htmlJogos = topJogos.length
      ? topJogos.map((x, i) => `<div class="item-meta"><b>#${i + 1}</b> ${esc(nomeAlter(x.id))} — ${x.total} vit. ${x.detalhe ? `(${esc(x.detalhe)})` : ''}</div>`).join('')
      : '<div class="field-hint">Sem vitórias registradas hoje ainda.</div>';
    const htmlFama = topFama.length
      ? topFama.map((x, i) => `<div class="item-meta"><b>#${i + 1}</b> ${esc(nomeAlter(x.id))} — <b>${x.pts} pts</b> (♥ ${x.likes} • ★ ${x.supers} • 1★=3♥)</div>`).join('')
      : '<div class="field-hint">Sem pontuações de fama ainda.</div>';

    if (box) box.innerHTML = `<div class="field-label">🏆 RANKING DO DIA (ARCADE)</div><div style="display:flex;flex-direction:column;gap:4px;">${htmlJogos}</div><div class="field-label" style="margin-top:8px;">♥ RANKING DE LIKES (1★ = 3♥)</div><div style="display:flex;flex-direction:column;gap:4px;">${htmlFama}</div>`;

    if (awardBox) {
      if (!mostrarAwards) {
        awardBox.innerHTML = `<div class="field-label">🏅 AWARDS SEMANAIS (${esc(sem)})</div><div class="field-hint">Resultado sai domingo às 12h (Brasília)</div>`;
      } else {
        const em = (v) => (v ? `<span class="ranking-emoji">${esc(emojiAnonimo(v.id))}</span>` : '—');
        awardBox.innerHTML = `
          <div class="field-label">🏅 AWARDS SEMANAIS (${esc(sem)})</div>
          <div style="display:flex;flex-direction:column;gap:4px;">
            <div class="item-meta">G.O.A.T. da semana: ${em(awards.goat)}</div>
            <div class="item-meta">Conversante da semana: ${em(awards.conversante)}</div>
            <div class="item-meta">Gamer da semana: ${em(awards.gamer)}</div>
            <div class="item-meta">Comentarista da semana: ${em(awards.comentarista)}</div>
            <div class="item-meta">Attention pleaser: ${em(awards.attention)}</div>
          </div>`;
      }
    }
  }

    function pararListeners() {
    placares = []; famaDocs = []; postsSemana = []; cacheEmojis = {}; ultimaAssinatura = '';
  }

      async function carregarFama() {
    const sb = window.SUPA || window.CEL_CLOUD?.sb;
    if (!sb || !eu() || carregandoFama) return;
    carregandoFama = true;
    try {
      const { data: rows, error } = await sb.from('fama').select('*');
      if (error) throw error;
      famaDocs = (rows || []).map((row) => ({
        id: row.id,
        ...(row.data || {})
      }));
      ultimaAssinatura = '';
      desenhar(true);
    } catch (e) {
      console.warn('[RANKINGS] Erro ao carregar fama:', e?.message || e);
    } finally {
      carregandoFama = false;
    }
  }

  async function carregarPostsSemana() {
    const sb = window.SUPA || window.CEL_CLOUD?.sb;
    if (!sb || !eu() || carregandoPosts) return;
    carregandoPosts = true;
    try {
      const semStartMs = inicioSemanaBrasiliaMs();
      const { data: rows, error } = await sb
        .from('posts')
        .select('id,alter_id,ts,likes,reactions,comments_thread')
        .gte('ts', semStartMs);
      if (error) throw error;
      postsSemana = rows || [];
      ultimaAssinatura = '';
      desenhar(true);
    } catch (e) {
      console.warn('[RANKINGS] Erro ao carregar posts da semana:', e?.message || e);
    } finally {
      carregandoPosts = false;
    }
  }
    let carregandoPlacares = false;

  async function carregarPlacares() {
    const sb = window.SUPA || window.CEL_CLOUD?.sb;
    if (!sb || !eu() || carregandoPlacares) return;
    carregandoPlacares = true;
    try {
      const { data: rows, error } = await sb.from('arcade_placares').select('*');
      if (error) throw error;
      placares = rows || [];
      ultimaAssinatura = '';
      desenhar(true);
    } catch (e) {
      console.warn('[RANKINGS] Erro ao carregar placares:', e?.message || e);
    } finally {
      carregandoPlacares = false;
    }
  }
  
        function iniciar() {
    const uid = eu();
    if (!uid) { if (ultimoUid !== null) { ultimoUid = null; pararListeners(); } return; }
    if (ultimoUid !== uid) {
      ultimoUid = uid;
      pararListeners();
      carregarFama();
      carregarPostsSemana();
      carregarPlacares();
    } else {
      if (!famaDocs.length) carregarFama();
      if (!postsSemana.length) carregarPostsSemana();
      if (!placares.length) carregarPlacares();
    }
    desenhar();
  }

  window.CEL_RANKINGS = { start: iniciar, refresh: () => desenhar(true), stop: pararListeners };
  setInterval(() => {
    if (!eu()) { if (ultimoUid !== null) { ultimoUid = null; pararListeners(); } return; }
    if ($('tab-mural')?.classList.contains('hidden')) return;
    iniciar();
    desenhar();
  }, 2500);
})();
