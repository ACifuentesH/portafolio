// Karaoke data: the playlist, synced lyrics (LRCLIB, free & public), the palette from each cover,
// and a static stipple renderer for the "KARAOKE" title.

// id = the part after open.spotify.com/track/ · bpm by hand (Spotify no longer shares it with new apps)
// bg/ink = fallback colours if the cover can't be read
export const SONGS = [
  { id: "0VjIjW4GlUZAMYd2vXMi3b", title: "Blinding Lights", artist: "The Weeknd", bpm: 171, bg: "#c8102e", ink: "#000000" },
  { id: "003vvx7Niy0yvhvHt4a68B", title: "Mr. Brightside", artist: "The Killers", bpm: 148, bg: "#d9c6a5", ink: "#1b1b1b" },
  { id: "7qiZfU4dY1lWllzX7mPBI3", title: "Shape of You", artist: "Ed Sheeran", bpm: 96, bg: "#4fb7c9", ink: "#ff7a1a" },
  { id: "4u7EnebtmKWzUH433cf5Qv", title: "Bohemian Rhapsody", artist: "Queen", bpm: 72, bg: "#111111", ink: "#e9d9a8" },
  { id: "5ghIJDpPoe3CfHMGu71E6T", title: "Smells Like Teen Spirit", artist: "Nirvana", bpm: 117, bg: "#1f7ed1", ink: "#ffffff" },
  // fixed: use these colours (taken from the video: ballet pink + near-black) instead of reading the cover
  { id: "4LfCY65LvojKjWEnU7fNN4", title: "Stupid Song", artist: "Olivia Rodrigo", bpm: 128, bg: "#f6c9d8", ink: "#141218", fixed: true, video: "/stipple/video/song6.mp4" },
];

// ---------- cover art (Spotify oEmbed) ----------
const metas = {};
export const meta = (id) => metas[id] ??= fetch(`https://open.spotify.com/oembed?url=https://open.spotify.com/track/${id}`)
  .then((r) => (r.ok ? r.json() : null)).then((j) => ({ title: j?.title || "", art: j?.thumbnail_url || "" })).catch(() => ({ title: "", art: "" }));
export const cover = (id) => meta(id).then((m) => m.art);

