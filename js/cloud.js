(function () {
  'use strict';

  const SUPABASE_URL = 'https://avyfsyijeixnrlfrsinw.supabase.co';
  const SUPABASE_KEY = 'sb_publishable__Yww_cDSeWXLI42LcY0B8Q_OCG0IHn_';

  const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
  window.SUPA = sb;

  const PRIV = ['peaceCoffin', 'position', 'vanillaBdsm', 'bdsmRole', 'aftercare', 'bdsmOutro', 'dinamicaTexto', 'fetiches'];
  const ADEPTOS_VALIDOS = [
    'Roleplay', 'Dark kinks', 'Weird kinks',
    'Bondage / Shibari', 'Dominação e submissão (D/s)', 'Sadismo e masoquismo',
    'Impact play', 'Humilhação', 'Elogios', 'Edging / Negação de orgasmo',
    'Pet play', 'Daddy/Mommy kink', 'Inversão de papéis',
    'Privação sensorial', 'Temperature play', 'Dirty talk', 'Claustrofilia',
    'Exibicionismo', 'Voyeurismo', 'Mirror play', 'Cuckolding / Hotwifing / Candaulismo',
    'Fetiche por pés', 'Roupas e materiais', 'Body worship', 'Estigmatofilia',
    'Lactofilia', 'Mecanofilia', 'CNC', 'NC', 'ageplay', 'DDLG'
  ];
  const VALIDADE = 5 * 24 * 3600 * 1000;
  const STORAGE_EMAIL_KEY = 'celestials_last_email';

  const menor = (a) => !!a && Number(a.age) < 18;
  window.ehMenor = menor;
  const norm = (v) => (typeof v === 'string' ? v.normalize('NFC') : '');
  const chatKey = (a, b) => [String(a || ''), String(b || '')].sort().join('__');

    function systemFromEmail() {
    const sistemas = {
      'f376942e-b6d8-476e-a195-7c72690818ff': 'IX / Nihility',
      'e061a871-38cd-45e9-915d-7d983215bebe': 'Corvideus',
      'b3a63752-6232-4076-88ec-513705d07afa': 'Le Ciel'
    };
    return sistemas[uid] || 'Sem sistema';
    }

  function limpar(a) {
    if (!menor(a)) return a;
    const ok = (a.interests || []).filter((i) => i === 'Amizade' || i === 'Família');
    const c = {
      ...a,
      interests: ok.length ? ok : ['Amizade'],
      monoType: '', openType: '', aboRole: '', aboOutro: '', aboHeat: '', aboHomo: '',
      privatePublic: false
    };
    PRIV.forEach((k) => delete c[k]);
    return c;
  }

  let uid = null;
  let userEmail = '';
  let data = null;
  let avisar = null;
  let erro = null;
  let fila = Promise.resolve();
  let salvando = false;
  let realtimeSub = null;

  let alters = {};
  let privados = {};
  let swipes = {};
  let msgs = {};
  const inflightLocks = new Map();

  function runIdempotent(lockKey, fn) {
    if (inflightLocks.has(lockKey)) return inflightLocks.get(lockKey);
    const p = Promise.resolve().then(fn).finally(() => inflightLocks.delete(lockKey));
    inflightLocks.set(lockKey, p);
    return p;
  }

  setInterval(() => {
    let mudou = false;
    const corte = Date.now() - VALIDADE;
    Object.keys(msgs).forEach((k) => {
      const vivas = msgs[k].filter((m) => m.ts >= corte);
      if (vivas.length !== msgs[k].length) {
        msgs[k] = vivas;
        mudou = true;
      }
    });
    if (mudou) montar();
  }, 60000);

  function montar() {
    if (!data) return;
    data.alters = Object.values(alters).map((a) => ({ ...a, ...(privados[a.id] || {}) }));
    data.swipes = {};
    Object.values(swipes).forEach((s) => {
      if (s?.de && s?.para) (data.swipes[s.de] = data.swipes[s.de] || {})[s.para] = s.acao;
    });
    data.chats = {};
    Object.keys(msgs).forEach((k) => { data.chats[k] = [...msgs[k]]; });
    avisar?.();
  }

  async function carregarTudo() {
    if (!data || !uid) return;
    try {
      const corte = Date.now() - VALIDADE;
            async function buscarTodosSwipes() {
        const tudo = [];
        const passo = 1000;
        let inicio = 0;
        while (true) {
          const { data: lote, error } = await sb
            .from('swipes')
            .select('*')
            .range(inicio, inicio + passo - 1);
          if (error) throw error;
          if (!lote || !lote.length) break;
          tudo.push(...lote);
          if (lote.length < passo) break;
          inicio += passo;
        }
        return { data: tudo, error: null };
      }

      const [altersRes, swipesRes, msgsRes] = await Promise.all([
        sb.from('alters').select('*'),
        buscarTodosSwipes(),
        sb.from('chat_messages').select('*').gte('ts', corte).order('ts', { ascending: false }).limit(1000)
      ]);

      if (altersRes.error) throw altersRes.error;
      if (swipesRes.error) throw swipesRes.error;
      if (msgsRes.error) throw msgsRes.error;

      alters = {};
      (altersRes.data || []).forEach((row) => {
        alters[row.id] = {
          ...(row.data || {}),
          id: row.id,
          system: row.system,
          status: row.status || 'published',
          ownerUid: row.owner_uid
        };
      });

                  const novosSwipes = { ...swipes };
      (swipesRes.data || []).forEach((s) => {
        novosSwipes[`${s.de}__${s.para}`] = {
          de: s.de,
          para: s.para,
          acao: s.acao,
          fromUid: s.from_uid,
          toUid: s.to_uid
        };
      });
      swipes = novosSwipes;

      msgs = {};
      [...(msgsRes.data || [])].reverse().forEach((m) => {
        if (!msgs[m.chat_key]) msgs[m.chat_key] = [];
        msgs[m.chat_key].push({
          id: m.id,
          senderId: m.sender_id,
          text: m.text,
          ts: Number(m.ts)
        });
      });

      montar();
    } catch (e) {
      console.warn('[SUPA] Erro ao carregar:', e);
      erro?.(e);
    }
  }

    let rtTimer = null;
  function agendarCarga() {
    clearTimeout(rtTimer);
    rtTimer = setTimeout(() => {
      if (!salvando) carregarTudo();
    }, 600);
  }

  function iniciarRealtime() {
    if (realtimeSub) return;
    realtimeSub = sb
      .channel(`celestials-realtime-${Date.now()}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'alters' }, () => agendarCarga())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'swipes' }, () => agendarCarga())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'chat_messages' }, () => agendarCarga())
      .subscribe();
  }


  async function gravar(snap) {
    if (!uid) return;
    const sys = systemFromEmail(userEmail);
    const meus = (snap.alters || []).filter((a) => !a.system || a.system === sys || a.ownerUid === uid);
    salvando = true;
    try {
      const rows = meus.filter((a) => a?.id).map((orig) => {
        const a = limpar(orig);
        const pub = {
          ...a,
          name: norm(a.name),
          bio: norm(a.bio),
          appearance: norm(a.appearance),
          boundaries: norm(a.boundaries),
          comfort: norm(a.comfort),
          petPeeve: norm(a.petPeeve),
          humor: norm(a.humor || ''),
          recado: norm(a.recado || ''),
          status: a.status === 'draft' ? 'draft' : 'published',
          ownerUid: uid,
          age: Number(a.age) || 0
        };
        return {
          id: pub.id,
          owner_uid: uid,
          system: pub.system || sys,
          status: pub.status,
          data: pub,
          updated_at: new Date().toISOString()
        };
      });

            const fixo = (o) => JSON.stringify(o, (k, v) => v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort()) : v);
      const mudaram = rows.filter((r) => fixo(r.data) !== fixo(alters[r.id]));
      if (mudaram.length) {
        const { error } = await sb.from('alters').upsert(mudaram, { onConflict: 'id' });
        if (error) throw error;
        mudaram.forEach((r) => { alters[r.id] = r.data; });
      }

            // Salva também os swipes (likes/passes/matches) dos seus alters no Supabase
      const isUuid = (v) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(v || ''));
      const meusIds = new Set(Object.values(alters).filter((a) => a.ownerUid === uid || a.system === sys).map((a) => a.id));
      const swipeRows = [];
      Object.entries(snap.swipes || {}).forEach(([de, alvos]) => {
        if (!meusIds.has(de) || !alvos || typeof alvos !== 'object') return;
        Object.entries(alvos).forEach(([para, acao]) => {
          if (!para || (acao !== 'like' && acao !== 'pass' && acao !== 'super')) return;
          const alvo = alters[para];
          if (swipes[`${de}__${para}`]?.acao === acao) return;
          swipeRows.push({
            de: String(de),
            para: String(para),
            acao: acao === 'pass' ? 'pass' : (acao === 'super' ? 'super' : 'like'),
            from_uid: isUuid(uid) ? uid : null,
            to_uid: isUuid(alvo?.ownerUid) ? alvo.ownerUid : null
          });
        });
      });

      if (swipeRows.length) {
        const { error: swErr } = await sb.from('swipes').upsert(swipeRows, { onConflict: 'de,para' });
        if (swErr) throw swErr;
        swipeRows.forEach((s) => {
          swipes[`${s.de}__${s.para}`] = {
            de: s.de,
            para: s.para,
            acao: s.acao,
            fromUid: s.from_uid,
            toUid: s.to_uid
          };
        });
      }
    } finally {
      salvando = false;
    }
  }

  async function undoMatch(alterA, alterB) {
    if (!uid || !alterA || !alterB) return;
    const a = String(alterA), b = String(alterB), k = chatKey(a, b);
    await runIdempotent(`undo:${k}`, async () => {
      await Promise.all([
        sb.from('swipes').delete().eq('de', a).eq('para', b),
        sb.from('swipes').delete().eq('de', b).eq('para', a),
        sb.from('chat_messages').delete().eq('chat_key', k),
        sb.from('chat_intents').delete().eq('chat_key', k)
      ]);
      delete swipes[`${a}__${b}`];
      delete swipes[`${b}__${a}`];
      delete msgs[k];
      montar();
    });
  }

  async function saveIntentions(alterA, alterB, intents) {
    if (!uid || !alterA || !alterB) return { intents: [], incompatible: false };
    const k = chatKey(alterA, alterB);
    const clean = [...new Set((Array.isArray(intents) ? intents : []).map((x) => norm(x).trim()).filter(Boolean))];
    await runIdempotent(`intent:${k}:${alterA}`, async () => {
      const { error } = await sb.from('chat_intents').upsert({
        chat_key: k,
        alter_id: alterA,
        intents: clean
      }, { onConflict: 'chat_key,alter_id' });
      if (error) throw error;
    });
    const { data: rows } = await sb.from('chat_intents').select('*').eq('chat_key', k);
    const peerRow = (rows || []).find((r) => r.alter_id === alterB);
    const peer = Array.isArray(peerRow?.intents) ? peerRow.intents : [];
    const incompatible = clean.length > 0 && peer.length > 0 && !clean.some((x) => peer.includes(x));
    if (incompatible) await undoMatch(alterA, alterB);
    return { intents: clean, incompatible };
  }

  async function updatePresenceStatus(_alterA, _alterB, _patch) {
    // Opcional no Supabase (pode ser conectado a uma tabela chat_status depois se quiser)
  }

  async function addPostComment(postId, commentObj) {
    if (!uid || !postId || !commentObj) throw new Error('Sessão inválida.');
    const text = norm(commentObj.text || '').trim().slice(0, 240);
    if (!text) throw new Error('Comentário vazio.');
    const entry = {
      id: String(commentObj.id || `c_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`),
      alterId: String(commentObj.alterId || ''),
      ownerUid: uid,
      text,
      replyTo: commentObj.replyTo ? String(commentObj.replyTo) : null,
      ts: Number(commentObj.ts) || Date.now()
    };
    const { data: post, error: e1 } = await sb.from('posts').select('comments_thread').eq('id', postId).single();
    if (e1) throw e1;
    const thread = Array.isArray(post?.comments_thread) ? [...post.comments_thread, entry] : [entry];
    const { error: e2 } = await sb.from('posts').update({ comments_thread: thread }).eq('id', postId);
    if (e2) throw e2;
    return entry;
  }

  document.addEventListener('visibilitychange', () => { // app escondido ou reaberto
  if (!uid) return;                        // sem login, não faz nada
  if (document.hidden && realtimeSub) {    // escondido: desliga a escuta
    sb.removeChannel(realtimeSub);
    realtimeSub = null;
  } else if (!document.hidden) {           // voltou: religa e atualiza
    iniciarRealtime();
    agendarCarga();
  }
});
  window.Nuvem = {
    async limparChat(k) {
      const { error } = await sb.from('chat_messages').delete().eq('chat_key', k);
      if (error) throw error;
      delete msgs[k];
      montar();
    },
    iniciar(_config, dados, aoMudar, aoErrar) {
      data = dados;
      let espera = null;
      avisar = () => { clearTimeout(espera); espera = setTimeout(aoMudar, 150); };
      erro = (e) => { console.warn(e); aoErrar?.(e); };
    },
    async entrar(email, senha) {
      const lembrar = document.getElementById('lembrar')?.checked;
      const cleanEmail = norm(email).trim().toLowerCase();
      try {
        lembrar && cleanEmail ? localStorage.setItem(STORAGE_EMAIL_KEY, cleanEmail) : localStorage.removeItem(STORAGE_EMAIL_KEY);
      } catch {}
      const { data: authData, error } = await sb.auth.signInWithPassword({ email: cleanEmail, password: senha });
      if (error) throw error;
      uid = authData.user.id;
      userEmail = authData.user.email || cleanEmail;
      await carregarTudo();
      iniciarRealtime();
      return systemFromEmail(userEmail);
    },
    async sair() {
      if (realtimeSub) {
        sb.removeChannel(realtimeSub);
        realtimeSub = null;
      }
      await sb.auth.signOut();
      uid = null;
    },
    async retomar(aoEntrar) {
      try {
        const { data: sessionData } = await sb.auth.getSession();
        const user = sessionData?.session?.user;
        if (!user) return;
        uid = user.id;
        userEmail = user.email || '';
        await carregarTudo();
        iniciarRealtime();
        aoEntrar(systemFromEmail(userEmail));
      } catch (e) {
        console.warn('[SUPA] Sessão não retomada:', e);
      }
    },
    pendente: () => fila.then(() => {
      if (!salvando) return true;
      return new Promise((resolve) => {
        const t = setInterval(() => {
          if (!salvando) { clearInterval(t); resolve(true); }
        }, 100);
      });
    }),
    async getPrivateData(id) {
      if (!uid || !id || menor(alters[id])) return null;
      const { data: row, error: e } = await sb.from('alters_privado').select('data').eq('alter_id', id).maybeSingle();
      if (e) return null;
      return row?.data || null;
    },
    async salvarDadosPosMatch(id, dados) {
      if (!uid || !id) throw new Error('Sessão inválida.');
      const perfil = alters[id];
      if (!perfil || (perfil.ownerUid && perfil.ownerUid !== uid)) throw new Error('Você não é dono deste perfil.');
      if (menor(perfil)) {
        await sb.from('alters_privado').delete().eq('alter_id', id);
        return;
      }
      const p = {
        avisos: norm(dados?.avisos || '').trim().slice(0, 1200),
        adeptos: Array.isArray(dados?.adeptos) ? dados.adeptos.filter((v) => ADEPTOS_VALIDOS.includes(v)).slice(0, 37) : [],
        adeptoOutro: norm(dados?.adeptoOutro || '').trim().slice(0, 120),
        privatePhoto: /^https?:\/\//i.test(String(dados?.privatePhoto || '')) ? String(dados.privatePhoto).slice(0, 1500) : '',
        safewordOn: dados?.safewordOn === true,
        safeword: dados?.safewordOn === true ? norm(dados?.safeword || '').trim().slice(0, 120) : '',
        limites: norm(dados?.limites || '').trim().slice(0, 600),
        updatedAt: Date.now()
      };
      if (!p.avisos && !p.adeptos.length && !p.adeptoOutro && !p.privatePhoto && !p.safewordOn && !p.limites) {
        await sb.from('alters_privado').delete().eq('alter_id', id);
      } else {
        const { error: e } = await sb.from('alters_privado').upsert({
          alter_id: id,
          owner_uid: uid,
          data: p,
          updated_at: new Date().toISOString()
        }, { onConflict: 'alter_id' });
        if (e) throw e;
      }
    },
    salvar(dados) {
      const snap = JSON.parse(JSON.stringify(dados));
      const op = fila.catch(() => {}).then(() => gravar(snap));
      fila = op.catch((e) => erro?.(e));
      return op;
    }
  };

  window.CEL_CLOUD = {
    sb,
    uid: () => uid,
    getSavedEmail: () => { try { return localStorage.getItem(STORAGE_EMAIL_KEY) || ''; } catch { return ''; } },
    undoMatch,
    saveIntentions,
    updatePresenceStatus,
    addPostComment
  };
})();
