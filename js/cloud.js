// Login, sincronização e proteção por idade do Celestials
(function () {
'use strict';
​const UIDS = {
'xlkhQYLvqWUzG8HfSD1G5Hk3blC2': 'IX / Nihility',
'NXdS8hK9ATMaZu2nefYjjxS5i4J2': 'Corvideus',
'cLJvvhSfqlMFXSe5euKV2XYwaeB2': 'Le Ciel'
};
​const PRIV = [
'peaceCoffin',
'position',
'vanillaBdsm',
'bdsmRole',
'aftercare',
'bdsmOutro',
'dinamicas',
'dinamicaTexto',
'fetiches'
];
​const ADEPTOS_VALIDOS = ['Roleplay', 'Dark kinks', 'Weird kinks'];
const VALIDADE = 5 * 24 * 3600 * 1000;
const BLIND_VALIDADE = 2 * 3600 * 1000;
const STORAGE_EMAIL_KEY = 'celestials_last_email';
​const menor = (a) => !!a && Number(a.age) < 18;
window.ehMenor = menor;
​const normalizeText = (v) => (typeof v === 'string' ? v.normalize('NFC') : '');
const chatKey = (a, b) => [String(a || ''), String(b || '')].sort().join('__');
​function extractEmojisOnly(text, maxCount = 3) {
const clean = normalizeText(text).replace(/[\s\u200d\uFE0F]/g, '');
if (!clean) return '';
const matches = clean.match(/\p{Extended_Pictographic}/gu);
return matches ? matches.slice(0, maxCount).join('') : '';
}
​function limpar(a) {
if (!menor(a)) return a;
const ok = (a.interests || []).filter((i) => i === 'Amizade' || i === 'Família');
const c = {
...a,
interests: ok.length ? ok : ['Amizade'],
monoType: '',
openType: '',
aboRole: '',
aboOutro: '',
aboHeat: '',
aboHomo: '',
privatePublic: false
};
PRIV.forEach((k) => delete c[k]);
return c;
}
​const estavel = (v) =>
JSON.stringify(v, (k, x) =>
x && typeof x === 'object' && !Array.isArray(x)
? Object.fromEntries(Object.keys(x).sort().map((n) => [n, x[n]]))
: x
);
​let db, uid, data, avisar, erro;
let subs = [];
let fila = Promise.resolve();
let alters = {};
let privados = {};
let swipes = {};
let chats = {};
let msgs = {};
let subPriv = {};
let subMsg = {};
const grantsSincronizados = {};
const inflightLocks = new Map();
​function runIdempotent(lockKey, fn) {
if (inflightLocks.has(lockKey)) return inflightLocks.get(lockKey);
const p = Promise.resolve()
.then(fn)
.finally(() => inflightLocks.delete(lockKey));
inflightLocks.set(lockKey, p);
return p;
}
​function sincronizarAcessosPrivados() {
if (!uid || !db) return;
const meusPerfis = Object.values(alters).filter((a) => a.ownerUid === uid && !menor(a));
const alvos = Object.values(alters).filter((a) => a.ownerUid !== uid && !menor(a));
alvos.forEach((alvo) => {
const correspondente = meusPerfis.find((meuAlter) => {
const a1 = swipes[meuAlter.id + '' + alvo.id]?.acao;
const a2 = swipes[alvo.id + '' + meuAlter.id]?.acao;
return (a1 === 'like' || a1 === 'super') && (a2 === 'like' || a2 === 'super');
});
if (!correspondente || grantsSincronizados[alvo.id] === correspondente.id) return;
grantsSincronizados[alvo.id] = correspondente.id;
db.doc(alters/${alvo.id}/privateAccess/${uid})
.set({ viewerUid: uid, viewerAlterId: correspondente.id }, { merge: true })
.catch((e) => {
delete grantsSincronizados[alvo.id];
console.warn('[CELESTIALS] Falha ao sincronizar acesso pós-match:', e);
});
});
}
​setInterval(() => {
let mudou = false;
Object.keys(msgs).forEach((k) => {
const vivas = msgs[k].filter((m) => m.ts >= Date.now() - VALIDADE);
if (vivas.length === msgs[k].length) return;
msgs[k] = vivas;
mudou = true;
});
if (mudou && typeof montar === 'function') montar();
}, 60000);
​function montar() {
if (!data) return;
data.alters = Object.values(alters).map((a) => ({ ...a, ...(privados[a.id] || {}) }));
data.swipes = {};
Object.values(swipes).forEach((s) => {
if (!s || !s.de || !s.para) return;
(data.swipes[s.de] = data.swipes[s.de] || {})[s.para] = s.acao;
});
data.chats = {};
Object.keys(msgs).forEach((k) => {
data.chats[k] = [...msgs[k]];
});
sincronizarAcessosPrivados();
if (typeof avisar === 'function') avisar();
}
​function ouvirPrivado(a) {
if (!a || !a.id || !db || !uid) return;
const pode = !menor(a) && (a.ownerUid === uid || a.privatePublic);
if (pode && !subPriv[a.id]) {
subPriv[a.id] = db.doc(alters/${a.id}/private/data).onSnapshot(
(d) => {
if (d.exists) privados[a.id] = d.data();
else delete privados[a.id];
montar();
},
() => {
delete subPriv[a.id];
}
);
} else if (!pode && subPriv[a.id]) {
subPriv
​;
delete subPriv[a.id];
delete privados[a.id];
}
}
​function limparListeners() {
subs.forEach((fn) => {
try {
fn();
} catch () {}
});
subs = [];
Object.values(subPriv).forEach((fn) => {
try {
fn();
} catch () {}
});
subPriv = {};
Object.values(subMsg).forEach((fn) => {
try {
fn();
} catch (_) {}
});
subMsg = {};
}
​function ouvir() {
limparListeners();
if (!db || !uid) return;
​subs.push(
db.collection('alters').onSnapshot(
(q) => {
alters = {};
q.forEach((d) => {
const docData = { id: d.id, ...d.data() };
alters[d.id] = docData;
ouvirPrivado(docData);
});
montar();
},
erro
)
);
​['fromUid', 'toUid'].forEach((campo) => {
subs.push(
db
.collection('swipes')
.where(campo, '==', uid)
.onSnapshot(
(q) => {
q.docChanges().forEach((c) => {
if (c.type === 'removed') delete swipes[c.doc.id];
else swipes[c.doc.id] = c.doc.data();
});
montar();
},
erro
)
);
});
​subs.push(
db
.collection('chats')
.where('uids', 'array-contains', uid)
.onSnapshot(
(q) => {
q.forEach((d) => {
chats[d.id] = d.data();
if (subMsg[d.id]) return;
subMsg[d.id] = d.ref
.collection('messages')
.orderBy('ts')
.onSnapshot(
(m) => {
m.docs
.filter((x) => x.data().ts < Date.now() - VALIDADE)
.forEach((x) => x.ref.delete().catch(() => {}));
msgs[d.id] = m.docs
.map((x) => x.data())
.filter((x) => x.ts >= Date.now() - VALIDADE);
montar();
},
erro
);
});
},
erro
)
);
}
​async function gravar(snap) {
const sistemaAtual = UIDS[uid];
if (!sistemaAtual) return;
​const meus = (snap.alters || []).filter((a) => a.system === sistemaAtual);
let falha = null;
​// Deduplica por id dentro do mesmo snapshot para evitar cópias em latência
const vistosIds = new Set();
for (const original of meus) {
if (!original || !original.id || vistosIds.has(original.id)) continue;
vistosIds.add(original.id);
​try {
const a = limpar(original);
const pub = {
...a,
name: normalizeText(a.name),
bio: normalizeText(a.bio),
appearance: normalizeText(a.appearance),
boundaries: normalizeText(a.boundaries),
comfort: normalizeText(a.comfort),
petPeeve: normalizeText(a.petPeeve),
humor: normalizeText(a.humor || ''),
recado: normalizeText(a.recado || ''),
status: a.status === 'draft' ? 'draft' : 'published',
ownerUid: alters[a.id]?.ownerUid || uid,
age: Number(a.age) || 0
};
​const priv = {};
PRIV.forEach((k) => {
if (k in pub) {
priv[k] = pub[k];
delete pub[k];
}
});
​await runIdempotent(alter:${a.id}, async () => {
if (estavel(pub) !== estavel(alters[a.id])) {
await db.doc('alters/' + a.id).set(pub, { merge: true });
alters[a.id] = { ...(alters[a.id] || {}), ...pub };
}
const ref = db.doc(alters/${a.id}/private/data);
if (menor(a)) {
await ref.delete().catch(() => {});
await db.doc(alters/${a.id}/private/postMatch).delete().catch(() => {});
delete privados[a.id];
} else if (Object.keys(priv).length && estavel(priv) !== estavel(privados[a.id])) {
await ref.set(priv, { merge: true });
privados[a.id] = priv;
}
});
} catch (e) {
console.warn('[CELESTIALS] gravar alter:', e);
falha = e;
}
}
​// Remoção de alters que não existem mais no sistema do usuário
for (const id of Object.keys(alters)) {
const item = alters[id];
if (!item || item.ownerUid !== uid || item.system !== sistemaAtual) continue;
if (meus.some((a) => a.id === id)) continue;
try {
await db.doc(alters/${id}/private/data).delete().catch(() => {});
await db.doc(alters/${id}/private/postMatch).delete().catch(() => {});
const grants = await db.collection(alters/${id}/privateAccess).get().catch(() => null);
if (grants) await Promise.all(grants.docs.map((grant) => grant.ref.delete().catch(() => {})));
await db.doc('alters/' + id).delete();
delete alters[id];
} catch (e) {
console.warn('[CELESTIALS] apagar alter:', e);
falha = e;
}
}
​const tentar = async (p) => {
try {
await p();
return true;
} catch (e) {
console.warn('[CELESTIALS] swipe:', e);
falha = e;
return false;
}
};
​// Grava swipes (like, super, pass)
for (const [de, alvos] of Object.entries(snap.swipes || {})) {
if (alters[de]?.ownerUid !== uid) continue;
for (const [para, acao] of Object.entries(alvos || {})) {
if (!['like', 'super', 'pass'].includes(acao)) continue;
const id = de + '__' + para;
if (!alters[para] || swipes[id]?.acao === acao) continue;
const ok = await tentar(() =>
db.doc('swipes/' + id).set({
de,
para,
acao,
fromUid: uid,
toUid: alters[para].ownerUid,
updatedAt: Date.now()
})
);
if (ok) swipes[id] = { de, para, acao, fromUid: uid, toUid: alters[para].ownerUid };
}
}
​// Acesso privado pós-match entre adultos
const meusPerfis = meus.map((a) => ({ ...a, ownerUid: uid, age: Number(a.age) }));
for (const alvo of Object.values(alters)) {
if (!alvo || alvo.ownerUid === uid || menor(alvo)) continue;
const correspondente = meusPerfis.find((meuAlter) => {
if (menor(meuAlter)) return false;
const a1 = snap.swipes?.[meuAlter.id]?.[alvo.id];
const a2 = snap.swipes?.[alvo.id]?.[meuAlter.id];
return (a1 === 'like' || a1 === 'super') && (a2 === 'like' || a2 === 'super');
});
if (correspondente) {
const acessoRef = db.doc(alters/${alvo.id}/privateAccess/${uid});
await tentar(() => acessoRef.set({ viewerUid: uid, viewerAlterId: correspondente.id }, { merge: true }));
}
}
​// Mensagens do chat (preserva UTF-8 / emojis)
for (const [k, lista] of Object.entries(snap.chats || {})) {
const [alterA, alterB] = k.split('__');
const A = alters[alterA];
const B = alters[alterB];
if (!A || !B) continue;
const novas = (lista || []).filter(
(m) =>
m.ts >= Date.now() - VALIDADE &&
alters[m.senderId]?.ownerUid === uid &&
!(msgs[k] || []).some((x) => x.ts === m.ts && x.senderId === m.senderId)
);
if (!novas.length) continue;
const ref = db.doc('chats/' + k);
if (!chats[k]) {
await ref.set({ alterA, alterB, uids: [A.ownerUid, B.ownerUid] }, { merge: true }).catch(() => {});
}
for (const m of novas) {
const doc = ref.collection('messages').doc(m.ts + '_' + m.senderId);
try {
await doc.set({ senderId: m.senderId, text: normalizeText(m.text), ts: m.ts });
} catch (e) {
if (!(await doc.get().then((d) => d.exists).catch(() => false))) {
console.warn('[CELESTIALS] msg:', e);
falha = e;
}
}
}
}
​if (falha) throw falha;
}
​async function undoMatch(alterA, alterB) {
if (!uid || !db || !alterA || !alterB) return;
const a = String(alterA);
const b = String(alterB);
const k = chatKey(a, b);
const idAB = ${a}__${b};
const idBA = ${b}__${a};
​await runIdempotent(undo:${k}, async () => {
const batch = db.batch();
batch.delete(db.doc(swipes/${idAB}));
batch.delete(db.doc(swipes/${idBA}));
batch.delete(db.doc(chats/${k}));
​const statusSnap = await db.collection(chats/${k}/status).get().catch(() => null);
if (statusSnap && !statusSnap.empty) {
statusSnap.docs.forEach((d) => batch.delete(d.ref));
}
​const msgsSnap = await db.collection(chats/${k}/messages).get().catch(() => null);
if (msgsSnap && !msgsSnap.empty) {
msgsSnap.docs.forEach((d) => batch.delete(d.ref));
}
​await batch.commit();
delete swipes[idAB];
delete swipes[idBA];
delete chats[k];
delete msgs[k];
if (subMsg[k]) {
subMsg
​;
delete subMsg[k];
}
montar();
});
}
​async function saveIntentions(alterA, alterB, intents) {
if (!uid || !db || !alterA || !alterB) return [];
const k = chatKey(alterA, alterB);
const [id1, id2] = k.split('__');
const clean = Array.from(
new Set((Array.isArray(intents) ? intents : []).map((x) => normalizeText(x).trim()).filter(Boolean))
);
const uids = Array.from(new Set([alters[id1]?.ownerUid, alters[id2]?.ownerUid, uid].filter(Boolean)));
await db.doc(chats/${k}).set({ alterA: id1, alterB: id2, uids, intents: clean, updatedAt: Date.now() }, { merge: true });
return clean;
}
​async function updatePresenceStatus(alterA, alterB, patch) {
if (!uid || !db || !alterA || !alterB) return;
const k = chatKey(alterA, alterB);
const [id1, id2] = k.split('__');
const uids = Array.from(new Set([alters[id1]?.ownerUid, alters[id2]?.ownerUid, uid].filter(Boolean)));
await db.doc(chats/${k}).set({ alterA: id1, alterB: id2, uids }, { merge: true }).catch(() => {});
​const docPatch = { updatedAt: Date.now() };
if (patch && 'humor' in patch) docPatch.humor = normalizeText(patch.humor).slice(0, 60);
if (patch && 'recado' in patch) docPatch.recado = normalizeText(patch.recado).slice(0, 60);
if (patch && 'digitando' in patch) docPatch.digitando = Number(patch.digitando) || 0;
if (patch && 'lido' in patch) docPatch.lido = Number(patch.lido) || 0;
​await db.doc(chats/${k}/status/${uid}).set(docPatch, { merge: true });
}
​async function addPostComment(postId, commentObj) {
if (!uid || !db || !postId || !commentObj) throw new Error('Sessão inválida.');
const text = normalizeText(commentObj.text || '').trim().slice(0, 240);
if (!text) throw new Error('Comentário vazio.');
​const entry = {
id: String(commentObj.id || c_${Date.now()}_${Math.random().toString(36).slice(2, 6)}),
alterId: String(commentObj.alterId || ''),
ownerUid: uid,
text,
replyTo: commentObj.replyTo ? String(commentObj.replyTo) : null,
ts: Number(commentObj.ts) || Date.now()
};
​await db.doc(posts/${String(postId)}).update({
autor: entry.alterId,
commentsThread: firebase.firestore.FieldValue.arrayUnion(entry)
});
return entry;
}
​async function upsertBlindDate(payload) {
if (!uid || !db || !payload) throw new Error('Sessão inválida.');
const a = String(payload.alterA || '');
const b = String(payload.alterB || '');
if (!a || !b || a === b) throw new Error('Par inválido.');
​const docId = String(payload.id || blind_${[a, b].sort().join('__')});
const emojis = Array.isArray(payload.emojis)
? payload.emojis.map((e) => extractEmojisOnly(e, 3)).filter(Boolean).slice(-24)
: [];
​const now = Date.now();
const record = {
id: docId,
alterA: a,
alterB: b,
systemA: normalizeText(payload.systemA || alters[a]?.system || ''),
systemB: normalizeText(payload.systemB || alters[b]?.system || ''),
ownerUidA: alters[a]?.ownerUid || uid,
ownerUidB: alters[b]?.ownerUid || null,
emojis,
createdAt: Number(payload.createdAt) || now,
expiresAt: Number(payload.expiresAt) || now + BLIND_VALIDADE,
updatedAt: now
};
​await db.doc(blind_dates/${docId}).set(record, { merge: true });
return record;
}
​window.Nuvem = {
async limparChat(k) {
for (const sub of ['messages', 'audios']) {
const q = await db.collection(chats/${k}/${sub}).get();
await Promise.all(q.docs.map((d) => d.ref.delete()));
}
},
iniciar(config, dados, aoMudar, aoErrar) {
if (!firebase.apps.length) firebase.initializeApp(config);
db = firebase.firestore();
data = dados;
let espera = null;
avisar = () => {
clearTimeout(espera);
espera = setTimeout(aoMudar, 150);
};
erro = (e) => {
console.warn(e);
aoErrar?.(e);
};
},
async entrar(email, senha) {
const P = firebase.auth.Auth.Persistence;
const lembrar = document.getElementById('lembrar')?.checked;
await firebase.auth().setPersistence(lembrar ? P.LOCAL : P.NONE);
const cleanEmail = normalizeText(email).trim().toLowerCase();
try {
if (lembrar && cleanEmail) localStorage.setItem(STORAGE_EMAIL_KEY, cleanEmail);
else localStorage.removeItem(STORAGE_EMAIL_KEY);
} catch (_) {}
const r = await firebase.auth().signInWithEmailAndPassword(cleanEmail, senha);
uid = r.user.uid;
if (!UIDS[uid]) throw new Error('Usuário sem sistema');
ouvir();
return UIDS[uid];
},
retomar(aoEntrar) {
const parar = firebase.auth().onAuthStateChanged?.((u) => {
parar();
if (u && UIDS[u.uid] && !uid) {
uid = u.uid;
ouvir();
aoEntrar(UIDS[uid]);
}
});
},
pendente() {
return fila.then(() => db.waitForPendingWrites());
},
async getPrivateData(id) {
if (!uid || !id || !alters[id] || menor(alters[id])) return null;
const snap = await db.doc(alters/${id}/private/postMatch).get();
return snap.exists ? snap.data() : null;
},
async salvarDadosPosMatch(id, dados) {
if (!uid || !id) throw new Error('Sessão inválida.');
const perfil = alters[id];
if (!perfil || perfil.ownerUid !== uid) throw new Error('Você não é dono deste perfil.');
const ref = db.doc(alters/${id}/private/postMatch);
if (menor(perfil)) {
await ref.delete().catch(() => {});
return;
}
const permitido = {
avisos: normalizeText(dados?.avisos || '').trim().slice(0, 1200),
adeptos: Array.isArray(dados?.adeptos)
? dados.adeptos.filter((v) => ADEPTOS_VALIDOS.includes(v)).slice(0, 3)
: [],
adeptoOutro: normalizeText(dados?.adeptoOutro || '').trim().slice(0, 120),
privatePhoto: /^https?:///i.test(String(dados?.privatePhoto || ''))
? String(dados.privatePhoto).slice(0, 1500)
: '',
safewordOn: dados?.safewordOn === true,
safeword: dados?.safewordOn === true ? normalizeText(dados?.safeword || '').trim().slice(0, 120) : '',
limites: normalizeText(dados?.limites || '').trim().slice(0, 600),
updatedAt: Date.now()
};
const temConteudo =
permitido.avisos ||
permitido.adeptos.length ||
permitido.adeptoOutro ||
permitido.privatePhoto ||
permitido.safewordOn ||
permitido.limites;
if (!temConteudo) await ref.delete().catch(() => {});
else await ref.set(permitido);
},
salvar(dados) {
const snap = JSON.parse(JSON.stringify(dados));
const operacao = fila.catch(() => {}).then(() => gravar(snap));
fila = operacao.catch((e) => erro?.(e));
return operacao;
}
};
​window.CEL_CLOUD = {
getSavedEmail: () => {
try {
return localStorage.getItem(STORAGE_EMAIL_KEY) || '';
} catch (_) {
return '';
}
},
undoMatch,
saveIntentions,
updatePresenceStatus,
addPostComment,
upsertBlindDate,
extractEmojisOnly
};
})();
