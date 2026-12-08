// The artist's tray, seen from above, drawn as scribbles. Every item is drawn around its own origin and
// placed by a layout: a tall tray next to the arm (desktop) or a wide one under it (phone).
import { line, ellipse, rect, hatch, squiggle } from "./scribble.js";

export const INKS = [
  { name: "black", c: "#141414" },
  { name: "red", c: "#d7262b" },
  { name: "blue", c: "#1f4fd8" },
  { name: "green", c: "#169447" },
  { name: "yellow", c: "#f2bd1d" },
];
export const NEEDLES = { liner: { w: 3.2, a: 0.95 }, shader: { w: 9, a: 0.38 } };

const P = (d, cls = "") => `<path d="${d}"${cls ? ` class="${cls}"` : ""}/>`;
const label = (x, y, t, size = 22, anchor = "middle") => `<text x="${x}" y="${y}" font-size="${size}" text-anchor="${anchor}">${t}</text>`;
const hit = (shape) => shape.replace(/^<(\w+)/, '<$1 class="hit"'); // invisible, generous click area

// ---------- the machine (also used as the cursor): needle tip at (0,0), body going right ----------
export function machine(seed = 3) {
  return [
    P(line(0, 0, 34, 0, seed, 0.6)),
    P("M34 -5L62 -13L62 13L34 5L34 -5"),
    P(rect(62, -15, 112, 30, 12, seed + 1, 1.6)),
    // grip texture
    ...[78, 92, 106, 120, 134, 148, 160].map((x, i) => P(line(x, -12, x - 6, 12, seed + 10 + i, 0.8))),
    P(rect(174, -19, 150, 38, 10, seed + 2, 1.6)),
    P(line(206, -18, 206, 18, seed + 3, 1)),
    P(ellipse(268, 0, 10, 7, seed + 4)),
    P(rect(324, -11, 22, 22, 6, seed + 5, 1)),
    // cable
    P(squiggle([[346, 0], [380, 6], [400, 30], [388, 58], [410, 78], [452, 84], [480, 110]], seed + 6, 4), "cable"),
  ].join("");
}

