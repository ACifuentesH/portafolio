import { gsap } from "gsap";
import { SPECIES } from "./species.js";
import { renderPrint } from "./print.js";

const $ = (id) => document.getElementById(id);
const board = $("board"), wrap = $("pcWrap"), pc = $("pc"), pcFish = $("pcFish");
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
// where each cell's kanji sits, and whether it runs vertically
const KJ = { tai: "tl", maguro: "tr", sanma: "br", ika: "tr v", tako: "bl v", sake: "bl v", karei: "tr", kinme: "tl v", fugu: "br", iwashi: "tl", saba: "tr", ankou: "tl" };
const JP = { tai: [62, 8], maguro: [4, 30], sanma: [4, 12], ika: [6, 46], tako: [70, 6], sake: [80, 8], karei: [4, 10], kinme: [70, 10], fugu: [6, 10], iwashi: [80, 10], saba: [6, 10], ankou: [86, 12] };
const urls = {};

/* ---------- board ---------- */
const cells = SPECIES.map((s, i) => {
  const b = document.createElement("button"); b.className = "cell"; b.dataset.id = s.id; b.style.gridArea = s.id;
  b.style.setProperty("--a", s.a); b.style.setProperty("--b", s.b);
  b.setAttribute("aria-label", `${s.en}, ${s.kanji}. Open postcard`);
  const [jx, jy] = JP[s.id] || [6, 10], pos = KJ[s.id] || "tl", tilt = ((i * 37) % 9) - 4;
  b.innerHTML = `<span class="no">${String(i + 1).padStart(2, "0")}</span>
    <span class="kj ${pos}" style="--kn:${[...s.kanji].length}" lang="ja">${s.kanji}<small>${s.kana}</small></span>
    <span class="jp" style="left:${jx}%;top:${jy}%" lang="ja">${s.jp}</span>
    <i class="print" style="--tilt:${tilt}deg"></i><span class="en">${s.en}</span>`;
  b.addEventListener("click", () => open(i));
  board.appendChild(b); return b;
});

// print the fish one by one, each landing like a stamp
async function printAll() {
  for (const [i, s] of SPECIES.entries()) {
    urls[s.id] = await renderPrint(s.shape, s.shape.seed);
    const el = cells[i].querySelector(".print"); el.style.setProperty("--m", `url(${urls[s.id]})`);
    el.classList.add("on");
    if (!reduce) gsap.fromTo(el, { scale: 1.25, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.32, ease: "power4.in", clearProps: "transform" });
    await new Promise((r) => setTimeout(r, 30));
  }
}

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

// where the big print sits: half on the card, half breaking out of it
function target(i) {
  const s = SPECIES[i], ar = s.shape.ar, k = s.shape.kind;
  // the card's resting box (it may still be flying in, so don't measure its transformed rect)
  const cw = pc.offsetWidth, ch = pc.offsetHeight, r = { width: cw, height: ch, left: (innerWidth - cw) / 2, top: (innerHeight - ch) / 2 }, tall = ch > cw;
  let w, cx, cy, rot;
  if (tall) {
    if (k === "squid") { w = r.height * 0.5 / ar; cx = r.left + r.width * 0.5; cy = r.top + r.height * 0.14; rot = 90; }
    else if (k === "octopus") { w = r.width * 0.6; cx = r.left + r.width * 0.42; cy = r.top + r.height * 0.18; rot = -8; }
    else { w = r.width * 1.0; cx = r.left + r.width * 0.42; cy = r.top + r.height * 0.18; rot = -8; }
  } else if (k === "squid") { w = (r.height * 1.12) / ar; cx = r.left + r.width * 0.21; cy = r.top + r.height * 0.38; rot = 9; }
  else if (k === "octopus") { w = r.height * 0.86; cx = r.left + r.width * 0.21; cy = r.top + r.height * 0.66; rot = -6; }
  else if (k === "flat") { w = r.width * 0.5; cx = r.left + r.width * 0.2; cy = r.top + r.height * 0.6; rot = -14; }
  else { w = r.width * (ar < 0.3 ? 0.66 : 0.6); cx = r.left + r.width * 0.19; cy = r.top + r.height * 0.56; rot = -10; }
  return { w, h: w * ar, cx, cy, rot };
}
// the visible box of a mask drawn with `contain` inside an element
function containBox(el, ar) {
  const r = el.getBoundingClientRect(); let w = r.width, h = w * ar; if (h > r.height) { h = r.height; w = h / ar; }
  return { cx: r.left + r.width / 2, cy: r.top + r.height / 2, w };
}
function placeFish(i, from) {
  const t = target(i); gsap.set(pcFish, { width: t.w, height: t.h, transformOrigin: "50% 50%" });
  const end = { x: t.cx - t.w / 2, y: t.cy - t.h / 2, rotation: t.rot, scale: 1 };
  if (!from || reduce) { gsap.set(pcFish, end); return; }
  gsap.fromTo(pcFish, { x: from.cx - t.w / 2, y: from.cy - t.h / 2, rotation: 0, scale: from.w / t.w }, { ...end, duration: 0.85, ease: "expo.inOut" });
}

function open(i) {
  if (!urls[SPECIES[i].id]) return;
  const first = cur < 0; cur = i; fill(i); wrap.hidden = false;
  cells.forEach((c, k) => c.querySelector(".print").style.visibility = k === i ? "hidden" : "");
  const src = containBox(cells[i].querySelector(".print"), SPECIES[i].shape.ar);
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
  const to = containBox(cells[i].querySelector(".print"), SPECIES[i].shape.ar), w = gsap.getProperty(pcFish, "width");
  gsap.to(pcFish, { x: to.cx - w / 2, y: to.cy - gsap.getProperty(pcFish, "height") / 2, rotation: 0, scale: to.w / w, duration: 0.6, ease: "expo.inOut" });
  gsap.to(pc, { y: innerHeight * 0.7, rotation: 6, opacity: 0, duration: 0.5, ease: "expo.in" });
  gsap.to("#pcBack", { opacity: 0, duration: 0.5, onComplete: () => { gsap.set(pc, { clearProps: "all" }); done(); } });
}
const step = (d) => open((cur + d + SPECIES.length) % SPECIES.length);
$("pcClose").addEventListener("click", close); $("pcBack").addEventListener("click", close);
$("pcPrev").addEventListener("click", () => step(-1)); $("pcNext").addEventListener("click", () => step(1));
addEventListener("keydown", (e) => { if (cur < 0) return; if (e.key === "Escape") close(); else if (e.key === "ArrowRight") step(1); else if (e.key === "ArrowLeft") step(-1); });
addEventListener("resize", () => { if (cur >= 0) placeFish(cur, null); });

document.fonts.ready.then(printAll);
