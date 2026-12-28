(function () {
'use strict';
​const $ = (id) => document.getElementById(id);
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
const eu = () => (firebase.apps.length ? firebase.auth().currentUser?.uid : null);
const db = () => firebase.firestore();
​const SUPER_WEIGHT = 3;
​const semanaAtual = () => {
const d = new Date();
d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
return d.toLocaleDateString('sv-SE');
};
​const NOMES_JOGOS = {
tetris: 'Tetris',
minado: 'Campo Minado',
damas: 'Damas'
};
​const EMOJIS_FALLBACK = ['🌙', '⭐', '🔥', '🌊', '🔮', '🗝', '💎', '🪐'];
​let unsubPlacar = null;
let unsubFama = null;
let unsubEmojis = null;
let placares = [];
let famaDocs = [];
let cacheEmojis = {};
let ultimoUid = null;
let ultimaAssinatura = '';
​function normalizarEmoji(valor) {
if (typeof valor !== 'string') return '';
const limpo = valor.normalize('NFC').replace(/\uFFFD/g, '').trim();
if (!limpo) return '';
const matches = limpo.match(/\p{Extended_Pictographic}/gu);
return matches ? matches[0] : '';
}
​function emojiAnonimo(id) {
const externo = normalizarEmoji(window.CEL_MURAL?.emojiDe?.(id) || '');
if (externo && externo !== '❔') return externo;
​const cached = normalizarEmoji(cacheEmojis[id] || '');
if (cached && cached !== '❔') return cached;
​let h = 0;
for (const c of String(id || '')) {
h = (h * 31 + c.codePointAt(0)) >>> 0;
}
return EMOJIS_FALLBACK[h % EMOJIS_FALLBACK.length];
}
​function garantirContainer() {
let box = $('rankingBox');
if (box) return box;
const host = ('sec-ranking') \vert{}\vert{}('sec-semana');
if (!host) return null;
box = document.createElement('div');
box.id = 'rankingBox';
box.className = 'pin-box';
host.appendChild(box);
return box;
}
​function garantirAwardBox() {
const secSemana = $('sec-semana');
if (!secSemana) return null;
let box = $('awardSemanalBox');
if (!box) {
box = document.createElement('div');
box.id = 'awardSemanalBox';
box.className = 'pin-box';
secSemana.appendChild(box);
}
return box;
}
​function calcularFamaDoc(f) {
if (f?.de && typeof f.de === 'object') {
const vals = Object.values(f.de);
const likes = vals.filter((v) => v === 'likes' || v === 'like').length;
const supers = vals.filter((v) => v === 'supers' || v === 'super').length;
return { likes, supers, pts: likes + supers * SUPER_WEIGHT };
}
const likes = Math.max(0, Number(f?.likes || 0));
const supers = Math.max(0, Number(f?.supers || f?.superLikes || 0));
const pts = likes + supers * SUPER_WEIGHT;
return { likes, supers, pts };
}
​function calcularFamaPorSwipesNormalizados() {
const sw = window.CEL?.data?.swipes;
const alters = Array.isArray(window.CEL?.data?.alters) ? window.CEL.data.alters : [];
if (!sw || typeof sw !== 'object' || !alters.length) return [];
​const publicados = alters.filter((a) => a && a.status !== 'draft');
return publicados
.map((a) => {
let likes = 0;
let supers = 0;
Object.entries(sw).forEach(([fromId, targets]) => {
if (fromId === a.id || !targets || typeof targets !== 'object') return;
const acao = targets[a.id];
if (acao === 'like') likes += 1;
else if (acao === 'super') supers += 1;
});
return {
id: a.id,
likes,
supers,
pts: likes + supers * SUPER_WEIGHT
};
})
.filter((x) => x.pts > 0);
}
​function obterTopFama() {
const mapa = new Map();
​// Fonte 1: métricas normalizadas de swipes ativos (reflete desfazer match / likes / supers)
calcularFamaPorSwipesNormalizados().forEach((item) => {
mapa.set(item.id, { ...item });
});
​// Fonte 2: documentos da coleção fama (mantém compatibilidade sem quebrar anonimato)
famaDocs.forEach((doc) => {
const calc = calcularFamaDoc(doc);
if (calc.pts <= 0) return;
const atual = mapa.get(doc.id);
if (!atual) {
mapa.set(doc.id, { id: doc.id, ...calc });
} else {
const likes = Math.max(atual.likes, calc.likes);
const supers = Math.max(atual.supers, calc.supers);
mapa.set(doc.id, {
id: doc.id,
likes,
supers,
pts: likes + supers * SUPER_WEIGHT
});
}
});
​return Array.from(mapa.values())
.sort((a, b) => b.pts - a.pts || b.supers - a.supers || b.likes - a.likes)
.slice(0, 5);
}
​function desenhar(forcar) {
const box = garantirContainer();
const awardBox = garantirAwardBox();
const sem = semanaAtual();
const alters = Array.isArray(window.CEL?.data?.alters) ? window.CEL.data.alters : [];
const nomeAlter = (id) => alters.find((a) => a.id === id)?.name || 'Anônimo';
​const topJogos = placares
.filter((p) => p.semana === sem)
.map((p) => {
const vit = p.vitorias && typeof p.vitorias === 'object' ? p.vitorias : {};
const total = Object.values(vit).reduce((s, n) => s + Math.max(0, Number(n || 0)), 0);
const detalhe = Object.entries(vit)
.filter(([, n]) => Number(n || 0) > 0)
.map(([j, n]) => ${NOMES_JOGOS[j] || j}: ${Number(n)})
.join(' • ');
return { id: p.id, total, detalhe };
})
.filter((x) => x.total > 0)
.sort((a, b) => b.total - a.total)
.slice(0, 5);
​const topFama = obterTopFama();
​const assinatura = JSON.stringify({
sem,
topJogos,
topFama,
emojis: Object.keys(cacheEmojis).length
});
if (!forcar && assinatura === ultimaAssinatura) return;
ultimaAssinatura = assinatura;
​const htmlJogos = topJogos.length
? topJogos
.map(
(x, i) =>
<div class="item-meta"><b>#${i + 1}</b> ${esc(nomeAlter(x.id))} — ${x.total} vit. ${ x.detalhe ? (${esc(x.detalhe)}) : '' }</div>
)
.join('')
: '<div class="field-hint">Sem vitórias registradas nesta semana ainda.</div>';
​const htmlFama = topFama.length
? topFama
.map(
(x, i) =>
<div class="item-meta"><b>#${i + 1}</b> <span class="ranking-emoji" aria-label="Destaque anônimo">${esc( emojiAnonimo(x.id) )}</span> — <b>${x.pts} pts</b> (♥ ${x.likes} • ★ ${x.supers} • 1★=3♥)</div>
)
.join('')
: '<div class="field-hint">Sem pontuações de fama ainda.</div>';
​if (box) {
box.innerHTML = <div class="field-label">🏆 RANKING DA SEMANA (ARCADE)</div> <div style="display:flex;flex-direction:column;gap:4px;">${htmlJogos}</div> <div class="field-label" style="margin-top:8px;">✦ DESTAQUES ANÔNIMOS (1★ = 3♥)</div> <div style="display:flex;flex-direction:column;gap:4px;">${htmlFama}</div>;
}
​if (awardBox) {
const liderFama = topFama[0];
const liderArcade = topJogos[0];
const famaTxt = liderFama
? <span class="ranking-emoji">${esc(emojiAnonimo(liderFama.id))}</span> <b>${liderFama.pts} pts</b> (♥ ${ liderFama.likes } • ★ ${liderFama.supers})
: '<b>Sem dados</b>';
const arcadeTxt = liderArcade
? <b>${esc(nomeAlter(liderArcade.id))}</b> (${liderArcade.total} vit.)
: '<b>Sem dados</b>';
awardBox.innerHTML = <div class="field-label">🏅 AWARDS SEMANAIS (${esc(sem)})</div> <div class="item-meta">Destaque anônimo: ${famaTxt}</div> <div class="item-meta">Campeão arcade: ${arcadeTxt}</div>;
}
}
​function pararListeners() {
[unsubPlacar, unsubFama, unsubEmojis].forEach((fn) => {
if (typeof fn === 'function') {
try {
fn();
} catch (_) {}
}
});
unsubPlacar = null;
unsubFama = null;
unsubEmojis = null;
placares = [];
famaDocs = [];
cacheEmojis = {};
ultimaAssinatura = '';
}
​function iniciar() {
const uid = eu();
if (!uid) {
if (ultimoUid !== null) {
ultimoUid = null;
pararListeners();
}
return;
}
​if (ultimoUid !== uid) {
ultimoUid = uid;
pararListeners();
}
​if (!unsubEmojis) {
unsubEmojis = db()
.doc('mural/emojis')
.onSnapshot(
(d) => {
cacheEmojis = d.data()?.de || {};
desenhar();
},
() => {
unsubEmojis = null;
}
);
}
​if (!unsubPlacar) {
unsubPlacar = db()
.collection('placar')
.onSnapshot(
(snap) => {
placares = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
desenhar();
},
() => {
unsubPlacar = null;
}
);
}
​if (!unsubFama) {
unsubFama = db()
.collection('fama')
.onSnapshot(
(snap) => {
famaDocs = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
desenhar();
},
() => {
unsubFama = null;
}
);
}
}
​window.CEL_RANKINGS = {
start: iniciar,
refresh: () => desenhar(true),
stop: pararListeners
};
​setInterval(() => {
if (!eu()) {
if (ultimoUid !== null) {
ultimoUid = null;
pararListeners();
}
return;
}
const muralHidden = $('tab-mural')?.classList.contains('hidden');
if (muralHidden) return;
iniciar();
desenhar();
}, 2500);
})();
