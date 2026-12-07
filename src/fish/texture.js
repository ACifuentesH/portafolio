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

// cursor: a fish hook printed like the gyotaku — ragged ink, with a mis-registered second colour behind it.
// Returns a CSS cursor value (1x + 2x) whose hotspot is the hook's point.
export function hookCursor(ink, offset) {
  const S = 44, k = 2, W = S * k;
  const shape = (dx, dy, lw) => {
    const c = document.createElement("canvas"); c.width = c.height = W; const g = c.getContext("2d");
    g.scale(k, k); g.translate(dx, dy); g.lineCap = "round"; g.lineJoin = "round"; g.lineWidth = lw; g.strokeStyle = "#000";
    g.beginPath(); g.arc(27, 7, 3.4, 0, 7); g.stroke();                                   // eye
    g.beginPath(); g.moveTo(27, 10.6); g.lineTo(27, 27); g.arc(19.5, 27, 7.5, 0, Math.PI); g.lineTo(12, 21); g.stroke(); // shank + bend
    g.beginPath(); g.moveTo(12, 19.4); g.lineTo(12, 21.6); g.lineTo(16.4, 24.6); g.closePath(); g.fillStyle = "#000"; g.fill(); g.stroke(); // barb
    g.lineWidth = lw * 0.5; g.beginPath(); g.moveTo(25.2, 13); g.lineTo(28.8, 14.6); g.moveTo(25.2, 15.6); g.lineTo(28.8, 17.2); g.stroke(); // whipping
    return g.getImageData(0, 0, W, W).data;
  };
  const top = shape(0, 0, 2.9), back = shape(1.6, 1.4, 3.3);
  const out = document.createElement("canvas"); out.width = out.height = W; const og = out.getContext("2d"), img = og.createImageData(W, W), d = img.data;
  const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)), A = hex(ink), B = hex(offset), r = rnd(9);
  for (let i = 0; i < W * W; i++) {
    const n = r(), p = i * 4;
    const ta = top[p + 3] / 255 > 0.42 + (n - 0.5) * 0.55 && n > 0.07, ba = back[p + 3] / 255 > 0.45 + (r() - 0.5) * 0.6;
    const col = ta ? A : ba ? B : null; if (!col) continue;
    d[p] = col[0]; d[p + 1] = col[1]; d[p + 2] = col[2]; d[p + 3] = ta ? 255 : 225;
  }
  og.putImageData(img, 0, 0);
  const hi = out.toDataURL(), lo = document.createElement("canvas"); lo.width = lo.height = S;
  lo.getContext("2d").drawImage(out, 0, 0, S, S);
  const x = 12, y = 19;
  const lo1 = lo.toDataURL();
  const set = `image-set(url(${lo1}) 1x, url(${hi}) 2x) ${x} ${y}`;
  return CSS.supports("cursor", `${set}, auto`) ? `${set}, auto` : `url(${lo1}) ${x} ${y}, auto`;
}
