  (function () {
    const $ = (id) => document.getElementById(id);
    let supers = [], placar = {}, quiz = false, chave = '', parar = [];
    const falta = (ate) => { const m = Math.max(0, Math.ceil((ate - Date.now()) / 60000)); return `${Math.floor(m / 60)}h ${m % 60}min`; };
    setInterval(() => {
      const uid = firebase.apps.length && firebase.auth().currentUser?.uid, id = window.CEL.state.frontingId;
      if (!uid || !id || $('tab-mural').classList.contains('hidden')) return;
      const db = firebase.firestore(), diaQuiz = new Date().toISOString().slice(0, 10), nova = id + diaQuiz;
      if (nova !== chave) {
        parar.forEach((p) => p()); chave = nova; supers = []; placar = {}; quiz = false;
        const erro = () => { chave = ''; };
        parar = [
          db.doc('limites/' + uid).onSnapshot((d) => { supers = d.data()?.porPerfil?.[id] || []; }, erro),
          db.doc('placar/' + id).onSnapshot((d) => { placar = d.data() || {}; }, erro),
          db.collection('jogos').where('uids', 'array-contains', uid).onSnapshot((q) => { quiz = q.docs.some((d) => d.id === id + '_' + diaQuiz); }, erro)
        ];
      }
      const ativos = supers.filter((t) => t > Date.now() - 48 * 3600000).sort();
      const amanha = new Date(); amanha.setHours(24, 0, 0, 0);
      const amanhaUtc = new Date(); amanhaUtc.setUTCHours(24, 0, 0, 0);
      const usos = placar.dia === new Date().toLocaleDateString('sv-SE') ? placar.usos || {} : {};
      const somem = [...document.querySelectorAll('#feed .post')].map((p) => +p.dataset.fim);
      $('contadores').innerHTML = `<div class="field-label">SEUS CONTADORES</div>
        <div>⌛ Posts: ${somem.length ? 'o próximo some em ' + falta(Math.min(...somem)) : 'duram até 12h'}</div>
        <div>★ Super like: restam ${Math.max(0, 5 + (window.bonusSuper?.(id) || 0) - ativos.length)}${window.bonusSuper?.(id) ? ' (bônus +' + window.bonusSuper(id) + ')' : ''}${ativos.length ? ' • volta 1 em ' + falta(ativos[0] + 48 * 3600000) : ''}</div>
        <div>? Quiz: resta ${quiz ? 0 : 1} • renova em ${falta(amanhaUtc.getTime())}</div>
        <div>▦ Partidas restantes: ${[['tetris', 'Tetris'], ['minado', 'Minado'], ['damas', 'Damas']].map(([j, n]) => `${n} ${Math.max(0, 3 - (usos[j] || 0))}`).join(' • ')}</div>
        <div class="field-hint">Partidas renovam em ${falta(amanha.getTime())}</div>`;
    }, 1000);
  })();
  
