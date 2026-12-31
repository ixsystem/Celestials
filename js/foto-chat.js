(function () {
  'use strict';

  const PREFIXO = 'foto::';          // marca que a mensagem é uma foto
  const VALIDADE = 5 * 60 * 1000;    // 5 minutos em milissegundos
  const $ = (id) => document.getElementById(id);
  const chave = () => [window.CEL.state.frontingId, window.CEL.state.activeChatPeerId].sort().join('__');

  // cria o botão "FOTO URL" antes do botão ENVIAR
  const botao = document.createElement('button');
  botao.type = 'button';
  botao.className = 'btn btn-sm';
  botao.textContent = 'FOTO URL';
  $('chatForm').querySelector('[type="submit"]').before(botao);

  // envio: pede o link e grava como mensagem comum com o prefixo
  botao.onclick = async () => {
    const url = (prompt('Cole o link da foto (https://...)') || '').trim();
    if (!url) return;
    if (!/^https?:\/\//i.test(url)) return alert('O link precisa começar com http.');
    const ts = Date.now();
    const { error } = await window.SUPA.from('chat_messages').insert({
      id: `f_${ts}_${Math.random().toString(36).slice(2, 6)}`,
      chat_key: chave(), sender_id: window.CEL.state.frontingId, text: PREFIXO + url, ts
    });
    if (error) alert('Não enviou: ' + error.message);
  };

  // abre a foto uma única vez
  function ver(m) {
    const img = new Image();
    img.referrerPolicy = 'no-referrer';
    img.style.cssText = 'width:100%;max-height:70vh;object-fit:contain';
    img.onerror = () => alert('O link não abriu.');
    img.onload = async () => {
      // apaga do banco ANTES de mostrar; só mostra se apagou de verdade
      const { data, error } = await window.SUPA.from('chat_messages').delete().eq('id', m.id).select();
      if (error || !data.length) return alert('Foto indisponível.');
      const fundo = document.createElement('div');
      fundo.className = 'modal-backdrop';
      fundo.append(img);
      fundo.onclick = () => fundo.remove();        // toque fecha
      document.body.append(fundo);
      setTimeout(() => fundo.remove(), 15000);     // fecha sozinha em 15 s
    };
    img.src = m.text.slice(PREFIXO.length);        // começa a baixar
  }

  // toda vez que o chat é redesenhado, troca o link por um botão
  const caixa = $('chatMessagesContainer');
  new MutationObserver(() => {
    const lista = window.CEL.data.chats[chave()] || [];
    caixa.querySelectorAll('.chat-bubble').forEach((bolha, i) => {
      const m = lista[i];
      if (!m || !m.text.startsWith(PREFIXO)) return;
      const alvo = bolha.firstElementChild;
      const minha = m.senderId === window.CEL.state.frontingId;
      if (Date.now() - m.ts > VALIDADE) alvo.textContent = '📷 Foto expirada';
      else if (minha) alvo.textContent = '📷 Foto enviada';
      else {
        alvo.textContent = '📷 Ver foto (1 vez)';
        alvo.style.cursor = 'pointer';
        alvo.onclick = () => ver(m);
      }
    });
  }).observe(caixa, { childList: true });

  // na lista de matches, esconde o link na prévia
  new MutationObserver(() => {
    document.querySelectorAll('#matchesList .item-last').forEach((el) => {
      if (el.textContent.startsWith(PREFIXO)) el.textContent = '📷 Foto';
    });
  }).observe($('matchesList'), { childList: true });
})();
