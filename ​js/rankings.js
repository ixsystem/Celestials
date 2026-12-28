  // estatísticas da semana e rankings
  (function () {
    const $ = (id) => document.getElementById(id);
    const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
    const semana = () => { const d = new Date(); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return d.toLocaleDateString('sv-SE'); };
    let todos = {}, parar = null;
    window.registrar = (fn) => {
      const id = window.CEL.state.frontingId;
      if (!id) return;
      const ref = firebase.firestore().doc('placar/' + id);
      firebase.firestore().runTransaction(async (t) => {
        const p = (await t.get(ref)).data() || {};
        const w = p.s?.semana === semana() ? p.s : { semana: semana() };
        Object.assign(w, { msgs: w.msgs || 0, posts: w.posts || 0, dados: w.dados || {}, para: w.para || {}, curtiu: w.curtiu || {}, comentou: w.comentou || {} });
        fn(w); p.s = w; t.set(ref, p);
      }).catch((e) => console.warn(e));
    };
    function calcular() {
      const { data, state } = window.CEL, eu = data.alters.find((a) => a.id === state.frontingId);
      const lista = data.alters.filter((a) => eu && ehMenor(a) === ehMenor(eu));
      const S = (id) => todos[id]?.s?.semana === semana() ? todos[id].s : null;
      const hoje = new Date().setHours(0, 0, 0, 0);
      return lista.map((a) => {
        let diario = 0, pop = 0;
        lista.forEach((b) => {
          const w = S(b.id);
          if (!w || b.id === a.id) return;
          const l = w.dados?.[a.id];
          if (l) { pop += l.s ? 3 : 2; if (l.t >= hoje) diario++; if (S(a.id)?.dados?.[b.id]) pop += 3; }
          pop += Math.min(w.para?.[a.id] || 0, 20) * 0.2 + (w.curtiu?.[a.id] || 0) + (w.comentou?.[a.id] || 0);
        });
        const w = S(a.id);
        return { a, diario, pop: Math.round(pop + (w?.posts || 0) * 0.5), msgs: w?.msgs || 0, posts: w?.posts || 0 };
      });
    }
    window.bonusSuper = (id) => {
      const top = calcular().filter((x) => x.pop > 0).sort((a, b) => b.pop - a.pop).slice(0, 3).map((x) => x.a.id);
      return [5, 3, 1][top.indexOf(id)] || 0;
    };
    const bloco = (titulo, chave, lista) => `<div class="post"><div class="field-label">${titulo}</div>${lista.filter((x) => x[chave] > 0).sort((a, b) => b[chave] - a[chave]).slice(0, 5).map((x, i) => `<div>${['🥇', '🥈', '🥉'][i] || i + 1 + 'º'} ${esc(x.a.name)} • ${x[chave]}</div>`).join('') || '<div class="field-hint">Ninguém ainda.</div>'}</div>`;
    setInterval(() => {
      if (!firebase.apps.length || !firebase.auth().currentUser) return;
      if (!parar) parar = firebase.firestore().collection('placar').onSnapshot((q) => { todos = {}; q.docs.forEach((d) => { todos[d.id] = d.data(); }); }, () => { parar = null; });
      if ($('sec-semana').classList.contains('hidden')) return;
      const l = calcular();
      $('sec-semana').innerHTML = bloco('LIKES DE HOJE', 'diario', l) + bloco('POPULARIDADE DA SEMANA (top 3: +5, +3, +1 super)', 'pop', l) + bloco('MENSAGENS DA SEMANA', 'msgs', l) + bloco('POSTS DA SEMANA', 'posts', l) + '<div class="field-label">DE SEMPRE</div>';
    }, 2000);
  })();
  
