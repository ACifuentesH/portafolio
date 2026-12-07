// Gyotaku-style prints, made in the browser: each animal is drawn as a density map (dark back, pale belly,
// ribbed fins, a ringed eye), then turned into a ragged ink mask with noise, like ink rubbed off a real fish.
// The result is an alpha mask, so CSS can print it in any colour.

/* ---------- noise ---------- */
function hash(x, y, s) { let h = (x * 374761393 + y * 668265263 + s * 2147483647) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; }
function vnoise(x, y, s) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi, s), b = hash(xi + 1, yi, s), c = hash(xi, yi + 1, s), d = hash(xi + 1, yi + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
const fbm = (x, y, s) => vnoise(x, y, s) * 0.55 + vnoise(x * 2.1, y * 2.1, s + 1) * 0.3 + vnoise(x * 4.3, y * 4.3, s + 2) * 0.15;
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const g = (v) => `rgb(${v},${v},${v})`;

/* ---------- curves ---------- */
function catmull(pts, closed = false, steps = 10) {
  const out = [], n = pts.length;
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
    const q0 = closed || i > 0 ? p0 : p1, q3 = closed || i < n - 2 ? p3 : p2;
    for (let k = 0; k < steps; k++) {
      const t = k / steps, t2 = t * t, t3 = t2 * t;
      out.push([0.5 * (2 * p1[0] + (-q0[0] + p2[0]) * t + (2 * q0[0] - 5 * p1[0] + 4 * p2[0] - q3[0]) * t2 + (-q0[0] + 3 * p1[0] - 3 * p2[0] + q3[0]) * t3),
        0.5 * (2 * p1[1] + (-q0[1] + p2[1]) * t + (2 * q0[1] - 5 * p1[1] + 4 * p2[1] - q3[1]) * t2 + (-q0[1] + 3 * p1[1] - 3 * p2[1] + q3[1]) * t3)]);
    }
  }
  if (!closed) out.push(pts[n - 1]);
  return out;
}
function poly(ctx, pts) { ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); }
// a tapering tube along a curve, drawn as overlapping discs (arms, tentacles, barbels)
function tube(ctx, pts, w0, w1, fill) {
  const c = catmull(pts, false, 18); ctx.fillStyle = fill;
  c.forEach(([x, y], i) => { const r = w0 + (w1 - w0) * (i / (c.length - 1)); ctx.beginPath(); ctx.arc(x, y, Math.max(0.6, r), 0, Math.PI * 2); ctx.fill(); });
  return c;
}

