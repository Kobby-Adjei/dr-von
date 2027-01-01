// The Doer: his frames, his gestures, and which one fits right now. doer.webp has 12 rows of 8 pictures, each 192 by 208.
window.Doer = class Doer {
  static W = 192; static H = 208;
  // [row, frames in order, milliseconds for each, seconds it lasts when he is asked for it]. hold: stay on the last frame.
  static ACTS = {
    idle: [0, [0, 1, 0, 2, 4, 0, 5, 6], 700], right: [1, [0, 1, 2, 3, 4, 5, 6, 7], 85], left: [2, [0, 1, 2, 3, 4, 5, 6, 7], 85], talk: [8, [0, 1, 3, 0, 4, 1], 620], work: [7, [0, 2, 4, 3, 5], 520],
    wave: [3, [0, 1, 2, 1, 2, 1, 2, 3], 190, 1.6], cheer: [4, [0, 1, 2, 3, 4], 120, 1.8], shrug: [5, [0, 6, 5, 5, 5, 5, 6, 7], 260, 2.1], catch_breath: [5, [1, 4, 4, 4, 4, 4, 1], 380, 2.7], crouch: [5, [1, 3, 3, 3, 3, 3, 3, 1], 340, 2.7],
    sit: [6, [0, 1, 0, 3, 5, 0], 1100, 7], wait: [6, [0, 3, 2, 2, 4, 5], 1500, 9], think: [7, [0, 2, 2, 2, 5], 620, 3.1], arms_crossed: [7, [3], 400, 3], hands_on_hips: [8, [4], 400, 3], turn_around: [7, [0, 1, 1, 1, 0], 420, 2.1],
    nod: [9, [3, 5, 7, 5, 3, 5, 7, 5, 3], 120, 1.1], look_up: [9, [2, 1, 0, 0, 0, 0, 1, 2], 240, 2], look_down: [9, [4, 5, 6, 7, 7, 7, 7, 6, 5], 220, 2], facepalm: [10, [0, 1, 2, 3, 3, 3, 2, 1, 0], 270, 2.4], present: [11, [0, 2, 2, 1, 2, 5], 420, 4],
  };
  static NAMES = Object.keys(Doer.ACTS).filter(k => Doer.ACTS[k][3]);
  constructor(box, mood) { this.mood = mood; this.calm = matchMedia('(prefers-reduced-motion:reduce)'); this.el = document.createElement('i'); this.el.id = 'doer'; box.append(this.el); this.now = ''; this.show('idle'); }
  play(name, { flip = false, ms } = {}) { const a = Doer.ACTS[name]; if (!a) return false; this.until = performance.now() + (ms || (a[3] || 2) * 1000); this.asked = name; this.flip = flip; this.show(name, true); return true; }
  rest() { this.until = 0; }
  show(name, again) { if (this.now === name && !again) return; this.now = name; this.t0 = performance.now(); this.cell = ''; }
  tick(level = 0) { // called for every picture: choose the act, then the frame
    const t = performance.now(), busy = t < (this.until || 0); if (!busy) { this.flip = false; this.show(this.mood()); } const [row, f, ms] = Doer.ACTS[this.now], col = this.calm.matches && f.length > 1 ? f[Math.min(2, f.length - 1)] : f[Math.floor((t - this.t0) / ms) % f.length], cell = `${col},${row},${this.flip}`;
    if (cell !== this.cell) { this.cell = cell; this.el.style.backgroundPosition = `${-col * Doer.W}px ${-row * Doer.H}px`; } const hop = this.calm.matches ? 0 : this.now === 'cheer' ? -Math.abs(Math.sin((t - this.t0) / 190)) * 9 : ['left', 'right'].includes(this.now) ? -Math.abs(Math.sin((t - this.t0) / 110)) * 3 : -level * 3, to = `translateY(${hop.toFixed(1)}px)${this.flip ? ' scaleX(-1)' : ''}`; if (to !== this.at) this.el.style.transform = this.at = to;
  }
};
