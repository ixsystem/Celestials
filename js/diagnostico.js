/**
 * CELESTIALS — Diagnóstico Rápido (Supabase)
 * Exibe um resumo técnico (Supabase, Auth, Skin ativa, localStorage)
 * para facilitar testes no celular ou PC sem precisar abrir o DevTools.
 */
(function () {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  const sb = () => window.SUPA || window.CEL_CLOUD?.sb || null;

  async function obterSessaoAtual() {
    const client = sb();
    const uid = window.CEL_CLOUD?.uid?.() || null;
    const emailSalvo = window.CEL_CLOUD?.getSavedEmail?.() || '';
    if (!client) return { user: null, uid: null, email: '' };

    try {
      const { data } = await client.auth.getSession();
      const user = data?.session?.user || null;
      return {
        user,
        uid: user?.id || uid,
        email: user?.email || emailSalvo
      };
    } catch (_) {
      return { user: null, uid, email: emailSalvo };
    }
  }

  function lerSom() {
    try {
      return localStorage.getItem('celestials_som') === '1' ? 'LIGADO' : 'DESLIGADO';
    } catch (_) {
      return 'indisponível';
    }
  }

  async function coletarStatus() {
    const client = sb();
    const sessao = await obterSessaoAtual();
    const skin = document.documentElement.dataset.skin || 'crt';
    const alters = window.CEL?.data?.alters?.length || 0;
    const fronting = window.CEL?.state?.frontingId || 'nenhum';

    return {
      supabase: client ? 'OK' : 'NÃO CARREGADO',
      auth: sessao.uid ? `Logado (${sessao.email || sessao.uid.slice(0, 6)})` : 'Deslogado',
      skin,
      alters,
      fronting,
      som: lerSom()
    };
  }

  async function testarPermissoes() {
    const client = sb();
    if (!client) {
      return [{ nome: 'Supabase', ok: false, detalhe: 'Não carregado.' }];
    }

    const sessao = await obterSessaoAtual();
    const uid = sessao.uid;
    if (!uid) {
      return [{ nome: 'Auth', ok: false, detalhe: 'Usuário deslogado.' }];
    }

    const front = window.CEL?.state?.frontingId;
    const testes = [
      ['Perfis públicos', () => client.from('alters').select('id').limit(1)],
      ['Posts', () => client.from('posts').select('id').limit(1)],
      ['Swipes enviados', () => client.from('swipes').select('de').eq('from_uid', uid).limit(1)],
      ['Swipes recebidos', () => client.from('swipes').select('para').eq('to_uid', uid).limit(1)],
      ['Mensagens de chat', () => client.from('chat_messages').select('id').limit(1)],
      ['Intenções de chat', () => client.from('chat_intents').select('chat_key').limit(1)],
      ['Fama', () => client.from('fama').select('id').limit(1)],
      ['Placar', () => client.from('placar').select('id').limit(1)],
      ['Limites', () => client.from('limites').select('owner_uid').eq('owner_uid', uid).limit(1)]
    ];

    if (front) {
      testes.push([
        'Dados privados do perfil',
        () => client.from('alters_privado').select('alter_id').eq('alter_id', front).maybeSingle()
      ]);
    }

    const resultados = await Promise.allSettled(testes.map(([, fn]) => fn()));
    return testes.map(([nome], i) => {
      const r = resultados[i];
      if (r.status === 'rejected') {
        const err = r.reason;
        return { nome, ok: false, detalhe: `${err?.code || 'erro'}: ${err?.message || 'Falha na leitura.'}` };
      }
      const { error } = r.value || {};
      if (error) {
        return { nome, ok: false, detalhe: `${error.code || 'erro'}: ${error.message || 'Falha na leitura.'}` };
      }
      return { nome, ok: true, detalhe: 'Leitura permitida.' };
    });
  }

  async function mostrarModal() {
    const s = await coletarStatus();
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
          <div><b>Supabase:</b> ${esc(s.supabase)}</div>
          <div><b>Auth:</b> ${esc(s.auth)}</div>
          <div><b>Skin ativa:</b> ${esc(s.skin.toUpperCase())}</div>
          <div><b>Perfis carregados:</b> ${s.alters}</div>
          <div><b>Alter na frente:</b> ${esc(s.fronting)}</div>
          <div><b>Som:</b> ${esc(s.som)}</div>
          <hr />
          <div data-permissions>Testando permissões...</div>
        </div>
      </div>`;
    back.querySelector('[data-close]').onclick = () => back.remove();
    document.body.appendChild(back);

    const saida = back.querySelector('[data-permissions]');
    const resultados = await testarPermissoes();
    if (saida) {
      saida.innerHTML = resultados
        .map((r) => `<div>${r.ok ? '✓' : '✕'} <b>${esc(r.nome)}:</b> ${esc(r.detalhe)}</div>`)
        .join('');
    }
    const pre = $('testeSaida');
    if (pre) {
      pre.textContent = resultados.map((r) => `${r.ok ? 'OK' : 'ERRO'} ${r.nome}: ${r.detalhe}`).join('\n');
    }
  }

  $('btnTeste')?.addEventListener('click', mostrarModal);
  window.CEL_DIAG = { coletarStatus, testarPermissoes, mostrarModal };
})();