/* ---------- a generic fish ---------- */
// all fish numbers are fractions of body length L; x runs snout → tail tip, y is up (−) / down (+)
function prof(x, m, p0, pr) {
  if (x <= m) { const t = x / m; return p0 + (1 - p0) * Math.sqrt(Math.max(0, 1 - (1 - t) ** 2)); }
  const t = Math.min(1, (x - m) / (0.86 - m)); return 1 - (1 - pr) * Math.pow(t, 1.45);
}
function drawFish(ctx, sc, F) {
  const L = 920 * (F.len || 1), ox = 40 + (920 - L) / 2, cy = ctx.canvas.height / 2 + (F.cy || 0) * L;
  const X = (x) => ox + x * L, Y = (y) => cy + y * L;
  const top = (x) => -F.h * prof(x, F.m, F.p0, F.p / F.h) + (F.arch || 0) * Math.sin(Math.PI * Math.min(1, x / 0.86));
  const bot = (x) => F.hb * prof(x, F.m, F.p0b ?? F.p0, F.p / F.hb) + (F.arch || 0) * Math.sin(Math.PI * Math.min(1, x / 0.86)) * 0.4;
  const body = [];
  for (let i = 0; i <= 60; i++) { const x = 0.86 * i / 60; body.push([X(x), Y(top(x))]); }
  for (let i = 60; i >= 0; i--) { const x = 0.86 * i / 60; body.push([X(x), Y(bot(x))]); }

  // fins first, so the body sits on top of their roots
  const finFill = (pts, rays, root) => {
    poly(ctx, pts); ctx.fillStyle = g(105); ctx.fill();
    ctx.save(); poly(ctx, pts); ctx.clip(); ctx.lineWidth = 3.2;
    for (const [a, b] of rays) { ctx.strokeStyle = g(250); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); }
    ctx.restore();
  };
  const edgeFin = (x0, x1, h, side, spiny) => { // dorsal (side −1) or anal (side +1)
    const n = Math.max(4, Math.round((x1 - x0) * 90)), base = [], tip = [], rays = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n, x = x0 + (x1 - x0) * t, by = side < 0 ? top(x) : bot(x);
      const hh = h * (spiny ? (1 - 0.45 * t) * (0.75 + 0.25 * Math.abs(Math.sin(t * n * Math.PI / 2))) : Math.sin(Math.PI * Math.min(1, t * 1.15)) * 0.9 + 0.1);
      const sweep = (spiny ? 0.25 : 0.55) * hh;
      base.push([X(x), Y(by)]); tip.push([X(x + sweep), Y(by + side * hh)]); rays.push([[X(x), Y(by)], [X(x + sweep), Y(by + side * hh)]]);
    }
    finFill([...base, ...tip.reverse()], rays);
  };
  (F.dorsal || []).forEach(([a, b, h, sp]) => edgeFin(a, b, h, -1, sp));
  (F.anal || []).forEach(([a, b, h, sp]) => edgeFin(a, b, h, 1, sp));
  // finlets (tuna, mackerel, saury)
  for (const [x0, x1, n, side] of F.finlets || []) for (let i = 0; i < n; i++) {
    const x = x0 + (x1 - x0) * (i / Math.max(1, n - 1)), by = side < 0 ? top(x) : bot(x), s = 0.018;
    poly(ctx, [[X(x - s), Y(by)], [X(x + s * 0.8), Y(by)], [X(x + s * 1.2), Y(by + side * s * 1.3)]]); ctx.fillStyle = g(220); ctx.fill();
  }
  // tail
  const T = F.tail, px = 0.86, pt = top(px), pb = bot(px), rays = [];
  let tail;
  if (T.type === "round") tail = catmull([[X(px), Y(pt)], [X(px + T.l * 0.7), Y(pt - T.t * 0.8)], [X(px + T.l), Y((pt + pb) / 2)], [X(px + T.l * 0.7), Y(pb + T.t * 0.8)], [X(px), Y(pb)]], false, 8);
  else if (T.type === "truncate") tail = [[X(px), Y(pt)], [X(px + T.l), Y(pt - T.t)], [X(px + T.l * 0.94), Y((pt + pb) / 2)], [X(px + T.l), Y(pb + T.t)], [X(px), Y(pb)]];
  else { const notch = T.type === "lunate" ? 0.35 : 0.55;
    tail = catmull([[X(px), Y(pt)], [X(px + T.l * 0.5), Y(pt - T.t * 0.55)], [X(px + T.l), Y(pt - T.t)], [X(px + T.l * notch), Y((pt + pb) / 2)],
      [X(px + T.l), Y(pb + T.t)], [X(px + T.l * 0.5), Y(pb + T.t * 0.55)], [X(px), Y(pb)]], false, 7); }
  for (let i = 0; i <= 14; i++) { const t = i / 14, ty = (pt - T.t) + (pb + T.t - pt + T.t) * t; rays.push([[X(px - 0.01), Y((pt + pb) / 2 + (ty - (pt + pb) / 2) * 0.15)], [X(px + T.l * 1.05), Y(ty)]]); }
  finFill(tail, rays);
  // pelvic
  if (F.pelvic) { const [x, l] = F.pelvic, by = bot(x); const p = [[X(x), Y(by - 0.01)], [X(x + l * 0.9), Y(by + l * 0.55)], [X(x + l * 0.3), Y(by + l * 0.25)]];
    finFill(p, [0.2, 0.5, 0.8].map((t) => [[X(x), Y(by)], [X(x + l * (0.3 + 0.6 * t)), Y(by + l * (0.25 + 0.3 * t))]])); }

  // body: dark back fading to a pale belly
  poly(ctx, body);
  const gr = ctx.createLinearGradient(0, Y(-F.h), 0, Y(F.hb));
  gr.addColorStop(0, g(255)); gr.addColorStop(0.45, g(232)); gr.addColorStop(1, g(F.belly ?? 95));
  ctx.fillStyle = gr; ctx.fill();
  sc.fillStyle = "#fff"; poly(sc, body); sc.fill();

  // patterns
  ctx.save(); poly(ctx, body); ctx.clip();
  const rnd = (i) => hash(i, 7, F.seed || 1);
  if (F.pattern === "wavy") { ctx.strokeStyle = g(120); ctx.lineWidth = 5;
    for (let i = 0; i < 16; i++) { const x0 = 0.22 + i * 0.04; ctx.beginPath();
      for (let k = 0; k <= 10; k++) { const t = k / 10, x = x0 + Math.sin(t * 6 + i) * 0.012, y = top(x) * (1 - t * 0.6); k ? ctx.lineTo(X(x), Y(y)) : ctx.moveTo(X(x), Y(y)); } ctx.stroke(); } }
  if (F.pattern === "spots" || F.pattern === "blotch") { const big = F.pattern === "blotch";
    for (let i = 0; i < (big ? 26 : 60); i++) { const x = 0.15 + rnd(i) * 0.68, y = top(x) + (bot(x) - top(x)) * rnd(i + 99) * (big ? 0.9 : 0.6);
      ctx.fillStyle = g(big ? 140 : 110); ctx.beginPath(); ctx.ellipse(X(x), Y(y), (big ? 14 : 4) + rnd(i + 3) * (big ? 18 : 3), (big ? 10 : 4) + rnd(i + 5) * (big ? 12 : 2), rnd(i) * 3, 0, Math.PI * 2); ctx.fill(); } }
  if (F.pattern === "dots-row") for (let i = 0; i < 9; i++) { const x = 0.24 + i * 0.065; ctx.fillStyle = g(255); ctx.beginPath(); ctx.arc(X(x), Y(top(x) * 0.15 + 0.012), 6, 0, Math.PI * 2); ctx.fill(); }
  if (F.pattern === "puffer") { ctx.fillStyle = g(70); ctx.beginPath(); ctx.arc(X(0.4), Y(0.02), 0.06 * L, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = g(255); ctx.beginPath(); ctx.arc(X(0.4), Y(0.02), 0.045 * L, 0, Math.PI * 2); ctx.fill();
    for (let i = 0; i < 40; i++) { const x = 0.2 + rnd(i) * 0.6, y = top(x) * (0.2 + rnd(i + 9) * 0.7); ctx.fillStyle = g(130); ctx.beginPath(); ctx.arc(X(x), Y(y), 3 + rnd(i + 4) * 4, 0, Math.PI * 2); ctx.fill(); } }
  // lateral line and gill cover
  ctx.strokeStyle = g(105); ctx.lineWidth = 2.5; ctx.beginPath();
  for (let i = 0; i <= 30; i++) { const x = 0.2 + 0.66 * i / 30, y = top(x) * 0.55 + (F.lat || 0); i ? ctx.lineTo(X(x), Y(y)) : ctx.moveTo(X(x), Y(y)); } ctx.stroke();
  const gx = F.eye[0] + (F.gill || 0.1); ctx.lineWidth = 5; ctx.strokeStyle = g(90); ctx.beginPath();
  ctx.moveTo(X(gx - 0.01), Y(top(gx) * 0.8)); ctx.quadraticCurveTo(X(gx + 0.035), Y((top(gx) + bot(gx)) * 0.1), X(gx - 0.005), Y(bot(gx) * 0.85)); ctx.stroke();
  ctx.restore();

  // pectoral fin over the body
  if (F.pectoral) { const [x, y, l] = F.pectoral, a = [X(x), Y(y)]; const p = [a, [X(x + l * 0.35), Y(y - l * 0.18)], [X(x + l), Y(y + l * 0.12)], [X(x + l * 0.3), Y(y + l * 0.22)]];
    finFill(catmull(p, true, 6), [0, 0.25, 0.5, 0.75, 1].map((t) => [a, [X(x + l * (0.35 + 0.65 * (1 - Math.abs(t - 0.5)))), Y(y - l * 0.18 + l * 0.4 * t)]])); }
  // mouth
  ctx.strokeStyle = g(70); ctx.lineWidth = F.mouthW || 4; ctx.beginPath(); const mx = F.mouth || 0.045;
  ctx.moveTo(X(0.004), Y((top(0.01) + bot(0.01)) / 2 + (F.mouthY || 0))); ctx.lineTo(X(mx), Y((top(mx) + bot(mx)) / 2 + (F.mouthY || 0) + 0.008)); ctx.stroke();
  if (F.teeth) for (let i = 0; i < 12; i++) { const x = 0.01 + i * 0.012, y = (F.mouthY || 0) + 0.004; ctx.fillStyle = g(30);
    poly(ctx, [[X(x), Y(y)], [X(x + 0.005), Y(y)], [X(x + 0.0025), Y(y + (i % 2 ? 0.02 : -0.02))]]); ctx.fill(); }
  // lure (anglerfish)
  if (F.lure) { ctx.strokeStyle = g(230); ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(X(0.08), Y(top(0.08)));
    ctx.quadraticCurveTo(X(0.02), Y(top(0.08) - 0.16), X(-0.03), Y(top(0.08) - 0.1)); ctx.stroke();
    ctx.fillStyle = g(255); ctx.beginPath(); ctx.ellipse(X(-0.03), Y(top(0.08) - 0.1), 10, 14, 0.6, 0, Math.PI * 2); ctx.fill();
    for (let i = 0; i < 3; i++) { const x = 0.14 + i * 0.06; ctx.beginPath(); ctx.moveTo(X(x), Y(top(x))); ctx.lineTo(X(x + 0.01), Y(top(x) - 0.07 + i * 0.012)); ctx.stroke(); }
    for (let i = 0; i < 14; i++) { const x = 0.03 + i * 0.022; tube(ctx, [[X(x), Y(bot(x))], [X(x - 0.004), Y(bot(x) + 0.02)], [X(x + 0.004), Y(bot(x) + 0.035)]], 4, 1.5, g(200)); } }
  eye(ctx, X(F.eye[0]), Y(F.eye[2] ?? top(F.eye[0]) * 0.35), F.eye[1] * L);
}
function eye(ctx, x, y, r) {
  ctx.fillStyle = g(255); ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = g(40); ctx.beginPath(); ctx.arc(x, y, r * 0.74, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = g(255); ctx.beginPath(); ctx.arc(x, y, r * 0.46, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = g(0); ctx.beginPath(); ctx.arc(x - r * 0.18, y - r * 0.2, r * 0.14, 0, Math.PI * 2); ctx.fill();
}

/* ---------- the ones that are not fish-shaped ---------- */
function drawFlat(ctx, sc, F) { // flounder: an oval wrapped in a fringe of fin rays, both eyes on one side
  const W = ctx.canvas.width, H = ctx.canvas.height, cx = W * 0.44, cy = H * 0.52, rx = W * 0.3, ry = H * 0.3;
  const ring = (k) => { const pts = []; for (let i = 0; i <= 80; i++) { const a = -Math.PI * 0.86 + i / 80 * Math.PI * 1.72; pts.push([cx - Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k]); } return pts; };
  const outer = ring(1.18), inner = ring(0.98); poly(ctx, [...outer, ...inner.reverse()]); ctx.fillStyle = g(105); ctx.fill();
  ctx.strokeStyle = g(255); ctx.lineWidth = 3;
  ring(0.98).forEach((p, i) => { const q = ring(1.18)[i]; ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); ctx.stroke(); });
  const tail = [[cx + rx * 0.92, cy - ry * 0.18], [W * 0.97, cy - ry * 0.55], [W * 0.95, cy], [W * 0.97, cy + ry * 0.55], [cx + rx * 0.92, cy + ry * 0.18]];
  poly(ctx, tail); ctx.fillStyle = g(180); ctx.fill();
  ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); ctx.fillStyle = g(235); ctx.fill();
  sc.beginPath(); sc.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); sc.fillStyle = "#fff"; sc.fill();
  for (let i = 0; i < 34; i++) { const a = hash(i, 3, 5) * 6.28, d = Math.sqrt(hash(i, 4, 5)) * 0.85; ctx.fillStyle = g(i % 3 ? 140 : 255);
    ctx.beginPath(); ctx.ellipse(cx + Math.cos(a) * rx * d, cy + Math.sin(a) * ry * d, 9 + hash(i, 6, 5) * 14, 7 + hash(i, 8, 5) * 9, a, 0, Math.PI * 2); ctx.fill(); }
  ctx.strokeStyle = g(105); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(cx - rx * 0.5, cy); ctx.lineTo(cx + rx * 0.95, cy); ctx.stroke();
  ctx.strokeStyle = g(90); ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(cx - rx * 0.48, cy, ry * 0.75, -1, 1); ctx.stroke();
  eye(ctx, cx - rx * 0.72, cy - ry * 0.22, 17); eye(ctx, cx - rx * 0.62, cy - ry * 0.48, 16);
  ctx.strokeStyle = g(70); ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(cx - rx * 0.98, cy + ry * 0.05); ctx.lineTo(cx - rx * 0.86, cy + ry * 0.1); ctx.stroke();
}
function drawSquid(ctx, sc) {
  const W = ctx.canvas.width, cx = W / 2;
  const mantle = catmull([[cx, 30], [cx + 95, 170], [cx + 92, 400], [cx + 70, 560], [cx - 70, 560], [cx - 92, 400], [cx - 95, 170]], true, 10);
  const fins = [[cx, 20], [cx + 150, 150], [cx + 60, 250], [cx - 60, 250], [cx - 150, 150]];
  poly(ctx, catmull(fins, true, 8)); ctx.fillStyle = g(185); ctx.fill();
  poly(ctx, mantle); const gr = ctx.createLinearGradient(cx - 90, 0, cx + 90, 0); gr.addColorStop(0, g(200)); gr.addColorStop(0.5, g(255)); gr.addColorStop(1, g(200)); ctx.fillStyle = gr; ctx.fill();
  sc.fillStyle = "#fff"; poly(sc, mantle); sc.fill();
  for (let i = 0; i < 90; i++) { ctx.fillStyle = g(120); ctx.beginPath(); ctx.arc(cx - 80 + hash(i, 1, 9) * 160, 60 + hash(i, 2, 9) * 480, 2 + hash(i, 3, 9) * 4, 0, Math.PI * 2); ctx.fill(); }
  ctx.beginPath(); ctx.ellipse(cx, 615, 62, 70, 0, 0, Math.PI * 2); ctx.fillStyle = g(235); ctx.fill();
  eye(ctx, cx - 44, 610, 24); eye(ctx, cx + 44, 610, 24);
  for (let i = 0; i < 8; i++) { const s = (i - 3.5) / 3.5, w = Math.sin(i * 1.7) * 30;
    tube(ctx, [[cx + s * 40, 670], [cx + s * 70 + w, 760], [cx + s * 95 - w * 0.6, 860], [cx + s * 120 + w, 930]], 16, 2.5, g(220)); }
  for (const s of [-1, 1]) { tube(ctx, [[cx + s * 15, 680], [cx + s * 30, 820], [cx + s * 10, 920], [cx + s * 45, 1020]], 7, 3, g(230));
    ctx.beginPath(); ctx.ellipse(cx + s * 45, 1035, 16, 34, s * 0.3, 0, Math.PI * 2); ctx.fillStyle = g(230); ctx.fill(); }
}
function drawOctopus(ctx, sc) {
  const W = ctx.canvas.width, cx = W / 2;
  const arms = [[-1, 0.2], [-0.8, 0.9], [-0.45, 1.4], [-0.15, 1.6], [0.15, 1.6], [0.45, 1.4], [0.8, 0.9], [1, 0.2]];
  arms.forEach(([s, reach], i) => {
    const pts = [[cx + s * 40, 470]]; for (let k = 1; k <= 5; k++) { const t = k / 5, curl = t * t * 2.2 * (i % 2 ? 1 : -1);
      pts.push([cx + s * (60 + 260 * t * reach * 0.62) + Math.sin(curl) * 60, 470 + 330 * t * (0.6 + reach * 0.25) - Math.cos(curl) * 30 + 30]); }
    const c = tube(ctx, pts, 34, 4, g(215));
    c.forEach(([x, y], k) => { if (k % 4 === 0 && k < c.length - 6) { ctx.fillStyle = g(255); ctx.beginPath(); ctx.arc(x + 6, y + 8, 6 * (1 - k / c.length) + 1.5, 0, Math.PI * 2); ctx.fill(); } });
  });
  const head = catmull([[cx, 40], [cx + 175, 140], [cx + 165, 330], [cx + 95, 470], [cx - 95, 470], [cx - 165, 330], [cx - 175, 140]], true, 10);
  poly(ctx, head); const gr = ctx.createRadialGradient(cx - 50, 150, 30, cx, 250, 260); gr.addColorStop(0, g(170)); gr.addColorStop(1, g(255)); ctx.fillStyle = gr; ctx.fill();
  sc.fillStyle = "#fff"; poly(sc, head); sc.fill();
  eye(ctx, cx - 68, 400, 22); eye(ctx, cx + 68, 400, 22);
}

