// The student's pen, shared by the board and the screen: smooth lines from rough points.
window.Pen = {
  curve(p) { if (p.length < 3) return `M${p[0].join(' ')}L${(p[1] || [p[0][0] + .1, p[0][1]]).join(' ')}`; let d = `M${p[0].join(' ')}`; for (let i = 1; i < p.length - 1; i++) d += `Q${p[i].join(' ')} ${(p[i][0] + p[i + 1][0]) / 2} ${(p[i][1] + p[i + 1][1]) / 2}`; return d + `L${p.at(-1).join(' ')}`; },
  grow(s, e, spot) { for (const v of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) { const p = spot(v), q = s.p.at(-1); if (s.p.length < 600 && Math.hypot(p[0] - q[0], p[1] - q[1]) > 2.5) s.p.push(p); } },
  colors(root, pick) { const all = root.querySelectorAll('[data-c]'); all.forEach(b => { b.style.setProperty('--c', b.dataset.c); b.onclick = () => { pick(b.dataset.c); all.forEach(x => x.setAttribute('aria-pressed', x === b)); }; }); },
};
