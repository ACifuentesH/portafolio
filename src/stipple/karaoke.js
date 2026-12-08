// Karaoke data: the playlist, synced lyrics (LRCLIB, free & public), the palette from each cover,
// and a static stipple renderer for the "KARAOKE" title.

// id = the part after open.spotify.com/track/ · bpm by hand (Spotify no longer shares it with new apps)
// bg/ink = fallback colours if the cover can't be read
export const SONGS = [
  // bpm: published figures (Beatport / SongBPM / Hooktheory); NAN CHUN measured from the audio (none published).
  // preview / previewLen: Spotify's public preview clip (from the track's embed page) and its length (s).
  // cut: stop the clip there (s) and move on (NAN CHUN's 30 s clip is cut to 15 like the rest).
  // previewAt: where Spotify's public preview starts inside the full song (s), found by recognising
  // the sung words in each preview and matching them to the synced lyrics.
  { id: "15U5RHzuLMPNFThQqfKL0U", preview: "https://p.scdn.co/mp3-preview/f32b24e20ddbcf9b76038af4c3f0cfa4bde8e3b2", previewLen: 11.03, title: "COLMILLO", artist: "Tainy, J Balvin, Young Miko, Jowell & Randy", lyricsArtist: "Tainy", dur: 265999, bpm: 124, previewAt: 180.25, bg: "#202932", ink: "#b88f8a", fixed: true, video: "/stipple/video/colmillo.mp4" },
  { id: "5MffAkbuTPBqRdPuPzaEb5", preview: "https://p.scdn.co/mp3-preview/5f45394b3ee53d52e2ff815632ccb3c320de5c5e", previewLen: 16.0, title: "Prom", artist: "SZA", dur: 196120, bpm: 120, previewAt: 61, bg: "#1a3932", ink: "#dee4c7", fixed: true, video: "/stipple/video/prom.mp4" },
  { id: "4TBHfv2isYco3fNKjQ8oSI", preview: "https://p.scdn.co/mp3-preview/8e149ba8817e74dd7994e0678d013c664f24485c", previewLen: 29.71, cut: 15, title: "NAN CHUN", artist: "SE SO NEON", dur: 229493, bpm: 96, previewAt: 148.0, bg: "#f2c230", ink: "#3b2a14", fixed: true, video: "/stipple/video/nan-chun.mp4" },
  { id: "0Tz4SUJBcaw7F90HfZXmyy", preview: "https://p.scdn.co/mp3-preview/e6c24d87251ec2bac1afaace79ca5d7cfd7d1050", previewLen: 15.19, title: "brand new chanel$", artist: "Slayyyter", dur: 238505, bpm: 126, previewAt: 75, bg: "#13060a", ink: "#22e3f0", fixed: true, video: "/stipple/video/brand-new-chanel.mp4",
    // held notes: the word is drawn stretched (IIIIIII'M) and its letters light up across the note
    holds: [{ line: "I'M HOLDING", word: 0, dur: 2.4, stretch: 7 }, { line: "I WONDER IF YOU", word: 3, dur: 1.5, stretch: 2, letter: "O" }] },
  // ballet pink (video) + the sky blue of the album cover
  { id: "4LfCY65LvojKjWEnU7fNN4", preview: "https://p.scdn.co/mp3-preview/894b272aa0422aeebe856825b55e5c736a9bc5ee", previewLen: 15.01, title: "stupid song", artist: "Olivia Rodrigo", dur: 209680, bpm: 128, previewAt: 49.75, bg: "#f6c9d8", ink: "#5f93bf", fixed: true, video: "/stipple/video/stupid-song.mp4" },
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
export const lyrics = (song) => lyricsCache[song.id] ??= !song.artist ? Promise.resolve(null) : (song.title ? Promise.resolve(song.title) : meta(song.id).then((m) => m.title))
  .then(async (title) => {
    const artist = song.lyricsArtist || song.artist;
    const q = { track_name: title, artist_name: artist }; if (song.dur) q.duration = Math.round(song.dur / 1000);
    const exact = await getJson(`https://lrclib.net/api/get?${new URLSearchParams(q)}`);
    if (exact?.syncedLyrics) return [exact];
    const list = (await getJson(`https://lrclib.net/api/search?${new URLSearchParams({ q: `${title} ${artist}` })}`)) || [];
    // never take another artist's song with the same name; prefer the version whose length matches Spotify's
    const mine = list.filter((x) => norm(x.artistName).includes(norm(artist)) || norm(artist).includes(norm(x.artistName)));
    const off = (x) => (song.dur ? Math.abs(x.duration * 1000 - song.dur) : 0);
    return [...(exact?.plainLyrics ? [exact] : []), ...mine].sort((a, b) => (!!b.syncedLyrics - !!a.syncedLyrics) || off(a) - off(b));
  }).then((list) => {
    const hit = list.find((x) => x.syncedLyrics) || list.find((x) => x.plainLyrics);
    if (!hit) { console.info(`[karaoke] no lyrics on LRCLIB for "${song.title}" – ${song.artist}`); return null; }
    // synced lyrics of a different cut (e.g. the music-video version) would be off: show them line by line instead
    if (hit.syncedLyrics && song.dur && Math.abs(hit.duration * 1000 - song.dur) > 4000) return { synced: false, lines: parseLrc(hit.syncedLyrics).map((l) => ({ t: 0, text: clean(l.text) })).filter((l) => l.text) };
    if (hit.syncedLyrics) return { synced: true, duration: hit.duration * 1000, lines: parseLrc(hit.syncedLyrics).map((l) => ({ ...l, text: clean(l.text) })) };
    return { synced: false, lines: hit.plainLyrics.split("\n").map(clean).filter(Boolean).map((text) => ({ t: 0, text })) };
  }).catch(() => null);

// which lyric line and which letter to show, from the playback position.
// full song + synced lyrics -> follows the real timing; 30 s preview (or plain lyrics) -> a new line every 8 beats
export function lyricClock(song, lyr, posMs, durMs) {
  const bpm = song.bpm || 120; // 0 = not known yet
  // playing Spotify's short preview (no Spotify login): shift to where that preview sits in the full song
  const isPreview = song.dur && durMs && durMs < song.dur - 5000;
  if (isPreview && song.previewAt != null) { posMs += song.previewAt * 1000; durMs = song.dur; }
  const beats = (posMs / 60000) * bpm;
  if (!lyr?.lines?.length) return { beats, text: song.title, step: 0, reveal: 99 };
  const preview = !lyr.synced || durMs < 40000;
  const L = preview ? lyr.lines.filter((l) => l.text) : lyr.lines;
  if (!L.length) return { beats, text: song.title, step: 0, reveal: 99 };
  let i, start, end;
  if (preview) { i = Math.floor(beats / 8) % L.length; start = Math.floor(beats / 8) * 8; end = start + 8; }
  else {
    i = L.findIndex((l) => l.t > posMs) - 1; if (i === -2) i = L.length - 1;
    if (i < 0) return { beats, text: song.title, step: 0, reveal: 99 }; // intro, before the first line
    const n = L[i].text.split(/\s+/).length;
    // a line stays at most the time it takes to sing it (~0.45 s a word) + 3 s, so it never hangs through a long gap
    const hl = song.holds?.find((h) => L[i].text.toUpperCase().startsWith(h.line.toUpperCase()));
    const next = Math.min(L[i + 1]?.t ?? Infinity, L[i].t + n * 450 + 3000 + (hl ? hl.dur * 1000 : 0));
    // instrumental gap (empty line) or the line is over: no words, just the dots
    if (!L[i].text || posMs > next) return { beats, text: "", step: 0, reveal: 0 };
    start = (L[i].t / 60000) * bpm; end = (next / 60000) * bpm;
  }
  let words = L[i].text.split(/\s+/), inLine = Math.max(0, beats - start), n = words.length;
  // a held note (song.holds): stretch the word's vowel and light its letters up over the note's length
  const hold = !preview && song.holds?.find((h) => L[i].text.toUpperCase().startsWith(h.line.toUpperCase()));
  let held = 0, hw = -1;
  if (hold) {
    hw = hold.word || 0; held = (hold.dur * bpm) / 60;
    words[hw] = stretchWord(words[hw], hold.stretch || 7, hold.letter);
  }
  const text = words.join(" ");
  // words light up one after another on the beat, at singing pace (never slower than ~0.45 s a word)
  const perWord = Math.max(0.5, Math.min(((end - start - held) * 0.8) / Math.max(1, n - (hold ? 1 : 0)), (0.45 * bpm) / 60));
  if (hold) {
    const before = hw * perWord; // words sung before the held one
    if (inLine < before) return { beats, text, step: 0, reveal: 1 + Math.floor(inLine / perWord) };
    const into = inLine - before;
    // fractional reveal: the held word is lit letter by letter while the note lasts
    if (into < held) return { beats, text, step: 0, reveal: hw + Math.max(0.05, into / held) };
    return { beats, text, step: 0, reveal: Math.min(n, hw + 2 + Math.floor((into - held) / perWord)) };
  }
  // Korean / Japanese / Chinese: one syllable is one sung note, so light the line syllable by syllable
  if (CJK.test(text)) {
    const units = words.reduce((a, w) => a + [...w].length, 0);
    const perUnit = Math.max(0.25, Math.min(((end - start) * 0.85) / units, (0.6 * bpm) / 60));
    let k = Math.min(units, 1 + Math.floor(inLine / perUnit)), r = 0;
    for (const w of words) { const len = [...w].length; if (k >= len) { k -= len; r++; } else { r += k ? (k - 0.5) / len : 0; break; } }
    return { beats, text, step: 0, reveal: r };
  }
  return { beats, text, step: 0, reveal: Math.min(n, 1 + Math.floor(inLine / perWord)) };
}
const CJK = /[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/;

// "I'M" -> "IIIIIII'M": repeat the word's last vowel (or its first letter) so a long sung note reads long
// (letter picks which one: "YOU" + "O" -> "YOOOU")
function stretchWord(w, k, letter) {
  const m = [...w.matchAll(/[AEIOUYaeiouy]/g)].pop();
  const at = letter && w.toUpperCase().includes(letter.toUpperCase()) ? w.toUpperCase().indexOf(letter.toUpperCase()) : m ? m.index : 0;
  return w.slice(0, at) + w[at].repeat(k) + w.slice(at + 1);
}

// ---------- palette from the cover ----------
const lum = ([r, g, b]) => { const f = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const hex = (c) => "#" + c.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("");
// the lighter of two colours: the accent that reads on the black playlist
export const lighter = (a, b) => (lum(hexRgb(a)) >= lum(hexRgb(b)) ? a : b);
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