/* ---------- ink ---------- */
export function renderPrint(spec, seed = 1) {
  const W = spec.w || 1000, H = Math.round(W * spec.ar);
  const den = document.createElement("canvas"); den.width = W; den.height = H; const ctx = den.getContext("2d");
  const scl = document.createElement("canvas"); scl.width = W; scl.height = H; const sc = scl.getContext("2d");
  ctx.fillStyle = "#000"; ctx.fillRect(0, 0, W, H); sc.fillStyle = "#000"; sc.fillRect(0, 0, W, H);
  if (spec.kind === "flat") drawFlat(ctx, sc, spec); else if (spec.kind === "squid") drawSquid(ctx, sc); else if (spec.kind === "octopus") drawOctopus(ctx, sc); else drawFish(ctx, sc, spec);
  // soften so the noise frays the edges instead of cutting them clean
  const soft = document.createElement("canvas"); soft.width = W; soft.height = H; const s2 = soft.getContext("2d");
  s2.filter = "blur(1.6px)"; s2.drawImage(den, 0, 0);
  const d = s2.getImageData(0, 0, W, H).data, m = sc.getImageData(0, 0, W, H).data;
  const out = ctx.createImageData(W, H), o = out.data, cell = spec.scale || 15;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 4; let v = d[i] / 255; if (v < 0.03) continue;
    if (m[i] > 128) { // scales: pale crescents in staggered rows
      const r = Math.floor(y / cell), u = (x / cell + (r % 2) * 0.5) % 1, w = (y / cell) % 1, q = Math.hypot(u - 0.5, (w - 0.15) * 1.1);
      if (q > 0.34 && q < 0.5 && w > 0.1) v -= 0.3;
    }
    const n = fbm(x / 9, y / 9, seed) - 0.5, fine = hash(x, y, seed) - 0.5, broad = fbm(x / 90, y / 90, seed + 7) - 0.5;
    const a = smooth(0.46, 0.62, v + n * 0.7 + fine * 0.26 + broad * 0.4);
    if (a > 0) { o[i + 3] = a * 255; }
  }
  const c = document.createElement("canvas"); c.width = W; c.height = H; c.getContext("2d").putImageData(out, 0, 0);
  return new Promise((res) => c.toBlob((b) => res(URL.createObjectURL(b)), "image/png"));
}
