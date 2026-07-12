/**
 * sounds.js
 * موتور صدای بازی — تمام صداها با Web Audio API ساخته می‌شوند (بدون فایل صوتی خارجی)
 * این روش باعث می‌شود بازی کاملاً آفلاین کار کند و حجم پروژه پایین بماند.
 */

const Sound = {
  ctx: null,
  musicNodes: null,
  musicPlaying: false,
  unlocked: false,

  /** باید پس از اولین تعامل کاربر (لمس/کلیک) فراخوانی شود، طبق سیاست مرورگرها */
  unlock() {
    if (this.unlocked) return;
    this.unlocked = true;
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      if (this.ctx.state === "suspended") this.ctx.resume();
    } catch (e) {
      console.warn("Web Audio پشتیبانی نمی‌شود.", e);
    }
    if (typeof Game !== "undefined" && Game.state?.settings?.music) this.startMusic();
  },

  soundEnabled() {
    return Game.state?.settings?.sound !== false;
  },
  musicEnabled() {
    return Game.state?.settings?.music !== false;
  },

  /* ---------------- ابزار پایه ---------------- */

  _tone(freq, start, duration, { type = "sine", volume = 0.18, glideTo = null } = {}) {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (glideTo) osc.frequency.exponentialRampToValueAtTime(glideTo, start + duration);
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(start);
    osc.stop(start + duration + 0.05);
  },

  _playIfAllowed(fn) {
    if (!this.ctx || !this.soundEnabled()) return;
    fn();
  },

  /* ---------------- افکت‌ها ---------------- */

  click() {
    this._playIfAllowed(() => this._tone(520, this.ctx.currentTime, 0.06, { type: "square", volume: 0.08 }));
  },

  tileSelect() {
    this._playIfAllowed(() => this._tone(700 + Math.random() * 120, this.ctx.currentTime, 0.08, { type: "triangle", volume: 0.12 }));
  },

  correct() {
    this._playIfAllowed(() => {
      const t = this.ctx.currentTime;
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
        this._tone(f, t + i * 0.09, 0.22, { type: "triangle", volume: 0.16 });
      });
    });
  },

  wrong() {
    this._playIfAllowed(() => {
      const t = this.ctx.currentTime;
      this._tone(220, t, 0.28, { type: "sawtooth", volume: 0.14, glideTo: 110 });
    });
  },

  coin() {
    this._playIfAllowed(() => {
      const t = this.ctx.currentTime;
      this._tone(988, t, 0.1, { type: "square", volume: 0.13 });
      this._tone(1318, t + 0.07, 0.14, { type: "square", volume: 0.13 });
    });
  },

  levelUp() {
    this._playIfAllowed(() => {
      const t = this.ctx.currentTime;
      [392, 523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
        this._tone(f, t + i * 0.1, 0.3, { type: "triangle", volume: 0.15 });
      });
    });
  },

  chest() {
    this._playIfAllowed(() => {
      const t = this.ctx.currentTime;
      for (let i = 0; i < 6; i++) {
        this._tone(700 + i * 120, t + i * 0.05, 0.18, { type: "sine", volume: 0.1 });
      }
    });
  },

  wheelTick() {
    this._playIfAllowed(() => this._tone(300, this.ctx.currentTime, 0.03, { type: "square", volume: 0.07 }));
  },

  heartLost() {
    this._playIfAllowed(() => this._tone(160, this.ctx.currentTime, 0.35, { type: "sawtooth", volume: 0.1, glideTo: 80 }));
  },

  /* ---------------- موسیقی پس‌زمینه (loop آرام) ---------------- */

  startMusic() {
    if (!this.ctx || this.musicPlaying || !this.musicEnabled()) return;
    this.musicPlaying = true;

    const master = this.ctx.createGain();
    master.gain.value = 0.05;
    master.connect(this.ctx.destination);

    const pad = this.ctx.createOscillator();
    pad.type = "sine";
    pad.frequency.value = 261.6; // C4
    const pad2 = this.ctx.createOscillator();
    pad2.type = "sine";
    pad2.frequency.value = 329.6; // E4

    const lfo = this.ctx.createOscillator();
    lfo.frequency.value = 0.08;
    const lfoGain = this.ctx.createGain();
    lfoGain.gain.value = 0.02;
    lfo.connect(lfoGain).connect(master.gain);
    lfo.start();

    pad.connect(master);
    pad2.connect(master);
    pad.start();
    pad2.start();

    this.musicNodes = { master, pad, pad2, lfo };
  },

  stopMusic() {
    if (!this.musicPlaying || !this.musicNodes) return;
    Object.values(this.musicNodes).forEach(node => {
      try { node.stop ? node.stop() : node.disconnect(); } catch (e) {}
    });
    this.musicPlaying = false;
    this.musicNodes = null;
  },

  toggleMusic(enabled) {
    if (enabled) this.startMusic();
    else this.stopMusic();
  }
};
