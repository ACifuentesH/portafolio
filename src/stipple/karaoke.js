// Karaoke data and helpers: the playlist, synced lyrics (LRCLIB, free & public), the lyric clock that
// turns a playback position into the words on screen, colour helpers and the stippled "KARAOKE" title.

// id = the part after open.spotify.com/track/
// bpm: published figures (Beatport / SongBPM / Hooktheory); NAN CHUN measured from the audio (none published).
// preview / previewLen: Spotify's public preview clip (from the track's embed page) and its length (s).
// cut: stop the clip there (s) and move on (NAN CHUN's 30 s clip is cut to 15 like the rest).
// previewAt: where the preview starts inside the full song (s), found by recognising the sung words
//   in each preview and matching them to the synced lyrics.
// bg / ink: the song's colours. video: background clip, trimmed to the preview's length.
// holds: held notes, drawn stretched (IIIIIII'M) with their letters lighting up across the note.
export const SONGS = [
  // bpm: published figures (Beatport / SongBPM / Hooktheory); NAN CHUN measured from the audio (none published).
  // preview / previewLen: Spotify's public preview clip (from the track's embed page) and its length (s).
  // cut: stop the clip there (s) and move on (NAN CHUN's 30 s clip is cut to 15 like the rest).
  // previewAt: where Spotify's public preview starts inside the full song (s), found by recognising
  // the sung words in each preview and matching them to the synced lyrics.
  { id: "15U5RHzuLMPNFThQqfKL0U", preview: "https://p.scdn.co/mp3-preview/f32b24e20ddbcf9b76038af4c3f0cfa4bde8e3b2", previewLen: 11.03, title: "COLMILLO", artist: "Tainy, J Balvin, Young Miko, Jowell & Randy", lyricsArtist: "Tainy", dur: 265999, bpm: 124, previewAt: 180.25, bg: "#202932", ink: "#c59891", video: "/stipple/video/colmillo.mp4" },
  { id: "5MffAkbuTPBqRdPuPzaEb5", preview: "https://p.scdn.co/mp3-preview/5f45394b3ee53d52e2ff815632ccb3c320de5c5e", previewLen: 16.0, title: "Prom", artist: "SZA", dur: 196120, bpm: 120, previewAt: 61, bg: "#1a3932", ink: "#ece7d2", video: "/stipple/video/prom.mp4" },
  { id: "4TBHfv2isYco3fNKjQ8oSI", preview: "https://p.scdn.co/mp3-preview/8e149ba8817e74dd7994e0678d013c664f24485c", previewLen: 29.71, cut: 15, title: "NAN CHUN", artist: "SE SO NEON", dur: 229493, bpm: 96, previewAt: 148.0, bg: "#818580", ink: "#cdad55", video: "/stipple/video/nan-chun.mp4" },
  { id: "0Tz4SUJBcaw7F90HfZXmyy", preview: "https://p.scdn.co/mp3-preview/e6c24d87251ec2bac1afaace79ca5d7cfd7d1050", previewLen: 15.19, title: "brand new chanel$", artist: "Slayyyter", dur: 238505, bpm: 126, previewAt: 75.75, bg: "#551620", ink: "#22e3f0", video: "/stipple/video/brand-new-chanel.mp4",
    // held notes: the word is drawn stretched (IIIIIII'M) and its letters light up across the note
    holds: [{ line: "I'M HOLDING", word: 0, dur: 2.4, stretch: 7 }, { line: "I WONDER IF YOU", word: 3, dur: 1.5, stretch: 2, letter: "O" }] },
  // ballet pink (video) + the sky blue of the album cover
  { id: "4LfCY65LvojKjWEnU7fNN4", preview: "https://p.scdn.co/mp3-preview/894b272aa0422aeebe856825b55e5c736a9bc5ee", previewLen: 15.01, title: "stupid song", artist: "Olivia Rodrigo", dur: 209680, bpm: 128, previewAt: 49.75, bg: "#f6c9d8", ink: "#5f93bf", video: "/stipple/video/stupid-song.mp4" },
];

