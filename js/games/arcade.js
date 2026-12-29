(function () {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  const eu = () => window.CEL_CLOUD?.uid?.() || null;
  const SUPER_WEIGHT = 3;
  const NOMES_JOGOS = { tetris: 'Tetris', minado: 'Campo Minado', damas: 'Damas' };
  const EMOJIS_FALLBACK = ['🌙', '⭐', '🔥', '🌊', '🔮', '🗝', '💎', '🪐'];

  const semanaAtual = () => {
    const d = new Date();
    d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
    return d.toLocaleDateString('sv-SE');
  };

  let unsubPlacar = null, unsubFama = null, unsubEmojis = null;
  let placares = [], famaDocs = [], cacheEmojis = {}, ultimoUid = null, ultimaAssinatura = '';
  const LOCAL_SCORE_KEY = 'celestials_arcade_scores_v2';
  function lerPlacarLocal() { try { const v=JSON.parse(localStorage.getItem(LOCAL_SCORE_KEY)||'[]'); return Array.isArray(v)?v:[]; } catch { return []; } }
  function salvarPlacarLocal(rows) { try { localStorage.setItem(LOCAL_SCORE_KEY,JSON.stringify(rows.slice(-500))); } catch {} }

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

  function desenhar(forcar) {
    const box = garantirBox('rankingBox', $('sec-ranking') || $('sec-semana'));
    const awardBox = garantirBox('awardSemanalBox', $('sec-semana'));
    const sem = semanaAtual(), alters = Array.isArray(window.CEL?.data?.alters) ? window.CEL.data.alters : [];
    const nomeAlter = (id) => alters.find((a) => a.id === id)?.name || 'Anônimo';

    const topJogos = placares.filter((p) => p.semana === sem).map((p) => {
      const vit = p.vitorias && typeof p.vitorias === 'object' ? p.vitorias : {};
      const total = Object.values(vit).reduce((s, n) => s + Math.max(0, Number(n || 0)), 0);
      const detalhe = Object.entries(vit).filter(([, n]) => Number(n || 0) > 0).map(([j, n]) => `${NOMES_JOGOS[j] || j}: ${Number(n)}`).join(' • ');
      return { id: p.id, total, detalhe };
    }).filter((x) => x.total > 0).sort((a, b) => b.total - a.total).slice(0, 5);

    const topFama = obterTopFama();
    const sig = JSON.stringify({
      sem,
      topJogos,
      topFama,
      nomes: alters.map((a) => [a.id, a.name || '']),
      e: Object.keys(cacheEmojis).length
    });
    if (!forcar && sig === ultimaAssinatura) return;
    ultimaAssinatura = sig;

    const htmlJogos = topJogos.length
      ? topJogos.map((x, i) => `<div class="item-meta"><b>#${i + 1}</b> ${esc(nomeAlter(x.id))} — ${x.total} vit. ${x.detalhe ? `(${esc(x.detalhe)})` : ''}</div>`).join('')
      : '<div class="field-hint">Sem vitórias registradas nesta semana ainda.</div>';
    const htmlFama = topFama.length
      ? topFama.map((x, i) => `<div class="item-meta"><b>#${i + 1}</b> ${esc(nomeAlter(x.id))} — <b>${x.pts} pts</b> (♥ ${x.likes} • ★ ${x.supers} • 1★=3♥)</div>`).join('')
      : '<div class="field-hint">Sem pontuações de fama ainda.</div>';

    if (box) box.innerHTML = `<div class="field-label">🏆 RANKING DA SEMANA (ARCADE)</div><div style="display:flex;flex-direction:column;gap:4px;">${htmlJogos}</div><div class="field-label" style="margin-top:8px;">♥ RANKING DE LIKES (1★ = 3♥)</div><div style="display:flex;flex-direction:column;gap:4px;">${htmlFama}</div>`;
    if (awardBox) {
      const lf = topFama[0], la = topJogos[0];
      awardBox.innerHTML = `<div class="field-label">🏅 AWARDS SEMANAIS (${esc(sem)})</div><div class="item-meta">Destaque anônimo: ${lf ? `<span class="ranking-emoji">${esc(emojiAnonimo(lf.id))}</span> <b>${lf.pts} pts</b> (♥ ${lf.likes} • ★ ${lf.supers})` : '<b>Sem dados</b>'}</div><div class="item-meta">Campeão arcade: ${la ? `<b>${esc(nomeAlter(la.id))}</b> (${la.total} vit.)` : '<b>Sem dados</b>'}</div>`;
    }
  }

    function pararListeners() {
    placares = []; famaDocs = []; cacheEmojis = {}; ultimaAssinatura = '';
  }

  async function carregarPlacar() {
    const client = window.SUPA || window.CEL_CLOUD?.sb;
    if (!client || !eu()) return;
    const { data, error } = await client.from('cel_game_scores').select('*').order('week', { ascending: false }).limit(500);
    if (error) {
      console.warn('[ARCADE] Placar:', error.message);
      placares = lerPlacarLocal();
      desenhar(true);
      return;
    }
    const agrupado = new Map();
    (data || []).forEach(r => {
      const key = `${r.alter_id}_${r.week}`;
      const item = agrupado.get(key) || { id:r.alter_id, semana:String(r.week), vitorias:{} };
      item.vitorias[r.game] = Number(r.wins) || 0;
      agrupado.set(key,item);
    });
    placares = [...agrupado.values()];
    desenhar(true);
  }

  async function registrarVitoria(alterId, game, score = 0) {
    const client = window.SUPA || window.CEL_CLOUD?.sb, uid = eu();
    if (!client || !uid || !alterId || !NOMES_JOGOS[game]) throw new Error('Partida ou sessão inválida.');
    const profile = (window.CEL?.data?.alters || []).find(a => a.id === alterId);
    if (!profile || profile.ownerUid !== uid) throw new Error('O perfil não pertence à sessão atual.');
    const week = semanaAtual();
    const localRows = lerPlacarLocal();
    const localKey = `${alterId}_${week}`;
    let local = localRows.find(x => x.id === alterId && x.semana === week);
    if (!local) { local = { id:alterId, semana:week, vitorias:{} }; localRows.push(local); }
    local.vitorias[game] = (Number(local.vitorias[game]) || 0) + 1;
    localRows.splice(0,localRows.length,...localRows.slice(-500));
    salvarPlacarLocal(localRows);
    const { error } = await client.rpc('cel_record_game_win', {
      p_alter_id:String(alterId), p_game:game, p_week:week, p_score:Math.max(0,Number(score)||0)
    });
    if (error) throw error;
    await carregarPlacar();
  }

  function iniciar() {
    const uid = eu(), client = window.SUPA || window.CEL_CLOUD?.sb;
    if (!uid) { if (ultimoUid !== null) { ultimoUid = null; pararListeners(); if(unsubPlacar&&client)client.removeChannel(unsubPlacar);unsubPlacar=null; } return; }
    if (ultimoUid !== uid) {
      ultimoUid = uid; pararListeners();
      if (unsubPlacar && client) client.removeChannel(unsubPlacar);
      unsubPlacar = null;
      if (client) unsubPlacar = client.channel('cel-arcade-scores').on('postgres_changes',{event:'*',schema:'public',table:'cel_game_scores'},carregarPlacar).subscribe();
      carregarPlacar();
    }
    desenhar();
  }

  async function criarPartida(game, alterId, peerAlterId) {
    const client=window.SUPA||window.CEL_CLOUD?.sb, uid=eu();
    if(!client||!uid||!NOMES_JOGOS[game]) throw new Error('Jogo ou sessão inválida.');
    const alters=window.CEL?.data?.alters||[];
    const host=alters.find(a=>a.id===alterId), peer=alters.find(a=>a.id===peerAlterId);
    if(!host||host.ownerUid!==uid||!peer||!window.CEL_CLOUD?.isUuid?.(peer.ownerUid)) throw new Error('Perfis inválidos para esta partida.');
    const id=`arc_${crypto.randomUUID()}`;
    const row={id,game,host_alter:String(alterId),participants:[String(alterId)],participant_uids:[uid,peer.ownerUid],status:'waiting',state:{},owner_uid:uid};
    const {data,error}=await client.from('cel_arcade_matches').insert(row).select('*').single();
    if(error) throw error;
    return data;
  }

  async function entrarPartida(matchId, alterId) {
    const client=window.SUPA||window.CEL_CLOUD?.sb, uid=eu();
    if(!client||!uid||!matchId||!alterId) throw new Error('Partida ou sessão inválida.');
    const {data:match,error:readError}=await client.from('cel_arcade_matches').select('*').eq('id',matchId).single();
    if(readError) throw readError;
    const profile=(window.CEL?.data?.alters||[]).find(a=>a.id===alterId);
    if(!profile||profile.ownerUid!==uid||!match.participant_uids.includes(uid)) throw new Error('Este perfil não foi convidado para a partida.');
    const participants=[...new Set([...(match.participants||[]),String(alterId)])];
    const {data,error}=await client.from('cel_arcade_matches').update({participants,status:'playing',updated_at:new Date().toISOString()}).eq('id',matchId).select('*').single();
    if(error) throw error;
    return data;
  }

  async function atualizarPartida(matchId, state, status) {
    const client=window.SUPA||window.CEL_CLOUD?.sb, uid=eu();
    if(!client||!uid) throw new Error('Sessão inválida.');
    const patch={state:state&&typeof state==='object'?state:{},updated_at:new Date().toISOString()};
    if(['playing','finished','cancelled'].includes(status)) patch.status=status;
    const {data,error}=await client.from('cel_arcade_matches').update(patch).eq('id',matchId).select('*').single();
    if(error) throw error;
    return data;
  }

  function ouvirPartidas(callback) {
    const client=window.SUPA||window.CEL_CLOUD?.sb, uid=eu();
    if(!client||!uid) throw new Error('Sessão inválida.');
    const channel=client.channel(`arcade-matches-${uid}`).on('postgres_changes',{event:'*',schema:'public',table:'cel_arcade_matches'},payload=>callback?.(payload));
    channel.subscribe();
    return ()=>client.removeChannel(channel);
  }

  window.CEL_ARCADE = { registrarVitoria, refresh: carregarPlacar, placarLocal: lerPlacarLocal, criarPartida, entrarPartida, atualizarPartida, ouvirPartidas };
  window.CEL_RANKINGS = { start: iniciar, refresh: () => desenhar(true), stop: pararListeners };
  setInterval(() => {
    if (!eu()) { if (ultimoUid !== null) { ultimoUid = null; pararListeners(); } return; }
    if ($('tab-mural')?.classList.contains('hidden')) return;
    iniciar();
    desenhar();
  }, 2500);
})();
