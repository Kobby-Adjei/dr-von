// Finds words in what was read from the screen, forgiving small reading mistakes.
(root => {
  const soft = c => ({ 0: 'o', '@': 'o', '1': 'l', i: 'l', '|': 'l', 5: 's', '$': 's', '“': '"', '”': '"', '‘': "'", '’': "'", '–': '-', '—': '-' }[c] || c), letter = c => /[\p{L}\p{N}|$@]/u.test(c), M = .3; // M: what a wrong bracket or comma costs, a wrong letter costs 1
  const chars = s => [...s].filter(c => c.trim()).map(raw => ({ raw, c: soft(raw.toLowerCase()), l: letter(raw) })), cost = a => a.l ? 1 : M, swap = (a, b) => a.c === b.c ? (a.raw === b.raw || soft(a.raw) === soft(b.raw) ? 0 : .05) : a.l && b.l ? 1 : a.l === b.l || /^([[\](){}!/\\][lctfj]|[lctfj][[\](){}!/\\])$/.test(a.c + b.c) ? M : 1;
  // The line as each word sees it: everything about its own size, at its own height. One tall icon can then never glue two lines together.
  function lines(words) { const out = new Map(), at = new Map(words.map((w, i) => [w, i])); for (const a of words) { if (!chars(a.text).some(c => c.l)) continue; const w = words.filter(b => { const c = b.y + b.h / 2; return c > a.y - a.h * .15 && c < a.y + a.h * 1.15 && b.h < a.h * 1.9; }).sort((p, q) => p.x - q.x); out.set(w.map(b => at.get(b)).join(), { w }); } return [...out.values()]; }
  // near: where it should be. Answers with the place, d: reading mistakes, off: a sign differs, twins: how many other places read just as well, unsure: one of those is about as close.
  function findWords(words, want, near) {
    const q = chars(want), ls = q.filter(c => c.l).length, signs = q.length - ls; if (!q.length || (!ls && !near)) return null; const all = [], ok = ls < 5 ? 0 : Math.floor(ls * .2), loose = ls < 3 ? signs * M / 2 : signs * M;
    for (const l of lines(words)) {
      const s = []; for (const w of l.w) { const t = [...w.text]; t.forEach((c, i) => { const [k] = chars(c); if (k) s.push({ ...k, w, a: i / t.length, b: (i + 1) / t.length }); }); }
      // best place for q inside s: edit distance where the start and the end are free. Each cell: cost, start, wrong letters
      let prev = Array.from({ length: s.length + 1 }, (_, j) => [0, j, 0]); const add = (p, v) => [p[0] + v, p[1], p[2] + (v >= 1)]; for (let i = 1; i <= q.length; i++) { const cur = [add(prev[0], cost(q[i - 1]))]; for (let j = 1; j <= s.length; j++) { const o = [add(prev[j - 1], swap(q[i - 1], s[j - 1])), add(prev[j], cost(q[i - 1])), add(cur[j - 1], cost(s[j - 1]))]; cur.push(o.reduce((a, b) => b[0] < a[0] ? b : a)); } prev = cur; }
      prev.forEach(([d, from, bad], to) => { const read = d; if (to <= from || bad > ok || d - bad > loose + .2) return; const p = s.slice(from, to), a = p[0], b = p.at(-1), part = p.map(m => m.w), x = a.w.x + a.w.w * a.a, r = b.w.x + b.w.w * b.b, y = Math.min(...part.map(w => w.y)), e = Math.max(...part.map(w => w.y + w.h));
        const id = c => c.l || c.c === '_', cutAt = (o, i) => o && o.w === i.w ? (id(o) && id(i) ? (ls < 4 ? 1.5 : .5) : .05) : 0; d += cutAt(s[from - 1], a) + cutAt(s[to], b); part.forEach((w, i) => { if (i && w !== part[i - 1] && w.x - part[i - 1].x - part[i - 1].w > (e - y) * 3) d += 1; }); // half a word, or two words far apart
        const before = s[from - 1], off = read - bad >= M - .01 || (q[0].l && !!before && before.w === a.w && /[-+]/.test(before.c)); all.push({ x, y, w: r - x, h: e - y, d, bad, off }); });
    }
    const far = h => near ? Math.hypot(h.x + h.w / 2 - near.x - near.w / 2, h.y + h.h / 2 - near.y - near.h / 2) : 0; for (const h of all) { h.far = far(h); h.k = h.d + h.far * 6; } all.sort((a, b) => a.k - b.k); const over = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h * .7 && b.y < a.y + a.h * .7;
    const hits = []; for (const h of all) if (!hits.some(o => over(o, h))) hits.push(h); const f = hits[0]; if (!f) return null; const same = hits.slice(1).filter(h => h.d < f.d + .25); return { ...f, twins: same.length, unsure: same.some(h => f.far > h.far * .6) };
  }
  root.findWords = findWords;
})(typeof module === 'object' ? module.exports : window);