// ---------- title + cover art (Spotify oEmbed) ----------
const metas = {};
export const meta = (id) => metas[id] ??= fetch(`https://open.spotify.com/oembed?url=https://open.spotify.com/track/${id}`)
  .then((r) => (r.ok ? r.json() : null)).then((j) => ({ title: j?.title || "", art: j?.thumbnail_url || "" })).catch(() => ({ title: "", art: "" }));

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

// ---------- lyric clock ----------
// Which words to show, and how many are lit, at a playback position. Runs every frame, so everything
// that only depends on a line (its words, its held note) is worked out once per line and cached.
const CJK = /[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/;
const lineInfo = new WeakMap();
const infoOf = (song, line) => {
  let x = lineInfo.get(line);
  if (!x) {
    const up = line.text.toUpperCase(), words = line.text.split(/\s+/).filter(Boolean);
    const hold = song.holds?.find((h) => up.startsWith(h.line.toUpperCase())) || null;
    if (hold) words[hold.word || 0] = stretchWord(words[hold.word || 0], hold.stretch || 7, hold.letter);
    x = { words, text: words.join(" "), hold, cjk: CJK.test(line.text), units: words.reduce((a, w) => a + [...w].length, 0) };
    lineInfo.set(line, x);
  }
  return x;
};

export function lyricClock(song, lyr, posMs, durMs) {
  const bpm = song.bpm || 120;
  // a short preview is a window into the full song: move the position to where that window starts
  if (song.dur && durMs && durMs < song.dur - 5000 && song.previewAt != null) { posMs += song.previewAt * 1000; durMs = song.dur; }
  const beats = (posMs / 60000) * bpm;
  const idle = { beats, text: song.title, reveal: 99 };
  if (!lyr?.lines?.length) return idle;
  const loose = !lyr.synced || durMs < 40000; // no timing: a new line every 8 beats
  const L = loose ? (lyr.textLines ??= lyr.lines.filter((l) => l.text)) : lyr.lines;
  if (!L.length) return idle;
  let i, start, end;
  if (loose) { i = Math.floor(beats / 8) % L.length; start = Math.floor(beats / 8) * 8; end = start + 8; }
  else {
    i = L.findIndex((l) => l.t > posMs) - 1; if (i === -2) i = L.length - 1;
    if (i < 0) return idle; // before the first line
    const x = infoOf(song, L[i]);
    // a line stays at most the time it takes to sing it (~0.45 s a word) + 3 s, so it never hangs through a gap
    const next = Math.min(L[i + 1]?.t ?? Infinity, L[i].t + x.words.length * 450 + 3000 + (x.hold ? x.hold.dur * 1000 : 0));
    if (!L[i].text || posMs > next) return { beats, text: "", reveal: 0 }; // instrumental gap
    start = (L[i].t / 60000) * bpm; end = (next / 60000) * bpm;
  }
  const { words, text, hold, cjk, units } = infoOf(song, L[i]);
  const n = words.length, inLine = Math.max(0, beats - start);
  const held = hold && !loose ? (hold.dur * bpm) / 60 : 0;
  // Korean / Japanese / Chinese: one syllable is one sung note, so the line lights up syllable by syllable
  if (cjk) {
    const perUnit = Math.max(0.25, Math.min(((end - start) * 0.85) / units, (0.6 * bpm) / 60));
    let k = Math.min(units, 1 + Math.floor(inLine / perUnit)), r = 0;
    for (const w of words) { const len = [...w].length; if (k >= len) { k -= len; r++; } else { r += k ? (k - 0.5) / len : 0; break; } }
    return { beats, text, reveal: r };
  }
  // words light up one after another, at singing pace (never slower than ~0.45 s a word)
  const perWord = Math.max(0.5, Math.min(((end - start - held) * 0.8) / Math.max(1, n - (held ? 1 : 0)), (0.45 * bpm) / 60));
  if (held) {
    const hw = hold.word || 0, before = hw * perWord, into = inLine - before;
    if (into < 0) return { beats, text, reveal: 1 + Math.floor(inLine / perWord) };
    // a fractional reveal lights the held word letter by letter while the note lasts
    if (into < held) return { beats, text, reveal: hw + Math.max(0.05, into / held) };
    return { beats, text, reveal: Math.min(n, hw + 2 + Math.floor((into - held) / perWord)) };
  }
  return { beats, text, reveal: Math.min(n, 1 + Math.floor(inLine / perWord)) };
}

// "I'M" -> "IIIIIII'M": repeat the word's last vowel, or `letter` if given ("YOU" + "O" -> "YOOU")
function stretchWord(w, k, letter) {
  const m = [...w.matchAll(/[AEIOUYaeiouy]/g)].pop();
  const at = letter && w.toUpperCase().includes(letter.toUpperCase()) ? w.toUpperCase().indexOf(letter.toUpperCase()) : m ? m.index : 0;
  return w.slice(0, at) + w[at].repeat(k) + w.slice(at + 1);
}

// ---------- colours ----------
const lum = ([r, g, b]) => { const f = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
const hex = (c) => "#" + c.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("");
export const hexRgb = (h) => { const n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
export const mixHex = (a, b, k) => { const x = hexRgb(a), y = hexRgb(b); return hex(x.map((v, i) => v + (y[i] - v) * k)); };
// the lighter of two colours: the accent that reads on the dark glass
export const lighter = (a, b) => (lum(hexRgb(a)) >= lum(hexRgb(b)) ? a : b);

// ---------- static stipple title ----------
// Draws the text once as white dots (same look as the animation, but still) and returns a PNG data URL.
// The page uses it as a CSS mask over the accent colour, so changing song recolours it for free.
export function stippleMask(el, text, { grain = 1.5 } = {}) {
  const r = el.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2);
  const W = Math.max(1, Math.round(r.width * dpr)), H = Math.max(1, Math.round(r.height * dpr));
  const a = document.createElement("canvas"); a.width = W; a.height = H;
  const ax = a.getContext("2d", { willReadFrequently: true });
  let fs = H * 0.86; ax.font = `800 ${fs}px Montserrat, system-ui, sans-serif`;
  fs *= Math.min(1, (W * 0.98) / ax.measureText(text).width);
  ax.font = `800 ${fs}px Montserrat, system-ui, sans-serif`; ax.fillStyle = "#fff"; ax.textBaseline = "middle";
  ax.fillText(text, 0, H * 0.54);
  // soft copy (downscale + upscale = blur) for the fuzzy halo the shader gives the letters
  const k = 10, b = document.createElement("canvas"); b.width = Math.ceil(W / k); b.height = Math.ceil(H / k);
  b.getContext("2d").drawImage(a, 0, 0, b.width, b.height);
  const big = document.createElement("canvas"); big.width = W; big.height = H;
  const gx = big.getContext("2d", { willReadFrequently: true }); gx.imageSmoothingQuality = "high"; gx.drawImage(b, 0, 0, W, H);
  const sharp = ax.getImageData(0, 0, W, H).data, soft = gx.getImageData(0, 0, W, H).data;
  const img = ax.createImageData(W, H), o = img.data;
  const cell = Math.max(1, grain * dpr), hash = (x, y) => { let h = (x * 374761393 + y * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 4, l = (sharp[i + 3] / 255) * 0.85 + (soft[i + 3] / 255) * 0.5;
    if (l * 1.1 > hash(Math.floor(x / cell), Math.floor(y / cell))) o[i] = o[i + 1] = o[i + 2] = o[i + 3] = 255;
  }
  ax.putImageData(img, 0, 0);
  return a.toDataURL("image/png");
}