// ---------- lyrics ----------
const parseLrc = (lrc) => lrc.split("\n").map((l) => {
  const m = l.match(/^\[(\d+):(\d+(?:\.\d+)?)\](.*)$/);
  return m && { t: (+m[1] * 60 + +m[2]) * 1000, text: m[3].trim() };
}).filter(Boolean); // empty lines are kept: they mark the instrumental gaps
const clean = (s) => s.replace(/[()[\]"“”¿?¡!.,;:]/g, "").replace(/\s+/g, " ").trim();
const lyricsCache = {};
const norm = (s) => (s || "").toLowerCase().normalize("NFD").replace(/[^a-z0-9]/g, "");
const getJson = (url) => fetch(url).then((r) => (r.ok ? r.json() : null)).catch(() => null);
export const lyrics = (song) => lyricsCache[song.id] ??= (song.title ? Promise.resolve(song.title) : meta(song.id).then((m) => m.title))
  .then(async (title) => {
    const exact = song.artist && await getJson(`https://lrclib.net/api/get?${new URLSearchParams({ track_name: title, artist_name: song.artist })}`);
    if (exact && (exact.syncedLyrics || exact.plainLyrics)) return [exact];
    const list = (await getJson(`https://lrclib.net/api/search?${new URLSearchParams({ q: `${title} ${song.artist}`.trim() })}`)) || [];
    // never take another artist's song with the same name
    return song.artist ? list.filter((x) => norm(x.artistName).includes(norm(song.artist)) || norm(song.artist).includes(norm(x.artistName))) : list;
  }).then((list) => {
    const hit = list.find((x) => x.syncedLyrics) || list.find((x) => x.plainLyrics);
    if (!hit) { console.info(`[karaoke] no lyrics on LRCLIB for "${song.title}" – ${song.artist}`); return null; }
    if (!song.artist) song.artist = hit.artistName || "";
    if (hit.syncedLyrics) return { synced: true, duration: hit.duration * 1000, lines: parseLrc(hit.syncedLyrics).map((l) => ({ ...l, text: clean(l.text) })) };
    return { synced: false, lines: hit.plainLyrics.split("\n").map(clean).filter(Boolean).map((text) => ({ t: 0, text })) };
  }).catch(() => null);

// which lyric line and which letter to show, from the playback position.
// full song + synced lyrics -> follows the real timing; 30 s preview (or plain lyrics) -> a new line every 8 beats
export function lyricClock(song, lyr, posMs, durMs) {
  const beats = (posMs / 60000) * song.bpm;
  if (!lyr?.lines?.length) return { beats, text: song.title, step: 0, reveal: 99 };
  const preview = !lyr.synced || durMs < 40000 || (lyr.duration && Math.abs(durMs - lyr.duration) > 8000);
  const L = preview ? lyr.lines.filter((l) => l.text) : lyr.lines;
  if (!L.length) return { beats, text: song.title, step: 0, reveal: 99 };
  let i, start, end;
  if (preview) { i = Math.floor(beats / 8) % L.length; start = Math.floor(beats / 8) * 8; end = start + 8; }
  else {
    i = L.findIndex((l) => l.t > posMs) - 1; if (i === -2) i = L.length - 1;
    if (i < 0) return { beats, text: song.title, step: 0, reveal: 99 }; // intro, before the first line
    const n = L[i].text.split(/\s+/).length;
    // a line stays at most the time it takes to sing it (~0.45 s a word) + 3 s, so it never hangs through a long gap
    const next = Math.min(L[i + 1]?.t ?? Infinity, L[i].t + n * 450 + 3000);
    // instrumental gap (empty line) or the line is over: no words, just the dots
    if (!L[i].text || posMs > next) return { beats, text: "", step: 0, reveal: 0 };
    start = (L[i].t / 60000) * song.bpm; end = (next / 60000) * song.bpm;
  }
  const text = L[i].text, inLine = Math.max(0, beats - start), n = text.split(/\s+/).length;
  // words light up one after another on the beat, at singing pace (never slower than ~0.45 s a word)
  const perWord = Math.max(0.5, Math.min(((end - start) * 0.8) / n, (0.45 * song.bpm) / 60));
  return { beats, text, step: 0, reveal: Math.min(n, 1 + Math.floor(inLine / perWord)) };
}

// ---------- palette from the cover ----------
const lum = ([r, g, b]) => { const f = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const hex = (c) => "#" + c.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("");
export const hexRgb = (h) => { const n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
export const mixHex = (a, b, k) => { const x = hexRgb(a), y = hexRgb(b); return hex(x.map((v, i) => v + (y[i] - v) * k)); };

export function palette(url, fallback) {
  return new Promise((res) => {
    if (!url) return res(fallback);
    const img = new Image(); img.crossOrigin = "anonymous";
    setTimeout(() => res(fallback), 3000);
    img.onerror = () => { console.info("[karaoke] cover not readable, using the song's own colours"); res(fallback); };
    img.onload = () => {
      try {
        const c = document.createElement("canvas"); c.width = c.height = 48;
        const x = c.getContext("2d", { willReadFrequently: true }); x.drawImage(img, 0, 0, 48, 48);
        const d = x.getImageData(0, 0, 48, 48).data, bins = new Map();
        for (let i = 0; i < d.length; i += 4) {
          const k = (d[i] >> 4) << 8 | (d[i + 1] >> 4) << 4 | (d[i + 2] >> 4), b = bins.get(k) || { n: 0, r: 0, g: 0, b: 0 };
          b.n++; b.r += d[i]; b.g += d[i + 1]; b.b += d[i + 2]; bins.set(k, b);
        }
        const cols = [...bins.values()].map((b) => ({ n: b.n, c: [b.r / b.n, b.g / b.n, b.b / b.n] }));
        const sat = ([r, g, b]) => (Math.max(r, g, b) - Math.min(r, g, b)) / 255;
        // background: the most present colour, favouring vivid ones
        cols.sort((a, b) => b.n * (0.35 + sat(b.c)) - a.n * (0.35 + sat(a.c)));
        const bg = cols[0].c;
        // ink: among the main colours, the one that stands out most from the background
        const top = cols.slice(0, 12).filter((x) => x.n > 12);
        let ink = top.map((x) => x.c).sort((a, b) => contrast(b, bg) - contrast(a, bg))[0];
        if (!ink || contrast(ink, bg) < 3) ink = contrast([0, 0, 0], bg) > contrast([255, 255, 255], bg) ? [0, 0, 0] : [255, 255, 255];
        res({ bg: hex(bg), ink: hex(ink) });
      } catch { res(fallback); } // cover not readable (CORS) -> hand-picked colours
    };
    img.src = url;
  });
}

// ---------- static stipple title (same look as the animation, but still) ----------
// draws into an offscreen canvas and returns a PNG data URL (shown as an image: no live canvas over the WebGL one)
export function stippleTitle(el, text, ink, { grain = 1.5 } = {}) {
  const r = el.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2), canvas = document.createElement("canvas");
  const W = canvas.width = Math.max(1, Math.round(r.width * dpr)), H = canvas.height = Math.max(1, Math.round(r.height * dpr));
  const a = document.createElement("canvas"); a.width = W; a.height = H;
  const ax = a.getContext("2d", { willReadFrequently: true });
  let fs = H * 0.86; ax.font = `800 ${fs}px Montserrat, system-ui, sans-serif`;
  fs *= Math.min(1, (W * 0.98) / ax.measureText(text).width);
  ax.font = `800 ${fs}px Montserrat, system-ui, sans-serif`; ax.fillStyle = "#fff"; ax.textBaseline = "middle";
  ax.fillText(text, 0, H * 0.54);
  // soft copy (downscale + upscale = blur) for the fuzzy halo the shader gives the letters
  const k = 10, b = document.createElement("canvas"); b.width = Math.ceil(W / k); b.height = Math.ceil(H / k);
  const bx = b.getContext("2d", { willReadFrequently: true }); bx.drawImage(a, 0, 0, b.width, b.height);
  const big = document.createElement("canvas"); big.width = W; big.height = H;
  const gx = big.getContext("2d", { willReadFrequently: true }); gx.imageSmoothingQuality = "high"; gx.drawImage(b, 0, 0, W, H);
  const sharp = ax.getImageData(0, 0, W, H).data, soft = gx.getImageData(0, 0, W, H).data;
  const out = canvas.getContext("2d"), img = out.createImageData(W, H), o = img.data, [ir, ig, ib] = hexRgb(ink);
  const cell = Math.max(1, grain * dpr), hash = (x, y) => { let h = (x * 374761393 + y * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 4, l = (sharp[i + 3] / 255) * 0.85 + (soft[i + 3] / 255) * 0.5;
    const th = hash(Math.floor(x / cell), Math.floor(y / cell));
    if (l * 1.1 > th) { o[i] = ir; o[i + 1] = ig; o[i + 2] = ib; o[i + 3] = 255; }
  }
  out.putImageData(img, 0, 0);
  return canvas.toDataURL("image/png");
}
