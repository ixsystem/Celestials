/**
 * CELESTIALS — Quiz / Entrevista Conversacional de Perfil
 * Inclui todas as perguntas do perfil (sobre, favs, relações, ABO, +18 e privado pós-match)
 * em sequência dinâmica, validando apenas os campos obrigatórios na etapa atual.
 */
(function () {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const ADEPTOS_VALIDOS = ['Roleplay', 'Dark kinks', 'Weird kinks'];
  const INTERESSES_MINORES = ['Amizade', 'Família'];
  const INTERESSES_COMPLETOS = [
    'Amizade',
    'Família',
    'Relação platônica',
    'QPR',
    'Alterous',
    'Namoro',
    'Algo casual',
    'Sexual'
  ];

  function iniciarConversacao() {
    const form = $('alterForm');
    const modal = $('alterFormModal');

    if (!form || !modal || !$('formSubtabs')) return;

    const menor = () => $('fAge')?.value !== '' && +$('fAge')?.value < 18;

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
      ['fGostoOutro', 'Tem mais algum gosto que não estava na lista?', 1],
      ['fXeno', 'Você tem xenogêneros?', 1],
      ['fBio', 'Fale um pouco sobre você.', 1],
      ['fAppearance', 'Como você é fisicamente?', 1],
      ['fPhotoUrl1', 'Quer colocar o link da primeira foto?', 1],
      ['fPhotoUrl2', 'E o link da segunda foto?', 1],
      ['fGalleryInput', 'Ou enviar fotos direto da galeria?', 1],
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
      ['fBoundaries', () => (menor()
        ? 'Quais são os seus limites físicos e emocionais?'
        : 'Quais são os seus limites físicos, emocionais e sexuais?'), 1],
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
      ['fPrivatePublic', 'Quer mostrar a parte +18 para os outros?', 0, 1],
      ['fPrivAvisos', 'Tem algum aviso importante para depois do match?', 1, 1],
      ['fPrivAdeptos', 'De quais dinâmicas privadas você é adepto?', 1, 1],
      ['fPrivatePhoto', 'Quer adicionar uma foto privada (URL)?', 1, 1],
      ['fPrivSafewordOn', 'Deseja combinar uma palavra de segurança?', 1, 1],
      ['fPrivLimites', 'Quais os seus limites rápidos ou tempo de pausa?', 1, 1]
    ];

    const grupo = (id) => $(id)?.closest('.field-group') || $(id)?.closest('.toggle-box');
    const escondido = (el) => !el || el.classList.contains('hidden');
    const vale = (i) => {
      const campo = $(P[i][0]);
      const g = grupo(P[i][0]);
      return !!campo && !(P[i][3] && menor()) && !escondido(g);
    };

    let ativo = false;
    let n = 0;
    let timer = null;
    let debounceAviso = null;
    let submissaoEmAndamento = false;

    const barra = $('quizBarra') || document.createElement('div');
    barra.id = 'quizBarra';
    barra.className = 'hidden';
    if (!barra.parentElement) $('formSubtabs').before(barra);

    const avisoQuiz = $('quizAviso') || document.createElement('div');
    avisoQuiz.id = 'quizAviso';
    avisoQuiz.className = 'form-error hidden';
    if (!avisoQuiz.parentElement) barra.after(avisoQuiz);

    const setAviso = (msg) => {
      clearTimeout(debounceAviso);
      if (!msg) {
        avisoQuiz.textContent = '';
        avisoQuiz.classList.add('hidden');
        return;
      }
      debounceAviso = setTimeout(() => {
        avisoQuiz.textContent = msg;
        avisoQuiz.classList.remove('hidden');
      }, 60);
    };

    const nav = document.createElement('div');
    nav.className = 'modal-footer hidden';
    nav.innerHTML = `
      <button type="button" class="btn btn-sm" data-q="voltar">←</button>
      <button type="button" class="btn btn-sm" data-q="nao">NÃO SEI / PULAR</button>
      <button type="button" class="btn btn-primary" data-q="ok" style="flex:1">PRÓXIMA</button>
    `;
    form.after(nav);

    const rodape = $('submitAlterFormBtn')?.parentElement;

    function garantirChipsPrivados() {
      const box = $('fPrivAdeptos');
      if (!box) return;
      const existentes = Array.from(box.querySelectorAll('.chip'));
      if (!existentes.length) {
        box.innerHTML = ADEPTOS_VALIDOS.map(
          (op) => `<button type="button" class="chip" data-adepto="${op}" aria-pressed="false">${op}</button>`
        ).join('');
      }
      box.querySelectorAll('.chip').forEach((chip) => {
        const valor = (chip.dataset.adepto || chip.dataset.val || chip.textContent || '').trim();
        if (valor && !chip.dataset.adepto) chip.dataset.adepto = valor;
        if (!chip.hasAttribute('aria-pressed')) {
          chip.setAttribute('aria-pressed', chip.classList.contains('active') ? 'true' : 'false');
        }
      });

      const safewordSel = $('fPrivSafewordOn');
      const safewordInput = $('fPrivSafeword');
      if (safewordSel && safewordInput) {
        safewordInput.classList.toggle('hidden', safewordSel.value !== 'sim');
      }
    }

    function sincronizarRestricaoIdade() {
      const isMenor = menor();
      const chips = form.querySelectorAll('#fInterestChips .chip');
      chips.forEach((c) => {
        const val = (c.dataset.val || c.textContent || '').trim();
        const permitido = !isMenor || INTERESSES_MINORES.includes(val);
        c.classList.toggle('quiz-oculto', !permitido);
        c.disabled = !permitido;
        if (!permitido && c.classList.contains('active')) {
          c.classList.remove('active');
          c.setAttribute('aria-pressed', 'false');
        }
      });

      const privBox = $('privSectionBox');
      if (privBox) {
        privBox.classList.toggle('hidden', isMenor);
      }
    }

    function lerDadosPrivadosForm() {
      garantirChipsPrivados();
      const adeptos = Array.from(form.querySelectorAll('#fPrivAdeptos .chip.active'))
        .map((c) => (c.dataset.adepto || c.dataset.val || c.textContent || '').trim())
        .filter((v) => ADEPTOS_VALIDOS.includes(v));
      const adeptoOutro = ($('fPrivAdeptoOutro')?.value || '').trim();
      const safewordOn = $('fPrivSafewordOn')?.value === 'sim';
      const safeword = safewordOn ? ($('fPrivSafeword')?.value || '').trim() : '';
      const avisos = ($('fPrivAvisos')?.value || '').trim();
      const privatePhoto = ($('fPrivatePhoto')?.value || '').trim();
      const limites = ($('fPrivLimites')?.value || '').trim();

      return {
        avisos,
        adeptos,
        adeptoOutro,
        privatePhoto,
        safewordOn,
        safeword,
        limites
      };
    }

    window.CEL_PERFIL = Object.assign({}, window.CEL_PERFIL, {
      INTERESSES_ARO: INTERESSES_COMPLETOS,
      ADEPTOS_OPCOES: ADEPTOS_VALIDOS,
      garantirCamposPrivadosNoForm: garantirChipsPrivados,
      lerDadosPrivadosDoForm: lerDadosPrivadosForm
    });

    function mostrar() {
      garantirChipsPrivados();
      sincronizarRestricaoIdade();

      const [id, texto, pode] = P[n];
      const g = grupo(id);
      if (!g) return ir(1);

      setAviso('');

      form.querySelectorAll(
        '.field-group, .toggle-box, .form-section-box, .form-section-title'
      ).forEach((e) => e.classList.add('quiz-oculto'));

      const pane = g.closest('.form-pane');
      form.querySelectorAll('.form-pane').forEach((p) =>
        p.classList.toggle('hidden', p !== pane)
      );

      g.classList.remove('quiz-oculto');
      g.closest('.form-section-box')?.classList.remove('quiz-oculto');
      if (id === 'fPrivAdeptos' && $('fPrivAdeptoOutro')) {
        $('fPrivAdeptoOutro').closest('.field-group')?.classList.remove('quiz-oculto');
      }

      const frase = typeof texto === 'function' ? texto() : texto;
      clearInterval(timer);

      barra.textContent = '> ';
      const letras = [...String(frase || '')];
      let k = 0;

      timer = setInterval(() => {
        if (k >= letras.length) {
          clearInterval(timer);
          timer = null;
          return;
        }
        barra.textContent += letras[k++];
      }, 22);

      nav.querySelector('[data-q="nao"]').classList.toggle('hidden', !pode);
      nav.querySelector('[data-q="ok"]').textContent =
        P.some((_, i) => i > n && vale(i)) ? 'PRÓXIMA' : 'CRIAR PERFIL';
    }

    function ir(passo) {
      let i = n + passo;
      while (i >= 0 && i < P.length && !vale(i)) i += passo;

      if (i < 0) return;
      if (i >= P.length) {
        if (submissaoEmAndamento || window.CEL?.state?.savingAlter) return;
        submissaoEmAndamento = true;
        const btnSubmit = $('submitAlterFormBtn');
        if (btnSubmit) {
          btnSubmit.disabled = true;
          btnSubmit.click();
        }
        setTimeout(() => {
          submissaoEmAndamento = false;
          if (btnSubmit && !window.CEL?.state?.savingAlter) btnSubmit.disabled = false;
        }, 1200);
        return;
      }

      n = i;
      window.som?.('aba');
      mostrar();
    }

    // Delegação para chips da seção Privado/+18 sem recriar DOM a cada tecla
    form.addEventListener('click', (e) => {
      const chip = e.target.closest('#fPrivAdeptos .chip');
      if (!chip) return;
      e.preventDefault();
      const ativa = chip.classList.toggle('active');
      chip.setAttribute('aria-pressed', ativa ? 'true' : 'false');
      window.som?.('aba');
    });

    form.addEventListener('change', (e) => {
      if (e.target?.id === 'fPrivSafewordOn') {
        $('fPrivSafeword')?.classList.toggle('hidden', e.target.value !== 'sim');
      }
      if (e.target?.id === 'fAge') {
        sincronizarRestricaoIdade();
      }
    });

    nav.addEventListener('click', (e) => {
      const q = e.target.closest('[data-q]')?.dataset.q;
      if (!q) return;

      const id = P[n][0];

      if (q === 'voltar') return ir(-1);

      if (q === 'nao') {
        const el = $(id);
        if (el && 'value' in el && !['fPet', 'fXeno', 'fAfterSim', 'fPrivSafewordOn'].includes(id)) {
          el.value = '';
        }
        return ir(1);
      }

      if (id === 'fName' && !$(id).value.trim()) {
        return setAviso('Digite um nome para continuar.');
      }
      if (id === 'fAge') {
        const raw = $(id).value.trim();
        const idade = Number(raw);
        if (raw === '' || !Number.isInteger(idade) || idade < 0) {
          return setAviso('Digite uma idade válida.');
        }
        sincronizarRestricaoIdade();
      }
      if (id === 'fGender' && !$(id).value.trim()) {
        return setAviso('Escolha um gênero para continuar.');
      }
      if (id === 'fSexTipo') {
        const tipo = $(id).value.trim();
        const outro = ($('fSexuality')?.value || '').trim();
        if (!tipo || (tipo === 'Outro' && !outro)) {
          return setAviso('Escolha ou preencha a sexualidade.');
        }
      }

      if (id === 'fInterestChips' && !$(id).querySelector('.chip.active')) {
        const fallback = $(id).querySelector('.chip[data-val="Amizade"]');
        if (fallback) fallback.click();
      }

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
      if (!sim) {
        setAviso('');
        submissaoEmAndamento = false;
      }

      $('formSubtabs').classList.toggle('quiz-oculto', sim);
      rodape?.classList.toggle('quiz-oculto', sim);

      if (!sim) {
        clearInterval(timer);
        timer = null;
        form.querySelectorAll('.quiz-oculto').forEach((e) => {
          e.classList.remove('quiz-oculto');
        });
      }
    }

    $('openCreateAlterBtn')?.addEventListener('click', () => {
      setTimeout(() => {
        garantirChipsPrivados();
        ligar(true);
        n = 0;
        mostrar();
      }, 0);
    });

    new MutationObserver(() => {
      if (modal.classList.contains('hidden') && ativo) {
        ligar(false);
      }
    }).observe(modal, { attributes: true });
  }

  document.addEventListener('DOMContentLoaded', iniciarConversacao);
})();
