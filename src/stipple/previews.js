// Plays Spotify's public previews (11–30 s clips) straight from Spotify's CDN, without the embed.
// All of them (~1 MB together) are downloaded as soon as the page opens, so choosing a song,
// skipping, or moving on to the next one when a clip ends starts at once. The lyrics read the time
// from the <audio> element itself, so the words and the sound can't drift apart.
import { meta } from "./karaoke.js";

export function previews({ tracks, onState, onError }) {
  const audio = new Audio();
  audio.preload = "auto";
  const n = tracks.length, urls = tracks.map((t) => t.preview), art = {};
  let i = -1;

  // download every clip into memory; until one is ready, its CDN url still works (it just streams)
  tracks.forEach((t, k) => fetch(t.preview)
    .then((r) => (r.ok ? r.blob() : Promise.reject(r.status)))
    .then((b) => { urls[k] = URL.createObjectURL(b); })
    .catch(() => {}));
  tracks.forEach((t) => meta(t.id).then((m) => { art[t.id] = m.art; if (tracks[i]?.id === t.id) emit(); }));

  const full = () => (Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration * 1000 : (tracks[i]?.previewLen || 30) * 1000);
  const duration = () => Math.min(full(), (tracks[i]?.cut || Infinity) * 1000);
  const emit = () => {
    if (i < 0) return;
    const t = tracks[i];
    onState({ index: i, song: t, title: t.title, artist: t.artist, playing: !audio.paused, position: audio.currentTime * 1000, duration: duration(), at: performance.now(), art: art[t.id] || "" });
  };
  for (const ev of ["play", "pause", "seeked", "loadedmetadata"]) audio.addEventListener(ev, emit);
  // clip over -> next song, and after the last one back to the first: the playlist keeps looping
  audio.addEventListener("ended", () => playAt(i + 1));
  // a song with `cut` moves on at that second instead of playing its whole clip
  const watchCut = () => { if (i >= 0 && tracks[i].cut && !audio.paused && audio.currentTime >= tracks[i].cut) playAt(i + 1); };
  audio.addEventListener("timeupdate", watchCut);
  setInterval(watchCut, 100); // timeupdate only fires ~4 times a second
  audio.addEventListener("error", () => { if (i >= 0 && audio.src) onError?.(i); });

  // synchronous on purpose: play() must run inside the click, or the browser blocks the sound
  const playAt = (k) => {
    i = ((k % n) + n) % n;
    audio.src = urls[i];
    audio.currentTime = 0;
    emit();
    audio.play().catch(() => emit());
  };

  return {
    playAt,
    time: () => Math.min(audio.currentTime * 1000, duration()),
    toggle: (was) => (was ? audio.pause() : audio.play().catch(() => emit())),
    next: () => playAt(i + 1),
    prev: () => (audio.currentTime > 3 ? (audio.currentTime = 0) : playAt(i - 1)),
    seek: (ms) => { audio.currentTime = ms / 1000; },
    stop: () => { audio.pause(); audio.removeAttribute("src"); audio.load(); },
  };
}
