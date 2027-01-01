// The gestures, as lines. The drawing layer paints them, and his eye uses the same lines to ignore his own ink.
window.Shapes = (() => {
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), padX = w => clamp(w * .12, 8, 26), padY = h => clamp(h * .2, 6, 20);
  const curve = (a, c, b, n = 16) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, u = 1 - t; return [u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]]; });
  const head = (from, tip, s = 15) => { const a = Math.atan2(tip[1] - from[1], tip[0] - from[0]); return [[tip[0] - s * Math.cos(a - .55), tip[1] - s * Math.sin(a - .55)], tip, [tip[0] - s * Math.cos(a + .55), tip[1] - s * Math.sin(a + .55)]]; };
  // m: {x,y,w,h,style} in points, s: {w,h} of the screen. Answers with lines around 0,0 = the left top of the thing.
  function lines(m, s) {
    const { w, h } = m; if (m.style === 'highlight' || m.style === 'point' || (m.style === 'spotlight' && m.dim)) return []; // the light itself is enough
    if (m.style === 'underline') return [Array.from({ length: 13 }, (_, i) => [-4 + (w + 8) * i / 12, h + 6 + Math.sin(i * 1.3) * 1.3])];
    if (m.style === 'box') { const a = -10, b = -8, c = w + 10, d = h + 8, r = 8; return [[[a + r, b], [c - r, b], [c, b + r], [c, d - r], [c - r, d], [a + r, d], [a, d - r], [a, b + r], [a + r, b]]]; }
    if (m.style === 'arrow') { const up = m.y + h + 90 > s.h, side = m.x < 90 ? 1 : -1, x = clamp(w * (side < 0 ? .25 : .75), 6, w), tip = [x, up ? -7 : h + 7], far = up ? -74 : h + 74, mid = [x + side * 8, up ? -50 : h + 50], p = curve([x + side * 62, far], mid, tip); return [p, head(p.at(-3), tip)]; }
    const px = padX(w), py = padY(h), p = []; for (let i = 0; i <= 44; i++) { const t = -2.2 + i / 44 * 7, k = 1 + .035 * Math.sin(t * 1.7) + i * .0011; p.push([w / 2 + Math.cos(t) * (w / 2 + px) * k, h / 2 + Math.sin(t) * (h / 2 + py) * k]); } return [p];
  }
  // from one thing to another: "this goes into that"
  function link(a, b) {
    const ca = [a.x + a.w / 2, a.y + a.h / 2], cb = [b.x + b.w / 2, b.y + b.h / 2], dx = cb[0] - ca[0], dy = cb[1] - ca[1], flat = Math.abs(dy) < (a.h + b.h) / 2 + 24; let p, q, c;
    if (flat) { const r = dx > 0; p = [r ? a.x + a.w + 14 : a.x - 14, ca[1]]; q = [r ? b.x - 15 : b.x + b.w + 15, cb[1]]; c = [(p[0] + q[0]) / 2, Math.min(p[1], q[1]) - 34]; if (Math.abs(q[0] - p[0]) < 60) c[1] = (p[1] + q[1]) / 2; }
    else { const d = dy > 0, far = Math.max(a.x + a.w, b.x + b.w) + 26 + Math.min(60, Math.abs(dy) * .2); p = [a.x + a.w + 13, ca[1]]; q = [b.x + b.w + 15, cb[1]]; c = [far + 34, (p[1] + q[1]) / 2]; } const l = curve(p, c, q, 24); return [l, head(l.at(-3), q)];
  }
  const NAMES = ['circle', 'underline', 'highlight', 'box', 'arrow', 'spotlight', 'point'], OTHER = { circle: 'arrow', arrow: 'circle', underline: 'highlight', highlight: 'underline' }; // point: no ink at all, he stands beside it with an open hand
  // What makes this easiest to see? m: its size in points, s: the screen, a: what he asked for and what it is. A circle says "click here", so it stays rare.
  function pick(m, s, a = {}) {
    const asked = a.style === 'none' ? 'point' : NAMES.includes(a.style) ? a.style : '', big = m.w * m.h > s.w * s.h * .1 || (m.w > 170 && m.h > 170), tiny = Math.max(m.w, m.h) <= 24, click = /\b(click|press|open|choose|pick|select|tap|tick|hit|run|close)\b/i.test(a.do || ''), again = a.circled && !a.number;
    if (asked && !(big && ['circle', 'underline', 'highlight', 'arrow'].includes(asked)) && !(asked === 'circle' && again) && !(asked === 'point' && !a.walked)) return asked;
    const k = big ? (a.walked ? 'point' : 'box') : a.to ? 'box' : !a.text && tiny ? 'arrow' : click ? (again ? 'arrow' : 'circle') : a.text ? (m.w > 260 ? 'highlight' : 'underline') : Math.max(m.w, m.h) > 150 ? 'box' : again ? 'arrow' : 'circle';
    return !click && a.last?.length > 1 && a.last.slice(-2).every(l => l === k) ? OTHER[k] || k : k; // not the same a third time
  }
  const path = ls => ls.map(l => 'M' + l.map(p => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L')).join('');
  const badge = () => [-16, -15]; // on the corner, so it covers neither this word nor the one before it
  const left = (a, b) => !(Math.abs(b.y + b.h / 2 - a.y - a.h / 2) < (a.h + b.h) / 2 + 24 && b.x > a.x); // the arrow comes in from the right, so the label goes left
  return { lines, link, path, badge, left, padX, pick, NAMES };
})();
