// Plays Spotify's public previews (11–30 s clips) straight from Spotify's CDN.
// Every clip (~1 MB together) is downloaded as soon as the page opens, so choosing a song, skipping,
// or moving on when a clip ends starts at once. The lyrics read the time from this <audio> element,
// so the words and the sound can't drift apart.
import { meta } from "./karaoke.js";

export function previews({ tracks, onState }) {
  const audio = new Audio();
  audio.preload = "auto";
  const n = tracks.length, urls = tracks.map((t) => t.preview), art = {};
  let i = -1;

  // download every clip into memory; until one is ready its CDN url still works (it just streams)
  tracks.forEach((t, k) => fetch(t.preview)
    .then((r) => (r.ok ? r.blob() : Promise.reject(r.status)))
    .then((b) => { urls[k] = URL.createObjectURL(b); })
    .catch(() => {}));
  tracks.forEach((t) => meta(t.id).then((m) => { art[t.id] = m.art; if (tracks[i]?.id === t.id) emit(); }));

  const full = () => (audio.duration > 0 && Number.isFinite(audio.duration) ? audio.duration : tracks[i]?.previewLen || 30) * 1000;
  const duration = () => Math.min(full(), (tracks[i]?.cut || Infinity) * 1000);
  const time = () => Math.min(audio.currentTime * 1000, duration());
  const emit = () => {
    if (i < 0) return;
    const t = tracks[i];
    onState({ index: i, song: t, title: t.title, artist: t.artist, playing: !audio.paused, position: time(), duration: duration(), art: art[t.id] || "" });
  };
  for (const ev of ["play", "pause", "seeked", "loadedmetadata"]) audio.addEventListener(ev, emit);
  // clip over (or its `cut` reached) -> next song; after the last one, back to the first
  audio.addEventListener("ended", () => playAt(i + 1));
  const watchCut = () => { if (i >= 0 && !audio.paused && tracks[i].cut && audio.currentTime >= tracks[i].cut) playAt(i + 1); };
  audio.addEventListener("timeupdate", watchCut);
  setInterval(watchCut, 100); // timeupdate only fires ~4 times a second
  // a clip that can't play is skipped
  audio.addEventListener("error", () => { if (i >= 0 && audio.src) { console.info(`[karaoke] preview of "${tracks[i].title}" failed, skipping`); setTimeout(() => playAt(i + 1), 300); } });

  const load = (k) => { i = ((k % n) + n) % n; audio.src = urls[i]; audio.currentTime = 0; emit(); };
  // synchronous on purpose: play() must run inside the click, or the browser blocks the sound
  const play = () => audio.play().catch(() => emit());
  const playAt = (k) => { load(k); return play(); };

  return {
    time,
    cue: load, // load a song without playing it
    playAt,
    play,
    toggle: () => (audio.paused ? play() : audio.pause()),
    next: () => playAt(i + 1),
    prev: () => (audio.currentTime > 3 ? (audio.currentTime = 0) : playAt(i - 1)),
    seek: (ms) => { audio.currentTime = ms / 1000; },
    get playing() { return !audio.paused; },
  };
}
