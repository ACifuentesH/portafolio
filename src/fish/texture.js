// Paper and stamp textures, drawn once into small tiles and handed to CSS as data URLs.
const rnd = (s) => () => ((s = (s * 16807) % 2147483647) / 2147483647);

// paper: fine tooth + scattered fibres and dark/light specks (transparent tile, layered over any paper colour)
export function paperTile(size = 360, seed = 11) {
  const c = document.createElement("canvas"); c.width = c.height = size; const g = c.getContext("2d"), r = rnd(seed);
  const img = g.createImageData(size, size), d = img.data;
  for (let i = 0; i < d.length; i += 4) { const v = r(); d[i] = d[i + 1] = d[i + 2] = v > 0.5 ? 40 : 255; d[i + 3] = Math.abs(v - 0.5) * 30; }
  g.putImageData(img, 0, 0);
  const dot = (x, y, rad, col) => { g.fillStyle = col; g.beginPath(); g.arc(x, y, rad, 0, 7); g.fill(); };
  for (let k = 0; k < 520; k++) { // specks, wrapped so the tile repeats seamlessly
    const x = r() * size, y = r() * size, big = r() < 0.08, rad = big ? 0.9 + r() * 1.3 : 0.35 + r() * 0.6;
    const col = r() < 0.82 ? `rgba(45,35,30,${0.18 + r() * (big ? 0.45 : 0.35)})` : `rgba(255,255,255,${0.5 + r() * 0.4})`;
    for (const ox of [0, -size, size]) for (const oy of [0, -size, size]) dot(x + ox, y + oy, rad, col);
  }
  g.lineCap = "round";
  for (let k = 0; k < 26; k++) { // fibres
    const x = r() * size, y = r() * size, a = r() * 6.28, l = 3 + r() * 9;
    g.strokeStyle = `rgba(60,45,40,${0.08 + r() * 0.14})`; g.lineWidth = 0.4 + r() * 0.5;
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a + 1) * l * 0.5, y + Math.sin(a + 1) * l * 0.5, x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
  }
  return c.toDataURL();
}

// stamp: an alpha mask that is mostly solid ink, with pitted holes, speckled gaps and a few worn streaks
export function stampMask(size = 260, seed = 5) {
  const c = document.createElement("canvas"); c.width = c.height = size; const g = c.getContext("2d"), r = rnd(seed);
  g.fillStyle = "#000"; g.fillRect(0, 0, size, size);
  g.globalCompositeOperation = "destination-out";
  const hole = (x, y, rad, a) => { g.fillStyle = `rgba(0,0,0,${a})`; for (const ox of [0, -size, size]) for (const oy of [0, -size, size]) { g.beginPath(); g.arc(x + ox, y + oy, rad, 0, 7); g.fill(); } };
  for (let k = 0; k < 2600; k++) hole(r() * size, r() * size, 0.35 + r() * 0.8, 0.7 + r() * 0.3);   // fine pitting
  for (let k = 0; k < 110; k++) hole(r() * size, r() * size, 1.2 + r() * 3.2, 0.6 + r() * 0.4);   // bigger dropouts
  for (let k = 0; k < 9; k++) { // worn, slightly patchy pale areas
    const x = r() * size, y = r() * size, rad = 14 + r() * 26, gr = g.createRadialGradient(x, y, 0, x, y, rad);
    gr.addColorStop(0, `rgba(0,0,0,${0.35 + r() * 0.3})`); gr.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  return c.toDataURL();
}
