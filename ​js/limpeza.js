  // Apagar perfil = apagar tudo o que é dele
  (function () {
    const salvar = window.Nuvem.salvar.bind(window.Nuvem);
    const vistos = new Set();
    const meus = (d) => d.alters.filter((a) => a.system === window.CEL.state.loggedSystem).map((a) => a.id);
    setInterval(() => { if (window.CEL.state.loggedSystem) meus(window.CEL.data).forEach((id) => vistos.add(id)); }, 1000);

    const tentar = (p) => p.catch((e) => console.warn('Limpeza:', e));
    async function limpar(id) {
      const db = firebase.firestore(), F = firebase.firestore.FieldValue;
      const uid = firebase.auth().currentUser.uid;
      const buscar = async (q) => { try { return (await q.get()).docs; } catch (e) { console.warn(e); return []; } };
      const minhas = (col) => buscar(db.collection(col).where('uids', 'array-contains', uid));
      const apagar = (ref) => tentar(ref.delete());

      for (const campo of ['fromUid', 'toUid']) {
        for (const d of await buscar(db.collection('swipes').where(campo, '==', uid))) {
          if (d.data().de === id || d.data().para === id) await apagar(d.ref);
        }
      }
      for (const d of await minhas('chats')) {
        if (!d.id.split('__').includes(id)) continue;
        for (const sub of ['messages', 'status', 'audios']) {
          for (const x of await buscar(d.ref.collection(sub))) await apagar(x.ref);
        }
        await apagar(d.ref);
      }
      for (const d of await buscar(db.collection('posts'))) {
        const p = d.data();
        if (p.alter === id) { await apagar(d.ref); continue; }
        if (p.comments?.[id]) await tentar(d.ref.update({ autor: id, ['comments.' + id]: F.delete() }));
        if (p.likes?.includes(id)) await tentar(d.ref.update({ likes: F.arrayRemove(id) }));
      }
      for (const d of await minhas('jogos')) {
        if (!d.data().alters.includes(id)) continue;
        for (const r of d.data().responderam) await apagar(d.ref.collection('respostas').doc(r));
        await apagar(d.ref);
      }
      for (const d of await minhas('partidas')) {
        if (d.data().alters.includes(id)) await apagar(d.ref);
      }
      for (const d of await buscar(db.collection('fama'))) {
        if (d.id !== id && d.data().de?.[id]) await tentar(d.ref.update({ autor: id, ['de.' + id]: F.delete() }));
      }
      await apagar(db.doc('fama/' + id));
      await apagar(db.doc('placar/' + id));
    }

    window.Nuvem.salvar = async (dados) => {
      const copia = JSON.parse(JSON.stringify(dados));
      const atuais = meus(copia);
      const removidos = [...vistos].filter((id) => !atuais.includes(id));
      removidos.forEach((id) => vistos.delete(id));
      for (const id of removidos) await limpar(id);
      return salvar(copia);
    };

    document.getElementById('btnApagarTudo').addEventListener('click', async (ev) => {
      const sistema = window.CEL.state.loggedSystem;
      if (prompt('Isso apaga TODOS os perfis de ' + sistema + ', com likes, matches, chats e posts. Não dá pra desfazer. Digite APAGAR para confirmar:') !== 'APAGAR') return;
      const botao = ev.target, texto = botao.textContent;
      botao.disabled = true; botao.textContent = 'APAGANDO... NÃO FECHE';
      try {
        const db = firebase.firestore(), uid = firebase.auth().currentUser.uid;
        const ids = new Set(meus(window.CEL.data));
        (await db.collection('swipes').where('fromUid', '==', uid).get()).docs.forEach((d) => ids.add(d.data().de));
        (await db.collection('posts').get()).docs.forEach((d) => { if (d.data().ownerUid === uid) ids.add(d.data().alter); });
        for (const id of ids) await limpar(id);
        const copia = JSON.parse(JSON.stringify(window.CEL.data));
        copia.alters = copia.alters.filter((a) => a.system !== sistema);
        copia.swipes = {}; copia.chats = {};
        vistos.clear();
        await salvar(copia);
        await window.Nuvem.pendente();
        localStorage.removeItem('celestials_crt_v2');
        alert('Dados apagados.');
        location.reload();
      } catch (e) {
        console.warn(e); alert('Não terminou: ' + (e.code || 'erro') + '. Tente de novo.');
        botao.disabled = false; botao.textContent = texto;
      }
    });
  })();
  
