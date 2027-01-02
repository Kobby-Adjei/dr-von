/**
 * Microphone in, voice out.
 * The playback queue is changed from "audio-streamer.ts" in google-gemini/live-api-web-console.
 * Copyright 2024 Google LLC. Licensed under the Apache License, Version 2.0.
 * Changes: plain JavaScript, every block is scheduled directly, a mouth level for Dr. Von, instant cut-off.
 */
window.Mic = class {
  constructor(onBlock, rate = 16000) { this.onBlock = onBlock; this.rate = rate; this.muted = false; }
  async start() {
    this.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    this.ctx = new AudioContext({ sampleRate: this.rate }); await this.ctx.audioWorklet.addModule('mic-worklet.js');
    this.node = new AudioWorkletNode(this.ctx, 'mic'); this.node.port.onmessage = e => { if (!this.muted) this.onBlock(new Uint8Array(e.data.b), e.data.loud); };
    this.ctx.createMediaStreamSource(this.stream).connect(this.node);
  }
  stop() { this.stream?.getTracks().forEach(t => t.stop()); this.ctx?.close().catch(() => {}); this.stream = this.ctx = null; }
};
// The live voice stops for any sound it takes for speech, and the rest of that answer is lost. So while he talks, it only hears the microphone when the student really speaks:
// clearly louder than the room and than his own voice, for a moment. A short piece from just before is sent along, so the first word is not missing.
window.Gate = class {
  floor = .004; past = []; near = []; openTill = 0; spokeAt = -1e9;
  pass(u, loud, busy, own = 0, now = performance.now()) { // gives the blocks to send. own: how loud he is right now, 0 to 1
    if (!busy) this.floor += (loud - this.floor) * (loud < this.floor ? .2 : .004); const on = loud > Math.max(.02, Math.min(.06, this.floor * 4)) + (busy ? Math.min(.03, own * .03) : 0);
    this.near.push(on); if (this.near.length > 7) this.near.shift(); if (this.near.filter(Boolean).length >= 5) { this.spokeAt = now; this.openTill = now + 800; }
    if (!busy || now < this.openTill) { const l = [...this.past, u]; this.past = []; return l; }
    this.past.push(u); if (this.past.length > 10) this.past.shift(); return [new Uint8Array(u.length)]; // quiet, so the line keeps its rhythm
  }
  spoke(ms = 2500, now = performance.now()) { return now - this.spokeAt < ms; }
};
window.Speaker = class {
  constructor() { this.ctx = new AudioContext({ sampleRate: 24000 }); this.an = this.ctx.createAnalyser(); this.an.fftSize = 512; this.an.connect(this.ctx.destination); this.live = new Set(); this.next = 0; this.wave = new Float32Array(512); }
  play(bytes) {
    const n = bytes.length >> 1; if (!n) return; const v = new DataView(bytes.buffer, bytes.byteOffset), b = this.ctx.createBuffer(1, n, 24000), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = v.getInt16(i * 2, true) / 32768;
    const s = this.ctx.createBufferSource(); s.buffer = b; s.connect(this.an); const at = Math.max(this.next, this.ctx.currentTime + (this.live.size ? 0 : .18)); s.start(at); this.next = at + b.duration; this.live.add(s); s.onended = () => this.live.delete(s);
  }
  tick() { const c = this.ctx, o = c.createOscillator(), g = c.createGain(), t = c.currentTime; o.frequency.setValueAtTime(880, t); o.frequency.setValueAtTime(1320, t + .07); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.12, t + .01); g.gain.exponentialRampToValueAtTime(.0001, t + .22); o.connect(g).connect(c.destination); o.start(t); o.stop(t + .24); } // the small "yes, that one" sound
  cut() { for (const s of this.live) { s.onended = null; try { s.stop(); } catch {} } this.live.clear(); this.next = 0; }
  get talking() { return this.live.size > 0; }
  level() { if (!this.live.size) return 0; this.an.getFloatTimeDomainData(this.wave); let m = 0; for (const x of this.wave) m += x * x; return Math.min(1, Math.sqrt(m / this.wave.length) * 5); }
  close() { this.cut(); this.ctx.close().catch(() => {}); }
};
