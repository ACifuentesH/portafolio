import { gsap } from "gsap";
import { SPECIES } from "./species.js";
import { LAYOUT } from "./layout.js";
import { paperTile, stampMask, hookCursor } from "./texture.js";
import { water } from "./water.js";
import { tweaks, loadTweaks, snapshot } from "./tweak.js";
import { PRESETS, PRESET_ORDER, PRESET_LABEL, pageColors, fishColors } from "./presets.js";

const $ = (id) => document.getElementById(id);
const board = $("board"), wrap = $("pcWrap"), pc = $("pc"), pcFish = $("pcFish");
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
// where each cell's kanji sits, and whether it runs vertically
const KJ = { tai: "tl", maguro: "tr", sanma: "br", ika: "tr v", tako: "bl v", sake: "bl v", karei: "tr", kinme: "tl v", fugu: "br", iwashi: "tl", saba: "tr", ankou: "tl" };
const JP = { tai: [62, 8], maguro: [4, 30], sanma: [4, 12], ika: [6, 46], tako: [70, 6], sake: [80, 8], karei: [4, 10], kinme: [70, 10], fugu: [6, 10], iwashi: [80, 10], saba: [6, 10], ankou: [86, 12] };
// the gyotaku prints are pre-rendered from print.js (seeded, so they never change) into /fish/prints/*.png
const urls = Object.fromEntries(SPECIES.map((s) => [s.id, `/fish/prints/${s.id}.png`]));
const WATER = { opacity: 0, speed: 1.1, scale: 0.4, ink: "#ffc2fb" };
// page + left column (mast). Numbers are px offsets / scale factors, applied as CSS custom properties.
const PAGE = { paper: "#fffcd1", card: "#ffd6e4", rule: "#fe90f5", ink: "#f392ec",
  mastBg: "#f592ee", mastA: "#ffffff", mastB: "#0a39ca", mastInk: "#ffffff",
  titleSize: 1.2, titleX: -8, titleY: 0, badgeSize: 0.68, badgeX: -7, badgeY: 20, infoX: 0, infoY: 0 };
const defaults = snapshot(SPECIES, LAYOUT, WATER, PAGE);
const ACTUAL = { colors: fishColors(SPECIES), page: pageColors(PAGE) };
loadTweaks(SPECIES, LAYOUT, WATER, PAGE);
// colour presets: the saved tweak colours are the "custom" one
let CUSTOM = { colors: fishColors(SPECIES), page: pageColors(PAGE) };
const PKEY = "fishpedia-preset";
let active = "actual"; try { active = localStorage.getItem(PKEY) || "actual"; } catch {}
if (!PRESET_ORDER.includes(active)) active = "actual";
const presetData = (n) => (n === "actual" ? ACTUAL : n === "custom" ? CUSTOM : PRESETS[n]);
const setColors = (d) => { for (const s of SPECIES) Object.assign(s, d.colors[s.id]); Object.assign(PAGE, d.page); };
setColors(presetData(active));
const stylePage = () => {
  const root = document.documentElement.style;
  for (const k in PAGE) root.setProperty("--" + k, PAGE[k]);
  root.setProperty("--hook", hookCursor(PAGE.mastB, SPECIES[0].a));
  if (waterReady) clipWater();
};
let waterReady = false;
stylePage();

document.documentElement.style.setProperty("--speck", `url(${paperTile()})`);
document.documentElement.style.setProperty("--worn", `url(${stampMask()})`);

/* ---------- board ---------- */
const cells = SPECIES.map((s, i) => {
  const b = document.createElement("button"); b.className = "cell"; b.dataset.id = s.id; b.style.gridArea = s.id;
  b.setAttribute("aria-label", `${s.en}, ${s.kanji}. Open postcard`);
  const [jx, jy] = JP[s.id] || [6, 10], pos = KJ[s.id] || "tl";
  b.innerHTML = `<span class="no">${String(i + 1).padStart(2, "0")}</span>
    <span class="kj ${pos}" style="--kn:${[...s.kanji].length}" lang="ja">${s.kanji}<small>${s.kana}</small></span>
    <span class="jp" style="left:${jx}%;top:${jy}%" lang="ja">${s.jp}</span>
    <i class="print"></i><span class="en">${s.en}</span>`;
  b.addEventListener("click", () => open(i));
  board.appendChild(b); return b;
});
function styleCell(i) {
  const s = SPECIES[i], c = LAYOUT[s.id].cell, st = cells[i].style;
  st.setProperty("--a", s.a); st.setProperty("--b", s.b);
  st.setProperty("--tx", c.x + "%"); st.setProperty("--ty", c.y + "%"); st.setProperty("--sc", c.s);
  st.setProperty("--tilt", c.r + "deg"); st.setProperty("--fx", c.f ? -1 : 1);
}
cells.forEach((_, i) => styleCell(i));

