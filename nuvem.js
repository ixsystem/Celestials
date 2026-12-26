// Login, sincronização e proteção por idade do Celestials
(function () {
  const UIDS = {
    'xlkhQYLvqWUzG8HfSD1G5Hk3blC2': 'IX / Nihility',
    'NXdS8hK9ATMaZu2nefYjjxS5i4J2': 'Corvideus',
    'cLJvvhSfqlMFXSe5euKV2XYwaeB2': 'Le Ciel'
  };
  const PRIV = ['peaceCoffin', 'position', 'vanillaBdsm', 'bdsmRole', 'aftercare'];
  const menor = (a) => !!a && Number(a.age) < 18;
  window.ehMenor = menor;

  function limpar(a) {
    if (!menor(a)) return a;
    const ok = (a.interests || []).filter((i) => i === 'Amizade' || i === 'Família');
    const c = { ...a, interests: ok.length ? ok : ['Amizade'], monoType: '', openType: '', aboRole: '', aboHeat: '', privatePublic: false };
    PRIV.forEach((k) => delete c[k]);
    return c;
  }
  const estavel = (v) => JSON.stringify(v, (k, x) => x && typeof x === 'object' && !Array.isArray(x)
    ? Object.fromEntries(Object.keys(x).sort().map((n) => [n, x[n]])) : x);

  let db, uid, data, avisar, erro, subs = [], fila = Promise.resolve();
  let alters = {}, privados = {}, swipes = {}, chats = {}, msgs = {}, subPriv = {}, subMsg = {};

  function montar() {
    data.alters = Object.values(alters).map((a) => ({ ...a, ...(privados[a.id] || {}) }));
    data.swipes = {};
    Object.values(swipes).forEach((s) => { (data.swipes[s.de] = data.swipes[s.de] || {})[s.para] = s.acao; });
    data.chats = {};
    Object.keys(msgs).forEach((k) => { data.chats[k] = [...msgs[k]]; });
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
          msgs[d.id] = m.docs.map((x) => x.data());
          montar();
        }, erro);
      });
    }, erro));
  }

  async function gravar(snap) {
    const meus = snap.alters.filter((a) => a.system === UIDS[uid]);
    for (const original of meus) {
      const a = limpar(original);
      const pub = { ...a, ownerUid: uid, age: Number(a.age) };
      const priv = {};
      PRIV.forEach((k) => { if (k in pub) { priv[k] = pub[k]; delete pub[k]; } });
      if (estavel(pub) !== estavel(alters[a.id])) {
        await db.doc('alters/' + a.id).set(pub);
        alters[a.id] = pub;
      }
      const ref = db.doc(`alters/${a.id}/private/data`);
      if (menor(a)) { await ref.delete(); delete privados[a.id]; }
      else if (Object.keys(priv).length && estavel(priv) !== estavel(privados[a.id])) {
        await ref.set(priv); privados[a.id] = priv;
      }
    }
    for (const id of Object.keys(alters)) {
      if (alters[id].ownerUid !== uid || meus.some((a) => a.id === id)) continue;
      await db.doc(`alters/${id}/private/data`).delete();
      await db.doc('alters/' + id).delete();
      delete alters[id];
    }
    const tentar = async (p) => { try { await p(); return true; } catch (e) { console.warn(e); return false; } };
    for (const [de, alvos] of Object.entries(snap.swipes)) {
      if (alters[de]?.ownerUid !== uid) continue;
      for (const [para, acao] of Object.entries(alvos)) {
        const id = de + '__' + para;
        if (!alters[para] || swipes[id]?.acao === acao) continue;
        await tentar(() => db.doc('swipes/' + id).set({ de, para, acao, fromUid: uid, toUid: alters[para].ownerUid }));
      }
    }
    for (const [k, lista] of Object.entries(snap.chats)) {
      const [alterA, alterB] = k.split('__');
      const A = alters[alterA], B = alters[alterB];
      if (!A || !B) continue;
      const novas = lista.filter((m) => alters[m.senderId]?.ownerUid === uid &&
        !(msgs[k] || []).some((x) => x.ts === m.ts && x.senderId === m.senderId));
      if (!novas.length) continue;
      const ref = db.doc('chats/' + k);
      if (!chats[k]) await tentar(() => ref.set({ alterA, alterB, uids: [A.ownerUid, B.ownerUid] }));
      for (const m of novas) {
        await tentar(() => ref.collection('messages').doc(m.ts + '_' + m.senderId).set({ senderId: m.senderId, text: m.text, ts: m.ts }));
      }
    }
  }

  window.Nuvem = {
    iniciar(config, dados, aoMudar, aoErrar) {
      if (!firebase.apps.length) firebase.initializeApp(config);
      db = firebase.firestore();
      data = dados; avisar = aoMudar; erro = (e) => { console.warn(e); aoErrar(e); };
    },
    async entrar(email, senha) {
      await firebase.auth().setPersistence(firebase.auth.Auth.Persistence.NONE);
      const r = await firebase.auth().signInWithEmailAndPassword(email, senha);
      uid = r.user.uid;
      if (!UIDS[uid]) throw new Error('Usuário sem sistema');
      ouvir();
      return UIDS[uid];
    },
    salvar(dados) {
      const snap = JSON.parse(JSON.stringify(dados));
      fila = fila.then(() => gravar(snap)).catch(erro);
      return fila;
    }
  };
})();