// ---------- tray items, each around its own origin ----------
const items = {
  razor: () => `<g data-act="undo" class="tool">
    ${hit(`<rect x="-6" y="-6" width="200" height="72" rx="12"/>`)}
    <g class="pink">${P(Array.from({ length: 15 }, (_, i) => `${i ? "L" : "M"}${8 + i * 9} ${i % 2 ? 37 : 23}`).join(""))}</g>
    ${P(rect(0, 19, 140, 22, 11, 41))}${P(rect(138, 0, 48, 60, 9, 42))}
    ${P(line(150, 10, 150, 50, 43, 1))}${P(line(162, 8, 162, 52, 44, 1))}${P(line(174, 10, 174, 50, 45, 1))}
    ${label(95, 92, "undo")}</g>`,
  jar: () => `<g class="deco">
    ${P(ellipse(0, 0, 46, 46, 51))}${P(ellipse(0, 0, 34, 34, 52))}
    <g class="fill-black">${P(hatch(0, 0, 26, 53, 5))}</g></g>`,
  bottle: () => `<g data-act="clean" class="tool">
    ${hit(`<circle cx="0" cy="0" r="62"/>`)}
    <g class="soap">${P(hatch(0, 0, 44, 61, 9, 0.5))}</g>
    ${P(ellipse(0, 0, 52, 52, 62))}${P(ellipse(0, 0, 16, 16, 63))}
    ${P(squiggle([[10, -10], [34, -40], [62, -50], [84, -46]], 64, 2))}
    ${label(0, 92, "clean")}</g>`,
  cap: (i) => `<g data-act="ink" data-ink="${i}" class="tool cap">
    ${hit(`<circle cx="0" cy="0" r="34"/>`)}
    <g class="ink" style="color:${INKS[i].c}">${P(hatch(0, 0, 20, 70 + i, 4.2, -0.5 + i * 0.3))}</g>
    ${P(ellipse(0, 0, 28, 28, 80 + i))}${P(ellipse(0, 0, 21, 21, 90 + i, 0.1))}
    <g class="pick">${P(ellipse(0, 0, 37, 37, 95 + i, 0.08))}</g></g>`,
  spatula: () => `<g class="deco">
    ${P(rect(0, 0, 38, 380, 19, 101))}
    ${P(squiggle([[12, 40], [16, 140], [12, 240], [16, 330]], 102, 2), "thin")}
    ${P(squiggle([[25, 70], [22, 180], [26, 300]], 103, 2), "thin")}</g>`,
  paper: () => `<g>
    ${P(rect(0, 0, 300, 400, 4, 111, 3))}
    ${P(squiggle([[30, 60], [110, 84], [170, 70]], 112, 3), "thin")}
    ${P(squiggle([[160, 330], [230, 352], [276, 340]], 113, 3), "thin")}
    <g class="slot">${P(rect(46, 40, 210, 320, 14, 114, 2))}</g>
    <g data-act="machine" class="tool machine-home" transform="translate(84 330) rotate(-62)">
      ${hit(`<rect x="-14" y="-34" width="380" height="68" rx="20"/>`)}${machine()}</g>
    ${label(150, 440, "grab me ✶", 24)}</g>`,
  liner: () => `<g data-act="needle" data-needle="liner" class="tool needle">
    ${hit(`<rect x="-4" y="-4" width="232" height="76" rx="10"/>`)}
    ${P(rect(0, 0, 224, 68, 10, 121))}${P(rect(18, 24, 110, 20, 10, 122, 1.2))}${P(line(128, 34, 150, 34, 123, 0.4))}
    ${label(184, 43, "liner", 20)}<g class="pick">${P(rect(-8, -8, 240, 84, 14, 124, 2))}</g></g>`,
  shader: () => `<g data-act="needle" data-needle="shader" class="tool needle">
    ${hit(`<rect x="-4" y="-4" width="232" height="76" rx="10"/>`)}
    ${P(rect(0, 0, 224, 68, 10, 131))}${P(rect(18, 20, 110, 28, 12, 132, 1.2))}
    ${P(line(128, 28, 150, 28, 133, 0.4))}${P(line(128, 34, 152, 34, 134, 0.4))}${P(line(128, 40, 150, 40, 135, 0.4))}
    ${label(186, 43, "shader", 19)}<g class="pick">${P(rect(-8, -8, 240, 84, 14, 136, 2))}</g></g>`,
};

const at = (x, y, svg, s = 1, rot = 0) => `<g transform="translate(${x} ${y})${rot ? ` rotate(${rot})` : ""}${s !== 1 ? ` scale(${s})` : ""}">${svg}</g>`;

export const LAYOUTS = {
  // tall tray beside the arm (the sketch: tools on top, ink caps down the left, machine on a paper)
  tall: { w: 620, h: 820, draw: () => [
    P(rect(18, 18, 584, 784, 40, 1, 3)), P(rect(40, 40, 540, 740, 28, 2, 2.4), "thin"),
    at(70, 76, items.razor()), at(370, 112, items.jar()), at(500, 112, items.bottle(), 0.92),
    ...INKS.map((_, i) => at(100, 250 + i * 84, items.cap(i))),
    at(168, 228, items.spatula(), 0.95),
    at(252, 216, items.paper(), 1, 1.5),
    at(70, 690, items.liner(), 0.98), at(330, 690, items.shader(), 0.98),
  ].join("") },
  // wide tray under the arm (phones)
  wide: { w: 900, h: 470, draw: () => [
    P(rect(14, 14, 872, 442, 36, 3, 3)), P(rect(34, 34, 832, 402, 26, 4, 2.4), "thin"),
    ...INKS.map((_, i) => at(84 + i * 80, 96, items.cap(i))),
    at(60, 168, items.razor(), 0.95), at(330, 200, items.bottle(), 0.8),
    at(50, 344, items.liner(), 0.92), at(280, 344, items.shader(), 0.92),
    at(566, 46, items.paper(), 0.84),
  ].join("") },
};

export const traySvg = (name) => { const L = LAYOUTS[name]; return `<svg class="tray-svg" viewBox="0 0 ${L.w} ${L.h}" aria-label="Tattoo tray">${L.draw()}</svg>`; };
