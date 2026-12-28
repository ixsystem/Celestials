  document.getElementById('btnTeste').addEventListener('click', async () => {
    const saida = document.getElementById('testeSaida');
    const db = firebase.firestore(), uid = firebase.auth().currentUser.uid;
    const { state, data } = window.CEL;
    saida.textContent = 'Testando...\n';
    const linhas = ['Sistema: ' + state.loggedSystem, 'UID: ' + uid];
    const testar = async (nome, fn) => {
      try { await fn(); linhas.push('✓ ' + nome); }
      catch (e) { linhas.push('✗ ' + nome + ' (' + (e.code || e.message) + ')'); }
      saida.textContent = linhas.join('\n');
    };
    await testar('regras novas publicadas', () => db.doc('versao/regras').get());
    await testar('ler perfis', () => db.collection('alters').get());
    await testar('ler likes enviados', () => db.collection('swipes').where('fromUid', '==', uid).get());
    await testar('ler likes recebidos', () => db.collection('swipes').where('toUid', '==', uid).get());
    await testar('ler chats', () => db.collection('chats').where('uids', 'array-contains', uid).get());
    await testar('ler Pombal', () => db.collection('posts').get());
    await testar('ler quiz', () => db.collection('jogos').where('uids', 'array-contains', uid).get());
    await testar('ler partidas', () => db.collection('partidas').where('uids', 'array-contains', uid).get());
    const eu = data.alters.find((a) => a.id === state.frontingId);
    if (!eu) { linhas.push('Sem perfil na frente: não deu para testar gravação.'); saida.textContent = linhas.join('\n'); return; }
    linhas.push('Perfil: ' + eu.name + ' • dono confere: ' + (eu.ownerUid === uid ? 'sim' : 'NÃO') + ' • idade: ' + typeof eu.age);
    await testar('salvar meu perfil', () => db.doc('alters/' + eu.id).set({ testeEm: Date.now() }, { merge: true }));
    const outro = data.alters.find((a) => a.ownerUid !== uid && ehMenor(a) === ehMenor(eu) && !(data.swipes[eu.id] || {})[a.id]);
    if (!outro) linhas.push('Sem perfil novo para testar like.');
    else {
      const ref = db.doc('swipes/' + eu.id + '__' + outro.id);
      await testar('dar like/passar', () => ref.set({ de: eu.id, para: outro.id, acao: 'pass', fromUid: uid, toUid: outro.ownerUid }));
      await testar('apagar like', () => ref.delete());
    }
    saida.textContent = linhas.join('\n');
  });
  