/* ---------- water: printed pool-light caustics under everything ---------- */
const wcv = document.querySelector(".water"), wat = water(wcv, WATER);
// the water only runs over the board, never over the opaque mast
function clipWater() {
  const m = document.querySelector(".mast").getBoundingClientRect(), tall = innerHeight > innerWidth;
  const clip = tall ? `inset(${Math.round(m.bottom)}px 0 0 0)` : `inset(0 0 0 ${Math.round(m.right)}px)`;
  wcv.style.clipPath = clip; document.querySelector(".paper").style.clipPath = clip;
}
addEventListener("resize", clipWater); waterReady = true; clipWater();
const styleWater = () => { wcv.style.opacity = WATER.opacity; wat?.draw(); };
styleWater();

cells.forEach((c, i) => { const el = c.querySelector(".print"); el.style.setProperty("--m", `url(${urls[SPECIES[i].id]})`); el.classList.add("on"); });

/* ---------- postcard ---------- */
const MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"];
const now = new Date();
$("pcDate").textContent = `${String(now.getDate()).padStart(2, "0")} ${MONTHS[now.getMonth()]} ${now.getFullYear()}`;
$("pmDate").textContent = `${now.getDate()}.${ROMAN[now.getMonth()]}.${String(now.getFullYear()).slice(2)}`;
let cur = -1;

function fill(i) {
  const s = SPECIES[i];
  wrap.style.setProperty("--a", s.a); wrap.style.setProperty("--b", s.b); wrap.style.setProperty("--m", `url(${urls[s.id] || ""})`);
  $("pcKanji").textContent = s.kanji; $("pcKanji").style.setProperty("--kn", Math.max(1.4, [...s.kanji].length));
  $("pcKana").textContent = s.kana; $("pcNo").textContent = `No. ${String(i + 1).padStart(2, "0")} / 12`;
  $("pcName").textContent = s.en + "."; $("pcName").style.setProperty("--nl", s.en.length);
  $("pcSci").textContent = s.sci; $("pcNote").textContent = s.note;
  $("pcFacts").innerHTML = [["SIZE", s.size], ["FOUND", s.where], ["DEPTH", s.depth], ["IN SEASON", s.season]].map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join("");
  $("stYen").textContent = "¥" + s.stamp; $("stKj").textContent = s.kanji; $("stFish").style.setProperty("--m", `url(${urls[s.id] || ""})`);
}

// where the big print sits: half on the card, half breaking out of it (pose per fish in layout.js)
function target(i) {
  const s = SPECIES[i], ar = s.shape.ar, k = s.shape.kind, L = LAYOUT[s.id].card;
  // the card's resting box (it may still be flying in, so don't measure its transformed rect)
  const cw = pc.offsetWidth, ch = pc.offsetHeight, r = { width: cw, height: ch, left: (innerWidth - cw) / 2, top: (innerHeight - ch) / 2 };
  if (ch <= cw) return { w: cw * L.w, h: cw * L.w * ar, cx: r.left + cw * L.x, cy: r.top + ch * L.y, rot: L.r, f: L.f };
  // portrait card: the fish lives in the top band; steep poses get a little smaller so they stay in frame
  const tilt = Math.abs(Math.sin((L.r * Math.PI) / 180));
  let w = k === "squid" ? (ch * 0.42) / ar : k === "octopus" ? cw * 0.6 : cw * Math.min(1, L.w / 0.6) * (1 - 0.45 * tilt);
  if (k === "squid") w *= 1 - 0.3 * Math.abs(Math.cos((L.r * Math.PI) / 180));
  return { w, h: w * ar, cx: r.left + cw * (k === "squid" ? 0.5 : 0.44), cy: r.top + ch * (k === "squid" ? 0.16 : 0.19), rot: L.r, f: L.f };
}
// the visible box of a mask drawn with `contain` inside an element
// (measured untransformed, then the cell's own offset/scale/tilt/mirror applied)
function containBox(el, ar, i) {
  const c = LAYOUT[SPECIES[i].id].cell, W = el.offsetWidth, H = el.offsetHeight, r = el.offsetParent.getBoundingClientRect();
  let w = W, h = w * ar; if (h > H) { h = H; w = h / ar; }
  return { cx: r.left + el.offsetLeft + W / 2 + (W * c.x) / 100, cy: r.top + el.offsetTop + H * 0.6 + (H * c.y) / 100 - (H * 0.1), w: w * c.s, r: c.r, f: c.f ? -1 : 1 };
}
function placeFish(i, from) {
  const t = target(i); gsap.set(pcFish, { width: t.w, height: t.h, transformOrigin: "50% 50%" });
  const end = { x: t.cx - t.w / 2, y: t.cy - t.h / 2, rotation: t.rot, scale: 1, "--fx": t.f ? -1 : 1 };
  if (!from || reduce) { gsap.set(pcFish, end); return; }
  gsap.fromTo(pcFish, { x: from.cx - t.w / 2, y: from.cy - t.h / 2, rotation: from.r, scale: from.w / t.w, "--fx": from.f }, { ...end, duration: 0.85, ease: "expo.inOut" });
}

