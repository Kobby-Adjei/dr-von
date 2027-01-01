// The part that pays attention: what did the student just do, and is it worth a word?
window.Watch = class {
  DANGER = /\b(delete|erase|remove|discard|factory reset|disconnect and delete|reset|restart|clear all|overwrite|format|empty trash)\b/i;
  constructor(o) { Object.assign(this, o); this.reset(); }
  reset() { this.step = null; this.pend = null; this.keys = 0; this.cells = 0; this.noteAt = 0; this.quiet = 0; this.wait = 0; this.warnAt = 0; this.changeAt = 0; this.since = 0; this.under = null; }
  clean(s) { return String(s || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim(); }
  like(a, b) { // the same word, give or take a letter read wrongly
    if (a === b) return true; if (Math.min(a.length, b.length) < 4 || Math.abs(a.length - b.length) > 2) return false; let p = Array.from({ length: b.length + 1 }, (_, i) => i); for (let i = 1; i <= a.length; i++) { const c = [i]; for (let j = 1; j <= b.length; j++) c.push(Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] !== b[j - 1]))); p = c; } return p[b.length] <= Math.max(1, Math.floor(Math.max(a.length, b.length) * .2));
  }
  setStep(s) { this.step = { do: String(s.do || '').slice(0, 200), avoid: (Array.isArray(s.avoid) ? s.avoid : []).slice(0, 6).map(a => String(a).trim()).filter(a => this.clean(a)), open: true }; this.quiet = 0; this.cells = 0; this.keys = 0; if (!this.pend?.hit) this.pend = null; }
  change(n, now = performance.now()) { if (now - this.changeAt > 1200) this.since = now; this.changeAt = now; this.cells += n; }
  typed(n, now = performance.now()) { this.keys += n; this.keyAt = now; }
  async click(p) {
    const now = performance.now(), hit = this.hit(p), u = this.under, near = u && Math.hypot(u.p.x - p.x, u.p.y - p.y) < .008 && now - u.t < 15000; const known = hit && this.called(hit); if (hit) this.good(hit); const mine = this.pend = { at: now, hit: !!hit, click: true, why: '' }; const n = known ? { text: known } : near ? u.n : await this.name(p).catch(() => null);
    mine.why = 'The student just clicked ' + (n ? `“${n.text.slice(0, 60)}”` : 'something without readable words') + (hit ? ', which is what you showed them.' : '.');
  }
  async rest(p) { // the pointer stopped somewhere. Is it about to do harm?
    const now = performance.now(), n = await this.name(p).catch(() => null); this.under = { p, n, t: now }; if (!n || this.hit(p) || now - this.warnAt < 6000) return; const t = this.clean(n.text); if (t.length > 42) return; // a sentence, not a button
    const s = this.step, wanted = s && (' ' + this.clean(s.do) + ' ').includes(' ' + t + ' '), listed = s?.open && s.avoid.find(a => { const c = this.clean(a); return this.like(t, c) || (!c.includes(' ') && this.like(this.clean(n.word), c)) || (c.length > 4 && (' ' + t + ' ').includes(' ' + c + ' ')); }); if (listed) { if (!this.like(t, this.clean(listed)) && n.small) n.box = n.small; n.text = listed; } if (wanted || !(listed || this.DANGER.test(t))) return;
    this.warnAt = now; this.warn(n); this.pend = { at: now, warn: true, why: `The student’s pointer is resting on “${n.text.slice(0, 60)}”. They have not clicked it. The app already showed a small warning there.` };
  }
  tick(now = performance.now()) {
    const calm = now - this.changeAt > 380, s = this.step?.open, gap = now - this.noteAt; if (this.wait && now > this.wait) this.wait = 0;
    if (!this.pend) { if (this.keys) { if (now - this.keyAt < 1700) return; if (s ? gap > 2500 : gap > 12000) this.pend = { at: now, why: 'The student typed something and paused.' }; else if (!s) this.keys = 0; }
      else if (this.cells >= 12 && (calm || now - this.since > 9000) && gap > (s ? 3000 + this.quiet * 3000 : 14000) && (s || !this.auto())) this.pend = { at: now, why: calm ? 'The screen changed.' : 'The screen keeps changing, something is running.' }; }
    const p = this.pend; if (!p || !p.why) return; const age = now - p.at; if (age > 20000) { this.pend = null; return; } if (!p.warn && p.click && age < (p.hit ? 350 : 450)) return; if (!p.warn && !(p.hit ? now - this.changeAt > 220 : calm) && age < (p.hit ? 800 : p.click ? 1500 : 2200)) return; if (p.click && !p.hit && !s && gap < 4000) return;
    if ((this.wait || !this.free()) && !(p.hit && (this.free() || age > 1300))) return; this.pend = null; this.keys = 0; this.cells = 0; this.noteAt = now; this.wait = now + 7000; this.note(this.words(p), p);
  }
  words(p) {
    const s = this.step; return `(A note from the app, the student did not speak. You are watching over their shoulder. ${p.why} ${s ? `Your last step for them was: “${s.do}”. ` : ''}A fresh picture was just sent. ` + (p.warn ? 'If that would be a mistake, warn them now in one short sentence and say where to go instead. If it is fine, call keep_watching and say nothing.' : s ? 'Judge from the picture, not from hope. Step done: say so in two to four words. If there is something new to look at, ask one short question about it. If not, give the next small step. Something else happened or went wrong: say what you see and how to fix it, in one sentence. Still under way: call keep_watching and say nothing.' : 'Only if you see an error or a mistake they have not noticed, say it in one sentence. Do not describe or explain what opened or changed. Otherwise call keep_watching and say nothing.') + ' Never ask whether they did it.)';
  }
  answered(silent) { this.wait = 0; if (silent) this.quiet = Math.min(6, this.quiet + 1); else if (this.step) { this.quiet = 0; if (this.noted && !this.fresh) this.step.open = false; } this.noted = false; }
};
