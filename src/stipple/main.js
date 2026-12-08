import { stippleFlow, DEFAULTS } from "./scene.js";
import { karaoke } from "./nowplaying.js";
import { SONGS, lighter } from "./karaoke.js";

// the page opens straight on the first song, in its colours
const params = { ...DEFAULTS, backgroundColor: SONGS[0].bg, ink: SONGS[0].ink, shift: 0.6 };
const root = document.documentElement.style;
const paint = () => {
  root.setProperty("--bg", params.backgroundColor); root.setProperty("--ink", params.ink);
  // accent on the dark glass: whichever song colour reads better there
  root.setProperty("--accent", lighter(params.backgroundColor, params.ink));
};
paint();

document.fonts.load(`800 100px "${params.fontFamily}"`).catch(() => {}).finally(() => {
  const sf = stippleFlow(document.getElementById("sf"), params);
  karaoke({ sf, params, paint });

  // EDIT panel: the look of the dots
  const form = document.getElementById("panel"), knob = document.getElementById("knob");
  for (const el of form.elements) if (el.name) el.value = params[el.name];
  form.addEventListener("input", (e) => {
    const el = e.target;
    if (!el.name) return; // song colour fields are handled by the karaoke module
    params[el.name] = +el.value; sf.set({ [el.name]: params[el.name] });
  });
  form.addEventListener("submit", (e) => e.preventDefault());
  knob.addEventListener("click", () => { form.hidden = !form.hidden; knob.setAttribute("aria-expanded", String(!form.hidden)); });
});
