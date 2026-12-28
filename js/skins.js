/**
 * CELESTIALS — Controlador Unificado de Estéticas (Skins)
 * Fase 4: Gerencia Terminal CRT, Frutiger Aero, Darksynth e Bitwave,
 * persistindo preferências por aparelho no localStorage e coordenando
 * paletas, fundos animados, bolhas SVG, paralaxe e flash de canal TV.
 */
(function () {
  'use strict';

  const SKIN_KEY = 'celestials_skin';
  const AERO_PAL_KEY = 'celestials_aero_pal';
  const AERO_BUB_KEY = 'celestials_aero_bubbles';
  const DS_PAL_KEY = 'celestials_ds_pal';
  const BW_PAL_KEY = 'celestials_bw_pal';
  const BW_MODE_KEY = 'celestials_bw_mode';

  const AERO_PALETAS = {
    aqua: {
      nome: 'Aqua Classic',
      sky: '#74e4ff',
      deep: '#0b5fa5',
      lime: '#7be03e',
      grass: '#2f8f29',
      bg: 'radial-gradient(1200px 600px at 15% -10%, rgba(255,255,255,0.92) 0%, transparent 55%), radial-gradient(900px 500px at 85% 18%, rgba(116,228,255,0.68) 0%, transparent 60%), linear-gradient(180deg, #b8f2ff 0%, #58cbff 42%, #b9f5a8 76%, #2f8f29 100%)'
    },
    emerald: {
      nome: 'Meadow Lime',
      sky: '#9ff5c4',
      deep: '#17754b',
      lime: '#a8f23d',
      grass: '#2b7a16',
      bg: 'radial-gradient(1100px 550px at 20% -5%, rgba(255,255,255,0.88) 0%, transparent 55%), linear-gradient(180deg, #d3ffec 0%, #6fe3b5 40%, #c8f78d 76%, #2b7a16 100%)'
    },
    sunCitrus: {
      nome: 'Sun Citrus',
      sky: '#ffe97d',
      deep: '#c45b00',
      lime: '#a3e635',
      grass: '#3b820e',
      bg: 'radial-gradient(1100px 550px at 80% -10%, rgba(255,255,255,0.90) 0%, transparent 55%), linear-gradient(180deg, #fff6b8 0%, #ffc84a 42%, #c9f28a 78%, #3b820e 100%)'
    },
    crystalRose: {
      nome: 'Crystal Rose',
      sky: '#ffc2e5',
      deep: '#9e2a6b',
      lime: '#6be8ff',
      grass: '#0e7490',
      bg: 'radial-gradient(1100px 550px at 15% -10%, rgba(255,255,255,0.92) 0%, transparent 55%), linear-gradient(180deg, #ffe5f4 0%, #ff9ed2 42%, #b8f2ff 78%, #0e7490 100%)'
    }
  };

  const DS_PALETAS = {
    neon: { nome: 'Neon Void', cor: '#f10393' },
    aqua: { nome: 'Cyber Aqua', cor: '#00d9ff' },
    crimson: { nome: 'Crimson Grid', cor: '#ff2e55' },
    amber: { nome: 'Amber Synth', cor: '#ff8800' }
  };

  const BW_PALETAS = {
    vapor: { nome: 'Vapor Cyan', cor: '#03ccff' },
    sunset: { nome: 'Sunset TV', cor: '#ff5ca8' },
    mint: { nome: 'Mint CRT', cor: '#00f0ff' },
    arcade: { nome: 'Arcade Gold', cor: '#ffb86b' }
  };

  const THEME_COLORS = {
    crt: '#050805',
    aero: '#58cbff',
    darksynth: '#07040D',
    bitwave: '#0B0F2B'
  };

  const $ = (id) => document.getElementById(id);

  const safeGet = (key, fallback) => {
    try {
      return localStorage.getItem(key) || fallback;
    } catch (_) {
      return fallback;
    }
  };

  const safeSet = (key, value) => {
    try {
      localStorage.setItem(key, value);
    } catch (_) {}
  };

  function aplicarPaletaAero(id) {
    const p = AERO_PALETAS[id] || AERO_PALETAS.aqua;
    const root = document.documentElement;
    root.dataset.aeroPreset = id;
    root.style.setProperty('--aero-sky', p.sky);
    root.style.setProperty('--aero-deep', p.deep);
    root.style.setProperty('--aero-lime', p.lime);
    root.style.setProperty('--aero-grass', p.grass);
    root.style.setProperty('--aero-bg', p.bg);
  }

  function acionarFlashTV() {
    const root = document.documentElement;
    root.classList.add('bw-channel-flash');
    window.som?.('aba');
    setTimeout(() => root.classList.remove('bw-channel-flash'), 210);
  }

  function renderAeroPaletas() {
    const box = $('aeroPaletteList');
    if (!box) return;
    const atual = safeGet(AERO_PAL_KEY, 'aqua');
    box.innerHTML = Object.entries(AERO_PALETAS)
      .map(
        ([id, p]) =>
          `<button type="button" class="btn btn-sm ${atual === id ? 'btn-primary' : ''}" data-aeropal="${id}"><span style="color:${p.sky};font-size:16px">●</span>${p.nome}</button>`
      )
      .join('');
    box.querySelectorAll('button').forEach((b) => {
      b.onclick = () => {
        safeSet(AERO_PAL_KEY, b.dataset.aeropal);
        aplicarPaletaAero(b.dataset.aeropal);
        renderAeroPaletas();
        window.som?.('aba');
      };
    });
  }

  function renderPresetsExtras(skin) {
    const box = $('skinPresetBox');
    const list = $('skinPresetList');
    const label = $('skinPresetLabel');
    if (!box || !list) return;

    if (skin === 'darksynth') {
      const atual = safeGet(DS_PAL_KEY, 'neon');
      box.classList.remove('hidden');
      if (label) label.textContent = 'PALETA DARKSYNTH';
      list.innerHTML = Object.entries(DS_PALETAS)
        .map(
          ([id, p]) =>
            `<button type="button" class="btn btn-sm ${atual === id ? 'btn-primary' : ''}" data-dspal="${id}"><span class="theme-dot" style="background:${p.cor}"></span>${p.nome}</button>`
        )
        .join('');
      list.querySelectorAll('button').forEach((b) => {
        b.onclick = () => {
          const pal = b.dataset.dspal;
          safeSet(DS_PAL_KEY, pal);
          document.documentElement.dataset.dsPreset = pal;
          document.documentElement.dataset.darksynthPalette = pal;
          renderPresetsExtras('darksynth');
          window.som?.('aba');
        };
      });
    } else if (skin === 'bitwave') {
      const atual = safeGet(BW_PAL_KEY, 'vapor');
      box.classList.remove('hidden');
      if (label) label.textContent = 'PALETA BITWAVE';
      list.innerHTML = Object.entries(BW_PALETAS)
        .map(
          ([id, p]) =>
            `<button type="button" class="btn btn-sm ${atual === id ? 'btn-primary' : ''}" data-bwpal="${id}"><span class="theme-dot" style="background:${p.cor}"></span>${p.nome}</button>`
        )
        .join('');
      list.querySelectorAll('button').forEach((b) => {
        b.onclick = () => {
          const pal = b.dataset.bwpal;
          safeSet(BW_PAL_KEY, pal);
          document.documentElement.dataset.bwPreset = pal;
          document.documentElement.dataset.bitwavePalette = pal;
          renderPresetsExtras('bitwave');
          acionarFlashTV();
        };
      });
    } else {
      box.classList.add('hidden');
    }
  }

  function limparVarsCrtInline() {
    const root = document.documentElement;
    [
      '--green-main', '--green-bright', '--green-dim', '--green-sage',
      '--green-border', '--rgb', '--green-glow', '--text-main', '--text-muted',
      '--bg-void', '--bg-panel', '--bg-panel-alt', '--bg-input'
    ].forEach((k) => root.style.removeProperty(k));
  }

  function aplicarSkin(skin) {
    const root = document.documentElement;
    const anterior = root.dataset.skin;
    const valida = ['crt', 'aero', 'darksynth', 'bitwave'].includes(skin) ? skin : 'crt';

    const dsPal = safeGet(DS_PAL_KEY, 'neon');
    const bwPal = safeGet(BW_PAL_KEY, 'vapor');

    root.dataset.skin = valida;
    root.dataset.aeroBubbles = safeGet(AERO_BUB_KEY, 'bubbles') === 'none' ? 'off' : 'on';
    root.dataset.dsPreset = dsPal;
    root.dataset.darksynthPalette = dsPal;
    root.dataset.bwPreset = bwPal;
    root.dataset.bitwavePalette = bwPal;
    root.dataset.bwMode = safeGet(BW_MODE_KEY, 'grid');

    const isCrt = valida === 'crt';
    const isAero = valida === 'aero';
    const isBw = valida === 'bitwave';

    $('aeroPaletteBox')?.classList.toggle('hidden', !isAero);
    $('aeroFundoBox')?.classList.toggle('hidden', !isAero);
    $('crtThemeBox')?.classList.toggle('hidden', !isCrt);
    $('crtFundoBox')?.classList.toggle('hidden', !isCrt);
    $('bitwaveModeBox')?.classList.toggle('hidden', !isBw);

    document.querySelectorAll('#skinList button').forEach((b) => {
      b.classList.toggle('btn-primary', b.dataset.skin === valida);
    });

    if (isAero) {
      aplicarPaletaAero(safeGet(AERO_PAL_KEY, 'aqua'));
      if ($('aeroFundoSel')) $('aeroFundoSel').value = safeGet(AERO_BUB_KEY, 'bubbles');
    } else if (isCrt) {
      window.aplicarTema?.(window.lerTema?.() || 'oliva');
    } else {
      limparVarsCrtInline();
      if (isBw) {
        if ($('bitwaveModeSel')) $('bitwaveModeSel').value = safeGet(BW_MODE_KEY, 'grid');
        if (anterior !== 'bitwave') acionarFlashTV();
      }
    }

    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', THEME_COLORS[valida] || '#050805');

    renderAeroPaletas();
    renderPresetsExtras(valida);
  }

  window.renderSkinUI = () => {
    aplicarSkin(safeGet(SKIN_KEY, 'crt'));
  };

  window.acionarFlashTV = acionarFlashTV;

  document.querySelectorAll('#skinList button').forEach((b) => {
    b.addEventListener('click', () => {
      const s = b.dataset.skin;
      safeSet(SKIN_KEY, s);
      aplicarSkin(s);
      window.som?.('novo');
    });
  });

  $('aeroFundoSel')?.addEventListener('change', (e) => {
    safeSet(AERO_BUB_KEY, e.target.value);
    document.documentElement.dataset.aeroBubbles = e.target.value === 'none' ? 'off' : 'on';
    window.som?.('aba');
  });

  $('bitwaveModeSel')?.addEventListener('change', (e) => {
    safeSet(BW_MODE_KEY, e.target.value);
    document.documentElement.dataset.bwMode = e.target.value;
    acionarFlashTV();
  });

  // Gerador de bolhas SVG translúcidas (Frutiger Aero)
  const group = $('aeroBubblesGroup');
  if (group) {
    const bolhas = Array.from({ length: 16 }, () => ({
      x: Math.random() * 1000,
      y: Math.random() * 1000,
      r: 14 + Math.random() * 44,
      vy: 0.35 + Math.random() * 0.75,
      fase: Math.random() * Math.PI * 2
    }));
    const ns = 'http://www.w3.org/2000/svg';
    const els = bolhas.map((b) => {
      const c = document.createElementNS(ns, 'circle');
      c.setAttribute('r', b.r.toFixed(1));
      c.setAttribute('fill', 'url(#aeroBubbleGrad)');
      c.setAttribute('stroke', 'rgba(255,255,255,0.65)');
      c.setAttribute('stroke-width', '1.4');
      group.appendChild(c);
      return c;
    });
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const tick = (t) => {
      if (
        document.documentElement.dataset.skin === 'aero' &&
        document.documentElement.dataset.aeroBubbles !== 'off'
      ) {
        bolhas.forEach((b, i) => {
          b.y -= b.vy;
          if (b.y < -b.r * 2) {
            b.y = 1000 + b.r * 2;
            b.x = Math.random() * 1000;
          }
          const sway = Math.sin(t * 0.001 + b.fase) * 14;
          els[i].setAttribute('cx', (b.x + sway).toFixed(1));
          els[i].setAttribute('cy', b.y.toFixed(1));
        });
      }
      if (!reduced) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  // Paralaxe suave no fundo Aero
  addEventListener(
    'pointermove',
    (e) => {
      if (document.documentElement.dataset.skin !== 'aero') return;
      const px = (e.clientX / innerWidth - 0.5) * -18;
      const py = (e.clientY / innerHeight - 0.5) * -18;
      document.documentElement.style.setProperty('--px', `${px.toFixed(1)}px`);
      document.documentElement.style.setProperty('--py', `${py.toFixed(1)}px`);
    },
    { passive: true }
  );

  const sincronizarTudo = () => {
    const atual = safeGet(SKIN_KEY, 'crt');
    aplicarSkin(atual);
    if (atual !== 'crt') {
      $('crtThemeBox')?.classList.add('hidden');
      $('crtFundoBox')?.classList.add('hidden');
    }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', sincronizarTudo, { once: true });
  } else {
    sincronizarTudo();
  }
})();
