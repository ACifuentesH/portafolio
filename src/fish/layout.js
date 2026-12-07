// Per-fish placement. cell: offset (% of the cell), scale, tilt (deg), flip (mirror).
// card: centre (fraction of the postcard), width (fraction of postcard width), rotation, flip — landscape card.
// The tweak panel edits these at runtime; paste its exported JSON back here to make changes permanent.
export const LAYOUT = {
  tai:    { cell: { x: 0, y: 0, s: 1, r: -4, f: 0 }, card: { x: 0.19, y: 0.56, w: 0.6,  r: -10, f: 0 } },
  maguro: { cell: { x: 0, y: 0, s: 1, r: 2,  f: 0 }, card: { x: 0.22, y: 0.48, w: 0.62, r: 9,   f: 0 } },
  saba:   { cell: { x: 0, y: 0, s: 1, r: -3, f: 0 }, card: { x: 0.2,  y: 0.62, w: 0.66, r: -28, f: 0 } },
  sanma:  { cell: { x: 0, y: 0, s: 1, r: 1,  f: 0 }, card: { x: 0.17, y: 0.5,  w: 0.7,  r: 30,  f: 0 } },
  sake:   { cell: { x: 0, y: 0, s: 1, r: 0,  f: 0 }, card: { x: 0.2,  y: 0.46, w: 0.56, r: -58, f: 0 } },
  karei:  { cell: { x: 0, y: 0, s: 1, r: -1, f: 0 }, card: { x: 0.2,  y: 0.6,  w: 0.46, r: 24,  f: 1 } },
  ankou:  { cell: { x: 0, y: 0, s: 1, r: 4,  f: 0 }, card: { x: 0.19, y: 0.6,  w: 0.52, r: 6,   f: 1 } },
  fugu:   { cell: { x: 0, y: 0, s: 1, r: -2, f: 0 }, card: { x: 0.2,  y: 0.55, w: 0.42, r: 22,  f: 0 } },
  iwashi: { cell: { x: 0, y: 0, s: 1, r: 3,  f: 0 }, card: { x: 0.18, y: 0.56, w: 0.6,  r: -40, f: 0 } },
  kinme:  { cell: { x: 0, y: 0, s: 1, r: 1,  f: 0 }, card: { x: 0.2,  y: 0.5,  w: 0.56, r: 186, f: 1 } },
  ika:    { cell: { x: 0, y: 0, s: 1, r: -4, f: 0 }, card: { x: 0.2,  y: 0.42, w: 0.34, r: -28, f: 0 } },
  tako:   { cell: { x: 0, y: 0, s: 1, r: 1,  f: 0 }, card: { x: 0.21, y: 0.64, w: 0.56, r: 14,  f: 0 } },
};
