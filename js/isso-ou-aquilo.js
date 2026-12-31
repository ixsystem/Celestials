(function () {
  'use strict'; // modo rígido: o navegador acusa erros comuns

  // Bancos de perguntas. "A|B" é rápida; "contexto|A|B" é contextualizada.
  const LIGHT = [
    'Café|Chá', 'Doce|Salgado', 'Praia|Montanha', 'Frio|Calor', 'Madrugar|Acordar cedo', 'Livros|Filmes', 'Gatos|Cachorros',
    'Ligar|Mandar mensagem', 'Sair pra rolê|Ficar em casa', 'Introvertido(a)|Extrovertido(a)', 'Mais alto(a)|Mais baixo(a)',
    'Cabelo curto|Cabelo longo', 'Fofo(a)|Bad boy/girl', 'Abraço|Beijo', 'Flertar|Ser flertado(a)', 'Beijo roubado|Mãos dadas em público',
    'Presente feito à mão|Presente caro', 'Lado esquerdo da cama|Lado direito da cama', 'Texto fofo|Áudio flertando', 'Pessoa falante (yapper)|Ouvinte quietinho(a)',
    'Se fôssemos ter filhos um dia|Menino|Menina',
    'Num primeiro encontro que está indo super bem|Conversar num lugar calmo|Fazer algo divertido (boliche, fliperama, karaoke)',
    'Num domingo de chuva em casa|Cozinhar juntos|Pedir comida e maratonar série',
    'Viagem no feriado sem planejamento|Cair na estrada de carro|Pegar um avião pra um lugar novo',
    'Quando um de nós tiver um dia péssimo|Ficar quietinho fazendo companhia|Distrair com piadas e rolê'
  ];
  const ADULTO = [
    'Dominar|Ser dominado(a)', 'Luz acesa|Meia-luz/escuro', 'Com vendas|Sem vendas', 'Overstim|Privação de sentidos',
    'Sussurros no ouvido|Silêncio, só a respiração', 'Praising|Humiliating kink', 'Começar no chuveiro|Direto na cama', 'Devagar|Intenso',
    'Top (ativo)|Bottom (passivo)', 'Bondage/amarras|Mãos livres', 'Impact play (tapas, spanking)|Carinho/mordidas leves',
    'Brat (provocar/desobedecer)|Obedecer direitinho', 'Beijo suave|Beijo intenso', 'Flertar na frente dos amigos|Só no privado',
    'Petplay|Roleplay de fantasia', 'Shibari/cordas|Algemas/fita', 'Edging (segurar)|Ir direto ao ponto', 'Usar toys|Só toque/mãos',
    'Choking/mão no pescoço|Puxão de cabelo', 'Aftercare silencioso (grudadinho)|Conversar e rir depois',
    'Primeiro date com cena BDSM: prefiro|Ser dom|Ser sub',
    'Numa cena com privação de sentidos|Ser vendado(a) e comandado(a)|Ser vendado(a) e quem comanda',
    'Depois de uma cena intensa|Aftercare grudadinho, cobertor, água e carinho|Conversar e rir sobre',
    'O clima esquentou no meio do filme|Pausar na hora|Deixar rolando e ir provocando',
    'Uma noite inteira num hotel só nosso|Provocação lenta|Chegar sem paciência nenhuma'
  ];

  const $ = (id) => document.getElementById(id); // atalho para achar um elemento pelo id
  // troca símbolos perigosos para um nome ou texto não virar código HTML
  const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  const eu = () => window.CEL.state.frontingId; // perfil que está na frente
  const alter = (id) => window.CEL.data.alters.find((a) => a.id === id);
  const curtiu = (a, b) => ['like', 'super'].includes(window.CEL.data.swipes[a]?.[b]);
  const matches = () => window.CEL.data.alters.filter((a) => a.id !== eu() && curtiu(eu(), a.id) && curtiu(a.id, eu()));

  // embaralha uma cópia da lista e pega as n primeiras
  function sortear(lista, n) {
    const c = [...lista];
    for (let i = c.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [c[i], c[j]] = [c[j], c[i]];
    }
    return c.slice(0, n);
  }

  let rodadas = [];       // rodadas vindas do banco
  const escolhas = {};    // respostas marcadas e ainda não enviadas

  // busca no Supabase só as rodadas do perfil atual
  async function carregar() {
    if (!eu()) return;
    const { data, error } = await window.SUPA.from('isso_aquilo').select('*')
      .or(`de.eq.${eu()},para.eq.${eu()}`).order('criado_em', { ascending: false }).limit(10);
    if (error) return alert('Erro ao carregar: ' + error.message);
    rodadas = data;
    desenhar();
  }

  // monta a tela
  function desenhar() {
    const box = $('sec-isso');
    const opcoes = matches().map((a) => `<option value="${esc(a.id)}">${esc(a.name)}</option>`).join('');
    const cartoes = rodadas.map((r) => {
      const souDe = r.de === eu();
      const minhas = souDe ? r.resp_de : r.resp_para;
      const dele = souDe ? r.resp_para : r.resp_de;
      const outro = alter(souDe ? r.para : r.de)?.name || '?';
      const corpo = r.perguntas.map((texto, i) => {
        const p = texto.split('|');
        const [a, b] = p.slice(-2);
        const titulo = p.length === 3 ? `<b>${esc(p[0])}</b>` : '';
        if (minhas && dele) { // os dois responderam: mostra o resultado
          const igual = minhas[i] === dele[i] ? '💚' : '↔';
          return `<div>${titulo} ${igual} Você: ${esc([a, b][minhas[i]])} • ${esc(outro)}: ${esc([a, b][dele[i]])}</div>`;
        }
        if (minhas) return '';
        const botao = (n) => `<button type="button" class="chip ${escolhas[r.id]?.[i] === n ? 'active' : ''}" data-r="${r.id}" data-i="${i}" data-n="${n}">${esc([a, b][n])}</button>`;
        return `<div>${titulo}<div class="chip-row">${botao(0)}${botao(1)}</div></div>`;
      }).join('');
      const rodape = !minhas ? `<button type="button" class="btn btn-primary btn-sm" data-enviar="${r.id}">ENVIAR</button>`
        : !dele ? '<div class="field-hint">Esperando o outro responder...</div>' : '';
      return `<div class="post"><div class="item-meta">Com ${esc(outro)}</div>${corpo}${rodape}<button type="button" class="btn btn-danger btn-sm" data-apagar="${r.id}">APAGAR</button></div>`;
    }).join('');
    box.innerHTML = `<div class="pin-box"><select id="ioaPar">${opcoes || '<option value="">Nenhum match</option>'}</select>
      <select id="ioaModo"><option value="light">Light</option><option value="adulto">+18</option><option value="misto">Misto</option></select>
      <button type="button" class="btn btn-primary btn-sm" data-criar>SORTEAR 10</button>
      <button type="button" class="btn btn-sm" data-atualizar>ATUALIZAR</button></div>${cartoes}`;
  }

  // um único "ouvinte" trata todos os cliques da seção
  $('sec-isso').addEventListener('click', async (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const d = b.dataset; // lê os atributos data-... do botão
    const tabela = () => window.SUPA.from('isso_aquilo');
    if (d.r) { (escolhas[d.r] = escolhas[d.r] || [])[+d.i] = +d.n; return desenhar(); }
    if ('atualizar' in d) return carregar();
    let resposta;
    if ('criar' in d) {
      const para = $('ioaPar').value;
      if (!para) return;
      let modo = $('ioaModo').value;
      if (window.ehMenor(alter(eu())) || window.ehMenor(alter(para))) modo = 'light'; // trava de idade
      const perguntas = modo === 'light' ? sortear(LIGHT, 10) : modo === 'adulto' ? sortear(ADULTO, 10)
        : sortear([...sortear(LIGHT, 5), ...sortear(ADULTO, 5)], 10);
      resposta = await tabela().insert({ de: eu(), para, perguntas });
    } else if (d.enviar) {
      const r = rodadas.find((x) => x.id === d.enviar);
      const minhas = escolhas[r.id] || [];
      if (minhas.filter((x) => x !== undefined).length < r.perguntas.length) return alert('Responda todas.');
      resposta = await tabela().update({ [r.de === eu() ? 'resp_de' : 'resp_para']: minhas }).eq('id', r.id);
    } else if (d.apagar) {
      if (!confirm('Apagar esta rodada?')) return;
      resposta = await tabela().delete().eq('id', d.apagar);
    }
    if (resposta?.error) return alert('Não deu certo: ' + resposta.error.message);
    carregar();
  });

  // carrega ao abrir a seção ou trocar o perfil (sem tempo real)
  document.querySelector('[data-sec="isso"]').addEventListener('click', carregar);
  $('frontingSelect').addEventListener('change', carregar);
})();
