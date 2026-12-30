/**
 * CELESTIALS — Módulo de Limpeza & Cascata (Supabase)
 * Remove posts expirados, mensagens antigas (5+ dias) e ajuda na limpeza
 * de swipes/chats/dados ao desfazer match ou apagar perfil.
 */
(function () {
  'use strict';

  const eu = () => window.CEL_CLOUD?.uid?.() || null;
  const sb = () => window.SUPA || window.CEL_CLOUD?.sb || null;
  const CINCO_DIAS_MS = 5 * 24 * 3600 * 1000;

  /**
   * Remove posts do usuário atual cujo tempo (ts + dur em horas) já expirou.
   */
  async function limparPostsExpirados() {
    const uid = eu();
    const client = sb();
    if (!uid || !client) return 0;

    try {
      const { data: rows, error } = await client
        .from('posts')
        .select('id, ts, dur, owner_uid')
        .eq('owner_uid', uid)
        .limit(80);

      if (error) throw error;
      const agora = Date.now();
      const idsParaRemover = (rows || [])
        .filter((p) => (Number(p.ts) || 0) + (Number(p.dur) || 12) * 3600 * 1000 <= agora)
        .map((p) => p.id);

      if (idsParaRemover.length > 0) {
        const { error: delErr } = await client
          .from('posts')
          .delete()
          .in('id', idsParaRemover)
          .eq('owner_uid', uid);
        if (delErr) throw delErr;
      }
      return idsParaRemover.length;
    } catch (err) {
      console.warn('[LIMPEZA] posts:', err?.message || err);
      return 0;
    }
  }

  /**
   * Remove mensagens com mais de 5 dias de um chat específico.
   */
  async function limparMensagensAntigas(chatId) {
    const uid = eu();
    const client = sb();
    if (!uid || !client || !chatId) return 0;

    try {
      const limite = Date.now() - CINCO_DIAS_MS;
      const { data: rows, error } = await client
        .from('chat_messages')
        .select('id')
        .eq('chat_key', String(chatId))
        .lt('ts', limite)
        .limit(120);

      if (error) throw error;
      const ids = (rows || []).map((r) => r.id);

      if (ids.length > 0) {
        const { error: delErr } = await client
          .from('chat_messages')
          .delete()
          .in('id', ids);
        if (delErr) throw delErr;
      }
      return ids.length;
    } catch (err) {
      console.warn('[LIMPEZA] mensagens:', err?.message || err);
      return 0;
    }
  }

  /**
   * Cascata ao apagar um alter: remove registro público, privado, swipes, fama e placar.
   */
  async function apagarAlterCascata(alterId) {
    const uid = eu();
    const client = sb();
    if (!uid || !client || !alterId) return;

    const { data: alter, error: fetchErr } = await client
      .from('alters')
      .select('id, owner_uid')
      .eq('id', alterId)
      .maybeSingle();

    if (fetchErr) throw fetchErr;
    if (!alter || (alter.owner_uid && alter.owner_uid !== uid)) {
      throw new Error('Você não é dono deste perfil.');
    }

    await Promise.allSettled([
      client.from('alters_privado').delete().eq('alter_id', alterId),
      client.from('swipes').delete().eq('de', alterId),
      client.from('swipes').delete().eq('para', alterId),
      client.from('fama').delete().eq('id', alterId),
      client.from('placar').delete().eq('id', alterId)
    ]);

    const { error: delAlterErr } = await client
      .from('alters')
      .delete()
      .eq('id', alterId)
      .eq('owner_uid', uid);

    if (delAlterErr) throw delAlterErr;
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
