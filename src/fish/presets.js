// Colour presets. Each sets the fish inks (a = print, b = kanji) and the page/mast colours.
// "actual" is captured from the code at startup; "custom" is whatever the tweak panel last saved.
const g = (a, b) => ({ a, b });
export const PRESET_ORDER = ["actual", "rosa", "azul", "custom"];
export const PRESET_LABEL = { actual: "COLOR", rosa: "GRIS · ROSA", azul: "GRIS · AZUL · ROJO", custom: "MÍO ✎" };
export const PRESETS = {
  rosa: {
    page: { paper: "#ecebe8", card: "#f7f6f3", rule: "#bdbdbd", ink: "#2a2a2a", mastBg: "#141414", mastA: "#ff4f9e", mastB: "#8c8c8c", mastInk: "#f1f1f1" },
    colors: {
      tai: g("#ff4f9e", "#141414"), maguro: g("#141414", "#ff4f9e"), saba: g("#6e6e6e", "#ff4f9e"), sanma: g("#2e2e2e", "#ff8cc2"),
      sake: g("#ff4f9e", "#3a3a3a"), karei: g("#8f8f8f", "#141414"), ankou: g("#141414", "#ff8cc2"), fugu: g("#a6a6a6", "#ff4f9e"),
      iwashi: g("#4a4a4a", "#ff4f9e"), kinme: g("#ff4f9e", "#141414"), ika: g("#1e1e1e", "#ff4f9e"), tako: g("#ff8cc2", "#2e2e2e"),
    },
  },
  azul: {
    page: { paper: "#eeeeec", card: "#f8f8f6", rule: "#b9bcc4", ink: "#1a1a1a", mastBg: "#1d2bd9", mastA: "#ffffff", mastB: "#ff2a1a", mastInk: "#ffffff" },
    colors: {
      tai: g("#ff2a1a", "#141414"), maguro: g("#1d2bd9", "#ff2a1a"), saba: g("#5f5f5f", "#1d2bd9"), sanma: g("#141414", "#ff2a1a"),
      sake: g("#ff2a1a", "#1d2bd9"), karei: g("#8a8a8a", "#ff2a1a"), ankou: g("#1d2bd9", "#141414"), fugu: g("#a3a3a3", "#1d2bd9"),
      iwashi: g("#1d2bd9", "#ff2a1a"), kinme: g("#ff2a1a", "#141414"), ika: g("#2b2b2b", "#1d2bd9"), tako: g("#ff2a1a", "#5f5f5f"),
    },
  },
};
// the colour half of PAGE (numbers there are positions/sizes, which presets leave alone)
export const pageColors = (PAGE) => Object.fromEntries(Object.entries(PAGE).filter(([, v]) => typeof v === "string" && v[0] === "#"));
export const fishColors = (SPECIES) => Object.fromEntries(SPECIES.map((s) => [s.id, { a: s.a, b: s.b }]));
