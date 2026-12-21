// Effets sonores (fabriqués par le téléphone, aucun fichier) et musique de fond
// (une musique du dossier musiques/ au hasard). Chacun a son bouton en haut de l'écran.
(() => {
  const KEY = 'dbz_sound';
  const MUSIC_KEY = 'dbz_music';
  const MUSIC_VOL = 0.32; // la musique reste sous les effets sonores
  const TRACKS = window.DBZ_MUSIQUES || [];
  let on = localStorage.getItem(KEY) !== 'off';
  let musicOn = localStorage.getItem(MUSIC_KEY) !== 'off';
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
  const wake = () => { if (on || musicOn) ready(); startMusic(); };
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
    // Achat d'une boule de cristal : deux notes brillantes
    coin(t) {
      tone(988, t, 0.12, { type: 'square', lp: 3000, vol: 0.09 });
      tone(1319, t + 0.08, 0.45, { type: 'square', lp: 3000, vol: 0.09 });
      tone(2637, t + 0.1, 0.3, { vol: 0.03 });
    },
    // Transformation : l'énergie monte, puis explose
    power(t) {
      tone(90, t, 1.3, { type: 'sawtooth', lp: 900, vol: 0.12, to: 420, attack: 0.5 });
      tone(135, t, 1.3, { type: 'sawtooth', lp: 900, vol: 0.06, to: 630, attack: 0.5 });
      whoosh(t, 1.3, 150, 4000, 0.18);
      whoosh(t + 1.25, 0.9, 3000, 200, 0.22);
      [261.63, 329.63, 392, 523.25, 659.25].forEach((f) => tone(f, t + 1.25, 1.4, { type: 'triangle', vol: 0.1 }));
      tone(1046.5, t + 1.3, 1.2, { vol: 0.06 });
    },
    // Invocation de Shenron : grondement, tonnerre, accord grave
    summon(t) {
      tone(55, t, 2.4, { type: 'sawtooth', lp: 300, vol: 0.16, attack: 0.8 });
      tone(82.4, t + 0.3, 2.1, { type: 'sawtooth', lp: 300, vol: 0.1, attack: 0.8 });
      whoosh(t + 1.1, 1.4, 2500, 90, 0.3);
      [146.83, 220, 293.66, 349.23].forEach((f, i) => tone(f, t + 1.4 + i * 0.05, 2, { type: 'triangle', vol: 0.09 }));
    },
  };

  // ---------- Musique ----------
  let audio = null;
  let musicGain = null;
  let current = -1;
  let broken = false;
  let stopTimer = null;

  function pick() {
    if (TRACKS.length < 2) return 0;
    let i;
    do i = Math.floor(Math.random() * TRACKS.length); while (i === current);
    return i;
  }
  function load(i) { current = i; broken = false; audio.src = TRACKS[i]; }

  function setVol(v, smooth) {
    if (musicGain) {
      const t = ctx.currentTime;
      musicGain.gain.cancelScheduledValues(t);
      musicGain.gain.setValueAtTime(musicGain.gain.value, t);
      musicGain.gain.linearRampToValueAtTime(v, t + (smooth ? 0.8 : 0.05));
    } else audio.volume = v;
  }

  function startMusic() {
    if (!musicOn || !TRACKS.length || document.hidden) return;
    if (!ready()) return;
    clearTimeout(stopTimer);
    if (!audio) {
      audio = new Audio();
      audio.preload = 'auto';
      // Le morceau fini, on en prend un autre au hasard.
      audio.addEventListener('ended', () => { load(pick()); audio.play().catch(() => {}); });
      // Fichier introuvable ou pas de réseau : on réessaiera au prochain toucher, avec un autre.
      audio.addEventListener('error', () => { broken = true; });
      try {
        // On passe par le moteur audio pour régler le volume (l'iPhone ignore audio.volume).
        musicGain = ctx.createGain();
        musicGain.gain.value = 0;
        ctx.createMediaElementSource(audio).connect(musicGain);
        musicGain.connect(ctx.destination);
      } catch { musicGain = null; }
      load(pick());
    } else if (broken) {
      load(pick());
    }
    if (!audio.paused) { setVol(MUSIC_VOL, true); return; }
    audio.play().then(() => setVol(MUSIC_VOL, true)).catch(() => {});
  }

  function stopMusic(now) {
    if (!audio || audio.paused) return;
    setVol(0, !now);
    clearTimeout(stopTimer);
    if (now) audio.pause();
    else stopTimer = setTimeout(() => audio.pause(), 850);
  }

  // Appli en arrière-plan : la musique s'arrête, elle reprend au retour.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stopMusic(true);
    else if (audio) startMusic();
  });

  window.DBZ_SOUND = {
    get on() { return on; },
    get musicOn() { return musicOn; },
    get hasMusic() { return TRACKS.length > 0; },
    get musicState() { return audio ? { track: TRACKS[current], playing: !audio.paused, time: Math.round(audio.currentTime), vol: musicGain ? +musicGain.gain.value.toFixed(2) : audio.volume } : null; },
    toggleMusic() {
      musicOn = !musicOn;
      localStorage.setItem(MUSIC_KEY, musicOn ? 'on' : 'off');
      if (musicOn) startMusic(); else stopMusic(false);
      return musicOn;
    },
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
