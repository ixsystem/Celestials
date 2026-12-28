/**
 * CELESTIALS — Diagnóstico Rápido
 * Exibe um resumo técnico (Firebase, Auth, Skin ativa, localStorage)
 * para facilitar testes no celular ou PC sem precisar abrir o DevTools.
 */
(function () {
  'use strict';

  function coletarStatus() {
    const fbOk = typeof firebase !== 'undefined' && firebase.apps.length > 0;
    const user = fbOk ? firebase.auth().currentUser : null;
    const skin = document.documentElement.dataset.skin || 'crt';
    const alters = window.CEL?.data?.alters?.length || 0;
    const fronting = window.CEL?.state?.frontingId || 'nenhum';

    return {
      firebase: fbOk ? 'OK' : 'NÃO CARREGADO',
      auth: user ? `Logado (${user.email || user.uid.slice(0, 6)})` : 'Deslogado',
      skin,
      alters,
      fronting,
      som: (() => {
        try {
          return localStorage.getItem('celestials_som') === '1' ? 'LIGADO' : 'DESLIGADO';
        } catch (_) {
          return 'indisponível';
        }
      })()
    };
  }

  function mostrarModal() {
    const s = coletarStatus();
    const back = document.createElement('div');
    back.className = 'modal-backdrop';
    back.innerHTML = `
      <div class="modal-panel" style="max-width:360px;">
        <div class="modal-header">
          <div>
            <h3 class="modal-title">DIAGNÓSTICO</h3>
            <p class="modal-sub">Status atual do terminal</p>
          </div>
          <button type="button" class="btn btn-sm" data-close>X</button>
        </div>
        <div class="modal-body" style="font-size:12px;">
          <div><b>Firebase:</b> ${s.firebase}</div>
          <div><b>Auth:</b> ${s.auth}</div>
          <div><b>Skin ativa:</b> ${s.skin.toUpperCase()}</div>
          <div><b>Perfis carregados:</b> ${s.alters}</div>
          <div><b>Alter na frente:</b> ${s.fronting}</div>
          <div><b>Som:</b> ${s.som}</div>
        </div>
      </div>`;
    back.querySelector('[data-close]').onclick = () => back.remove();
    document.body.appendChild(back);
  }

  window.CEL_DIAG = { coletarStatus, mostrarModal };
})();
