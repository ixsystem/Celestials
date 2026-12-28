  (function () {
    const $ = (id) => document.getElementById(id);
    const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
    const eu = () => firebase.apps.length && firebase.auth().currentUser?.uid;
    const db = () => firebase.firestore();
    const alter = (id) => window.CEL.data.alters.find((a) => a.id === id);
    const frente = () => window.CEL.state.frontingId;
    const matches = () => {
      const { data } = window.CEL, id = frente(), sw = data.swipes;
      return data.alters.filter((a) => sw[id]?.[a.id] === 'like' && sw[a.id]?.[id] === 'like' && ehMenor(a) === ehMenor(alter(id)));
    };
    const BANCO = {
      leve: ['Sua opinião mais impopular sobre comida?', 'Qual seria a trilha sonora do filme da sua vida?', 'Seu talento mais inútil?', 'Num apocalipse zumbi, qual seria sua função?', 'A coisa mais aleatória em que gastou dinheiro ou tempo?', 'Vampiro, lobisomem, sereia ou zumbi?', 'Que animal mandaria melhor como seu assistente?', 'Seu lanche de madrugada?', 'Que palavra você acha engraçada?', 'Se tivesse um bordão, qual seria?', 'Qual poder inútil você escolheria?', 'Que jogo você sempre quer ganhar?', 'Doce ou salgado, sem meio-termo?', 'Que música você canta errado?', 'Qual seria o nome da sua taverna?', 'Seu pior hábito fofo?', 'Que filme você reveria sem reclamar?', 'Praia, montanha ou quarto escuro?', 'O que levaria para uma ilha deserta?', 'Qual emoji te define hoje?', 'Que classe de RPG você seria?'],
      profunda: ['Que coisa pequena melhora seu humor na hora?', 'O que é inegociável numa amizade ou relação?', 'Que experiência mudou seu jeito de ver o mundo?', 'Com quem você jantaria, vivo ou histórico, e o que perguntaria?', 'O que família significa pra você?', 'Quando você se sente em casa?', 'O que gostaria que entendessem sobre você?', 'Do que você tem orgulho?', 'Como prefere receber apoio?', 'Que medo você já superou?', 'Que lembrança você guarda com carinho?', 'O que te faz confiar em alguém?', 'O que você quer aprender?', 'Que conselho daria a si no passado?', 'O que é um dia bom pra você?', 'Que qualidade você mais admira?', 'O que te recarrega?', 'Que assunto você falaria por horas?', 'O que te deixa em paz?', 'Que sonho você ainda não contou?', 'Como você sabe que gosta de alguém?'],
      picante: ['Qual seu ponto fraco que te faz perder a postura?', 'O lugar mais inusitado onde já esteve com alguém?', 'O que te atrai nos primeiros cinco minutos?', 'O final perfeito para um primeiro encontro?', 'Prefere tomar a iniciativa ou que tomem o controle?', 'Que elogio te desmonta?', 'Beijo lento ou beijo urgente?', 'Que roupa em alguém te distrai?', 'Qual provocação funciona com você?', 'Onde o toque te arrepia?', 'Que música daria o clima?', 'Flerte direto ou joguinho?', 'O que na voz de alguém te pega?', 'Qual seu jeito de mostrar que quer atenção?', 'Encontro em casa ou fora?', 'O que te deixa sem graça na hora?', 'Qual foi a cantada que funcionou?', 'Mordida: sim ou não?', 'Ciúme de brincadeira te diverte?', 'O que você faria com uma noite livre a dois?', 'Que apelido te derrete?']
    };
    const NOMES = { leve: 'Leves', profunda: 'Profundas', picante: 'Flerte e picantes' };

    // abas internas do Pombal
    let secao = 'posts';
    const mostrar = (q) => {
      secao = q;
      ['posts', 'jogo', 'arcade', 'ranking'].forEach((s) => $('sec-' + s).classList.toggle('hidden', s !== q));
      $('sec-semana').classList.toggle('hidden', q !== 'ranking');
      document.querySelectorAll('[data-sec]').forEach((b) => b.classList.toggle('btn-primary', b.dataset.sec === q));
      marca = '';
    };
    document.querySelectorAll('[data-sec]').forEach((b) => b.addEventListener('click', () => { som('aba'); mostrar(b.dataset.sec); }));

    let jogos = null, fama = {}, parar = [], marca = '', escolhidos = [];
    const abertos = new Set();
    const respostas = {}, pedidas = {};
    const DIA = () => new Date().toISOString().slice(0, 10);

    function desenharRanking() {
      const menor = ehMenor(alter(frente()));
      const lista = Object.entries(fama).map(([id, f]) => {
        const v = Object.entries(f.de || {}).filter(([q]) => alter(q)).map(([, t]) => t);
        return { a: alter(id), likes: v.filter((t) => t === 'likes').length, supers: v.filter((t) => t === 'supers').length };
      }).filter((x) => x.a && ehMenor(x.a) === menor && x.likes + x.supers).sort((x, y) => (y.likes + y.supers) - (x.likes + x.supers)).slice(0, 10);
      $('sec-ranking').innerHTML = lista.map((x, i) => `<div class="post">${['🥇', '🥈', '🥉'][i] || i + 1 + 'º'} <b>${esc(x.a.name)}</b><span class="item-meta">${esc(x.a.system)} • ♥ ${x.likes} • ★ ${x.supers}</span></div>`).join('') || '<div class="empty-box">Ninguém no ranking ainda.</div>';
    }

    function desenharJogos() {
      const meu = frente(), m = matches();
      const lista = (jogos || []).filter((j) => j.alters.includes(meu) && j.ts > Date.now() - 48 * 3600000).sort((a, b) => b.ts - a.ts);
      const hoje = (jogos || []).some((j) => j.id === meu + '_' + DIA());
      let html = hoje ? '<div class="empty-box">Este alter já criou o jogo de hoje.</div>' : `<div class="pin-box">
        <div class="field-label">CHAMAR MATCHES (ATÉ 4)</div>
        <div class="chip-row">${m.map((a) => `<button type="button" class="chip ${escolhidos.includes(a.id) ? 'active' : ''}" data-quem="${esc(a.id)}">${esc(a.name)}</button>`).join('') || 'Nenhum match ainda.'}</div>
        <select id="jogoCat">${Object.keys(NOMES).filter((c) => c !== 'picante' || !ehMenor(alter(meu))).map((c) => `<option value="${c}">${NOMES[c]}</option>`).join('')}</select>
        <button type="button" class="btn btn-primary btn-sm" data-jogo="criar">SORTEAR 5 PERGUNTAS</button></div>`;
      lista.forEach((j) => {
        const pronto = j.responderam.length === j.alters.length, respondi = j.responderam.includes(meu);
        if (!pronto) abertos.add(j.id);
        else if (abertos.delete(j.id)) som('match');
        if (pronto) j.alters.forEach((id) => {
          const k = j.id + '/' + id;
          if (pedidas[k]) return;
          pedidas[k] = true;
          db().doc(`jogos/${j.id}/respostas/${id}`).get().then((d) => { respostas[k] = d.data()?.textos || []; marca = ''; }).catch(() => { delete pedidas[k]; });
        });
        html += `<div class="post" data-id="${esc(j.id)}"><div class="item-meta">${NOMES[j.categoria]} • ${j.alters.map((id) => esc(alter(id)?.name || '?') + (j.responderam.includes(id) ? ' ✓' : ' …')).join(' • ')}</div>` +
          j.perguntas.map((p, i) => `<p><b>${esc(p)}</b></p>` + (pronto
            ? j.alters.map((id) => `<div>↳ ${esc(alter(id)?.name || '?')}: ${esc(respostas[j.id + '/' + id]?.[i] ?? '...')}</div>`).join('')
            : respondi ? '' : `<input type="text" maxlength="200" data-r="${i}" />`)).join('') +
          (pronto ? '' : respondi ? '<div class="item-last">As respostas aparecem quando todos responderem.</div>' : '<button type="button" class="btn btn-primary btn-sm" data-jogo="responder">ENVIAR RESPOSTAS</button>') + '</div>';
      });
      const rascunho = {};
      $('sec-jogo').querySelectorAll('[data-r]').forEach((i) => { rascunho[i.closest('.post').dataset.id + i.dataset.r] = i.value; });
      $('sec-jogo').innerHTML = html;
      $('sec-jogo').querySelectorAll('[data-r]').forEach((i) => { i.value = rascunho[i.closest('.post').dataset.id + i.dataset.r] || ''; });
    }

    $('sec-jogo').addEventListener('click', async (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      const meu = frente();
      som(b.dataset.jogo === 'responder' ? 'curtir' : 'aba');
      if (b.dataset.quem) {
        const id = b.dataset.quem;
        escolhidos = escolhidos.includes(id) ? escolhidos.filter((x) => x !== id) : [...escolhidos, id].slice(0, 4);
        marca = '';
      } else if (b.dataset.jogo === 'criar') {
        const convidados = matches().filter((a) => escolhidos.includes(a.id));
        if (!convidados.length) { alert('Escolha pelo menos um match.'); return; }
        const categoria = $('jogoCat').value;
        const perguntas = [...BANCO[categoria]].sort(() => Math.random() - 0.5).slice(0, 5);
        try {
          await db().doc(`jogos/${meu}_${DIA()}`).set({ host: meu, alters: [meu, ...convidados.map((a) => a.id)], uids: [...new Set([eu(), ...convidados.map((a) => a.ownerUid)])], categoria, perguntas, responderam: [], ts: Date.now() });
          escolhidos = []; som('novo');
        } catch (err) { console.warn(err); alert('Não foi possível criar o jogo.'); }
      } else if (b.dataset.jogo === 'responder') {
        const card = b.closest('.post'), id = card.dataset.id;
        const textos = [...card.querySelectorAll('[data-r]')].map((i) => i.value.trim());
        if (textos.some((t) => !t)) { alert('Responda as 5.'); return; }
        try {
          await db().doc(`jogos/${id}/respostas/${meu}`).set({ ownerUid: eu(), textos });
          await db().doc('jogos/' + id).update({ responderam: firebase.firestore.FieldValue.arrayUnion(meu) });
        } catch (err) { console.warn(err); alert('Não foi possível enviar.'); }
      }
    });

    setInterval(() => {
      if (!eu() || $('tab-mural').classList.contains('hidden')) return;
      if (!parar[0]) parar[0] = db().collection('jogos').where('uids', 'array-contains', eu()).onSnapshot((q) => { jogos = q.docs.map((d) => ({ id: d.id, ...d.data() })); marca = ''; }, () => { parar[0] = null; });
      if (!parar[1]) parar[1] = db().collection('fama').onSnapshot((q) => { fama = {}; q.docs.forEach((d) => { fama[d.id] = d.data(); }); marca = ''; }, () => { parar[1] = null; });
      const nova = JSON.stringify([secao, frente(), jogos, fama, escolhidos, matches().map((a) => a.id)]);
      if (nova === marca) return;
      marca = nova;
      if (secao === 'jogo') desenharJogos();
      if (secao === 'ranking') desenharRanking();
    }, 1000);

    // fundo animado
    const FUNDOS = {
      nada: ['Nenhum', []],
      kaomoji: ['Kaomojis', ['(◕‿◕)', '(｡♥‿♥｡)', '(╥﹏╥)', '<(￣︶￣)>', '(ﾉ◕ヮ◕)ﾉ', 'ʕ•ᴥ•ʔ']],
      pixel: ['Estrelas e corações', ['★', '☆', '♥', '♡', '✦', '✧']],
      codigo: ['Códigos', ['01001', '{ }', '</>', 'sync();', '0x1F', 'if(alter)', '>_']],
      gato: ['Gatinhos', ['=^･ω･^=', '(=ↀωↀ=)', '^•ﻌ•^', '✦', '☆']]
    };
    const tela = document.createElement('canvas');
    tela.id = 'crt-bg-canvas';
    tela.style.cssText = 'position:fixed;inset:0;z-index:-1;pointer-events:none';
    document.body.prepend(tela);
    const ctx = tela.getContext('2d');
    let itens = [];
    const tipo = () => { try { return localStorage.getItem('celestials_fundo') || 'kaomoji'; } catch (_) { return 'kaomoji'; } };
    function montarFundo() {
      tela.width = innerWidth; tela.height = innerHeight;
      const s = (FUNDOS[tipo()] || FUNDOS.nada)[1];
      itens = s.length ? Array.from({ length: 12 }, () => ({ t: s[Math.random() * s.length | 0], x: Math.random() * tela.width, y: Math.random() * tela.height, v: 0.4 + Math.random(), tam: 11 + Math.random() * 9 })) : [];
    }
    function quadro() {
      ctx.clearRect(0, 0, tela.width, tela.height);
      ctx.fillStyle = document.documentElement.style.getPropertyValue('--green-main') || '#a3ad6f';
      ctx.globalAlpha = 0.11;
      itens.forEach((p) => { ctx.font = p.tam + 'px monospace'; ctx.fillText(p.t, p.x, p.y); p.x += p.v * 2; if (p.x > tela.width) p.x = -90; });
    }
    const parado = matchMedia('(prefers-reduced-motion: reduce)').matches;
    montarFundo(); quadro();
    if (!parado) setInterval(() => { if (!document.hidden && itens.length && $('chatModal').classList.contains('hidden') && $('alterFormModal').classList.contains('hidden')) quadro(); }, 100);
    addEventListener('resize', () => { montarFundo(); quadro(); });
    $('fundoSel').innerHTML = Object.entries(FUNDOS).map(([id, f]) => `<option value="${id}">${f[0]}</option>`).join('');
    $('fundoSel').value = tipo();
    $('fundoSel').addEventListener('change', (e) => { try { localStorage.setItem('celestials_fundo', e.target.value); } catch (_) {} montarFundo(); quadro(); });
  })();
  