function open(i) {
  if (!urls[SPECIES[i].id]) return;
  const first = cur < 0; cur = i; fill(i); wrap.hidden = false;
  cells.forEach((c, k) => c.querySelector(".print").style.visibility = k === i ? "hidden" : "");
  const src = containBox(cells[i].querySelector(".print"), SPECIES[i].shape.ar, i);
  if (first && !reduce) {
    gsap.fromTo("#pcBack", { opacity: 0 }, { opacity: 1, duration: 0.4 });
    gsap.fromTo(pc, { y: innerHeight * 0.6, rotation: -9, opacity: 0 }, { y: 0, rotation: -1.2, opacity: 1, duration: 0.8, ease: "expo.out" });
  }
  requestAnimationFrame(() => {
    placeFish(i, first ? src : null);
    if (!reduce) {
      gsap.fromTo("#stamp", { scale: 1.5, rotation: -10, opacity: 0 }, { scale: 1, rotation: 4, opacity: 1, duration: 0.4, delay: first ? 0.55 : 0.1, ease: "back.out(2)" });
      gsap.fromTo("#postmark", { scale: 1.7, opacity: 0 }, { scale: 1, opacity: 0.82, duration: 0.22, delay: first ? 0.95 : 0.4, ease: "power4.in" });
      if (!first) gsap.fromTo(pcFish, { opacity: 0, x: "-=60" }, { opacity: 1, x: "+=60", duration: 0.45, ease: "expo.out" });
    }
  });
  $("pcClose").focus({ preventScroll: true });
}
function close() {
  if (cur < 0) return; const i = cur; cur = -1;
  const done = () => { wrap.hidden = true; cells.forEach((c) => c.querySelector(".print").style.visibility = ""); cells[i].focus({ preventScroll: true }); };
  if (reduce) return done();
  const to = containBox(cells[i].querySelector(".print"), SPECIES[i].shape.ar, i), w = gsap.getProperty(pcFish, "width");
  gsap.to(pcFish, { x: to.cx - w / 2, y: to.cy - gsap.getProperty(pcFish, "height") / 2, rotation: to.r, scale: to.w / w, "--fx": to.f, duration: 0.6, ease: "expo.inOut" });
  gsap.to(pc, { y: innerHeight * 0.7, rotation: 6, opacity: 0, duration: 0.5, ease: "expo.in" });
  gsap.to("#pcBack", { opacity: 0, duration: 0.5, onComplete: () => { gsap.set(pc, { clearProps: "all" }); done(); } });
}
const step = (d) => open((cur + d + SPECIES.length) % SPECIES.length);
$("pcClose").addEventListener("click", close); $("pcBack").addEventListener("click", close);
$("pcPrev").addEventListener("click", () => step(-1)); $("pcNext").addEventListener("click", () => step(1));
addEventListener("keydown", (e) => { if (cur < 0) return; if (e.key === "Escape") close(); else if (e.key === "ArrowRight") step(1); else if (e.key === "ArrowLeft") step(-1); });
addEventListener("resize", () => { if (cur >= 0) placeFish(cur, null); });


/* ---------- preset switcher ---------- */
const chips = document.createElement("div"); chips.className = "presets"; chips.setAttribute("role", "radiogroup"); chips.setAttribute("aria-label", "Colour preset");
chips.innerHTML = PRESET_ORDER.map((n) => `<button role="radio" data-p="${n}" title="${PRESET_LABEL[n]}"><i></i><span>${PRESET_LABEL[n]}</span></button>`).join("");
document.querySelector(".mast").insertBefore(chips, document.querySelector(".colophon"));
function paintChips() {
  chips.querySelectorAll("button").forEach((b) => {
    const d = presetData(b.dataset.p), c = d.colors;
    b.querySelector("i").style.background = `conic-gradient(${d.page.mastBg} 0 25%, ${c.tai.a} 0 50%, ${d.page.paper} 0 75%, ${c.maguro.a} 0)`;
    b.setAttribute("aria-checked", b.dataset.p === active);
  });
}
function applyPreset(n) {
  active = n; try { localStorage.setItem(PKEY, n); } catch {}
  setColors(presetData(n)); cells.forEach((_, i) => styleCell(i)); stylePage();
  if (cur >= 0) fill(cur);
  paintChips(); tw.sync();
}
chips.addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) applyPreset(b.dataset.p); });
// editing a colour in the tweak panel always edits "custom" (starting from whatever is showing)
const onColorEdit = () => {
  if (active === "custom") return;
  CUSTOM = { colors: fishColors(SPECIES), page: pageColors(PAGE) }; active = "custom";
  try { localStorage.setItem(PKEY, active); } catch {}
  paintChips();
};
const persist = (d) => {
  if (active === "custom") { CUSTOM = { colors: fishColors(SPECIES), page: pageColors(PAGE) }; paintChips(); }
  d.colors = CUSTOM.colors; Object.assign(d.page, CUSTOM.page); return d;
};

const tw = tweaks({ onColorEdit, persist, defaults, SPECIES, LAYOUT, WATER, PAGE, stylePage, cells, styleCell, styleWater,
  openCard: (i) => open(i), closeCard: () => close(), isOpen: () => cur >= 0, refit: () => cur >= 0 && placeFish(cur, null) });
paintChips();
