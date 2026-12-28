/**
 * CELESTIALS — Quiz em Grupo, Fundo Animado CRT e Roteamento do Pombal
 * Preserva UTF-8/emojis sem re-encode destrutivo, remove gatilhos órfãos do Quiz Rápido,
 * gerencia listeners Firestore com limpeza segura e não interfere na digitação ou nas 4 skins.
 */
(function () {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
  const eu = () => (window.firebase?.apps?.length ? firebase.auth().currentUser?.uid || null : null);
  const db = () => firebase.firestore();
  const alter = (id) => window.CEL?.data?.alters?.find((a) => a.id === id) || null;
  const frente = () => window.CEL?.state?.frontingId || null;
  const ehMenorSafe = (a) => (typeof window.ehMenor === 'function' ? window.ehMenor(a) : Number(a?.age) < 18);

  const matches = () => {
    const data = window.CEL?.data;
    const id = frente();
    const me = id ? alter(id) : null;
    const sw = data?.swipes || {};
    if (!Array.isArray(data?.alters) || !id || !me) return [];
    return data.alters.filter(
      (a) =>
        a &&
        a.id !== id &&
        a.status !== 'draft' &&
        (sw[id]?.[a.id] === 'like' || sw[id]?.[a.id] === 'super') &&
        (sw[a.id]?.[id] === 'like' || sw[a.id]?.[id] === 'super') &&
        ehMenorSafe(a) === ehMenorSafe(me)
    );
  };

  const BANCO = {
    leve: [
      'Sua opinião mais impopular sobre comida?',
      'Qual seria a trilha sonora do filme da sua vida?',
      'Seu talento mais inútil?',
      'Num apocalipse zumbi, qual seria sua função?',
      'A coisa mais aleatória em que gastou dinheiro ou tempo?',
      'Vampiro, lobisomem, sereia ou zumbi?',
      'Que animal mandaria melhor como seu assistente?',
      'Seu lanche de madrugada?',
      'Que palavra você acha engraçada?',
      'Se tivesse um bordão, qual seria?',
      'Qual poder inútil você escolheria?',
      'Que jogo você sempre quer ganhar?',
      'Doce ou salgado, sem meio-termo?',
      'Que música você canta errado?',
      'Qual seria o nome da sua taverna?',
      'Seu pior hábito fofo?',
      'Que filme você reveria sem reclamar?',
      'Praia, montanha ou quarto escuro?',
      'O que levaria para uma ilha deserta?',
      'Qual emoji te define hoje?',
      'Que classe de RPG você seria?',
      'Qual seria seu nome artístico?',
      'Em qual universo fictício você moraria por uma semana?',
      'Que objeto aleatório você salvaria de um incêndio?',
      'Qual personagem fictício seria seu amigo?',
      'Que comida você defenderia numa discussão?',
      'Que trabalho teria se dinheiro não existisse?',
      'Você tem alguma superstição?',
      'Se um fantasma te assombrasse, qual seria o motivo?',
      'Que nome daria a uma banda?',
      'Qual aplicativo você não consegue abandonar?',
      'Que animal combina com sua personalidade?',
      'Que habilidade aprenderia instantaneamente?',
      'Qual item de RPG seria perfeito para você?',
      'Como tentaria sobreviver a uma casa mal-assombrada?'
    ],
    profunda: [
      'Que coisa pequena melhora seu humor na hora?',
      'O que é inegociável numa amizade ou relação?',
      'Que experiência mudou seu jeito de ver o mundo?',
      'Com quem você jantaria, vivo ou histórico, e o que perguntaria?',
      'O que família significa pra você?',
      'Quando você se sente em casa?',
      'O que gostaria que entendessem sobre você?',
      'Do que você tem orgulho?',
      'Como prefere receber apoio?',
      'Que medo você já superou?',
      'Que lembrança você guarda com carinho?',
      'O que te faz confiar em alguém?',
      'O que você quer aprender?',
      'Que conselho daria a si no passado?',
      'O que é um dia bom pra você?',
      'Que qualidade você mais admira?',
      'O que te recarrega?',
      'Que assunto você falaria por horas?',
      'O que te deixa em paz?',
      'Que sonho você ainda não contou?',
      'Como você sabe que gosta de alguém?',
      'Em que momentos você se sente realmente compreendido?',
      'Se pudesse mudar uma coisa no mundo, o que seria?',
      'Pelo que gostaria de ser lembrado?',
      'O que liberdade significa para você?',
      'Qual valor você não abre mão?',
      'O que costuma esconder quando está triste?',
      'Que decisão difícil ensinou algo importante?',
      'Como é uma relação em que você se sente confortável?',
      'De que forma costuma demonstrar carinho?',
      'Você acredita que as pessoas mudam de verdade?',
      'O que significa crescer para você?',
      'Que parte de si está aprendendo a aceitar?',
      'Que experiência gostaria de viver ao menos uma vez?',
      'Como seria seu lugar ideal para se sentir seguro?'
    ],
    picante: [
      'Qual seu ponto fraco que te faz perder a postura?',
      'O lugar mais inusitado onde já esteve com alguém?',
      'O que te atrai nos primeiros cinco minutos?',
      'O final perfeito para um primeiro encontro?',
      'Prefere tomar a iniciativa ou que tomem o controle?',
      'Que elogio te desmonta?',
      'Beijo lento ou beijo urgente?',
      'Que roupa em alguém te distrai?',
      'Qual provocação funciona com você?',
      'Onde o toque te arrepia?',
      'Que música daria o clima?',
      'Flerte direto ou joguinho?',
      'O que na voz de alguém te pega?',
      'Qual seu jeito de mostrar que quer atenção?',
      'Encontro em casa ou fora?',
      'O que te deixa sem graça na hora?',
      'Qual foi a cantada que funcionou?',
      'Mordida: sim ou não?',
      'Ciúme de brincadeira te diverte?',
      'O que você faria com uma noite livre a dois?',
      'Que apelido te derrete?'
    ]
  };

  const NOMES = {
    leve: 'Leves',
    profunda: 'Profundas',
    picante: 'Flerte e picantes'
  };

  const FUNDO_KEY = 'celestials_crt_fundo';
  const SUPER_WEIGHT = 3;

  // Remoção limpa do Quiz Rápido órfão (não quebra fundo animado nem quiz principal)
  function removerQuizRapidoOrfao() {
    $('quizCardBox')?.remove();
    const secQuiz = $('sec-quiz');
    if (secQuiz) {
      secQuiz.querySelectorAll('#quizCardBox, [data-qopt], #quizRestartBtn').forEach((el) => {
        el.closest('.pin-box')?.remove();
      });
    }
  }

  // ===== FUNDO ANIMADO CRT (isolado e sem loops sobre inputs) =====
  let rafId = null;
  let resizeBound = false;

  function lerFundo() {
    try {
      return localStorage.getItem(FUNDO_KEY) || 'estrelas';
    } catch (_) {
      return 'estrelas';
    }
  }

  function pararFundo() {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  function iniciarFundo(modo) {
    pararFundo();
    const canvas = $('crt-bg-canvas');
    if (!canvas) return;
    if ((document.documentElement.dataset.skin || 'crt') !== 'crt') {
      const ctx = canvas.getContext('2d');
      ctx?.clearRect(0, 0, canvas.width, canvas.height);
      return;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();

    if (!resizeBound) {
      resizeBound = true;
      window.addEventListener('resize', resize, { passive: true });
    }

    if (modo === 'nenhum') {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      return;
    }

    const cols = Math.max(12, Math.floor(canvas.width / 18));
    const drops = Array.from({ length: cols }, () => Math.random() * 40);
    const stars = Array.from({ length: 55 }, () => ({
      x: Math.random(),
      y: Math.random(),
      p: Math.random() * 6.28
    }));

    const tick = (t) => {
      if ((document.documentElement.dataset.skin || 'crt') !== 'crt') {
        pararFundo();
        return;
      }
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const corMain = getComputedStyle(document.documentElement).getPropertyValue('--green-main').trim() || '#93ba94';

      if (modo === 'chuva') {
        ctx.fillStyle = corMain;
        ctx.globalAlpha = 0.22;
        ctx.font = '13px Space Mono, monospace';
        for (let i = 0; i < cols; i++) {
          const ch = String.fromCharCode(0x30a0 + ((i * 17 + Math.floor(t * 0.012)) % 68));
          ctx.fillText(ch, i * 18, drops[i] * 16);
          drops[i] += 0.35;
          if (drops[i] * 16 > canvas.height) drops[i] = 0;
        }
        ctx.globalAlpha = 1;
      } else if (modo === 'estrelas') {
        ctx.fillStyle = corMain;
        stars.forEach((s) => {
          ctx.globalAlpha = 0.2 + 0.55 * (0.5 + 0.5 * Math.sin(t * 0.002 + s.p));
          ctx.fillRect(s.x * canvas.width, s.y * canvas.height, 2, 2);
        });
        ctx.globalAlpha = 1;
      } else if (modo === 'grade') {
        ctx.strokeStyle = corMain;
        ctx.globalAlpha = 0.16;
        for (let x = 0; x < canvas.width; x += 32) {
          ctx.beginPath();
          ctx.moveTo(x, 0);
          ctx.lineTo(x, canvas.height);
          ctx.stroke();
        }
        for (let y = 0; y < canvas.height; y += 32) {
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(canvas.width, y);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
  }

  $('fundoSel')?.addEventListener('change', (e) => {
    const modo = e.target.value;
    try {
      localStorage.setItem(FUNDO_KEY, modo);
    } catch (_) {}
    iniciarFundo(modo);
  });

  // ===== SEÇÕES DO POMBAL & QUIZ EM GRUPO =====
  let secao = 'posts';
  let jogos = null;
  let fama = {};
  let parar = [];
  let marca = '';
  let escolhidos = [];
  let uidAtivo = null;
  const abertos = new Set();
  const respostas = {};
  const pedidas = {};

  const DIA = () => {
    const d = new Date();
    return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-');
  };

  function emojiAnonimo(id) {
    const externo = window.CEL_MURAL?.emojiDe?.(id);
    if (externo && externo !== '❔') return externo;
    const a = alter(id);
    if (Array.isArray(a?.peaceCoffin) && a.peaceCoffin[0]) return a.peaceCoffin[0];
    const pool = ['🌙', '⭐', '🔥', '🌊', '🔮', '🗝', '💎', '🪐'];
    let h = 0;
    for (const c of String(id || '')) h = (h * 31 + c.codePointAt(0)) >>> 0;
    return pool[h % pool.length];
  }

  function desenharRanking() {
    const secRanking = $('sec-ranking');
    if (!secRanking) return;
    const me = alter(frente());
    const menor = me ? ehMenorSafe(me) : false;

    const lista = Object.entries(fama)
      .map(([id, f]) => {
        const v = Object.entries(f?.de || {})
          .filter(([q]) => alter(q))
          .map(([, t]) => t);
        const likes = v.filter((t) => t === 'likes' || t === 'like').length;
        const supers = v.filter((t) => t === 'supers' || t === 'super').length;
        const pts = likes + supers * SUPER_WEIGHT;
        return { id, a: alter(id), likes, supers, pts };
      })
      .filter((x) => x.a && ehMenorSafe(x.a) === menor && x.pts > 0)
      .sort((x, y) => y.pts - x.pts || y.supers - x.supers || y.likes - x.likes)
      .slice(0, 10);

    secRanking.innerHTML =
      lista
        .map(
          (x, i) =>
            `<div class="ranking-card">${['🥇', '🥈', '🥉'][i] || i + 1 + 'º'} <span class="ranking-emoji">${esc(
              emojiAnonimo(x.id)
            )}</span><span class="ranking-score">${x.pts} PTS (♥ ${x.likes} • ★ ${x.supers})</span></div>`
        )
        .join('') || '<div class="empty-box">Ninguém no ranking ainda.</div>';
  }

  function desenharJogos() {
    const secJogo = $('sec-jogo');
    if (!secJogo) return;

    // Nunca re-renderiza se o usuário estiver digitando dentro de um input de resposta
    const ativoEl = document.activeElement;
    if (ativoEl && secJogo.contains(ativoEl) && ativoEl.matches('[data-r]')) {
      return;
    }

    const meu = frente();
    const me = meu ? alter(meu) : null;
    if (!meu || !me) {
      secJogo.innerHTML = '<div class="empty-box">Selecione um alter na frente.</div>';
      return;
    }

    const m = matches();
    const lista = (jogos || [])
      .filter((j) => Array.isArray(j.alters) && j.alters.includes(meu) && (j.ts || 0) > Date.now() - 48 * 3600000)
      .sort((a, b) => (b.ts || 0) - (a.ts || 0));

    const jaCriouHoje = (jogos || []).some((j) => j.id === meu + '_' + DIA());

    let html = jaCriouHoje
      ? '<div class="empty-box">Este alter já criou o jogo de hoje.</div>'
      : `<div class="pin-box">
          <div class="field-label">CHAMAR MATCHES (ATÉ 4)</div>
          <div class="chip-row">${
            m
              .map(
                (a) =>
                  `<button type="button" class="chip ${escolhidos.includes(a.id) ? 'active' : ''}" data-quem="${esc(a.id)}">${esc(
                    a.name
                  )}</button>`
              )
              .join('') || '<span class="field-hint">Nenhum match ainda.</span>'
          }</div>
          <select id="jogoCat">${Object.keys(NOMES)
            .filter((c) => c !== 'picante' || !ehMenorSafe(me))
            .map((c) => `<option value="${c}">${NOMES[c]}</option>`)
            .join('')}</select>
          <button type="button" class="btn btn-primary btn-sm" data-jogo="criar">SORTEAR 5 PERGUNTAS</button>
        </div>`;

    const rascunho = {};
    secJogo.querySelectorAll('[data-r]').forEach((i) => {
      const cardId = i.closest('.post')?.dataset.id || '';
      rascunho[cardId + '_' + i.dataset.r] = i.value;
    });

    lista.forEach((j) => {
      const respIds = Array.isArray(j.responderam) ? j.responderam : [];
      const pronto = respIds.length === j.alters.length;
      const respondi = respIds.includes(meu);

      if (!pronto) abertos.add(j.id);
      else if (abertos.delete(j.id)) window.som?.('match');

      if (pronto && eu()) {
        j.alters.forEach((id) => {
          const k = j.id + '/' + id;
          if (pedidas[k]) return;
          pedidas[k] = true;
          db()
            .doc(`jogos/${j.id}/respostas/${id}`)
            .get()
            .then((d) => {
              respostas[k] = Array.isArray(d.data()?.textos) ? d.data().textos : [];
              marca = '';
              if (secao === 'jogo') desenharJogos();
            })
            .catch(() => {
              delete pedidas[k];
            });
        });
      }

      html +=
        `<div class="post" data-id="${esc(j.id)}"><div class="item-meta">${esc(NOMES[j.categoria] || j.categoria)} • ${j.alters
          .map((id) => esc(alter(id)?.name || '?') + (respIds.includes(id) ? ' ✓' : ' …'))
          .join(' • ')}</div>` +
        (j.perguntas || [])
          .map(
            (p, i) =>
              `<p><b>${esc(p)}</b></p>` +
              (pronto
                ? j.alters
                    .map(
                      (id) =>
                        `<div>↳ ${esc(alter(id)?.name || '?')}: ${esc(respostas[j.id + '/' + id]?.[i] ?? '...')}</div>`
                    )
                    .join('')
                : respondi
                ? ''
                : `<input type="text" maxlength="200" data-r="${i}" placeholder="Sua resposta..." />`)
          )
          .join('') +
        (pronto
          ? ''
          : respondi
          ? '<div class="item-last">As respostas aparecem quando todos responderem.</div>'
          : '<button type="button" class="btn btn-primary btn-sm" data-jogo="responder">ENVIAR RESPOSTAS</button>') +
        '</div>';
    });

    secJogo.innerHTML = html;
    secJogo.querySelectorAll('[data-r]').forEach((i) => {
      const cardId = i.closest('.post')?.dataset.id || '';
      const saved = rascunho[cardId + '_' + i.dataset.r];
      if (typeof saved === 'string') i.value = saved;
    });
  }

  $('sec-jogo')?.addEventListener('click', async (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const meu = frente();
    const uid = eu();
    if (!meu || !uid) return;

    window.som?.(b.dataset.jogo === 'responder' ? 'curtir' : 'aba');

    if (b.dataset.quem) {
      const id = b.dataset.quem;
      escolhidos = escolhidos.includes(id) ? escolhidos.filter((x) => x !== id) : [...escolhidos, id].slice(0, 4);
      marca = '';
      desenharJogos();
    } else if (b.dataset.jogo === 'criar') {
      const convidados = matches().filter((a) => escolhidos.includes(a.id));
      if (!convidados.length) {
        alert('Escolha pelo menos um match.');
        return;
      }
      const categoria = $('jogoCat')?.value || 'leve';
      const pool = [...(BANCO[categoria] || BANCO.leve)];
      for (let i = pool.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [pool[i], pool[j]] = [pool[j], pool[i]];
      }
      const perguntas = pool.slice(0, 5);
      try {
        await db()
          .doc(`jogos/${meu}_${DIA()}`)
          .set({
            host: meu,
            alters: [meu, ...convidados.map((a) => a.id)],
            uids: [...new Set([uid, ...convidados.map((a) => a.ownerUid)].filter(Boolean))],
            categoria,
            perguntas,
            responderam: [],
            ts: Date.now()
          });
        escolhidos = [];
        marca = '';
        window.som?.('novo');
      } catch (err) {
        console.warn(err);
        alert('Não foi possível criar o jogo.');
      }
    } else if (b.dataset.jogo === 'responder') {
      const card = b.closest('.post');
      const id = card?.dataset.id;
      if (!id) return;
      const textos = [...card.querySelectorAll('[data-r]')].map((i) => i.value.trim());
      if (textos.some((t) => !t)) {
        alert('Responda as 5.');
        return;
      }
      try {
        await db().doc(`jogos/${id}/respostas/${meu}`).set({ ownerUid: uid, textos });
        await db()
          .doc('jogos/' + id)
          .update({ responderam: firebase.firestore.FieldValue.arrayUnion(meu) });
      } catch (err) {
        console.warn(err);
        alert('Não foi possível enviar.');
      }
    }
  });

  function renderizarSecaoAtiva() {
    removerQuizRapidoOrfao();
    const nova = JSON.stringify([secao, frente(), jogos, fama, escolhidos, matches().map((a) => a.id)]);
    if (nova === marca) return;
    marca = nova;
    if (secao === 'jogo') desenharJogos();
    if (secao === 'ranking') desenharRanking();
  }

  function pararListenersPombal() {
    parar.forEach((fn) => {
      try {
        fn();
      } catch (_) {}
    });
    parar = [];
    jogos = null;
    fama = {};
    marca = '';
  }

  function iniciarListenersPombal() {
    const uid = eu();
    if (!uid) {
      if (uidAtivo !== null) {
        uidAtivo = null;
        pararListenersPombal();
      }
      return;
    }
    if (uidAtivo !== uid) {
      uidAtivo = uid;
      pararListenersPombal();
    }
    if (parar.length) return;

    parar.push(
      db()
        .collection('jogos')
        .where('uids', 'array-contains', uid)
        .onSnapshot(
          (snap) => {
            jogos = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
            marca = '';
            if (secao === 'jogo') desenharJogos();
          },
          (err) => console.warn('jogos snapshot:', err)
        )
    );

    parar.push(
      db()
        .collection('fama')
        .onSnapshot(
          (snap) => {
            const next = {};
            snap.forEach((d) => {
              next[d.id] = d.data() || {};
            });
            fama = next;
            marca = '';
            if (secao === 'ranking') desenharRanking();
          },
          (err) => console.warn('fama snapshot:', err)
        )
    );
  }

  const mostrar = (q) => {
    secao = q;
    ['posts', 'blind', 'jogo', 'arcade', 'ranking'].forEach((s) => {
      $('sec-' + s)?.classList.toggle('hidden', s !== q);
    });
    $('sec-quiz')?.classList.toggle('hidden', q !== 'jogo');
    $('sec-semana')?.classList.toggle('hidden', q !== 'ranking');
    document.querySelectorAll('[data-sec]').forEach((b) => {
      b.classList.toggle('btn-primary', b.dataset.sec === q);
    });
    marca = '';
    renderizarSecaoAtiva();
  };

  document.querySelectorAll('[data-sec]').forEach((b) => {
    b.addEventListener('click', () => {
      window.som?.('aba');
      mostrar(b.dataset.sec);
    });
  });

  window.CEL_QUIZ = {
    iniciarFundo,
    pararFundo,
    lerFundo,
    renderQuiz: () => {
      removerQuizRapidoOrfao();
      iniciarListenersPombal();
      if (secao === 'jogo') desenharJogos();
    },
    pararListenersPombal
  };

  document.addEventListener('DOMContentLoaded', () => {
    removerQuizRapidoOrfao();
    const sel = $('fundoSel');
    if (sel) sel.value = lerFundo();
    iniciarFundo(lerFundo());
  });

  setInterval(() => {
    const skin = document.documentElement.dataset.skin || 'crt';
    if (skin === 'crt' && !rafId) {
      iniciarFundo(lerFundo());
    } else if (skin !== 'crt' && rafId) {
      pararFundo();
    }

    if (!eu()) {
      if (uidAtivo !== null) {
        uidAtivo = null;
        pararListenersPombal();
      }
      return;
    }

    if ($('tab-mural')?.classList.contains('hidden')) return;
    removerQuizRapidoOrfao();
    iniciarListenersPombal();
    renderizarSecaoAtiva();
  }, 1800);
})();
