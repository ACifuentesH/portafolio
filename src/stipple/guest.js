// Guest mode: no login, no Premium, no developer app. Uses Spotify's public embed player
// (iFrame API) driven by our own card. Not signed in to Spotify -> 30 s previews;
// signed in on that browser -> Spotify decides (often the full song).
// Change the songs here: id = the part after open.spotify.com/track/
export const GUEST_TRACKS = [
  { id: "0VjIjW4GlUZAMYd2vXMi3b", title: "Blinding Lights", artist: "The Weeknd" },
  { id: "003vvx7Niy0yvhvHt4a68B", title: "Mr. Brightside", artist: "The Killers" },
  { id: "7qiZfU4dY1lWllzX7mPBI3", title: "Shape of You", artist: "Ed Sheeran" },
  { id: "4u7EnebtmKWzUH433cf5Qv", title: "Bohemian Rhapsody", artist: "Queen" },
  { id: "5ghIJDpPoe3CfHMGu71E6T", title: "Smells Like Teen Spirit", artist: "Nirvana" },
];

const arts = {};
const cover = (id) => arts[id] ??= fetch(`https://open.spotify.com/oembed?url=https://open.spotify.com/track/${id}`)
  .then((r) => (r.ok ? r.json() : null)).then((j) => j?.thumbnail_url || "").catch(() => "");

const loadApi = () => new Promise((res, rej) => {
  if (window.__spIframeApi) return res(window.__spIframeApi);
  window.onSpotifyIframeApiReady = (api) => { window.__spIframeApi = api; res(api); };
  const s = document.createElement("script");
  s.src = "https://open.spotify.com/embed/iframe-api/v1"; s.async = true; s.onerror = rej;
  document.head.append(s);
});

export function guest({ onState, onStatus, tracks = GUEST_TRACKS }) {
  let i = 0, ctl = null, ready = null, playing = false, pos = 0, dur = 30000, wanted = false, confirm = 0;
  const host = document.createElement("div");
  host.className = "sp-embed";
  host.innerHTML = `<p>Toca ▶ aquí para empezar</p><div></div>`;
  document.body.append(host);

  const emit = async () => {
    const t = tracks[i];
    const base = { title: t.title, artist: t.artist, playing, position: pos, duration: dur, at: performance.now(), guest: true };
    onState({ ...base, art: arts[t.id] instanceof Promise ? await arts[t.id] : "" });
  };
  const show = async () => { cover(tracks[i].id); pos = 0; dur = 30000; await emit(); };

  const init = () => ready ??= loadApi().then((api) => new Promise((res) => {
    api.createController(host.lastElementChild, { uri: `spotify:track:${tracks[i].id}`, width: 300, height: 80 }, (c) => {
      ctl = c;
      c.addListener("ready", () => res(c));
      c.addListener("playback_update", (e) => {
        const d = e.data || {};
        const last = pos;
        playing = !d.isPaused; pos = d.position || 0; if (d.duration) dur = d.duration;
        if (playing) { clearTimeout(confirm); host.classList.remove("reveal"); }
        // song (or 30 s preview) finished -> next one
        if (wanted && d.isPaused && last > dur - 1500 && pos < last) { go(1); return; }
        emit();
      });
    });
  })).catch(() => { onStatus("offline"); throw new Error("embed"); });

  // if the browser blocked sound (iPhone usually does), show Spotify's own play button once
  const play = async () => {
    wanted = true;
    const c = await init();
    c.play();
    clearTimeout(confirm);
    confirm = setTimeout(() => { if (!playing) host.classList.add("reveal"); }, 1800);
  };
  const go = async (d) => {
    i = (i + d + tracks.length) % tracks.length;
    await show();
    const c = await init();
    c.loadUri(`spotify:track:${tracks[i].id}`);
    if (wanted) setTimeout(() => c.play(), 300);
  };

  show();
  init().catch(() => {});
  return {
    playHere: play,
    toggle: (was) => { if (was) { wanted = false; ctl?.pause(); } else play(); },
    next: () => go(1),
    prev: () => (pos > 3000 ? ctl?.seek(0) : go(-1)),
    seek: (ms) => ctl?.seek(ms / 1000),
  };
}
