// Plays the playlist through Spotify's public embed player (iFrame API), driven by our own UI.
// No login, no Premium, no developer app. Not signed in to Spotify -> 30 s previews;
// signed in on that browser -> Spotify decides (often the full song).
import { cover } from "./karaoke.js";

const loadApi = () => new Promise((res, rej) => {
  if (window.__spIframeApi) return res(window.__spIframeApi);
  window.onSpotifyIframeApiReady = (api) => { window.__spIframeApi = api; res(api); };
  const s = document.createElement("script");
  s.src = "https://open.spotify.com/embed/iframe-api/v1"; s.async = true; s.onerror = rej;
  document.head.append(s);
});

export function guest({ tracks, onState, onStatus }) {
  let i = -1, ctl = null, ready = null, playing = false, pos = 0, dur = 0, at = 0, wanted = false, confirm = 0;
  const host = document.createElement("div");
  host.className = "sp-embed";
  host.innerHTML = `<p>Toca ▶ aquí para empezar</p><div></div>`;
  document.body.append(host);

  const emit = async () => {
    if (i < 0) return;
    const t = tracks[i];
    onState({ index: i, song: t, title: t.title || "…", artist: t.artist, playing, position: pos, duration: dur || 30000, at, art: await cover(t.id) });
  };

  const init = () => ready ??= loadApi().then((api) => new Promise((res) => {
    api.createController(host.lastElementChild, { uri: `spotify:track:${tracks[Math.max(0, i)].id}`, width: 300, height: 80 }, (c) => {
      ctl = c;
      c.addListener("ready", () => res(c));
      c.addListener("playback_update", (e) => {
        const d = e.data || {}, last = pos;
        if (!window.__spLogged || window.__spLogged++ < 3) { window.__spLogged ||= 1; console.info("[karaoke] spotify playback", JSON.stringify(d)); }
        playing = !d.isPaused; pos = d.position || 0; at = performance.now(); if (d.duration) dur = d.duration;
        if (playing) { clearTimeout(confirm); host.classList.remove("reveal"); }
        // song (or 30 s preview) finished -> next one
        if (wanted && d.isPaused && dur && (pos >= dur - 1500 || (last > dur - 1500 && pos < last))) { playAt(i + 1); return; }
        emit();
      });
    });
  })).catch(() => { onStatus?.("offline"); throw new Error("embed"); });

  // if the browser blocked sound (iPhone usually does), show Spotify's own play button once
  const guard = () => { clearTimeout(confirm); confirm = setTimeout(() => { if (!playing) host.classList.add("reveal"); }, 2200); };
  const playAt = async (n) => {
    i = (n + tracks.length) % tracks.length; wanted = true; pos = 0; dur = 0; at = performance.now(); playing = false;
    emit();
    const c = await init();
    c.loadUri(`spotify:track:${tracks[i].id}`);
    setTimeout(() => c.play(), 350);
    guard();
  };

  init().catch(() => {});
  return {
    playAt,
    toggle: async (was) => { if (was) { wanted = false; ctl?.pause(); } else { wanted = true; const c = await init(); c.resume ? c.resume() : c.play(); guard(); } },
    next: () => playAt(i + 1),
    prev: () => (pos > 3000 ? ctl?.seek(0) : playAt(i - 1)),
    seek: (ms) => ctl?.seek(ms / 1000),
  };
}
