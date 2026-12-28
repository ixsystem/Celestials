    (function () {
      let ctx = null;
      const NOTAS_CRT = {
        aba: [660],
        novo: [523, 784],
        passar: [220],
        curtir: [880],
        msg: [880, 1175],
        match: [523, 659, 784, 1047, 784, 1047],
        derrota: [392, 330, 262, 196]
      };
      // Acordes e arpejos cristalinos/aquáticos inspirados em Windows Vista / Wii / Frutiger Aero
      const NOTAS_AERO = {
        aba: [{ f: 659.25, t: 0, d: 0.14, g: 0.045, s: 880 }],
        novo: [{ f: 523.25, t: 0, d: 0.22, g: 0.05 }, { f: 783.99, t: 0.08, d: 0.26, g: 0.045 }, { f: 1046.5, t: 0.16, d: 0.34, g: 0.04 }],
        passar: [{ f: 440, t: 0, d: 0.18, g: 0.04, s: 293.66 }],
        curtir: [{ f: 587.33, t: 0, d: 0.18, g: 0.045 }, { f: 880, t: 0.07, d: 0.28, g: 0.045 }],
        msg: [{ f: 783.99, t: 0, d: 0.24, g: 0.05 }, { f: 1174.66, t: 0.1, d: 0.36, g: 0.045 }],
        match: [
          { f: 523.25, t: 0, d: 0.45, g: 0.05 },
          { f: 659.25, t: 0.09, d: 0.45, g: 0.045 },
          { f: 783.99, t: 0.18, d: 0.48, g: 0.045 },
          { f: 1046.5, t: 0.27, d: 0.65, g: 0.05 },
          { f: 1318.5, t: 0.38, d: 0.72, g: 0.035 }
        ],
        derrota: [
          { f: 440, t: 0, d: 0.28, g: 0.045 },
          { f: 392, t: 0.14, d: 0.28, g: 0.04 },
          { f: 329.63, t: 0.28, d: 0.42, g: 0.035 }
        ]
      };

      window.som = (tipo) => {
        try {
          if (localStorage.getItem('celestials_som') !== '1') return;
          ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
          if (ctx.state === 'suspended') ctx.resume();

          const isAero = document.documentElement.dataset.skin === 'aero';
          if (isAero && NOTAS_AERO[tipo]) {
            NOTAS_AERO[tipo].forEach((n) => {
              const now = ctx.currentTime + n.t;
              const o1 = ctx.createOscillator();
              const o2 = ctx.createOscillator();
              const g = ctx.createGain();
              o1.type = 'sine';
              o2.type = 'triangle';
              o1.frequency.setValueAtTime(n.f, now);
              o2.frequency.setValueAtTime(n.f * 2, now);
              if (n.s) {
                o1.frequency.exponentialRampToValueAtTime(n.s, now + n.d);
                o2.frequency.exponentialRampToValueAtTime(n.s * 2, now + n.d);
              }
              const g2 = ctx.createGain();
              g2.gain.value = 0.22;

              g.gain.setValueAtTime(0.0001, now);
              g.gain.exponentialRampToValueAtTime(n.g, now + 0.018);
              g.gain.exponentialRampToValueAtTime(0.0001, now + n.d);

              o1.connect(g);
              o2.connect(g2);
              g2.connect(g);
              g.connect(ctx.destination);

              o1.start(now); o2.start(now);
              o1.stop(now + n.d + 0.02); o2.stop(now + n.d + 0.02);
            });
          } else if (NOTAS_CRT[tipo]) {
            NOTAS_CRT[tipo].forEach((f, i) => {
              const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + i * 0.11;
              o.type = 'square'; o.frequency.value = f; g.gain.value = 0.04;
              o.connect(g); g.connect(ctx.destination); o.start(t);
              o.stop(t + (tipo === 'match' && i === 5 ? 0.35 : 0.09));
            });
          }
        } catch (_) {}
      };
    })();
  
