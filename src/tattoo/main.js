// Tattoo me: pick up the machine from the tray, dip it in ink and draw on my arm.
// The arm is line art traced from a video of it, frame by frame (lines.json: the arm's outline per frame).
// The forearm's movement was tracked too (track.json: one 2D transform per frame, relative to the first),
// so whatever you draw is stored "on the skin" and moves with the arm.
import track from "./track.json";
import lines from "./lines.json";
import { INKS, NEEDLES, machine, traySvg } from "./tray.js";
import { rng } from "./scribble.js";

const $ = (s, el = document) => el.querySelector(s);
const AW = track.w, AH = track.h, FRAMES = track.frames.length;
const box = $(".arm"), canvas = $("#ink"), ctx = canvas.getContext("2d");
const trayHost = $("#tray"), cursor = $("#machine");

// ---------- state ----------
const state = { holding: false, ink: 0, needle: "liner", drawing: null, frame: 0, scale: 1 };
const strokes = []; // { ink, needle, pts: [[x, y], …] in first-frame video pixels, done: time }

// ---------- the skin: everything drawn, in arm space, at 2x; redrawn only when strokes change ----------
const S = 2, skin = document.createElement("canvas"); skin.width = AW * S; skin.height = AH * S;
const sk = skin.getContext("2d");
const inkStyle = (st) => ({ color: INKS[st.ink].c, ...NEEDLES[st.needle] });
// one stroke = a marker line plus a thinner pass slightly off it, so the line has the scribbled texture
const paintStroke = (g, st, from = 0) => {
  const { color, w, a } = inkStyle(st), pts = st.pts, r = rng(pts.length + st.ink * 7);
  g.save(); g.strokeStyle = color; g.lineCap = g.lineJoin = "round";
  for (const [k, off, alpha] of [[1, 0, a], [0.55, 0.7, a * 0.5]]) {
    g.globalAlpha = alpha; g.lineWidth = w * k; g.beginPath();
    for (let i = Math.max(0, from - 1); i < pts.length; i++) {
      const [x, y] = pts[i], j = off ? (r() - 0.5) * off * 2 : 0;
      i === Math.max(0, from - 1) ? g.moveTo(x + j, y + j) : g.lineTo(x + j, y - j);
    }
    if (pts.length === 1) g.lineTo(pts[0][0] + 0.1, pts[0][1]);
    g.stroke();
  }
  g.restore();
};
const repaintSkin = () => { sk.setTransform(S, 0, 0, S, 0, 0); sk.clearRect(0, 0, AW, AH); strokes.forEach((st) => paintStroke(sk, st)); };
sk.setTransform(S, 0, 0, S, 0, 0);

// ---------- forearm outline (first frame) and the current frame's transform ----------
const poly = new Path2D(); track.poly.forEach(([x, y], i) => (i ? poly.lineTo(x, y) : poly.moveTo(x, y))); poly.closePath();
const inside = (x, y) => { let c = false; const p = track.poly; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [xi, yi] = p[i], [xj, yj] = p[j]; if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c; } return c; };
const M = () => track.frames[state.frame]; // [a, b, tx, c, d, ty]: x' = a x + b y + tx, y' = c x + d y + ty
const toArm = (px, py) => { // screen point inside the video box -> first-frame arm pixels
  const [a, b, tx, c, d, ty] = M(), x = px / state.scale - tx, y = py / state.scale - ty, det = a * d - b * c;
  return [(d * x - b * y) / det, (-c * x + a * y) / det];
};

// ---------- the arm, drawn as a scribble ----------
// the video ran forwards then backwards (boomerang); the outlines were traced on the forward half
const outline = (k) => lines[k < lines.length ? k : 2 * (lines.length - 1) - k];
let boil = 0; // the line wobble re-rolls a few times a second, like the tray's
const wobblyPath = (flat, seed, amp = 1.1, closed = true) => {
  const r = rng(seed), n = flat.length / 2, p = [];
  for (let i = 0; i < n; i++) p.push([flat[2 * i] + (r() - 0.5) * amp, flat[2 * i + 1] + (r() - 0.5) * amp]);
  const path = new Path2D(), mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  let m = closed ? mid(p[n - 1], p[0]) : p[0]; path.moveTo(...m);
  for (let i = closed ? 0 : 1; i < n; i++) { const q = mid(p[i], p[(i + 1) % n]); path.quadraticCurveTo(p[i][0], p[i][1], ...(closed || i < n - 1 ? q : p[i])); }
  if (closed) path.closePath();
  return path;
};
// the bracelet (a chain across the wrist) and the hoodie's cuff, in first-frame pixels
const chain = Array.from({ length: 10 }, (_, i) => [182 + i * 12.6, 338 + i * 1]);
const cuff = [88, 750, 150, 738, 230, 734, 300, 740, 356, 752, 368, 790, 374, 832];
const cuffLeft = [88, 750, 80, 790, 72, 832];

