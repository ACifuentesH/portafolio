import { stippleFlow, DEFAULTS } from "./scene.js";
import { karaoke } from "./nowplaying.js";

// values can also come from the URL: /stipple/?text=hola&bg=%23ff0000&ink=%23ffffff
const q = new URLSearchParams(location.search);
const params = { ...DEFAULTS };
if (q.get("text")) params.text = q.get("text");
if (q.get("bg")) params.backgroundColor = q.get("bg");
if (q.get("ink")) params.ink = q.get("ink");

const canvas = document.getElementById("sf");
const fit = () => { // render at the size it is shown (capped), like the player's "fill" mode
  const r = canvas.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2);
  const k = Math.min(dpr, 2200 / Math.max(r.width, r.height)); // cap the pixel count on big screens
  canvas.width = Math.round(r.width * k); canvas.height = Math.round(r.height * k);
};
const light = (h) => { const n = parseInt(h.slice(1), 16); return (n >> 16 & 255) * 0.299 + (n >> 8 & 255) * 0.587 + (n & 255) * 0.114; };
const paint = () => {
  const r = document.documentElement.style;
  r.setProperty("--bg", params.backgroundColor); r.setProperty("--ink", params.ink);
  // accent on the black playlist: whichever song colour reads better on black
  r.setProperty("--accent", light(params.backgroundColor) >= light(params.ink) ? params.backgroundColor : params.ink);
};
fit(); paint();

document.fonts.load(`800 100px "${params.fontFamily}"`).catch(() => {}).finally(() => {
  const sf = stippleFlow(canvas, params);
  addEventListener("resize", () => { fit(); sf.draw(); });

  const form = document.getElementById("panel"), knob = document.getElementById("knob");
  const k = karaoke({ sf, params, paint, demo: q.has("demo") });
  for (const el of form.elements) if (el.name) el.value = params[el.name];
  form.addEventListener("input", (e) => {
    const el = e.target;
    if (!el.name) return; // song colour fields are handled by the karaoke module
    params[el.name] = el.type === "range" ? +el.value : el.value;
    sf.set({ [el.name]: params[el.name] }); paint(); if (el.name === "ink") k.refresh();
  });
  form.addEventListener("submit", (e) => e.preventDefault());
  knob.addEventListener("click", () => { form.hidden = !form.hidden; knob.setAttribute("aria-expanded", String(!form.hidden)); });
});
