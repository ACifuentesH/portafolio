// Temporary design panel: recolour and reposition every fish, tune the water. Saved in localStorage;
// "COPY JSON" exports the values so they can be baked into species.js / layout.js. Remove when done.
const KEY = "fishpedia-tweaks-v1";

export function loadTweaks(SPECIES, LAYOUT, WATER, PAGE) {
  try {
    const t = JSON.parse(localStorage.getItem(KEY) || "null"); if (!t) return;
    for (const s of SPECIES) {
      if (t.colors?.[s.id]) Object.assign(s, t.colors[s.id]);
      if (t.layout?.[s.id]) { Object.assign(LAYOUT[s.id].cell, t.layout[s.id].cell); Object.assign(LAYOUT[s.id].card, t.layout[s.id].card); }
    }
    if (t.water) Object.assign(WATER, t.water);
    if (t.page) Object.assign(PAGE, t.page);
  } catch {}
}

export const snapshot = (SPECIES, LAYOUT, WATER, PAGE) => JSON.parse(JSON.stringify({ colors: Object.fromEntries(SPECIES.map((s) => [s.id, { a: s.a, b: s.b }])), layout: LAYOUT, water: WATER, page: PAGE }));

export function tweaks({ onColorEdit, persist, defaults, SPECIES, LAYOUT, WATER, PAGE, stylePage, cells, styleCell, styleWater, openCard, closeCard, isOpen, refit }) {
  let sel = 0, on = false;

  const btn = document.createElement("button"); btn.className = "tw-toggle"; btn.textContent = "⚙ TWEAK";
  const p = document.createElement("aside"); p.className = "tw"; p.hidden = true;
  const sl = (k, label, min, max, step) => `<label><span>${label}</span><input type="range" data-k="${k}" min="${min}" max="${max}" step="${step}"><output></output></label>`;
  p.innerHTML = `<header><b>TWEAK</b><small>click a fish on the board to pick it</small></header>
    <label class="row"><span>FISH</span><select data-k="pick">${SPECIES.map((s, i) => `<option value="${i}">${String(i + 1).padStart(2, "0")} ${s.en}</option>`).join("")}</select></label>
    <fieldset><legend>PAGE</legend>
      <label class="row"><span>BACKGROUND</span><input type="color" data-k="pg.paper"></label>
      <label class="row"><span>POSTCARD</span><input type="color" data-k="pg.card"></label>
      <label class="row"><span>GRID LINES</span><input type="color" data-k="pg.rule"></label>
      <label class="row"><span>TEXT</span><input type="color" data-k="pg.ink"></label></fieldset>
    <fieldset><legend>LEFT COLUMN</legend>
      <label class="row"><span>BACKGROUND</span><input type="color" data-k="pg.mastBg"></label>
      <label class="row"><span>TITLE INK</span><input type="color" data-k="pg.mastA"></label>
      <label class="row"><span>OFFSET INK</span><input type="color" data-k="pg.mastB"></label>
      <label class="row"><span>SMALL TEXT</span><input type="color" data-k="pg.mastInk"></label>
      ${sl("pg.titleSize", "TITLE SIZE", 0.5, 1.6, 0.01)}${sl("pg.titleX", "TITLE X", -150, 150, 1)}${sl("pg.titleY", "TITLE Y", -150, 300, 1)}
      ${sl("pg.badgeSize", "CIRCLE SIZE", 0.5, 2, 0.01)}${sl("pg.badgeX", "CIRCLE X", -150, 150, 1)}${sl("pg.badgeY", "CIRCLE Y", -300, 150, 1)}
      ${sl("pg.infoX", "INFO X", -150, 150, 1)}${sl("pg.infoY", "INFO Y", -300, 100, 1)}</fieldset>
    <fieldset><legend>COLOURS</legend>
      <label class="row"><span>FISH INK</span><input type="color" data-k="a"></label>
      <label class="row"><span>KANJI INK</span><input type="color" data-k="b"></label></fieldset>
    <fieldset><legend>ON THE BOARD</legend>
      ${sl("cell.x", "MOVE X", -60, 60, 1)}${sl("cell.y", "MOVE Y", -60, 60, 1)}${sl("cell.s", "SIZE", 0.4, 1.8, 0.01)}${sl("cell.r", "TILT", -180, 180, 1)}
      <label class="row"><span>MIRROR</span><input type="checkbox" data-k="cell.f"></label></fieldset>
    <fieldset><legend>ON THE POSTCARD</legend>
      ${sl("card.x", "MOVE X", -0.2, 1.2, 0.01)}${sl("card.y", "MOVE Y", -0.2, 1.2, 0.01)}${sl("card.w", "SIZE", 0.15, 1.2, 0.01)}${sl("card.r", "ROTATE", -180, 360, 1)}
      <label class="row"><span>MIRROR</span><input type="checkbox" data-k="card.f"></label></fieldset>
    <fieldset><legend>WATER</legend>
      ${sl("w.opacity", "STRENGTH", 0, 1, 0.01)}${sl("w.speed", "SPEED", 0, 1.5, 0.01)}${sl("w.scale", "RIPPLE SIZE", 0.4, 4, 0.01)}
      <label class="row"><span>INK</span><input type="color" data-k="w.ink"></label></fieldset>
    <footer><button data-a="copy">COPY JSON</button><button data-a="fish">RESET FISH</button><button data-a="all">RESET ALL</button></footer>`;
  document.body.append(btn, p);
  const q = (k) => p.querySelector(`[data-k="${k}"]`);

  const get = (k) => {
    const s = SPECIES[sel], L = LAYOUT[s.id], [g, f] = k.split(".");
    if (k === "a" || k === "b") return s[k];
    if (g === "w") return WATER[f];
    if (g === "pg") return PAGE[f];
    return L[g][f];
  };
  const sync = () => {
    q("pick").value = sel;
    p.querySelectorAll("[data-k]").forEach((el) => {
      const k = el.dataset.k; if (k === "pick") return; const v = get(k);
      if (el.type === "checkbox") el.checked = !!v; else el.value = v;
      if (el.nextElementSibling?.tagName === "OUTPUT") el.nextElementSibling.textContent = (+v).toFixed(el.step < 1 ? 2 : 0);
    });
    cells.forEach((c, i) => c.classList.toggle("tw-sel", on && i === sel));
  };
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(persist(dump()))); } catch {} };
  const dump = () => snapshot(SPECIES, LAYOUT, WATER, PAGE);

  p.addEventListener("input", (e) => {
    const el = e.target, k = el.dataset.k; if (!k) return;
    if (k === "pick") { sel = +el.value; if (isOpen()) openCard(sel); return sync(); }
    if (el.type === "color" && !k.startsWith("w.")) onColorEdit();
    const s = SPECIES[sel], v = el.type === "checkbox" ? (el.checked ? 1 : 0) : el.type === "color" ? el.value : +el.value, [g, f] = k.split(".");
    if (k === "a" || k === "b") { s[k] = v; styleCell(sel); if (isOpen()) openCard(sel, true); }
    else if (g === "w") { WATER[f] = v; styleWater(); }
    else if (g === "pg") { PAGE[f] = v; stylePage(); }
    else if (g === "cell") { LAYOUT[s.id].cell[f] = v; if (isOpen()) closeCard(); styleCell(sel); }
    else { LAYOUT[s.id].card[f] = v; if (!isOpen()) openCard(sel); else refit(); }
    save(); sync();
  });
  p.addEventListener("click", (e) => {
    const a = e.target.dataset?.a; if (!a) return;
    if (a === "copy") {
      const txt = JSON.stringify(persist(dump()), null, 1);
      navigator.clipboard?.writeText(txt).then(() => flash(e.target, "COPIED ✓"), () => prompt("Copy this:", txt));
      return;
    }
    onColorEdit();
    const d = defaults, ids = a === "all" ? SPECIES.map((s) => s.id) : [SPECIES[sel].id];
    for (const id of ids) {
      const s = SPECIES.find((x) => x.id === id); Object.assign(s, d.colors[id]);
      Object.assign(LAYOUT[id].cell, d.layout[id].cell); Object.assign(LAYOUT[id].card, d.layout[id].card);
    }
    if (a === "all") { Object.assign(WATER, d.water); Object.assign(PAGE, d.page); stylePage(); }
    SPECIES.forEach((_, i) => styleCell(i)); styleWater(); if (isOpen()) refit();
    save(); sync();
  });
  const flash = (b, t) => { const o = b.textContent; b.textContent = t; setTimeout(() => (b.textContent = o), 1200); };

  // while the panel is open, a click on the board picks the fish instead of opening its postcard
  cells.forEach((c, i) => c.addEventListener("click", (e) => { if (!on) return; e.stopImmediatePropagation(); sel = i; sync(); }, { capture: true }));
  const toggle = () => { on = !on; p.hidden = !on; btn.classList.toggle("on", on); document.body.classList.toggle("tweaking", on); sync(); };
  btn.addEventListener("click", toggle);
  addEventListener("keydown", (e) => { if (e.key === "t" && !/INPUT|SELECT/.test(e.target.tagName)) toggle(); });
  sync();
  return { sync };
}
