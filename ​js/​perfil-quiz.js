
/**
 * CELESTIALS — Perfil Integrado
 * Criação conversacional + Rascunho + Seção Privada Pós-Match
 */
(function () {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');

  const ADEPTOS_OPCOES = ['Roleplay', 'Dark kinks', 'Weird kinks'];

  const INTERESSES_ARO = [
    'Amizade',
    'Família',
    'Relação platônica',
    'Quase-platônica (QPR)',
    'Alterous / Parceria',
    'Namoro',
    'Algo casual',
    'Sexual'
  ];

  const DRAFT_KEY = 'celestials_alter_draft';

  // ==========================================
  // RASCUNHO
  // ==========================================

  function salvarRascunhoLocal(dados) {
    try {
      localStorage.setItem(
        DRAFT_KEY,
        JSON.stringify({ ...dados, savedAt: Date.now() })
      );
    } catch (_) {}
  }

  function lerRascunhoLocal() {
    try {
      return JSON.parse(localStorage.getItem(DRAFT_KEY) || 'null');
    } catch (_) {
      return null;
    }
  }

  function limparRascunhoLocal() {
    try {
      localStorage.removeItem(DRAFT_KEY);
    } catch (_) {}
  }

  // ==========================================
  // SEÇÃO PRIVADA PÓS-MATCH
  // ==========================================

  async function renderSecaoPrivadaNoDossie(container, targetAlter) {
    if (!container || !targetAlter) return;

    const state = window.CEL?.state;
    const data = window.CEL?.data;
    const me = data?.alters?.find((a) => a.id === state?.frontingId);
    if (!state || !data || !me) return;
    if (window.ehMenor?.(me) || window.ehMenor?.(targetAlter)) return;

    const uid = window.firebase?.auth?.()?.currentUser?.uid;
    const isOwner = targetAlter.ownerUid === uid || targetAlter.system === state.loggedSystem;
    const isMatch = data.swipes?.[me.id]?.[targetAlter.id] === 'like' &&
      data.swipes?.[targetAlter.id]?.[me.id] === 'like';
    if (!isOwner && !isMatch) return;

    const priv = await window.Nuvem?.getPrivateData?.(targetAlter.id);
    if (!priv) return;

    container.querySelector('#privatePostMatchBlock')?.remove();
    const adeptos = Array.isArray(priv.adeptos) ? priv.adeptos.slice() : [];
    if (priv.adeptoOutro) adeptos.push(priv.adeptoOutro);

    const bloco = document.createElement('div');
    bloco.id = 'privatePostMatchBlock';
    bloco.className = 'info-block';
    bloco.style.borderColor = 'var(--green-bright)';
    const foto = (() => {
      try {
        const url = new URL(priv.privatePhoto || '');
        return ['http:', 'https:'].includes(url.protocol) ? url.href : '';
      } catch (_) { return ''; }
    })();

    bloco.innerHTML = `
      <div class="field-label">SEÇÃO PRIVADA PÓS-MATCH</div>
      ${priv.avisos ? `<div><b>Avisos:</b> ${esc(priv.avisos)}</div>` : ''}
      ${adeptos.length ? `<div><b>Adepto de:</b> ${esc(adeptos.join(', '))}</div>` : ''}
      ${priv.safewordOn
        ? `<div><b>Palavra de segurança:</b> ${esc(priv.safeword || 'Combinar no chat')}</div>`
        : '<div><b>Palavra de segurança:</b> Não definida</div>'}
      ${priv.limites ? `<div><b>Limites / pausa:</b> ${esc(priv.limites)}</div>` : ''}
      ${foto ? `<img referrerpolicy="no-referrer" loading="lazy" src="${esc(foto)}" alt="Foto privada" style="width:100%;max-height:280px;object-fit:contain;border:1px solid var(--green-sage);margin-top:4px;" />` : ''}
    `;
    container.appendChild(bloco);
  }

  function garantirCamposPrivadosNoForm() {
    const pane = $('fpane-privado');
    if (!pane || $('privSectionBox')) return;

    const box = document.createElement('div');
    box.id = 'privSectionBox';
    box.className = 'form-section-box';
    box.innerHTML = `
      <h4 class="form-section-title">DADOS PRIVADOS PÓS-MATCH (+18)</h4>
      <div class="field-group">
        <label class="field-label" for="fPrivAvisos">Avisos importantes</label>
        <textarea id="fPrivAvisos" rows="2" maxlength="1200"></textarea>
      </div>
      <div class="field-group">
        <span class="field-label">Adepto de</span>
        <div id="fPrivAdeptos" class="chip-row">${ADEPTOS_OPCOES.map((op) => `<button type="button" class="chip" data-adepto="${esc(op)}">${esc(op)}</button>`).join('')}</div>
        <input id="fPrivAdeptoOutro" type="text" maxlength="120" placeholder="Outro (opcional)" />
      </div>
      <div class="field-group">
        <label class="field-label" for="fPrivatePhoto">Foto privada (URL)</label>
        <input id="fPrivatePhoto" type="url" maxlength="1500" placeholder="https://..." />
      </div>
      <div class="field-group">
        <label class="field-label" for="fPrivSafewordOn">Deseja combinar uma palavra de segurança?</label>
        <select id="fPrivSafewordOn"><option value="nao">Não</option><option value="sim">Sim</option></select>
        <input id="fPrivSafeword" type="text" class="hidden" maxlength="120" placeholder="Palavra ou frase de segurança" />
      </div>
      <div class="field-group">
        <label class="field-label" for="fPrivLimites">Limites rápidos / tempo de pausa</label>
        <input id="fPrivLimites" type="text" maxlength="600" />
      </div>
      <p class="field-hint">Somente o dono ou um match mútuo entre adultos poderá ler estes dados.</p>
    `;
    pane.appendChild(box);
    ligarEventosPrivados(box);
  }

  function ligarEventosPrivados(root = $('privSectionBox')) {
    if (!root || root.dataset.eventsReady === 'true') return;
    root.dataset.eventsReady = 'true';
    root.querySelectorAll('[data-adepto]').forEach((btn) => {
      btn.addEventListener('click', () => btn.classList.toggle('active'));
    });
    $('fPrivSafewordOn')?.addEventListener('change', (e) => {
      $('fPrivSafeword')?.classList.toggle('hidden', e.target.value !== 'sim');
    });
  }

  function limparCamposPrivadosNoForm() {
    ['fPrivAvisos', 'fPrivAdeptoOutro', 'fPrivatePhoto', 'fPrivSafeword', 'fPrivLimites'].forEach((id) => {
      if ($(id)) $(id).value = '';
    });
    if ($('fPrivSafewordOn')) $('fPrivSafewordOn').value = 'nao';
    $('fPrivSafeword')?.classList.add('hidden');
    document.querySelectorAll('#fPrivAdeptos .chip').forEach((b) => b.classList.remove('active'));
  }

  function lerDadosPrivadosDoForm() {
    const adeptos = Array.from(document.querySelectorAll('#fPrivAdeptos .chip.active'))
      .map((b) => b.dataset.adepto).filter(Boolean);
    return {
      avisos: ($('fPrivAvisos')?.value || '').trim(),
      adeptos,
      adeptoOutro: ($('fPrivAdeptoOutro')?.value || '').trim(),
      privatePhoto: ($('fPrivatePhoto')?.value || '').trim(),
      safewordOn: $('fPrivSafewordOn')?.value === 'sim',
      safeword: ($('fPrivSafeword')?.value || '').trim(),
      limites: ($('fPrivLimites')?.value || '').trim()
    };
  }

  async function carregarDadosPrivadosNoForm(id) {
    limparCamposPrivadosNoForm();
    if (!id) return;
    try {
      const priv = await window.Nuvem?.getPrivateData?.(id);
      if (!priv) return;
      if ($('fPrivAvisos')) $('fPrivAvisos').value = priv.avisos || '';
      if ($('fPrivAdeptoOutro')) $('fPrivAdeptoOutro').value = priv.adeptoOutro || '';
      if ($('fPrivatePhoto')) $('fPrivatePhoto').value = priv.privatePhoto || '';
      if ($('fPrivSafewordOn')) $('fPrivSafewordOn').value = priv.safewordOn ? 'sim' : 'nao';
      if ($('fPrivSafeword')) {
        $('fPrivSafeword').value = priv.safeword || '';
        $('fPrivSafeword').classList.toggle('hidden', !priv.safewordOn);
      }
      if ($('fPrivLimites')) $('fPrivLimites').value = priv.limites || '';
      const ativos = new Set(priv.adeptos || []);
      document.querySelectorAll('#fPrivAdeptos [data-adepto]').forEach((b) => b.classList.toggle('active', ativos.has(b.dataset.adepto)));
    } catch (err) {
      console.warn('[CELESTIALS] Não foi possível carregar os dados pós-match:', err);
    }
  }

  // ==========================================
  // CRIAÇÃO DE PERFIL CONVERSACIONAL
  // ==========================================

  function iniciarConversacao() {
    const form = $('alterForm');
    const modal = $('alterFormModal');

    if (!form || !modal || !$('formSubtabs')) return;

    const menor = () =>
      $('fAge')?.value !== '' && +$('fAge')?.value < 18;

    const P = [
      ['fName', 'Oi! Qual é o seu nome?'],
      ['fAge', 'Quantos anos você tem?'],
      ['fNiver', 'Quando é seu aniversário?', 1],
      ['fGender', 'Qual o seu gênero?'],
      ['fPronouns', 'Quais pronomes você usa?', 1],
      ['fSexTipo', 'E a sua sexualidade?'],
      ['fAltura', 'Qual a sua altura?', 1],
      ['fEspTipo', 'Você é humano ou não humano?', 1],
      ['fLinguas', 'Que línguas você fala ou está aprendendo?', 1],
      ['fGostos', 'Do que você gosta?', 1],
      ['fXeno', 'Você tem xenogêneros?', 1],
      ['fBio', 'Fale um pouco sobre você.', 1],
      ['fAppearance', 'Como você é fisicamente?', 1],
      ['fSystemRole', 'Qual a sua função no sistema?', 1],
      ['fSymptomHolder', 'Você é symptom holder de algo?', 1],
      ['fHasFamily', 'Faz parte de alguma família?'],
      ['fFamilyNames', 'Qual família?'],
      ['fFavColor', 'Qual a sua cor favorita?'],
      ['fPet', 'Cachorro, gato, passarinho, plantas ou outros?'],
      ['fSong', 'Que música te define?', 1],
      ['fSongUrl', 'Quer linkar ela do Spotify?', 1],
      ['fComfort', 'O que te regula em crises?', 1],
      ['fPetPeeve', 'O que você não suporta em pessoas ou no mundo?', 1],
      ['fBoundaries', () => menor()
        ? 'Quais são os seus limites físicos e emocionais?'
        : 'Quais são os seus limites físicos, emocionais e sexuais?', 1],
      ['fCommPref', 'Como prefere conversar?'],
      ['fLoveLang', 'Qual a sua linguagem de afeto?'],
      ['fHasInsys', 'Você tem relações internas?'],
      ['fInsysDesc', 'Conta como são.', 1],
      ['fInterestChips', 'O que você está procurando?'],
      ['fMonoChips', 'Mono ou não mono?', 1, 1],
      ['fOpenChips', 'Que formatos você prefere?', 1, 1],
      ['fAboRoleChips', 'Alfa, beta, ômega ou outro?', 0, 1],
      ['fAboHeatChips', 'Você tem cio?', 0, 1],
      ['fAboHomo', 'Aceita relação entre mesmo role?', 1, 1],
      ['fPeaceCoffinChips', '🕊️⚰️', 1, 1],
      ['fPositionChips', 'Top, bottom ou flex?', 1, 1],
      ['fVanillaChips', 'Vanilla ou BDSM?', 1, 1],
      ['fBdsmRoleChips', 'Dom, sub, switch, nenhum ou outro?', 1, 1],
      ['fDinTexto', 'Quais dinâmicas de relacionamento você prefere?', 1, 1],
      ['fFetiches', 'Tem algum fetiche que queira contar?', 1, 1],
      ['fAfterSim', 'Precisa de aftercare?', 1, 1],
      ['fPrivatePublic', 'Quer mostrar a parte +18 para os outros?', 0, 1]
    ];

    const grupo = (id) =>
      $(id)?.closest('.field-group') || $(id)?.closest('.toggle-box');

    const escondido = (el) =>
      !el || el.classList.contains('hidden') ||
      el.classList.contains('quiz-oculto');

    const vale = (i) => {
      const campo = $(P[i][0]);
      const g = grupo(P[i][0]);

      return !!campo &&
        !(P[i][3] && menor()) &&
        !escondido(g);
    };

    let ativo = false;
    let n = 0;
    let timer = null;

    const barra = document.createElement('div');
    barra.id = 'quizBarra';
    barra.className = 'hidden';

    $('formSubtabs').before(barra);

    const nav = document.createElement('div');
    nav.className = 'modal-footer hidden';

    nav.innerHTML = `
      <button type="button" class="btn btn-sm" data-q="voltar">←</button>
      <button type="button" class="btn btn-sm" data-q="nao">NÃO SEI / PULAR</button>
      <button type="button" class="btn btn-primary" data-q="ok" style="flex:1">PRÓXIMA</button>
    `;

    form.after(nav);

    const rodape = $('submitAlterFormBtn')?.parentElement;

    function mostrar() {
      const [id, texto, pode] = P[n];
      const g = grupo(id);

      if (!g) return;

      form.querySelectorAll(
        '.field-group, .toggle-box, .form-section-box, .form-section-title'
      ).forEach((e) => e.classList.add('quiz-oculto'));

      const pane = g.closest('.form-pane');

      form.querySelectorAll('.form-pane').forEach((p) =>
        p.classList.toggle('hidden', p !== pane)
      );

      g.classList.remove('quiz-oculto');
      g.closest('.form-section-box')?.classList.remove('quiz-oculto');

      const frase = typeof texto === 'function' ? texto() : texto;

      clearInterval(timer);

      let k = 0;
      barra.textContent = '> ';

      const letras = [...frase];

      timer = setInterval(() => {
        barra.textContent += letras[k++] || '';

        if (k >= letras.length) clearInterval(timer);
      }, 22);

      nav.querySelector('[data-q="nao"]').classList.toggle('hidden', !pode);

      nav.querySelector('[data-q="ok"]').textContent =
        P.some((_, i) => i > n && vale(i))
          ? 'PRÓXIMA'
          : 'CRIAR PERFIL';
    }

    function ir(passo) {
      let i = n + passo;

      while (i >= 0 && i < P.length && !vale(i)) {
        i += passo;
      }

      if (i < 0) return;

      if (i >= P.length) {
        $('submitAlterFormBtn')?.click();
        return;
      }

      n = i;
      window.som?.('aba');
      mostrar();
    }

    nav.addEventListener('click', (e) => {
      const q = e.target.closest('[data-q]')?.dataset.q;

      if (!q) return;

      const id = P[n][0];

      if (q === 'voltar') return ir(-1);

      if (q === 'nao') {
        if ('value' in $(id) &&
          !['fPet', 'fXeno', 'fAfterSim'].includes(id)) {
          $(id).value = '';
        }

        return ir(1);
      }

      const obrigatorio = ['fName', 'fAge', 'fGender', 'fSexTipo'];

      if (obrigatorio.includes(id) && !$(id).value.trim()) return;

      if (id === 'fAge' && menor()) {
        form.querySelectorAll('#fInterestChips .chip').forEach((c) => {
          c.classList.toggle(
            'quiz-oculto',
            !['Amizade', 'Família'].includes(c.dataset.val)
          );
        });
      }

      if (id === 'fInterestChips' &&
        !$(id).querySelector('.chip.active')) return;

      ir(1);
    });

    form.addEventListener('submit', (e) => e.preventDefault());

    form.addEventListener('keydown', (e) => {
      if (ativo && e.key === 'Enter' && e.target.tagName === 'INPUT') {
        e.preventDefault();
        nav.querySelector('[data-q="ok"]').click();
      }
    });

    function ligar(sim) {
      ativo = sim;

      barra.classList.toggle('hidden', !sim);
      nav.classList.toggle('hidden', !sim);

      $('formSubtabs').classList.toggle('quiz-oculto', sim);
      rodape?.classList.toggle('quiz-oculto', sim);

      if (!sim) {
        clearInterval(timer);

        form.querySelectorAll('.quiz-oculto').forEach((e) => {
          e.classList.remove('quiz-oculto');
        });
      }
    }

    $('openCreateAlterBtn')?.addEventListener('click', () => {
      ligar(true);
      n = 0;
      mostrar();
    });

    new MutationObserver(() => {
      if (modal.classList.contains('hidden') && ativo) {
        ligar(false);
      }
    }).observe(modal, { attributes: true });
  }

  // ==========================================
  // API PÚBLICA
  // ==========================================

  window.CEL_PERFIL = {
    INTERESSES_ARO,
    ADEPTOS_OPCOES,
    salvarRascunhoLocal,
    lerRascunhoLocal,
    limparRascunhoLocal,
    renderSecaoPrivadaNoDossie,
    garantirCamposPrivadosNoForm,
    lerDadosPrivadosDoForm,
    limparCamposPrivadosNoForm,
    carregarDadosPrivadosNoForm
  };

  document.addEventListener('DOMContentLoaded', () => {
    garantirCamposPrivadosNoForm();
    ligarEventosPrivados();
    iniciarConversacao();
  });

})();