// ---------- every frame: the arm's lines, then the ink on its skin ----------
const fit = () => {
  const r = box.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2);
  state.scale = r.width / AW; canvas.width = Math.round(r.width * dpr); canvas.height = Math.round(r.height * dpr);
};
const LINE = "#141414", PAPER = getComputedStyle(document.documentElement).getPropertyValue("--paper").trim() || "#f4f0e6";
const render = () => {
  const dpr = canvas.width / (AW * state.scale), now = performance.now(), px = 1 / state.scale; // px: one screen pixel in arm units
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(dpr * state.scale, 0, 0, dpr * state.scale, 0, 0);
  ctx.lineCap = ctx.lineJoin = "round"; ctx.strokeStyle = LINE;
  // the arm itself: just its outline
  const shapes = outline(state.frame).map((f, i) => wobblyPath(f, boil * 31 + i));
  ctx.lineWidth = 2.8 * px; shapes.forEach((p) => ctx.stroke(p));
  // everything else moves with the forearm
  const [a, b, tx, c, d, ty] = M();
  ctx.save(); ctx.transform(a, c, b, d, tx, ty);
  // ink in the skin, clipped to the forearm
  ctx.save(); ctx.clip(poly);
  for (const st of strokes) { // fresh ink: the skin around new lines is red for a few seconds
    const age = st.done ? (now - st.done) / 5000 : 0; if (age >= 1) continue;
    ctx.save(); ctx.globalAlpha = 0.3 * (1 - age); ctx.filter = "blur(2.5px)"; ctx.strokeStyle = "#e0564e"; ctx.lineWidth = NEEDLES[st.needle].w + 7;
    ctx.beginPath(); st.pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke(); ctx.restore();
  }
  ctx.drawImage(skin, 0, 0, AW, AH);
  ctx.restore();
  // bracelet: a chain of little links
  const r = rng(boil * 7 + 3); ctx.lineWidth = 2.2 * px;
  chain.forEach(([x, y], i) => { ctx.beginPath(); ctx.ellipse(x + (r() - 0.5), y + (r() - 0.5), i % 2 ? 7 : 6, i % 2 ? 3.2 : 4.6, 0.08, 0, 6.6); ctx.stroke(); });
  // hoodie cuff over the end of the arm
  const cuffPath = wobblyPath(cuff, boil * 13 + 5, 1.4, false), left = wobblyPath(cuffLeft, boil * 17 + 6, 1.4, false);
  const body = new Path2D(cuffPath); body.lineTo(72, 832); body.lineTo(88, 750);
  ctx.fillStyle = PAPER; ctx.fill(body); // hides the arm's end
  ctx.lineWidth = 2.8 * px; ctx.stroke(cuffPath); ctx.stroke(left);
  ctx.lineWidth = 1.8 * px; [[120, 770, 170, 800], [220, 765, 250, 805], [300, 772, 330, 812]].forEach(([x1, y1, x2, y2], i) => { ctx.beginPath(); ctx.moveTo(x1, y1 + (r() - 0.5)); ctx.quadraticCurveTo((x1 + x2) / 2 + 8, (y1 + y2) / 2, x2, y2); ctx.stroke(); });
  ctx.restore();
};
// the drawing moves "on twos" (15 frames a second), like hand-drawn animation
const FRAMES_PER_S = 15, t0 = performance.now();
const loop = (now) => {
  const k = Math.floor(((now - t0) / 1000) * FRAMES_PER_S) * 2 % FRAMES;
  if (k !== state.frame || state.drawing || now - (state.lastRender || 0) > 120) { state.frame = k; state.lastRender = now; render(); }
  requestAnimationFrame(loop);
};
requestAnimationFrame(loop);

// ---------- the tray ----------
const wide = matchMedia("(max-aspect-ratio: 1/1), (max-width: 760px)");
const buildTray = () => { trayHost.innerHTML = traySvg(wide.matches ? "wide" : "tall"); syncTray(); };
const syncTray = () => {
  trayHost.querySelectorAll(".cap").forEach((el) => el.classList.toggle("on", +el.dataset.ink === state.ink));
  trayHost.querySelectorAll(".needle").forEach((el) => el.classList.toggle("on", el.dataset.needle === state.needle));
  document.body.classList.toggle("holding", state.holding);
  cursor.style.setProperty("--ink", INKS[state.ink].c);
};
wide.addEventListener("change", () => { buildTray(); fit(); });
cursor.innerHTML = `<svg viewBox="-20 -140 540 300" aria-hidden="true"><g transform="rotate(-38)">${machine(7)}</g><circle class="tip" r="5"/></svg>`;

