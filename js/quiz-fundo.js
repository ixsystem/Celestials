  (function () {
    const $ = (id) => document.getElementById(id);
    const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
    const eu = () => window.firebase?.apps?.length && firebase.auth().currentUser?.uid;
    const db = () => firebase.firestore();
    const alter = (id) => window.CEL?.data?.alters?.find((a) => a.id === id);
    const frente = () => window.CEL?.state?.frontingId;
    const matches = () => {
      const data = window.CEL?.data, id = frente(), sw = data?.swipes || {};
      if (!data?.alters || !id || !alter(id) || typeof window.ehMenor !== 'function') return [];
      return data.alters.filter((a) => sw[id]?.[a.id] === 'like' && sw[a.id]?.[id] === 'like' && window.ehMenor(a) === window.ehMenor(alter(id)));
    };
    const BANCO = {
      leve: ['Sua opinião mais impopular sobre comida?', 'Qual seria a trilha sonora do filme da sua vida?', 'Seu talento mais inútil?', 'Num apocalipse zumbi, qual seria sua função?', 'A coisa mais aleatória em que gastou dinheiro ou tempo?', 'Vampiro, lobisomem, sereia ou zumbi?', 'Que animal mandaria melhor como seu assistente?', 'Seu lanche de madrugada?', 'Que palavra você acha engraçada?', 'Se tivesse um bordão, qual seria?', 'Qual poder inútil você escolheria?', 'Que jogo você sempre quer ganhar?', 'Doce ou salgado, sem meio-termo?', 'Que música você canta errado?', 'Qual seria o nome da sua taverna?', 'Seu pior hábito fofo?', 'Que filme você reveria sem reclamar?', 'Praia, montanha ou quarto escuro?', 'O que levaria para uma ilha deserta?', 'Qual emoji te define hoje?', 'Que classe de RPG você seria?', 'Qual seria seu nome artístico?', 'Em qual universo fictício você moraria por uma semana?', 'Que objeto aleatório você salvaria de um incêndio?', 'Qual personagem fictício seria seu amigo?', 'Que comida você defenderia numa discussão?', 'Que trabalho teria se dinheiro não existisse?', 'Você tem alguma superstição?', 'Se um fantasma te assombrasse, qual seria o motivo?', 'Que nome daria a uma banda?', 'Qual aplicativo você não consegue abandonar?', 'Que animal combina com sua personalidade?', 'Que habilidade aprenderia instantaneamente?', 'Qual item de RPG seria perfeito para você?', 'Como tentaria sobreviver a uma casa mal-assombrada?'],
      profunda: ['Que coisa pequena melhora seu humor na hora?', 'O que é inegociável numa amizade ou relação?', 'Que experiência mudou seu jeito de ver o mundo?', 'Com quem você jantaria, vivo ou histórico, e o que perguntaria?', 'O que família significa pra você?', 'Quando você se sente em casa?', 'O que gostaria que entendessem sobre você?', 'Do que você tem orgulho?', 'Como prefere receber apoio?', 'Que medo você já superou?', 'Que lembrança você guarda com carinho?', 'O que te faz confiar em alguém?', 'O que você quer aprender?', 'Que conselho daria a si no passado?', 'O que é um dia bom pra você?', 'Que qualidade você mais admira?', 'O que te recarrega?', 'Que assunto você falaria por horas?', 'O que te deixa em paz?', 'Que sonho você ainda não contou?', 'Como você sabe que gosta de alguém?', 'Em que momentos você se sente realmente compreendido?', 'Se pudesse mudar uma coisa no mundo, o que seria?', 'Pelo que gostaria de ser lembrado?', 'O que liberdade significa para você?', 'Qual valor você não abre mão?', 'O que costuma esconder quando está triste?', 'Que decisão difícil ensinou algo importante?', 'Como é uma relação em que você se sente confortável?', 'De que forma costuma demonstrar carinho?', 'Você acredita que as pessoas mudam de verdade?', 'O que significa crescer para você?', 'Que parte de si está aprendendo a aceitar?', 'Que experiência gostaria de viver ao menos uma vez?', 'Como seria seu lugar ideal para se sentir seguro?'],
      picante: ['Qual seu ponto fraco que te faz perder a postura?', 'O lugar mais inusitado onde já esteve com alguém?', 'O que te atrai nos primeiros cinco minutos?', 'O final perfeito para um primeiro encontro?', 'Prefere tomar a iniciativa ou que tomem o controle?', 'Que elogio te desmonta?', 'Beijo lento ou beijo urgente?', 'Que roupa em alguém te distrai?', 'Qual provocação funciona com você?', 'Onde o toque te arrepia?', 'Que música daria o clima?', 'Flerte direto ou joguinho?', 'O que na voz de alguém te pega?', 'Qual seu jeito de mostrar que quer atenção?', 'Encontro em casa ou fora?', 'O que te deixa sem graça na hora?', 'Qual foi a cantada que funcionou?', 'Mordida: sim ou não?', 'Ciúme de brincadeira te diverte?', 'O que você faria com uma noite livre a dois?', 'Que apelido te derrete?']
    };
    const NOMES = { leve: 'Leves', profunda: 'Profundas', picante: 'Flerte e picantes' };

    // abas internas do Pombal
    let secao = 'posts';
    const mostrar = (q) => {
      secao = q;
      ['posts', 'jogo', 'arcade', 'ranking'].forEach((s) => $('sec-' + s)?.classList.toggle('hidden', s !== q));
      $('sec-quiz')?.classList.toggle('hidden', q !== 'jogo');
      $('sec-semana')?.classList.toggle('hidden', q !== 'ranking');
      document.querySelectorAll('[data-sec]').forEach((b) => b.classList.toggle('btn-primary', b.dataset.sec === q));
      marca = '';
      if (typeof renderizarSecaoAtiva === 'function') renderizarSecaoAtiva();
    };
    document.querySelectorAll('[data-sec]').forEach((b) => b.addEventListener('click', () => { window.som?.('aba'); mostrar(b.dataset.sec); }));

    let jogos = null, fama = {}, parar = [], marca = '', escolhidos = [];
    const abertos = new Set();
    const respostas = {}, pedidas = {};
    const DIA = () => { const d = new Date(); return [d.getFullYear(), String(d.getMonth()+1).padStart(2,'0'), String(d.getDate()).padStart(2,'0')].join('-'); };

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
        else if (abertos.delete(j.id)) window.som?.('match');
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
      window.som?.(b.dataset.jogo === 'responder' ? 'curtir' : 'aba');
      if (b.dataset.quem) {
        const id = b.dataset.quem;
        escolhidos = escolhidos.includes(id) ? escolhidos.filter((x) => x !== id) : [...escolhidos, id].slice(0, 4);
        marca = '';
      } else if (b.dataset.jogo === 'criar') {
        const convidados = matches().filter((a) => escolhidos.includes(a.id));
        if (!convidados.length) { alert('Escolha pelo menos um match.'); return; }
        const categoria = $('jogoCat').value;
        const pool = [...(BANCO[categoria] || BANCO.leve)];
        for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
        const perguntas = pool.slice(0, 5);
        try {
          await db().doc(`jogos/${meu}_${DIA()}`).set({ host: meu, alters: [meu, ...convidados.map((a) => a.id)], uids: [...new Set([eu(), ...convidados.map((a) => a.ownerUid)])], categoria, perguntas, responderam: [], ts: Date.now() });
          escolhidos = []; window.som?.('novo');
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

    function renderizarSecaoAtiva() {
      const nova = JSON.stringify([secao, frente(), jogos, fama, escolhidos, matches().map((a) => a.id)]);
      if (nova === marca) return;
      marca = nova;
      if (secao === 'jogo') desenharJogos();
      if (secao === 'ranking') desenharRanking();
    }

    function pararListenersPombal() {
      parar.forEach((unsub) => { if (typeof unsub === 'function') unsub(); });
      parar = [];
      jogos = null;
      fama = {};
      marca = '';
    }

    function sincronizarListenersPombal() {
      const uid = eu();
      const muralVisivel = $('tab-mural') && !$('tab-mural').classList.contains('hidden');
      if (!uid || !muralVisivel) {
        if (parar.length) pararListenersPombal();
        return;
      }
      if (!parar[0]) {
        parar[0] = db().collection('jogos').where('uids', 'array-contains', uid).onSnapshot((q) => {
          jogos = q.docs.map((d) => ({ id: d.id, ...d.data() }));
          marca = '';
          renderizarSecaoAtiva();
        }, (err) => { console.warn('[CELESTIALS] Listener de jogos:', err); parar[0] = null; });
      }
      if (!parar[1]) {
        parar[1] = db().collection('fama').onSnapshot((q) => {
          fama = {};
          q.docs.forEach((d) => { fama[d.id] = d.data(); });
          marca = '';
          renderizarSecaoAtiva();
        }, (err) => { console.warn('[CELESTIALS] Listener de ranking:', err); parar[1] = null; });
      }
      renderizarSecaoAtiva();
    }

    const muralObserver = new MutationObserver(sincronizarListenersPombal);
    if ($('tab-mural')) muralObserver.observe($('tab-mural'), { attributes: true, attributeFilter: ['class'] });
    if (window.firebase?.auth) firebase.auth().onAuthStateChanged(sincronizarListenersPombal);
    sincronizarListenersPombal();

    // Quiz rápido de afinidade (fica separado do quiz coletivo).
    const PERGUNTAS_RAPIDAS = [
      { q: 'Em um dia tranquilo, você prefere:', opts: ['Chuva e silêncio', 'Sol e música alta', 'Madrugada no PC'] },
      { q: 'Qual estética mais combina com seu front agora?', opts: ['Terminal CRT', 'Frutiger Aero', 'Darksynth', 'Bitwave'] },
      { q: 'No chat, você responde:', opts: ['Na hora', 'Áudio longo', 'Quando a bateria social deixa'] },
      { q: 'Seu rolê ideal com um match seria:', opts: ['Jogar em dupla', 'Conversar sem hora pra acabar', 'Trocar playlists'] },
      { q: 'Escolha um símbolo:', opts: ['Lua', 'Estrela', 'Chave', 'Vela'] },
      { q: 'Qual cenário combina com sua madrugada?', opts: ['Cidade chuvosa', 'Quarto iluminado por LEDs', 'Praia vazia', 'Biblioteca silenciosa'] },
      { q: 'Você prefere conhecer alguém por:', opts: ['Conversas longas', 'Jogos', 'Música', 'Memes'] },
      { q: 'Escolha uma pequena aventura:', opts: ['Explorar uma cidade', 'Acampar', 'Visitar um museu', 'Fazer uma viagem sem roteiro'] },
      { q: 'Qual presente mais te animaria?', opts: ['Uma playlist', 'Um desenho', 'Um livro', 'Algo feito à mão'] },
      { q: 'Em um grupo, você costuma ser:', opts: ['Quem organiza', 'Quem observa', 'Quem faz piada', 'Quem acolhe'] },
      { q: 'Qual clima combina com você hoje?', opts: ['Calmo', 'Caótico', 'Nostálgico', 'Animado'] },
      { q: 'Escolha um lugar para conversar:', opts: ['Cafeteria', 'Parque', 'Servidor de voz', 'Pela madrugada'] },
      { q: 'O que mais chama sua atenção em alguém?', opts: ['Humor', 'Gentileza', 'Criatividade', 'Curiosidade'] },
      { q: 'Qual atividade faria em dupla?', opts: ['Co-op', 'Cozinhar', 'Desenhar', 'Montar uma playlist'] },
      { q: 'Escolha uma palavra para sua semana:', opts: ['Recomeço', 'Descanso', 'Descoberta', 'Sobrevivência'] }
    ];
    let quizRapidoIndex = 0;
    const quizRapidoRespostas = [];
    function renderQuizRapido() {
      const box = $('sec-quiz');
      if (!box) return;
      if (quizRapidoIndex >= PERGUNTAS_RAPIDAS.length) {
        box.innerHTML = `<div class="pin-box"><div class="field-label">QUIZ CONCLUÍDO</div><div class="field-hint">Você respondeu ${PERGUNTAS_RAPIDAS.length} perguntas.</div><button type="button" class="btn btn-primary btn-sm" id="quizRapidoReiniciar">RECOMEÇAR</button></div>`;
        $('quizRapidoReiniciar')?.addEventListener('click', () => { quizRapidoIndex = 0; quizRapidoRespostas.length = 0; renderQuizRapido(); });
        return;
      }
      const q = PERGUNTAS_RAPIDAS[quizRapidoIndex];
      box.innerHTML = `<div class="pin-box"><div class="field-label">QUIZ RÁPIDO (${quizRapidoIndex + 1}/${PERGUNTAS_RAPIDAS.length})</div><div style="font-weight:700;margin:4px 0 10px">${esc(q.q)}</div><div style="display:flex;flex-direction:column;gap:6px">${q.opts.map((o, i) => `<button type="button" class="btn btn-sm" data-quiz-opt="${i}">${esc(o)}</button>`).join('')}</div></div>`;
      box.querySelectorAll('[data-quiz-opt]').forEach((b) => b.addEventListener('click', () => {
        quizRapidoRespostas.push(Number(b.dataset.quizOpt)); quizRapidoIndex++; window.som?.('curtir'); renderQuizRapido();
      }));
    }
    renderQuizRapido();

    // Fundo: um único canvas, exclusivo da skin CRT.
    // As outras skins mantêm seus próprios fundos CSS/SVG e não são sobrescritas.
    const FUNDO_KEY = 'celestials_crt_fundo';
    const FUNDO_KEY_LEGADO = 'celestials_fundo';
    let fundoRAF = 0, fundoResize = null;
    const MODOS_CRT = {
      estrelas: 'Estrelas',
      chuva: 'Chuva de caracteres',
      grade: 'Grade',
      kaomoji: 'Kaomojis flutuantes',
      pixel: 'Pixels',
      codigo: 'Código',
      gato: 'Gatos ASCII',
      nenhum: 'Nenhum'
    };
    const KAOMOJIS = ['(｡•̀ᴗ-)✧', '(づ｡◕‿‿◕｡)づ', '(¬‿¬)', '(✿◠‿◠)', '(ﾉ◕ヮ◕)ﾉ*:･ﾟ✧'];
    const GATOS_ASCII = ['=^.^=', '(=^･ω･^=)', 'ᓚᘏᗢ', '(ฅ^•ﻌ•^ฅ)'];
    const LINHAS_CODIGO = [
      'const signal = await connect();',
      'if (match) { openChat(); }',
      'while (dreaming) { render(); }',
      '01000011 01000101 01001100',
      'function findYourPeople() { return hope; }',
      'system.status = "online";'
    ];
    function pararFundoCRT() {
      if (fundoRAF) cancelAnimationFrame(fundoRAF);
      fundoRAF = 0;
      if (fundoResize) { window.removeEventListener('resize', fundoResize); fundoResize = null; }
      const c = $('crt-bg-canvas');
      const x = c?.getContext('2d');
      if (c && x) x.clearRect(0, 0, c.width, c.height);
    }
    function lerFundoCRT() {
      try {
        const atual = localStorage.getItem(FUNDO_KEY);
        if (atual && Object.prototype.hasOwnProperty.call(MODOS_CRT, atual)) return atual;
        const legado = localStorage.getItem(FUNDO_KEY_LEGADO);
        const migrado = legado === 'nada' ? 'nenhum' : legado;
        if (migrado && Object.prototype.hasOwnProperty.call(MODOS_CRT, migrado)) {
          localStorage.setItem(FUNDO_KEY, migrado);
          return migrado;
        }
      } catch (_) {}
      return 'estrelas';
    }
    function iniciarFundoCRT(modo = lerFundoCRT()) {
      pararFundoCRT();
      const canvas = $('crt-bg-canvas');
      if (!canvas || document.documentElement.dataset.skin !== 'crt') return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      const resize = () => { canvas.width = window.innerWidth; canvas.height = window.innerHeight; };
      fundoResize = resize; resize(); window.addEventListener('resize', resize, { passive: true });
      if (modo === 'nenhum') return;
      const cols = Math.max(12, Math.floor(canvas.width / 18));
      const drops = Array.from({ length: cols }, () => Math.random() * 40);
      const stars = Array.from({ length: 55 }, () => ({ x: Math.random(), y: Math.random(), p: Math.random() * 6.28 }));
      const flutuantes = Array.from({ length: 26 }, () => ({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height,
        speed: 0.12 + Math.random() * 0.35,
        size: 12 + Math.random() * 10,
        text: (modo === 'gato' ? GATOS_ASCII : KAOMOJIS)[Math.floor(Math.random() * (modo === 'gato' ? GATOS_ASCII : KAOMOJIS).length)],
        phase: Math.random() * 6.28
      }));
      const tick = (t) => {
        if (document.documentElement.dataset.skin !== 'crt') { pararFundoCRT(); return; }
        if (document.hidden) { fundoRAF = requestAnimationFrame(tick); return; }
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        const cor = getComputedStyle(document.documentElement).getPropertyValue('--green-main').trim() || '#93ba94';
        ctx.fillStyle = cor; ctx.strokeStyle = cor;
        if (modo === 'chuva') {
          ctx.globalAlpha = 0.22; ctx.font = '13px Space Mono, monospace';
          for (let i = 0; i < cols; i++) {
            ctx.fillText(String.fromCharCode(0x30a0 + ((i * 17 + Math.floor(t * 0.012)) % 68)), i * 18, drops[i] * 16);
            drops[i] += 0.35; if (drops[i] * 16 > canvas.height) drops[i] = 0;
          }
        } else if (modo === 'estrelas') {
          stars.forEach((a) => { ctx.globalAlpha = 0.2 + 0.55 * (0.5 + 0.5 * Math.sin(t * 0.002 + a.p)); ctx.fillRect(a.x * canvas.width, a.y * canvas.height, 2, 2); });
        } else if (modo === 'grade') {
          ctx.globalAlpha = 0.16;
          for (let x = 0; x < canvas.width; x += 32) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, canvas.height); ctx.stroke(); }
          for (let y = 0; y < canvas.height; y += 32) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(canvas.width, y); ctx.stroke(); }
        } else if (modo === 'kaomoji' || modo === 'gato') {
          flutuantes.forEach((item) => {
            ctx.globalAlpha = 0.18 + 0.18 * (0.5 + 0.5 * Math.sin(t * 0.001 + item.phase));
            ctx.font = `${item.size}px Space Mono, monospace`;
            ctx.fillText(item.text, item.x, item.y);
            item.y -= item.speed;
            item.x += Math.sin(t * 0.0005 + item.phase) * 0.18;
            if (item.y < -30) {
              item.y = canvas.height + 24;
              item.x = Math.random() * canvas.width;
            }
          });
        } else if (modo === 'pixel') {
          ctx.globalAlpha = 0.2;
          for (let i = 0; i < 90; i++) {
            if (Math.random() < 0.16) {
              const x = Math.floor(Math.random() * (canvas.width / 8)) * 8;
              const y = Math.floor(Math.random() * (canvas.height / 8)) * 8;
              const size = Math.random() < 0.2 ? 8 : 4;
              ctx.fillRect(x, y, size, size);
            }
          }
        } else if (modo === 'codigo') {
          ctx.globalAlpha = 0.18;
          ctx.font = '11px Space Mono, monospace';
          const offset = Math.floor(t * 0.025) % 34;
          for (let i = 0; i < Math.ceil(canvas.height / 24) + 2; i++) {
            const linha = LINHAS_CODIGO[(i + offset) % LINHAS_CODIGO.length];
            ctx.fillText(linha, 12 + (i % 3) * 16, i * 24 + (t * 0.012 % 24));
          }
        }
        ctx.globalAlpha = 1; fundoRAF = requestAnimationFrame(tick);
      };
      fundoRAF = requestAnimationFrame(tick);
    }
    const fundoSel = $('fundoSel');
    if (fundoSel) {
      fundoSel.innerHTML = Object.entries(MODOS_CRT).map(([id, nome]) => `<option value="${id}">${nome}</option>`).join('');
      fundoSel.value = lerFundoCRT();
      if (!Object.prototype.hasOwnProperty.call(MODOS_CRT, fundoSel.value)) fundoSel.value = 'estrelas';
      fundoSel.addEventListener('change', (e) => {
        try { localStorage.setItem(FUNDO_KEY, e.target.value); } catch (_) {}
        iniciarFundoCRT(e.target.value);
      });
    }
    // Observa a troca de skin sem interferir no controlador de estéticas.
    const skinObserver = new MutationObserver(() => iniciarFundoCRT());
    skinObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-skin'] });
    if (document.documentElement.dataset.skin === 'crt') iniciarFundoCRT();

  })();
  
