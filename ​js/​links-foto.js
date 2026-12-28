/**
 * CELESTIALS — Validação de Links de Foto
 * Verifica URLs coladas nos formulários de perfil, foto privada e Pombal,
 * avisando quando o link não começa com http(s) ou falha ao carregar.
 */
(function () {
  'use strict';

  const CAMPOS = ['postFoto', 'fPhoto1', 'fPhoto2', 'fPrivatePhoto'];

  function ehUrlHttp(url) {
    return /^https?:\/\/.+/i.test(String(url || '').trim());
  }

  function mostrarAviso(input, msg) {
    let aviso = input.parentElement?.querySelector('.foto-aviso');
    if (!msg) {
      aviso?.remove();
      return;
    }
    if (!aviso) {
      aviso = document.createElement('div');
      aviso.className = 'field-hint foto-aviso';
      aviso.style.color = 'var(--green-bright)';
      input.insertAdjacentElement('afterend', aviso);
    }
    aviso.textContent = msg;
  }

  function testarImagem(input) {
    const url = input.value.trim();
    if (!url) {
      mostrarAviso(input, '');
      return;
    }
    if (!ehUrlHttp(url)) {
      mostrarAviso(input, '⚠ O link precisa começar com http:// ou https://');
      return;
    }
    mostrarAviso(input, 'Testando link da imagem...');
    const img = new Image();
    img.referrerPolicy = 'no-referrer';
    img.onload = () => mostrarAviso(input, '✓ Imagem válida.');
    img.onerror = () => mostrarAviso(input, '⚠ Não foi possível carregar esta imagem (link quebrado ou bloqueado).');
    img.src = url;
  }

  document.addEventListener('change', (e) => {
    const target = e.target;
    if (target && CAMPOS.includes(target.id)) {
      testarImagem(target);
    }
  });

  window.CEL_FOTOS = { ehUrlHttp, testarImagem };
})();
