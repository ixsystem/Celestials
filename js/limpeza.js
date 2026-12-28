/**
 * CELESTIALS — Módulo de Limpeza & Cascata
 * Remove posts expirados, mensagens antigas (5+ dias) e ajuda na limpeza
 * de swipes/chats/dados ao desfazer match ou apagar perfil.
 */
(function () {
  'use strict';

  const eu = () => (firebase.apps.length ? firebase.auth().currentUser?.uid : null);
  const db = () => firebase.firestore();
  const CINCO_DIAS_MS = 5 * 24 * 3600 * 1000;

  async function limparPostsExpirados() {
    if (!eu()) return 0;
    try {
      const snap = await db().collection('posts').limit(80).get();
      const agora = Date.now();
      const batch = db().batch();
      let removidos = 0;

      snap.docs.forEach((doc) => {
        const p = doc.data();
        const fim = (p.ts || 0) + (p.dur || 12) * 3600 * 1000;
        if (fim <= agora && p.ownerUid === eu()) {
          batch.delete(doc.ref);
          removidos++;
        }
      });

      if (removidos > 0) await batch.commit();
      return removidos;
    } catch (err) {
      console.warn('limpeza posts:', err);
      return 0;
    }
  }

  async function limparMensagensAntigas(chatId) {
    if (!eu() || !chatId) return 0;
    try {
      const ref = db().collection('chats').doc(chatId).collection('messages');
      const snap = await ref.limit(120).get();
      const limite = Date.now() - CINCO_DIAS_MS;
      const batch = db().batch();
      let removidas = 0;

      snap.docs.forEach((doc) => {
        const m = doc.data();
        if ((m.ts || 0) < limite) {
          batch.delete(doc.ref);
          removidas++;
        }
      });

      if (removidas > 0) await batch.commit();
      return removidas;
    } catch (err) {
      console.warn('limpeza mensagens:', err);
      return 0;
    }
  }

  /**
   * Cascata ao apagar um alter: remove documento público, privado e swipes diretos.
   */
  async function apagarAlterCascata(alterId) {
    if (!eu() || !alterId) return;
    const F = firebase.firestore.FieldValue;
    const batch = db().batch();

    batch.delete(db().collection('alters').doc(alterId));
    batch.delete(db().collection('alters').doc(alterId).collection('private').doc('data'));
    batch.delete(db().collection('swipes').doc(alterId));
    batch.delete(db().collection('placar').doc(alterId));

    const swSnap = await db().collection('swipes').get();
    swSnap.docs.forEach((d) => {
      if (d.id !== alterId && d.data()?.[alterId] !== undefined) {
        batch.set(d.ref, { [alterId]: F.delete() }, { merge: true });
      }
    });

    await batch.commit();
  }

  window.CEL_LIMPEZA = {
    limparPostsExpirados,
    limparMensagensAntigas,
    apagarAlterCascata
  };

  // Executa uma limpeza silenciosa poucos segundos após o carregamento
  setTimeout(() => {
    if (eu()) limparPostsExpirados();
  }, 8000);
})();