trayHost.addEventListener("click", (e) => {
  const tool = e.target.closest("[data-act]"); if (!tool) return;
  const act = tool.dataset.act;
  if (act === "machine") { state.holding = !state.holding; sound.hum(state.holding); moveCursor(e); }
  if (act === "ink") { state.ink = +tool.dataset.ink; splash(tool); sound.dip(); }
  if (act === "needle") state.needle = tool.dataset.needle;
  if (act === "undo" && strokes.length) { strokes.pop(); repaintSkin(); }
  if (act === "clean" && strokes.length) { strokes.length = 0; repaintSkin(); }
  syncTray();
});
// put the machine back: click its spot on the paper, or Esc
addEventListener("keydown", (e) => { if (e.key === "Escape" && state.holding) { state.holding = false; sound.hum(false); syncTray(); } });
const splash = (el) => { el.classList.remove("dip"); void el.getBBox(); el.classList.add("dip"); };

// ---------- the machine follows the pointer; pressing on the arm tattoos ----------
const moveCursor = (e) => { cursor.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`; };
addEventListener("pointermove", moveCursor, { passive: true });

box.addEventListener("pointerdown", (e) => {
  if (!state.holding) { box.classList.remove("nudge"); void box.offsetWidth; box.classList.add("nudge"); return; }
  const r = box.getBoundingClientRect(), [x, y] = toArm(e.clientX - r.left, e.clientY - r.top);
  if (!inside(x, y)) return;
  e.preventDefault(); box.setPointerCapture(e.pointerId);
  state.drawing = { ink: state.ink, needle: state.needle, pts: [[x, y]], done: 0 };
  strokes.push(state.drawing); paintStroke(sk, state.drawing);
  document.body.classList.add("buzzing"); sound.buzz(true);
});
box.addEventListener("pointermove", (e) => {
  const st = state.drawing; if (!st) return;
  const r = box.getBoundingClientRect();
  for (const ev of e.getCoalescedEvents?.() || [e]) {
    const [x, y] = toArm(ev.clientX - r.left, ev.clientY - r.top), last = st.pts[st.pts.length - 1];
    if (Math.hypot(x - last[0], y - last[1]) < 0.8) continue;
    st.pts.push([x, y]);
  }
  paintStroke(sk, st, Math.max(1, st.pts.length - 4)); // just the newest bit
});
const lift = () => { if (!state.drawing) return; state.drawing.done = performance.now(); state.drawing = null; document.body.classList.remove("buzzing"); sound.buzz(false); repaintSkin(); };
box.addEventListener("pointerup", lift); box.addEventListener("pointercancel", lift);

// ---------- the buzz: a rotary machine, quiet hum when held, louder on the skin ----------
const sound = (() => {
  let ac = null, gain, osc, muted = false;
  const init = () => {
    if (ac) return; ac = new (window.AudioContext || window.webkitAudioContext)();
    osc = ac.createOscillator(); osc.type = "sawtooth"; osc.frequency.value = 118;
    const wob = ac.createOscillator(), wg = ac.createGain(); wob.frequency.value = 52; wg.gain.value = 0.5;
    const am = ac.createGain(); am.gain.value = 0.5; wob.connect(wg).connect(am.gain);
    const lp = ac.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 1400;
    gain = ac.createGain(); gain.gain.value = 0;
    osc.connect(am).connect(lp).connect(gain).connect(ac.destination); osc.start(); wob.start();
  };
  const to = (v, f) => { if (!ac) return; const t = ac.currentTime; gain.gain.setTargetAtTime(muted ? 0 : v, t, 0.05); osc.frequency.setTargetAtTime(f, t, 0.08); };
  return {
    hum: (on) => { init(); ac.resume(); to(on ? 0.018 : 0, 118); },
    buzz: (on) => to(on ? 0.05 : state.holding ? 0.018 : 0, on ? 104 : 118),
    dip: () => { if (!ac || muted) return; const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = 660; g.gain.setValueAtTime(0.05, ac.currentTime); g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + 0.18); o.connect(g).connect(ac.destination); o.start(); o.stop(ac.currentTime + 0.2); },
    toggle: () => { muted = !muted; to(state.holding ? 0.018 : 0, 118); return muted; },
  };
})();
$("#mute").addEventListener("click", (e) => { const m = sound.toggle(); e.currentTarget.textContent = m ? "sound off" : "sound on"; });

// ---------- the scribbles boil: the line wobble changes a few times a second, like hand-drawn animation ----------
const turb = $("#boil feTurbulence"); let seed = 0;
setInterval(() => { turb.setAttribute("seed", (seed = (seed + 1) % 4) + 1); boil = seed; }, 130);

buildTray(); fit(); repaintSkin(); render();
new ResizeObserver(() => { fit(); render(); }).observe(box);
