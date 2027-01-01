// Finds words in what was read from the screen, forgiving small reading mistakes.
(root => {
  const soft = c => ({ 0: 'o', '1': 'l', i: 'l', '|': 'l', 5: 's', '$': 's' }[c] || c), clean = s => [...s.toLowerCase()].filter(c => /[\p{L}\p{N}|$]/u.test(c)).map(soft).join('');
  // The line as each word sees it: everything about its own size, at its own height. One tall icon can then never glue two lines together.
  function lines(words) { const out = new Map(); for (const a of words) { if (!clean(a.text)) continue; const w = words.filter(b => { const c = b.y + b.h / 2; return c > a.y - a.h * .15 && c < a.y + a.h * 1.15 && b.h < a.h * 1.9; }).sort((p, q) => p.x - q.x); out.set(w.map(b => words.indexOf(b)).join(), { w }); } return [...out.values()]; }
  function findWords(words, want, near) {
    const q = clean(want); if (!q) return null; const hits = [];
    for (const l of lines(words)) {
      let s = ''; const map = []; for (const w of l.w) { const n = [...w.text].length; [...w.text].forEach((c, i) => { const k = clean(c); if (k) { s += k; map.push([w, i / n, (i + 1) / n]); } }); }
      // best place for q inside s: edit distance where the start and the end are free
      let prev = Array.from({ length: s.length + 1 }, (_, j) => [0, j]); for (let i = 1; i <= q.length; i++) { const cur = [[i, 0]]; for (let j = 1; j <= s.length; j++) { const o = [[prev[j - 1][0] + (q[i - 1] !== s[j - 1]), prev[j - 1][1]], [prev[j][0] + 1, prev[j][1]], [cur[j - 1][0] + 1, cur[j - 1][1]]]; cur.push(o.reduce((a, b) => b[0] < a[0] ? b : a)); } prev = cur; }
      const ok = q.length < 5 ? 0 : Math.floor(q.length * .2); let best = Math.min(...prev.slice(1).map(p => p[0])); if (!(best <= ok)) continue;
      prev.forEach(([d, from], to) => { if (d !== best || to <= from) return; const a = map[from], b = map[to - 1], part = map.slice(from, to).map(m => m[0]), x = a[0].x + a[0].w * a[1], r = b[0].x + b[0].w * b[2], y = Math.min(...part.map(w => w.y)), e = Math.max(...part.map(w => w.y + w.h)), whole = (from === 0 || map[from - 1][0] !== a[0]) && (to === s.length || map[to][0] !== b[0]); hits.push({ x, y, w: r - x, h: e - y, d: best + (whole ? 0 : .5) }); });
    }
    const far = h => near ? Math.hypot(h.x + h.w / 2 - near.x - near.w / 2, h.y + h.h / 2 - near.y - near.h / 2) : 0; hits.sort((a, b) => a.d - b.d || far(a) - far(b)); return hits[0] || null;
  }
  root.findWords = findWords;
})(typeof module === 'object' ? module.exports : window);
