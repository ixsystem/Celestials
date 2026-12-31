(function () {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const FUNDO_KEY = 'celestials_crt_fundo';

  let rafId = null, resizeBound = false;
  const lerFundo = () => { try { return localStorage.getItem(FUNDO_KEY) || 'estrelas'; } catch { return 'estrelas'; } };
  const pararFundo = () => { if (rafId) { cancelAnimationFrame(rafId); rafId = null; } };

    function iniciarFundo(modo) {
    pararFundo();
    const canvas = $('crt-bg-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    if ((document.documentElement.dataset.skin || 'crt') !== 'crt') { ctx.clearRect(0, 0, canvas.width, canvas.height); return; }
    const resize = () => { canvas.width = window.innerWidth; canvas.height = window.innerHeight; };
    resize();
    if (!resizeBound) { resizeBound = true; window.addEventListener('resize', resize, { passive: true }); }
    if (modo === 'nenhum') return ctx.clearRect(0, 0, canvas.width, canvas.height);

    const KAOMOJIS = ['(=^･ω･^=)', '(=①ω①=)', '(^・x・^)', '(=^-ω-^=)', '(=^･^=)', 'ฅ^•ﻌ•^ฅ', '(=｀ω´=)'];
    const CORACOES = ['♥', '♡', '★', '☆', '✧', '✦', '⋆', '˚'];
    const CODIGOS = '01アイウエオカキクケコサシスセソ<>/{}[]#$%*+=⛧';

    const cols = Math.max(12, Math.floor(canvas.width / 18));
    const drops = Array.from({ length: cols }, () => Math.random() * 40);
    const stars = Array.from({ length: 55 }, () => ({ x: Math.random(), y: Math.random(), p: Math.random() * 6.28 }));
    const gatos = Array.from({ length: 14 }, () => ({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      vy: 0.25 + Math.random() * 0.45,
      fase: Math.random() * Math.PI * 2,
      txt: KAOMOJIS[Math.floor(Math.random() * KAOMOJIS.length)]
    }));
    const simbolos = Array.from({ length: 28 }, () => ({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      vy: 0.35 + Math.random() * 0.65,
      fase: Math.random() * Math.PI * 2,
      size: 12 + Math.floor(Math.random() * 10),
      txt: CORACOES[Math.floor(Math.random() * CORACOES.length)]
    }));

    const tick = (t) => {
      if ((document.documentElement.dataset.skin || 'crt') !== 'crt') return pararFundo();
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const cor = getComputedStyle(document.documentElement).getPropertyValue('--green-main').trim() || '#93ba94';
      ctx.fillStyle = cor; ctx.strokeStyle = cor;
      if (modo === 'chuva') {
        ctx.globalAlpha = 0.28; ctx.font = '13px Space Mono, monospace';
        for (let i = 0; i < cols; i++) {
          const ch = CODIGOS[(i * 7 + Math.floor(t * 0.015 + drops[i])) % CODIGOS.length];
          ctx.fillText(ch, i * 18, drops[i] * 16);
          drops[i] += 0.35; if (drops[i] * 16 > canvas.height) drops[i] = 0;
        }
      } else if (modo === 'kaomoji') {
        ctx.font = '14px Space Mono, monospace';
        gatos.forEach((g) => {
          g.y -= g.vy;
          if (g.y < -24) { g.y = canvas.height + 24; g.x = Math.random() * canvas.width; g.txt = KAOMOJIS[Math.floor(Math.random() * KAOMOJIS.length)]; }
          ctx.globalAlpha = 0.24 + 0.14 * Math.sin(t * 0.002 + g.fase);
          ctx.fillText(g.txt, g.x + Math.sin(t * 0.001 + g.fase) * 12, g.y);
        });
      } else if (modo === 'coracoes') {
        simbolos.forEach((s) => {
          s.y -= s.vy;
          if (s.y < -24) { s.y = canvas.height + 24; s.x = Math.random() * canvas.width; s.txt = CORACOES[Math.floor(Math.random() * CORACOES.length)]; }
          ctx.font = `${s.size}px Space Mono, monospace`;
          ctx.globalAlpha = 0.22 + 0.2 * (0.5 + 0.5 * Math.sin(t * 0.003 + s.fase));
          ctx.fillText(s.txt, s.x + Math.sin(t * 0.0015 + s.fase) * 10, s.y);
        });
      } else if (modo === 'estrelas') {
        stars.forEach((s) => { ctx.globalAlpha = 0.2 + 0.55 * (0.5 + 0.5 * Math.sin(t * 0.002 + s.p)); ctx.fillRect(s.x * canvas.width, s.y * canvas.height, 2, 2); });
      } else if (modo === 'grade') {
        ctx.globalAlpha = 0.16;
        for (let x = 0; x < canvas.width; x += 32) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, canvas.height); ctx.stroke(); }
        for (let y = 0; y < canvas.height; y += 32) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(canvas.width, y); ctx.stroke(); }
      }
      ctx.globalAlpha = 1;
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
  }
  $('fundoSel')?.addEventListener('change', (e) => {
    try { localStorage.setItem(FUNDO_KEY, e.target.value); } catch {}
    iniciarFundo(e.target.value);
  });

  document.addEventListener('DOMContentLoaded', () => {
    if ($('fundoSel')) $('fundoSel').value = lerFundo();
    iniciarFundo(lerFundo());
  });

  setInterval(() => {
    const skin = document.documentElement.dataset.skin || 'crt';
    if (skin === 'crt' && !rafId) iniciarFundo(lerFundo());
    else if (skin !== 'crt' && rafId) pararFundo();
  }, 1800);
})();
