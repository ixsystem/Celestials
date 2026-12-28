  // criação de perfil em forma de conversa: uma pergunta por vez, usando os mesmos campos
  (function () {
    const $ = (id) => document.getElementById(id);
    const form = $('alterForm'), modal = $('alterFormModal');
    const menor = () => $('fAge').value !== '' && +$('fAge').value < 18;
    const P = [
      ['fName', 'Oi! Qual é o seu nome?'], ['fAge', 'Quantos anos você tem?'], ['fNiver', 'Quando é seu aniversário?', 1],
      ['fGender', 'Qual o seu gênero?'], ['fPronouns', 'Quais pronomes você usa?', 1], ['fSexTipo', 'E a sua sexualidade?'],
      ['fAltura', 'Qual a sua altura?', 1], ['fEspTipo', 'Você é humano ou não humano?', 1], ['fLinguas', 'Que línguas você fala ou está aprendendo?', 1],
      ['fGostos', 'Do que você gosta?', 1], ['fXeno', 'Você tem xenogêneros?', 1], ['fBio', 'Fale um pouco sobre você.', 1],
      ['fAppearance', 'Como você é fisicamente?', 1], ['fSystemRole', 'Qual a sua função no sistema?', 1], ['fSymptomHolder', 'Você é symptom holder de algo?', 1],
      ['fHasFamily', 'Faz parte de alguma família?'], ['fFamilyNames', 'Qual família?'],
      ['fFavColor', 'Qual a sua cor favorita?'], ['fPet', 'Cachorro, gato, passarinho, plantas ou outros?'], ['fSong', 'Que música te define?', 1], ['fSongUrl', 'Quer linkar ela do Spotify?', 1],
      ['fComfort', 'O que te regula em crises?', 1], ['fPetPeeve', 'O que você não suporta em pessoas ou no mundo?', 1], ['fBoundaries', () => menor() ? 'Quais são os seus limites físicos e emocionais?' : 'Quais são os seus limites físicos, emocionais e sexuais?', 1],
      ['fCommPref', 'Como prefere conversar?'], ['fLoveLang', 'Qual a sua linguagem de afeto?'], ['fHasInsys', 'Você tem relações internas?'], ['fInsysDesc', 'Conta como são.', 1],
      ['fInterestChips', 'O que você está procurando?'], ['fMonoChips', 'Mono ou não mono?', 1, 1], ['fOpenChips', 'Que formatos você prefere?', 1, 1],
      ['fAboRoleChips', 'Alfa, beta, ômega ou outro?', 0, 1], ['fAboHeatChips', 'Você tem cio?', 0, 1], ['fAboHomo', 'Aceita relação entre mesmo role?', 1, 1],
      ['fPeaceCoffinChips', '🕊️⚰️', 1, 1], ['fPositionChips', 'Top, bottom ou flex?', 1, 1], ['fVanillaChips', 'Vanilla ou BDSM?', 1, 1],
      ['fBdsmRoleChips', 'Dom, sub, switch, nenhum ou outro?', 1, 1], ['fDinTexto', 'Quais dinâmicas de relacionamento você prefere?', 1, 1], ['fFetiches', 'Tem algum fetiche que queira contar?', 1, 1], ['fAfterSim', 'Precisa de aftercare?', 1, 1],
      ['fPrivatePublic', 'Quer mostrar a parte +18 para os outros?', 0, 1]
    ];
    const grupo = (id) => $(id).closest('.field-group') || $(id).closest('.toggle-box');
    const escondido = (el) => el.classList.contains('hidden') || (el.id === 'bdsmSubGroup' && el.classList.contains('hidden'));
    const vale = (i) => !(P[i][3] && menor()) && !escondido(grupo(P[i][0]));
    let ativo = false, n = 0, timer = null;
    const barra = document.createElement('div');
    barra.id = 'quizBarra';
    barra.className = 'hidden';
    $('formSubtabs').before(barra);
    const nav = document.createElement('div');
    nav.className = 'modal-footer hidden';
    nav.innerHTML = '<button type="button" class="btn btn-sm" data-q="voltar">←</button><button type="button" class="btn btn-sm" data-q="nao">NÃO SEI / PULAR</button><button type="button" class="btn btn-primary" data-q="ok" style="flex:1">PRÓXIMA</button>';
    form.after(nav);
    const rodape = $('submitAlterFormBtn').parentElement;

    function mostrar() {
      const [id, texto, pode] = P[n], g = grupo(id);
      form.querySelectorAll('.field-group, .toggle-box, .form-section-box, .form-section-title').forEach((e) => e.classList.add('quiz-oculto'));
      const pane = g.closest('.form-pane');
      form.querySelectorAll('.form-pane').forEach((p) => p.classList.toggle('hidden', p !== pane));
      g.classList.remove('quiz-oculto'); g.closest('.form-section-box')?.classList.remove('quiz-oculto');
      const frase = typeof texto === 'function' ? texto() : texto;
      clearInterval(timer);
      let k = 0;
      barra.textContent = '> ';
      const letras = [...frase];
      timer = setInterval(() => { barra.textContent += letras[k++] || ''; if (k >= letras.length) clearInterval(timer); }, 22);
      nav.querySelector('[data-q="nao"]').classList.toggle('hidden', !pode);
      nav.querySelector('[data-q="ok"]').textContent = P.some((_, i) => i > n && vale(i)) ? 'PRÓXIMA' : 'CRIAR PERFIL';
    }
    function ir(passo) {
      let i = n + passo;
      while (i >= 0 && i < P.length && !vale(i)) i += passo;
      if (i < 0) return;
      if (i >= P.length) { $('submitAlterFormBtn').click(); return; }
      n = i; som('aba'); mostrar();
    }
    nav.addEventListener('click', (e) => {
      const q = e.target.closest('[data-q]')?.dataset.q;
      if (!q) return;
      const id = P[n][0];
      if (q === 'voltar') return ir(-1);
      if (q === 'nao') { if ('value' in $(id) && !['fPet', 'fXeno', 'fAfterSim'].includes(id)) $(id).value = ''; return ir(1); }
      const obrigatorio = ['fName', 'fAge', 'fGender', 'fSexTipo'];
      if (obrigatorio.includes(id) && !$(id).value.trim()) return;
      if (id === 'fAge' && menor()) form.querySelector('#fInterestChips')?.querySelectorAll('.chip').forEach((c) => c.classList.toggle('quiz-oculto', !['Amizade', 'Família'].includes(c.dataset.val)));
      if (id === 'fInterestChips' && !$(id).querySelector('.chip.active')) return;
      ir(1);
    });
    form.addEventListener('submit', (e) => { e.preventDefault(); });
    form.addEventListener('keydown', (e) => { if (ativo && e.key === 'Enter' && e.target.tagName === 'INPUT') { e.preventDefault(); nav.querySelector('[data-q="ok"]').click(); } });

    function ligar(sim) {
      ativo = sim;
      barra.classList.toggle('hidden', !sim); nav.classList.toggle('hidden', !sim);
      $('formSubtabs').classList.toggle('quiz-oculto', sim); rodape.classList.toggle('quiz-oculto', sim);
      if (!sim) { clearInterval(timer); form.querySelectorAll('.quiz-oculto').forEach((e) => e.classList.remove('quiz-oculto')); }
    }
    $('openCreateAlterBtn').addEventListener('click', () => { ligar(true); n = 0; mostrar(); });
    new MutationObserver(() => { if (modal.classList.contains('hidden') && ativo) { ligar(false); } }).observe(modal, { attributes: true });
  })();
  
