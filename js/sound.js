// Effets sonores, fabriqués directement par le téléphone (aucun fichier à charger).
// Utilisation : DBZ_SOUND.play('right'). Le bouton du haut les coupe ou les remet.
(() => {
  const KEY = 'dbz_sound';
  let on = localStorage.getItem(KEY) !== 'off';
  let ctx = null;
  let out = null;

  function ready() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      const comp = ctx.createDynamicsCompressor();
      out = ctx.createGain();
      out.gain.value = 0.55;
      out.connect(comp);
      comp.connect(ctx.destination);
    }
    if (ctx.state !== 'running') ctx.resume();
    return ctx;
  }

  // Les téléphones n'autorisent le son qu'après un premier toucher : on l'active à ce moment-là.
  const wake = () => { if (on) ready(); };
  ['pointerdown', 'touchend', 'keydown'].forEach((e) => window.addEventListener(e, wake, { capture: true, passive: true }));

  function tone(freq, t, dur, o = {}) {
    const osc = ctx.createOscillator();
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(freq, t);
    if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(o.vol ?? 0.2, t + (o.attack ?? 0.01));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let node = osc;
    if (o.lp) {
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass'; f.frequency.value = o.lp;
      osc.connect(f); node = f;
    }
    node.connect(g); g.connect(out);
    osc.start(t); osc.stop(t + dur + 0.05);
  }

  let noiseBuf = null;
  function whoosh(t, dur, from, to, vol) {
    if (!noiseBuf) {
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass'; f.Q.value = 1.4;
    f.frequency.setValueAtTime(from, t);
    f.frequency.exponentialRampToValueAtTime(to, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + dur * 0.4);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(out);
    src.start(t); src.stop(t + dur + 0.05);
  }

  const SOUNDS = {
    // Petit clic (onglets, bouton son)
    tap(t) { tone(620, t, 0.07, { type: 'triangle', vol: 0.12, to: 420 }); },
    // Ouverture d'une question : souffle léger
    open(t) { whoosh(t, 0.28, 250, 1400, 0.16); },
    // Question encore fermée : petit choc sourd
    locked(t) { tone(150, t, 0.16, { vol: 0.3, to: 85 }); },
    // Les 4 réponses apparaissent : un souffle, puis un « pop » par réponse
    reveal(t) {
      whoosh(t, 0.32, 300, 2600, 0.2);
      [660, 740, 830, 990].forEach((f, k) => tone(f, t + 0.06 + k * 0.11, 0.12, { type: 'triangle', vol: 0.12 }));
    },
    // Bonne réponse : arpège qui monte, puis des étincelles
    right(t) {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
        tone(f, t + i * 0.075, 0.4, { type: 'triangle', vol: 0.2 });
        tone(f * 2, t + i * 0.075, 0.25, { vol: 0.05 });
      });
      tone(1046.5, t + 0.3, 0.9, { type: 'triangle', vol: 0.16 });
      tone(1567.98, t + 0.3, 0.9, { vol: 0.08 });
      [2093, 2637, 3136, 2349, 2794].forEach((f, i) => tone(f, t + 0.38 + i * 0.07, 0.12, { vol: 0.045 }));
    },
    // Raté : deux notes qui descendent, sans agresser
    wrong(t) {
      tone(330, t, 0.22, { type: 'square', lp: 900, vol: 0.13, to: 300 });
      tone(247, t + 0.2, 0.5, { type: 'square', lp: 700, vol: 0.13, to: 185 });
    },
    // Nouvelle boule débloquée sur le chemin : carillon
    unlock(t) {
      tone(880, t, 1.1, { vol: 0.13 });
      tone(880 * 2.76, t, 0.45, { vol: 0.03 });
      tone(1318.5, t + 0.1, 1.2, { vol: 0.12 });
      tone(1318.5 * 2.76, t + 0.1, 0.4, { vol: 0.025 });
    },
    // « C'est parti » : montée d'énergie
    start(t) {
      tone(180, t, 0.55, { type: 'sawtooth', lp: 1400, vol: 0.08, to: 720, attack: 0.2 });
      whoosh(t, 0.55, 200, 3000, 0.12);
      [392, 523.25, 659.25, 783.99].forEach((f, i) => tone(f, t + 0.5 + i * 0.06, 0.5, { type: 'triangle', vol: 0.16 }));
    },
  };

  window.DBZ_SOUND = {
    get on() { return on; },
    play(name) {
      if (!on || !SOUNDS[name]) return;
      try {
        if (!ready()) return;
        SOUNDS[name](ctx.currentTime + 0.02);
      } catch { /* pas de son, tant pis */ }
    },
    toggle() {
      on = !on;
      localStorage.setItem(KEY, on ? 'on' : 'off');
      if (on) this.play('tap');
      return on;
    },
  };
})();
