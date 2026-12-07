import { stippleFlow, DEFAULTS } from "./scene.js";
import { nowPlaying } from "./nowplaying.js";
import { clientId, setClientId } from "./spotify.js";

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
const paint = () => { document.documentElement.style.setProperty("--bg", params.backgroundColor); document.documentElement.style.setProperty("--ink", params.ink); };
fit(); paint();

document.fonts.load(`800 100px "${params.fontFamily}"`).catch(() => {}).finally(() => {
  const sf = stippleFlow(canvas, params);
  addEventListener("resize", () => { fit(); sf.draw(); });

  const form = document.getElementById("panel"), knob = document.getElementById("knob");
  const openPanel = () => { form.hidden = false; knob.setAttribute("aria-expanded", "true"); form.elements.spotifyClient.focus(); };
  const np = nowPlaying({ onNeedClientId: openPanel, demo: q.has("demo") });
  for (const el of form.elements) if (el.name) el.value = el.name === "spotifyClient" ? clientId() : params[el.name];
  form.addEventListener("input", (e) => {
    const el = e.target;
    if (el.name === "spotifyClient") { setClientId(el.value); return np.refresh(); }
    params[el.name] = el.type === "range" ? +el.value : el.value;
    sf.set({ [el.name]: params[el.name] }); paint();
  });
  form.addEventListener("submit", (e) => e.preventDefault());
  knob.addEventListener("click", () => { form.hidden = !form.hidden; knob.setAttribute("aria-expanded", String(!form.hidden)); });
});
