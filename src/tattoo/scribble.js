// Hand-drawn ("scribble") SVG: every shape is a slightly wobbly marker line that overshoots where it
// closes, like the reference doodles. Seeded, so a drawing looks the same on every visit.
export const rng = (seed) => { let s = (seed * 9301 + 49297) % 233280 || 1; return () => ((s = (s * 16807) % 2147483647) / 2147483647); };
const f = (n) => Math.round(n * 10) / 10;

// smooth line through points (Catmull-Rom as cubic Béziers)
export function curve(pts) {
  if (pts.length < 2) return "";
  let d = `M${f(pts[0][0])} ${f(pts[0][1])}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
    d += `C${f(p1[0] + (p2[0] - p0[0]) / 6)} ${f(p1[1] + (p2[1] - p0[1]) / 6)} ${f(p2[0] - (p3[0] - p1[0]) / 6)} ${f(p2[1] - (p3[1] - p1[1]) / 6)} ${f(p2[0])} ${f(p2[1])}`;
  }
  return d;
}
const jitter = (pts, r, amp) => pts.map(([x, y]) => [x + (r() - 0.5) * amp, y + (r() - 0.5) * amp]);

export function line(x1, y1, x2, y2, seed = 1, amp = 2) {
  const r = rng(seed), len = Math.hypot(x2 - x1, y2 - y1), n = Math.max(2, Math.round(len / 45)), nx = -(y2 - y1) / len, ny = (x2 - x1) / len;
  const pts = [];
  for (let i = 0; i <= n; i++) { const t = i / n, k = i && i < n ? (r() - 0.5) * amp : 0; pts.push([x1 + (x2 - x1) * t + nx * k, y1 + (y2 - y1) * t + ny * k]); }
  return curve(pts);
}

// an ellipse drawn in one go: starts anywhere and runs a little past its start
export function ellipse(cx, cy, rx, ry, seed = 1, amp = 0.06) {
  const r = rng(seed), a0 = r() * 6.28, turn = 6.283 * (1.07 + r() * 0.05), n = Math.max(10, Math.round((rx + ry) / 6));
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const a = a0 + (turn * i) / n, k = 1 + (r() - 0.5) * amp + (i / n) * 0.05;
    pts.push([cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k]);
  }
  return curve(pts);
}

// rounded rectangle, also one stroke with an overshoot
export function rect(x, y, w, h, rad = 8, seed = 1, amp = 2.4) {
  const r = rng(seed), pts = [];
  const side = (x1, y1, x2, y2) => { const n = Math.max(1, Math.round(Math.hypot(x2 - x1, y2 - y1) / 60)); for (let i = 0; i < n; i++) pts.push([x1 + ((x2 - x1) * i) / n, y1 + ((y2 - y1) * i) / n]); };
  const arc = (cx, cy, a) => { for (let i = 0; i < 3; i++) { const t = a + (i / 3) * 1.5708; pts.push([cx + Math.cos(t) * rad, cy + Math.sin(t) * rad]); } };
  side(x + rad, y, x + w - rad, y); arc(x + w - rad, y + rad, -1.5708);
  side(x + w, y + rad, x + w, y + h - rad); arc(x + w - rad, y + h - rad, 0);
  side(x + w - rad, y + h, x + rad, y + h); arc(x + rad, y + h - rad, 1.5708);
  side(x, y + h - rad, x, y + rad); arc(x + rad, y + rad, 3.1416);
  const j = jitter(pts, r, amp);
  return curve([...j, j[0], [j[1][0] + (r() - 0.5) * 6, j[1][1] + (r() - 0.5) * 6]]);
}

// a scribbled fill: one zig-zag line back and forth across a circle, at an angle
export function hatch(cx, cy, rad, seed = 1, gap = 6, angle = -0.6) {
  const r = rng(seed), pts = [], c = Math.cos(angle), s = Math.sin(angle);
  let side = 1;
  for (let t = -rad * 0.86; t <= rad * 0.86; t += gap) {
    const half = Math.sqrt(Math.max(0, rad * rad - t * t)) * (0.82 + r() * 0.12);
    const u = side * half, v = t + (r() - 0.5) * 2;
    pts.push([cx + u * c - v * s, cy + u * s + v * c]); side = -side;
  }
  return pts.map((p, i) => `${i ? "L" : "M"}${f(p[0])} ${f(p[1])}`).join("");
}

// a spiral-ish curl (cables, decorations)
export function squiggle(pts, seed = 1, amp = 3) { return curve(jitter(pts, rng(seed), amp)); }
