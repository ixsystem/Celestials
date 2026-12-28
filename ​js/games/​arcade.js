  (function () {
    const $ = (id) => document.getElementById(id), raiz = $('sec-arcade');
    const eu = () => firebase.auth().currentUser?.uid;
    const col = () => firebase.firestore().collection('partidas');
    const D = () => window.CEL.data, frente = () => window.CEL.state.frontingId;
    const alter = (id) => D().alters.find((a) => a.id === id);
    const matches = () => D().alters.filter((a) => D().swipes[frente()]?.[a.id] === 'like' && D().swipes[a.id]?.[frente()] === 'like');
    const rnd = (n) => Math.random() * n | 0;
    let jogo = '', par = '', partida = null, parar = null, limpar = () => {};
    const idPartida = () => jogo + '_' + [frente(), par].sort().join('__');
    const meuIdx = () => partida ? partida.alters.indexOf(frente()) : -1;

    const AJUDA = {
      paciencia: 'Monte os 4 naipes de A a K nas pilhas de cima. Na mesa, empilhe em ordem decrescente alternando as cores; só K vai em coluna vazia. Toque na carta e depois no destino; dois toques mandam para cima. O monte vira uma carta por vez.',
      tetris: 'Complete linhas inteiras. ← → movem, ↻ gira, ⤓ derruba. Em dupla, cada linha feita manda uma linha de lixo ao outro; perde quem encher o tabuleiro primeiro.',
      minado: 'Abra todas as casas sem mina. O número diz quantas minas há em volta. O botão no topo alterna entre abrir e marcar com bandeira. Em dupla, o tabuleiro é o mesmo.',
      damas: '● começa. As peças andam na diagonal para a frente e capturam pulando, também para trás. Capturar é obrigatório. Na última fileira a peça vira dama. Toque na peça e depois na casa destacada.'
    };
    const hoje = () => new Date().toLocaleDateString('sv-SE');
    const semana = () => { const d = new Date(); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return d.toLocaleDateString('sv-SE'); };
    function placar(fn) {
      const ref = firebase.firestore().doc('placar/' + frente());
      return firebase.firestore().runTransaction(async (t) => {
        const p = (await t.get(ref)).data() || {};
        if (p.semana !== semana()) { p.semana = semana(); p.vitorias = {}; }
        if (p.dia !== hoje()) { p.dia = hoje(); p.usos = {}; }
        p.vistos = p.vistos || {}; p.venceu = p.venceu || {};
        const ok = fn(p);
        t.set(ref, p);
        return ok;
      });
    }
    // cada alter pode começar 3 partidas de cada jogo por dia
    const contar = (j, n) => placar((p) => {
      if (p.vistos[j] === n) return true;
      if ((p.usos[j] || 0) >= 3) return false;
      p.usos[j] = (p.usos[j] || 0) + 1; p.vistos[j] = n;
      return true;
    }).catch((err) => { console.warn(err); return false; });
    let mostrado = '';
    function resultado(venceu, n) {
      const chave = jogo + n, j = jogo;
      if (mostrado === chave) return;
      mostrado = chave;
      if (venceu) {
        som('match');
        placar((p) => { if (p.venceu[j] !== n) { p.venceu[j] = n; p.vitorias[j] = (p.vitorias[j] || 0) + 1; } }).catch((err) => console.warn(err));
        return;
      }
      som('derrota');
      const tela = document.createElement('div');
      tela.className = 'loading-overlay';
      tela.innerHTML = '<div class="loading-box"><div class="loading-symbol">☠</div><div class="section-title">SINAL PERDIDO</div><p>Respira. Seu terminal ainda está aceso.</p><button type="button" class="btn btn-primary">CONTINUAR</button></div>';
      tela.querySelector('button').onclick = () => tela.remove();
      document.body.appendChild(tela);
    }
    let nLocal = 0;
    const SEM = '<div class="empty-box">Este alter já usou as 3 partidas de hoje neste jogo.</div>';

    function sair() { limpar(); limpar = () => {}; if (parar) parar(); parar = null; partida = null; }
    function menu() {
      sair(); jogo = '';
      raiz.innerHTML = [['tetris', '▦ Tetris (1 ou 2)'], ['minado', '✹ Campo minado (1 ou 2)'], ['damas', '♥● Damas (2)']]
        .map(([id, n]) => `<button type="button" class="btn" data-j="${id}">${n}</button>`).join('');
    }
    raiz.addEventListener('click', (e) => {
      const b = e.target.closest('[data-j]');
      if (!b) return;
      som('aba');
      if (b.dataset.j === 'menu') return menu();
      jogo = b.dataset.j; par = '';
      sala();
    });
    const topo = () => `<button type="button" class="btn btn-sm" data-j="menu">← JOGOS</button><button type="button" class="btn btn-sm" data-ajuda>ⓘ COMO JOGAR</button><div class="empty-box hidden">${AJUDA[jogo]}</div>`;
    raiz.addEventListener('click', (e) => { if (e.target.closest('[data-ajuda]')) e.target.closest('[data-ajuda]').nextElementSibling.classList.toggle('hidden'); });

    // escolha de parceiro e partida compartilhada
    function sala() {
      sair();
      raiz.innerHTML = `${topo()}<select id="parSel">${jogo === 'damas' ? '<option value="">Escolha um match...</option>' : '<option value="">Jogar só</option>'}${matches().map((a) => `<option value="${a.id}" ${a.id === par ? 'selected' : ''}></option>`).join('')}</select>
        <button type="button" class="btn btn-primary btn-sm" id="novaPartida">NOVA PARTIDA</button><div id="mesa"></div>`;
      matches().forEach((a, i) => { $('parSel').options[i + 1].textContent = 'Com ' + a.name; });
      $('parSel').onchange = (e) => { par = e.target.value; sala(); };
      $('novaPartida').onclick = novaPartida;
      if (!par) return;
      parar = col().where('uids', 'array-contains', eu()).onSnapshot((q) => {
        const d = q.docs.find((x) => x.id === idPartida());
        const antes = partida?.n;
        partida = d ? d.data() : null;
        if (!partida) { $('mesa').innerHTML = '<div class="empty-box">Toque em NOVA PARTIDA.</div>'; return; }
        if (antes !== partida.n) iniciar(); else atualizar();
      }, (err) => console.warn(err));
    }
    let atualizar = () => {};
    const estadoNovo = () => jogo === 'damas'
      ? { t: Array.from({ length: 64 }, (_, i) => ((i >> 3) + i) % 2 === 0 ? '.' : i < 24 ? 'o' : i >= 40 ? 'x' : '.').join(''), vez: 'x', preso: -1 }
      : { minas: [], abertas: [], marcas: [], fim: '' };
    function novaPartida() {
      if (!par) { if (jogo !== 'damas') { nLocal = Date.now(); iniciar(); } return; }
      if (partida && !confirm('Começar de novo? A partida atual será apagada.')) return;
      col().doc(idPartida()).set({ alters: [frente(), par], uids: [...new Set([eu(), alter(par).ownerUid])], n: Date.now(), estado: estadoNovo() })
        .catch((err) => { console.warn(err); alert('Não foi possível criar a partida.'); });
    }
    let local = null;
    async function iniciar() {
      limpar(); limpar = () => {};
      const j = jogo, p = par, n = par ? partida.n : nLocal;
      const ok = await contar(j, n);
      if (j !== jogo || p !== par || !$('mesa')) return;
      limpar(); limpar = () => {};
      if (!ok) { atualizar = () => {}; $('mesa').innerHTML = SEM; return; }
      if (jogo === 'tetris') return tetris();
      local = par ? null : estadoNovo();
      atualizar = jogo === 'damas' ? damas : minado;
      atualizar();
    }
    const estado = () => par ? partida?.estado : local;
    function jogar(fn) {
      if (!par) { fn(local); atualizar(); return; }
      const ref = col().doc(idPartida());
      firebase.firestore().runTransaction(async (t) => {
        const e = (await t.get(ref)).data().estado;
        fn(e); t.update(ref, { estado: e });
      }).catch((err) => console.warn(err));
    }

    // campo minado cooperativo, 8x8 com 10 minas
    let bandeira = false;
    const viz = (i) => [-1, 0, 1].flatMap((a) => [-1, 0, 1].map((b) => [(i >> 3) + a, (i & 7) + b])).filter(([l, c]) => l >= 0 && l < 8 && c >= 0 && c < 8).map(([l, c]) => l * 8 + c);
    function minado() {
      const e = estado(), mesa = $('mesa');
      if (!e || !mesa) return;
      mesa.innerHTML = `<button type="button" class="btn btn-sm" id="bandeira">${bandeira ? '⚑ MARCANDO' : '⛏ ABRINDO'}</button> ${e.fim}<div class="tab8">${Array.from({ length: 64 }, (_, i) => {
        const aberta = e.abertas.includes(i), mina = e.minas.includes(i), n = viz(i).filter((v) => e.minas.includes(v)).length;
        return `<button type="button" data-c="${i}" class="${aberta ? 'aberta' : ''}">${e.fim && mina ? '✹' : aberta ? n || '' : e.marcas.includes(i) ? '⚑' : ''}</button>`;
      }).join('')}</div>`;
      if (e.fim) resultado(e.fim === 'VITÓRIA!', par ? partida.n : nLocal);
      $('bandeira').onclick = () => { bandeira = !bandeira; minado(); };
      mesa.querySelectorAll('[data-c]').forEach((b) => b.onclick = () => jogar((s) => {
        const i = +b.dataset.c;
        if (s.fim || s.abertas.includes(i)) return;
        if (bandeira) { s.marcas = s.marcas.includes(i) ? s.marcas.filter((x) => x !== i) : [...s.marcas, i]; return; }
        if (s.marcas.includes(i)) return;
        while (s.minas.length < 10) { const m = rnd(64); if (!viz(i).includes(m) && !s.minas.includes(m)) s.minas.push(m); }
        if (s.minas.includes(i)) { s.fim = 'BOOM!'; return; }
        const fila = [i];
        while (fila.length) {
          const c = fila.pop();
          if (s.abertas.includes(c)) continue;
          s.abertas.push(c);
          if (!viz(c).some((v) => s.minas.includes(v))) fila.push(...viz(c));
        }
        som('curtir');
        if (s.abertas.length === 54) s.fim = 'VITÓRIA!';
      }));
    }

    // damas: bolinhas (x) começam, corações (o)
    let sel = -1;
    function lances(t, i) {
      const p = t[i], lado = p.toLowerCase(), dama = p !== lado, frenteDir = lado === 'x' ? -1 : 1, saida = [];
      for (const [dl, dc] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        let l = (i >> 3) + dl, c = (i & 7) + dc, comida = -1;
        while (l >= 0 && l < 8 && c >= 0 && c < 8) {
          const j = l * 8 + c;
          if (t[j] === '.') {
            if (comida >= 0) saida.push({ para: j, comida });
            else if (dama || dl === frenteDir) saida.push({ para: j, comida: -1 });
            if (!dama) break;
          } else {
            if (comida >= 0 || t[j].toLowerCase() === lado) break;
            comida = j;
          }
          l += dl; c += dc;
        }
      }
      return saida;
    }
    function validos(s, i) {
      if (s.t[i].toLowerCase() !== s.vez || (s.preso >= 0 && s.preso !== i)) return [];
      const come = [...s.t].some((p, k) => p.toLowerCase() === s.vez && lances(s.t, k).some((m) => m.comida >= 0));
      return lances(s.t, i).filter((m) => !come || m.comida >= 0);
    }
    function damas() {
      const s = estado(), mesa = $('mesa');
      if (!s || !mesa) return;
      const meu = meuIdx() === 0 ? 'x' : 'o';
      const vivo = [...s.t].some((p, k) => p.toLowerCase() === s.vez && lances(s.t, k).length);
      const destinos = sel >= 0 ? validos(s, sel).map((m) => m.para) : [];
      mesa.innerHTML = `<div class="item-meta">Você: ${meu === 'x' ? '●' : '♥'} • ${!vivo ? (s.vez === meu ? 'VOCÊ PERDEU' : 'VOCÊ VENCEU!') : s.vez === meu ? 'SUA VEZ' : 'VEZ DO MATCH'}</div><div class="tab8">${[...s.t].map((p, i) => `<button type="button" data-c="${i}" class="${((i >> 3) + i) % 2 ? '' : 'aberta'} ${i === sel || destinos.includes(i) ? 'sel' : ''}">${p === '.' ? '' : p.toLowerCase() === 'x' ? '●' : '♥'}${p !== '.' && p !== p.toLowerCase() ? '<sup>♛</sup>' : ''}</button>`).join('')}</div>`;
      if (!vivo) resultado(s.vez !== meu, partida.n);
      mesa.querySelectorAll('[data-c]').forEach((b) => b.onclick = () => {
        const i = +b.dataset.c;
        if (s.vez !== meu) return;
        if (!destinos.includes(i)) { sel = validos(s, i).length ? i : -1; return damas(); }
        const de = sel; sel = -1; som('curtir');
        jogar((e) => {
          const m = validos(e, de).find((x) => x.para === i);
          if (!m) return;
          const t = [...e.t];
          t[i] = t[de]; t[de] = '.';
          if (m.comida >= 0) t[m.comida] = '.';
          e.t = t.join('');
          if (m.comida >= 0 && lances(e.t, i).some((x) => x.comida >= 0)) { e.preso = i; return; }
          if ((t[i] === 'x' && i < 8) || (t[i] === 'o' && i >= 56)) { t[i] = t[i].toUpperCase(); e.t = t.join(''); }
          e.preso = -1; e.vez = e.vez === 'x' ? 'o' : 'x';
        });
      });
    }

    // tetris: cada um no seu tabuleiro, linhas viram lixo no outro
    function tetris() {
      const mesa = $('mesa'), L = 10, A = 18;
      const PECAS = [['1111'], ['11', '11'], ['010', '111'], ['100', '111'], ['001', '111'], ['110', '011'], ['011', '110']];
      mesa.innerHTML = `<div id="tInfo" class="item-meta"></div><div style="display:flex;gap:8px;justify-content:center;align-items:flex-start"><canvas id="tMeu" width="160" height="288" style="border:1px solid var(--green-main)"></canvas><canvas id="tOutro" width="60" height="108" class="${par ? '' : 'hidden'}" style="border:1px solid var(--green-sage)"></canvas></div>
        <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin-top:8px">${[['e', '←'], ['g', '↻'], ['d', '→'], ['q', '⤓']].map(([k, t]) => `<button type="button" class="btn" data-t="${k}">${t}</button>`).join('')}</div>`;
      const grade = Array.from({ length: A }, () => Array(L).fill(0));
      const idJogo = par ? partida.n : nLocal;
      let p, x, y, linhas = 0, enviado = 0, recebido = 0, fim = false, ganhou = false;
      const bate = (f, px, py) => f.some((r, i) => r.some((v, j) => v && (px + j < 0 || px + j >= L || py + i >= A || grade[py + i][px + j])));
      const desenhar = (id, g, lado) => {
        const c = $(id)?.getContext('2d');
        if (!c) return;
        c.clearRect(0, 0, L * lado, A * lado);
        c.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--green-main').trim();
        g.forEach((r, i) => r.forEach((v, j) => { if (v) c.fillRect(j * lado, i * lado, lado - 1, lado - 1); }));
      };
      const tela = () => {
        const g = grade.map((r) => [...r]);
        if (!fim) p.forEach((r, i) => r.forEach((v, j) => { if (v) g[y + i][x + j] = 1; }));
        desenhar('tMeu', g, 16);
        $('tInfo').textContent = `Linhas: ${linhas}` + (ganhou ? ' • VOCÊ VENCEU!' : fim ? ' • FIM DE JOGO' : '');
      };
      const enviar = () => {
        if (!par) return;
        col().doc(idPartida()).update({ ['estado.p' + meuIdx()]: { n: partida.n, g: grade.map((r) => r.map((v) => v ? 1 : 0).join('')), lixo: enviado, fim } }).catch(() => {});
      };
      const nova = () => {
        p = PECAS[rnd(7)].map((r) => [...r].map(Number)); x = 3; y = 0;
        if (bate(p, x, y)) { fim = true; resultado(false, idJogo); }
      };
      const fixar = () => {
        p.forEach((r, i) => r.forEach((v, j) => { if (v) grade[y + i][x + j] = 1; }));
        let n = 0;
        for (let i = A - 1; i >= 0; i--) if (grade[i].every(Boolean)) { grade.splice(i, 1); grade.unshift(Array(L).fill(0)); n++; i++; }
        if (n) { linhas += n; enviado += n; som('curtir'); }
        nova(); enviar();
      };
      const mover = (k) => {
        if (fim) return;
        if (k === 'e' && !bate(p, x - 1, y)) x--;
        if (k === 'd' && !bate(p, x + 1, y)) x++;
        if (k === 'g') { const g = p[0].map((_, j) => p.map((r) => r[j]).reverse()); if (!bate(g, x, y)) p = g; }
        if (k === 'q') { while (!bate(p, x, y + 1)) y++; fixar(); }
        if (k === 'b') { if (!bate(p, x, y + 1)) y++; else fixar(); }
        tela();
      };
      atualizar = () => {
        const o = partida?.estado?.['p' + (1 - meuIdx())];
        if (!o || o.n !== partida.n) return;
        desenhar('tOutro', o.g.map((r) => [...r].map(Number)), 6);
        for (; recebido < o.lixo && !fim; recebido++) {
          const buraco = rnd(L);
          grade.shift(); grade.push(Array.from({ length: L }, (_, j) => j === buraco ? 0 : 1));
          while (y > 0 && bate(p, x, y)) y--;
        }
        if (o.fim && !fim) { fim = ganhou = true; resultado(true, idJogo); }
        tela();
      };
      mesa.querySelectorAll('[data-t]').forEach((b) => b.onclick = () => mover(b.dataset.t));
      nova(); tela(); atualizar();
      const timer = setInterval(() => { if (!document.hidden && !raiz.classList.contains('hidden') && !$('tab-mural').classList.contains('hidden')) mover('b'); }, 600);
      limpar = () => clearInterval(timer);
    }

    const NOMES = { paciencia: 'Paciência', tetris: 'Tetris', minado: 'Minado', damas: 'Damas' };
    const placares = {}, ouvindo = {};
    setInterval(() => {
      if (!eu() || $('tab-matches').classList.contains('hidden')) return;
      $('matchesList').querySelectorAll('.open-chat-btn').forEach((b) => {
        const id = b.dataset.id;
        if (!ouvindo[id]) ouvindo[id] = firebase.firestore().doc('placar/' + id).onSnapshot((d) => { placares[id] = d.data(); }, () => { delete ouvindo[id]; });
        const p = placares[id], info = b.closest('.item-card').querySelector('.item-info');
        const texto = p?.semana === semana() ? Object.entries(p.vitorias || {}).map(([j, v]) => `${NOMES[j]} ${v}`).join(' • ') : '';
        let linha = info.querySelector('.placar');
        if (!texto) { linha?.remove(); return; }
        if (!linha) { linha = document.createElement('div'); linha.className = 'item-meta placar'; info.appendChild(linha); }
        linha.textContent = '🏆 Semana: ' + texto;
      });
    }, 1000);
    menu();
    document.querySelectorAll('[data-sec]').forEach((b) => b.addEventListener('click', () => { if (b.dataset.sec === 'arcade') menu(); }));
    $('frontingSelect').addEventListener('change', menu);
  })();
  
