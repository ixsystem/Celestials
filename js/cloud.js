// Login, sincronização e proteção por idade do Celestials
(function () {
  const UIDS = {
    'xlkhQYLvqWUzG8HfSD1G5Hk3blC2': 'IX / Nihility',
    'NXdS8hK9ATMaZu2nefYjjxS5i4J2': 'Corvideus',
    'cLJvvhSfqlMFXSe5euKV2XYwaeB2': 'Le Ciel'
  };
  const PRIV = ['peaceCoffin', 'position', 'vanillaBdsm', 'bdsmRole', 'aftercare', 'bdsmOutro', 'dinamicas', 'dinamicaTexto', 'fetiches'];
  const menor = (a) => !!a && Number(a.age) < 18;
  window.ehMenor = menor;

  function limpar(a) {
    if (!menor(a)) return a;
    const ok = (a.interests || []).filter((i) => i === 'Amizade' || i === 'Família');
    const c = { ...a, interests: ok.length ? ok : ['Amizade'], monoType: '', openType: '', aboRole: '', aboOutro: '', aboHeat: '', aboHomo: '', privatePublic: false };
    PRIV.forEach((k) => delete c[k]);
    return c;
  }
  const estavel = (v) => JSON.stringify(v, (k, x) => x && typeof x === 'object' && !Array.isArray(x)
    ? Object.fromEntries(Object.keys(x).sort().map((n) => [n, x[n]])) : x);

  let db, uid, data, avisar, erro, subs = [], fila = Promise.resolve();
  let alters = {}, privados = {}, swipes = {}, chats = {}, msgs = {}, subPriv = {}, subMsg = {};
  const grantsSincronizados = {};

  const VALIDADE = 5 * 24 * 3600 * 1000;

  function sincronizarAcessosPrivados() {
    if (!uid || !db) return;
    const meusPerfis = Object.values(alters).filter((a) => a.ownerUid === uid && !menor(a));
    const alvos = Object.values(alters).filter((a) => a.ownerUid !== uid && !menor(a));
    alvos.forEach((alvo) => {
      const correspondente = meusPerfis.find((meuAlter) =>
        swipes[meuAlter.id + '__' + alvo.id]?.acao === 'like' &&
        swipes[alvo.id + '__' + meuAlter.id]?.acao === 'like'
      );
      if (!correspondente || grantsSincronizados[alvo.id] === correspondente.id) return;
      grantsSincronizados[alvo.id] = correspondente.id;
      db.doc(`alters/${alvo.id}/privateAccess/${uid}`)
        .set({ viewerUid: uid, viewerAlterId: correspondente.id })
        .catch((e) => { delete grantsSincronizados[alvo.id]; console.warn('[CELESTIALS] Falha ao sincronizar acesso pós-match:', e); });
    });
  }
  setInterval(() => {
    let mudou = false;
    Object.keys(msgs).forEach((k) => {
      const vivas = msgs[k].filter((m) => m.ts >= Date.now() - VALIDADE);
      if (vivas.length === msgs[k].length) return;
      msgs[k] = vivas; mudou = true;
    });
    if (mudou) montar();
  }, 60000);

  function montar() {
    data.alters = Object.values(alters).map((a) => ({ ...a, ...(privados[a.id] || {}) }));
    data.swipes = {};
    Object.values(swipes).forEach((s) => { (data.swipes[s.de] = data.swipes[s.de] || {})[s.para] = s.acao; });
    data.chats = {};
    Object.keys(msgs).forEach((k) => { data.chats[k] = [...msgs[k]]; });
    sincronizarAcessosPrivados();
    avisar();
  }

  function ouvirPrivado(a) {
    const pode = !menor(a) && (a.ownerUid === uid || a.privatePublic);
    if (pode && !subPriv[a.id]) {
      subPriv[a.id] = db.doc(`alters/${a.id}/private/data`).onSnapshot((d) => {
        if (d.exists) privados[a.id] = d.data(); else delete privados[a.id];
        montar();
      }, () => { delete subPriv[a.id]; });
    } else if (!pode && subPriv[a.id]) {
      subPriv[a.id](); delete subPriv[a.id]; delete privados[a.id];
    }
  }

  function ouvir() {
    subs.push(db.collection('alters').onSnapshot((q) => {
      alters = {};
      q.forEach((d) => { alters[d.id] = d.data(); ouvirPrivado(d.data()); });
      montar();
    }, erro));
    ['fromUid', 'toUid'].forEach((campo) => {
      subs.push(db.collection('swipes').where(campo, '==', uid).onSnapshot((q) => {
        q.docChanges().forEach((c) => {
          if (c.type === 'removed') delete swipes[c.doc.id]; else swipes[c.doc.id] = c.doc.data();
        });
        montar();
      }, erro));
    });
    subs.push(db.collection('chats').where('uids', 'array-contains', uid).onSnapshot((q) => {
      q.forEach((d) => {
        chats[d.id] = d.data();
        if (subMsg[d.id]) return;
        subMsg[d.id] = d.ref.collection('messages').orderBy('ts').onSnapshot((m) => {
          m.docs.filter((x) => x.data().ts < Date.now() - VALIDADE).forEach((x) => x.ref.delete().catch(() => {}));
          msgs[d.id] = m.docs.map((x) => x.data()).filter((x) => x.ts >= Date.now() - VALIDADE);
          montar();
        }, erro);
      });
    }, erro));
  }

  async function gravar(snap) {
    const meus = snap.alters.filter((a) => a.system === UIDS[uid]);
    let falha = null;
    for (const original of meus) {
     try {
      const a = limpar(original);
      const pub = { ...a, ownerUid: uid, age: Number(a.age) };
      const priv = {};
      PRIV.forEach((k) => { if (k in pub) { priv[k] = pub[k]; delete pub[k]; } });
      if (estavel(pub) !== estavel(alters[a.id])) {
        await db.doc('alters/' + a.id).set(pub);
        alters[a.id] = pub;
      }
      const ref = db.doc(`alters/${a.id}/private/data`);
      if (menor(a)) {
        await ref.delete();
        await db.doc(`alters/${a.id}/private/postMatch`).delete();
        delete privados[a.id];
      } else if (Object.keys(priv).length && estavel(priv) !== estavel(privados[a.id])) {
        await ref.set(priv); privados[a.id] = priv;
      }
     } catch (e) { console.warn(e); falha = e; }
    }
    for (const id of Object.keys(alters)) {
      if (alters[id].ownerUid !== uid || meus.some((a) => a.id === id)) continue;
      await db.doc(`alters/${id}/private/data`).delete();
      await db.doc(`alters/${id}/private/postMatch`).delete();
      const grants = await db.collection(`alters/${id}/privateAccess`).get();
      await Promise.all(grants.docs.map((grant) => grant.ref.delete()));
      await db.doc('alters/' + id).delete();
      delete alters[id];
    }
    const tentar = async (p) => { try { await p(); return true; } catch (e) { console.warn(e); falha = e; return false; } };
    for (const [de, alvos] of Object.entries(snap.swipes)) {
      if (alters[de]?.ownerUid !== uid) continue;
      for (const [para, acao] of Object.entries(alvos)) {
        const id = de + '__' + para;
        if (!alters[para] || swipes[id]?.acao === acao) continue;
        await tentar(() => db.doc('swipes/' + id).set({ de, para, acao, fromUid: uid, toUid: alters[para].ownerUid }));
      }
    }
    // Cada usuário registra o próprio acesso quando existe like mútuo entre
    // dois alters adultos. As regras do Firestore revalidam os dois swipes.
    const meusPerfis = snap.alters
      .filter((a) => a.system === UIDS[uid])
      .map((a) => ({ ...a, ownerUid: uid, age: Number(a.age) }));
    for (const alvo of Object.values(alters)) {
      if (!alvo || alvo.ownerUid === uid || menor(alvo)) continue;
      const correspondente = meusPerfis.find((meuAlter) =>
        !menor(meuAlter) &&
        snap.swipes?.[meuAlter.id]?.[alvo.id] === 'like' &&
        snap.swipes?.[alvo.id]?.[meuAlter.id] === 'like'
      );
      const acessoRef = db.doc(`alters/${alvo.id}/privateAccess/${uid}`);
      if (correspondente) {
        await tentar(() => acessoRef.set({ viewerUid: uid, viewerAlterId: correspondente.id }));
      }
    }

    for (const [k, lista] of Object.entries(snap.chats)) {
      const [alterA, alterB] = k.split('__');
      const A = alters[alterA], B = alters[alterB];
      if (!A || !B) continue;
      const novas = lista.filter((m) => m.ts >= Date.now() - VALIDADE && alters[m.senderId]?.ownerUid === uid &&
        !(msgs[k] || []).some((x) => x.ts === m.ts && x.senderId === m.senderId));
      if (!novas.length) continue;
      const ref = db.doc('chats/' + k);
      if (!chats[k]) await ref.set({ alterA, alterB, uids: [A.ownerUid, B.ownerUid] }).catch(() => {});
      for (const m of novas) {
        const doc = ref.collection('messages').doc(m.ts + '_' + m.senderId);
        try { await doc.set({ senderId: m.senderId, text: m.text, ts: m.ts }); }
        catch (e) { if (!(await doc.get().then((d) => d.exists).catch(() => false))) { console.warn(e); falha = e; } }
      }
    }
    if (falha) throw falha;
  }

  window.Nuvem = {
    async limparChat(k) {
      for (const sub of ['messages', 'audios']) {
        const q = await db.collection(`chats/${k}/${sub}`).get();
        await Promise.all(q.docs.map((d) => d.ref.delete()));
      }
    },
    iniciar(config, dados, aoMudar, aoErrar) {
      if (!firebase.apps.length) firebase.initializeApp(config);
      db = firebase.firestore();
      data = dados; let espera = null; avisar = () => { clearTimeout(espera); espera = setTimeout(aoMudar, 150); }; erro = (e) => { console.warn(e); aoErrar(e); };
    },
    async entrar(email, senha) {
      const P = firebase.auth.Auth.Persistence;
      await firebase.auth().setPersistence(document.getElementById('lembrar').checked ? P.LOCAL : P.NONE);
      const r = await firebase.auth().signInWithEmailAndPassword(email, senha);
      uid = r.user.uid;
      if (!UIDS[uid]) throw new Error('Usuário sem sistema');
      ouvir();
      return UIDS[uid];
    },
    retomar(aoEntrar) {
      const parar = firebase.auth().onAuthStateChanged?.((u) => {
        parar();
        if (u && UIDS[u.uid] && !uid) { uid = u.uid; ouvir(); aoEntrar(UIDS[uid]); }
      });
    },
    pendente() { return fila.then(() => db.waitForPendingWrites()); },
    async getPrivateData(id) {
      if (!uid || !id || !alters[id] || menor(alters[id])) return null;
      const snap = await db.doc(`alters/${id}/private/postMatch`).get();
      return snap.exists ? snap.data() : null;
    },
    async salvarDadosPosMatch(id, dados) {
      if (!uid || !id) throw new Error('Sessão inválida.');
      const perfil = alters[id];
      if (!perfil || perfil.ownerUid !== uid) throw new Error('Você não é dono deste perfil.');
      const ref = db.doc(`alters/${id}/private/postMatch`);
      if (menor(perfil)) {
        await ref.delete();
        return;
      }
      const permitido = {
        avisos: String(dados?.avisos || '').trim().slice(0, 1200),
        adeptos: Array.isArray(dados?.adeptos) ? dados.adeptos.filter((v) => ['Roleplay', 'Dark kinks', 'Weird kinks'].includes(v)).slice(0, 3) : [],
        adeptoOutro: String(dados?.adeptoOutro || '').trim().slice(0, 120),
        privatePhoto: /^https?:\/\//i.test(String(dados?.privatePhoto || '')) ? String(dados.privatePhoto).slice(0, 1500) : '',
        safewordOn: dados?.safewordOn === true,
        safeword: dados?.safewordOn === true ? String(dados?.safeword || '').trim().slice(0, 120) : '',
        limites: String(dados?.limites || '').trim().slice(0, 600),
        updatedAt: Date.now()
      };
      const temConteudo = permitido.avisos || permitido.adeptos.length || permitido.adeptoOutro || permitido.privatePhoto || permitido.safewordOn || permitido.limites;
      if (!temConteudo) await ref.delete();
      else await ref.set(permitido);
    },
    salvar(dados) {
      const snap = JSON.parse(JSON.stringify(dados));
      const operacao = fila.catch(() => {}).then(() => gravar(snap));
      fila = operacao.catch(erro);
      return operacao;
    }
  };
})();

  
