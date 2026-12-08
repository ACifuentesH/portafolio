// Karaoke UI: the "KARAOKE / select your songs" playlist, the black now-playing card that morphs
// into the full player (View Transitions via motion), and the link to the scene: lyrics as the
// letters, beat-synced motion, colours from the cover.
import { animateView, spring } from "motion";
import { guest } from "./guest.js";
import { previews } from "./previews.js";
import { SONGS, cover, meta, lyrics, lyricClock, palette, mixHex, lighter, stippleTitle } from "./karaoke.js";

const playIcon = (s) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="currentColor"><path d="M7 4.5v15l13-7.5z"/></svg>`;
const pauseIcon = (s) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="5" width="4" height="14" rx="1" /><rect x="14" y="5" width="4" height="14" rx="1" /></svg>`;
const prevIcon = `<svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M7 5h2v14H7zM20 5v14l-10-7z" /></svg>`;
const nextIcon = `<svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M15 5h2v14h-2zM4 5v14l10-7z" /></svg>`;
const chevronIcon = `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6" /></svg>`;
const spotifyIcon = `<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 1.5a10.5 10.5 0 1 0 0 21 10.5 10.5 0 0 0 0-21Zm4.8 15.1a.65.65 0 0 1-.9.22c-2.47-1.5-5.58-1.85-9.24-1.02a.65.65 0 1 1-.29-1.27c4-.91 7.44-.52 10.2 1.17.31.19.4.59.22.9Zm1.29-2.86a.82.82 0 0 1-1.12.27c-2.83-1.74-7.14-2.24-10.49-1.23a.82.82 0 1 1-.47-1.56c3.82-1.16 8.57-.6 11.81 1.4.38.23.5.74.27 1.12Zm.11-2.98C14.8 8.74 9.2 8.55 5.96 9.53a.98.98 0 1 1-.57-1.88c3.72-1.13 9.9-.91 13.8 1.4a.98.98 0 0 1-1 1.69Z"/></svg>`;
const eq = `<span class="eq" aria-hidden="true"><i></i><i></i><i></i></span>`;
const fmt = (ms) => { const s = Math.max(0, Math.round(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
const ease = (k) => 1 - (1 - k) ** 3;

export function karaoke({ sf, params, paint, demo }) {
  const root = document.documentElement;
  const np = document.querySelector(".np");
  const side = document.getElementById("side");
  const list = document.getElementById("kList");
  const titleCv = document.getElementById("kTitle");
  const mini = document.getElementById("mini");
  const miniArt = mini.querySelector(".mini-art");
  const miniPlay = mini.querySelector(".mini-play");
  const $ = (s) => document.querySelector(s);
  const opts = { type: spring, visualDuration: 0.45, bounce: 0.2 };
  let expanded = false, track = null, lyr = null, current = -1, started = false;

  // ---------- per-song colour tweaks (saved in this browser; COPY JSON to bake them in) ----------
  const TKEY = "karaoke-colors-v1";
  const saved = (() => { try { return JSON.parse(localStorage.getItem(TKEY) || "{}"); } catch { return {}; } })();
  const original = Object.fromEntries(SONGS.map((s) => [s.id, { bg: s.bg, ink: s.ink, previewAt: s.previewAt }]));
  for (const s of SONGS) if (saved[s.id]) Object.assign(s, saved[s.id], { fixed: true });
  const songBg = document.getElementById("songBg"), songInk = document.getElementById("songInk"), songAt = document.getElementById("songAt"), songName = document.getElementById("songName");
  const syncTweaks = () => {
    const s = SONGS[current];
    songBg.disabled = songInk.disabled = songAt.disabled = !s;
    if (!s) return;
    songName.textContent = s.title; songBg.value = s.bg; songInk.value = s.ink; songAt.value = s.previewAt ?? 0;
  };
  const applySong = (bg, ink) => {
    const s = SONGS[current]; if (!s) return;
    Object.assign(s, { bg, ink, fixed: true });
    saved[s.id] = { ...saved[s.id], bg, ink }; try { localStorage.setItem(TKEY, JSON.stringify(saved)); } catch {}
    cancelAnimationFrame(colorAnim);
    params.backgroundColor = bg; params.ink = ink; sf.tweak({ backgroundColor: bg, ink }); paint();
    clearTimeout(titleT); titleT = setTimeout(() => drawTitle(lighter(bg, ink)), 120);
  };
  let titleT = 0;
  songBg.addEventListener("input", () => applySong(songBg.value, songInk.value));
  songInk.addEventListener("input", () => applySong(songBg.value, songInk.value));
  songAt.addEventListener("input", () => {
    const s = SONGS[current]; if (!s || songAt.value === "") return;
    s.previewAt = +songAt.value;
    saved[s.id] = { ...saved[s.id], bg: s.bg, ink: s.ink, previewAt: s.previewAt };
    try { localStorage.setItem(TKEY, JSON.stringify(saved)); } catch {}
  });
  document.getElementById("copyColors").addEventListener("click", (e) => {
    const out = Object.fromEntries(SONGS.map((s) => [s.title || s.id, { id: s.id, bg: s.bg, ink: s.ink, previewAt: s.previewAt }]));
    navigator.clipboard?.writeText(JSON.stringify(out, null, 2)).then(() => { e.target.textContent = "COPIED ✓"; setTimeout(() => (e.target.textContent = "COPY JSON"), 1400); });
  });
  document.getElementById("resetColors").addEventListener("click", () => {
    const s = SONGS[current]; if (!s) return;
    delete saved[s.id]; try { localStorage.setItem(TKEY, JSON.stringify(saved)); } catch {}
    const o = original[s.id]; s.previewAt = o.previewAt; applySong(o.bg, o.ink); delete saved[s.id]; try { localStorage.setItem(TKEY, JSON.stringify(saved)); } catch {}
    syncTweaks();
  });

  // ---------- title ----------
  // before a song: the page ink; once playing: the song's accent, set the moment the song changes
  let titleColor = null;
  const drawTitle = (color = titleColor) => {
    titleColor = color;
    titleCv.style.backgroundImage = `url("${stippleTitle(titleCv, "KARAOKE", started && color ? color : params.ink)}")`;
  };
  drawTitle();
  addEventListener("resize", () => drawTitle());

  // ---------- playlist ----------
  list.innerHTML = SONGS.map((s, i) => `
    <li><button class="k-row" data-i="${i}">
      <span class="k-num">${String(i + 1).padStart(2, "0")}</span>
      <span class="k-art" data-art="${s.id}"></span>
      <span class="k-text"><b>${s.title}</b><small>${s.artist}</small></span>
      <span class="k-bpm">${s.bpm ? `${s.bpm} BPM` : ""}</span>${eq}
    </button></li>`).join("");
  // songs listed by id only get their name from Spotify and their artist from the lyrics lookup
  const fillRow = (s, i) => { const b = list.querySelector(`[data-i="${i}"]`); b.querySelector("b").textContent = s.title || "…"; b.querySelector("small").textContent = s.artist; };
  SONGS.forEach((s, i) => meta(s.id).then((m) => {
    if (m.art) list.querySelector(`[data-art="${s.id}"]`).style.backgroundImage = `url("${m.art}")`;
    if (!s.title && m.title) { s.title = m.title; fillRow(s, i); }
  }));
  SONGS.forEach((s, i) => { if (!s.title) fillRow(s, i); });
  list.addEventListener("click", (e) => { const b = e.target.closest(".k-row"); if (b) choose(+b.dataset.i); });

  // ---------- colours: glide from one song's palette to the next ----------
  let colorAnim = 0;
  const glide = (to) => {
    cancelAnimationFrame(colorAnim);
    const from = { bg: params.backgroundColor, ink: params.ink }, t0 = performance.now();
    const step = (now) => {
      const k = ease(Math.min(1, (now - t0) / 700));
      params.backgroundColor = mixHex(from.bg, to.bg, k); params.ink = mixHex(from.ink, to.ink, k);
      sf.tweak({ backgroundColor: params.backgroundColor, ink: params.ink }); paint();
      if (k < 1) colorAnim = requestAnimationFrame(step);
    };
    colorAnim = requestAnimationFrame(step);
  };

  // ---------- letters slide towards the centre once a song starts ----------
  const slide = (to) => {
    const from = params.shift || 0, t0 = performance.now();
    const step = (now) => { const k = ease(Math.min(1, (now - t0) / 1100)); params.shift = from + (to - from) * k; sf.tweak({ shift: params.shift }); if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  };

  // ---------- background video (per song, optional) ----------
  // one <video> per song, all loading from the start, so switching songs swaps the picture at once
  const videos = Object.fromEntries(SONGS.filter((s) => s.video).map((s) => {
    const v = Object.assign(document.createElement("video"), { muted: true, loop: true, playsInline: true, preload: "auto", crossOrigin: "anonymous", src: s.video });
    v.setAttribute("playsinline", ""); v.setAttribute("muted", "");
    return [s.id, v];
  }));
  let video = null;
  let vmix = 0, vAnim = 0;
  sf.tweak({ video: null, videoMix: 0 });
  const fadeVideo = (to) => {
    cancelAnimationFrame(vAnim);
    const from = vmix, t0 = performance.now();
    const step = (now) => { const k = ease(Math.min(1, (now - t0) / 900)); vmix = from + (to - from) * k; sf.tweak({ videoMix: vmix }); if (k < 1) vAnim = requestAnimationFrame(step); };
    vAnim = requestAnimationFrame(step);
  };
  const setVideo = (song) => {
    const v = videos[song.id];
    if (v) {
      if (video && video !== v) video.pause();
      video = v; v.currentTime = 0; v.play().catch(() => {});
      sf.tweak({ video: v }); fadeVideo(1);
    } else { fadeVideo(0); const old = video; setTimeout(() => { if (old && video === old && !videos[SONGS[current]?.id]) old.pause(); }, 950); }
  };

  // ---------- the scene follows the song ----------
  const position = () => !track ? 0 : ctl.time ? ctl.time() : Math.min(track.duration, track.position + (track.playing ? performance.now() - track.at : 0));
  // where the words go: the free part of the screen next to (desktop) or above (phone) the column
  const lyricBox = () => {
    const r = side.getBoundingClientRect(), W = innerWidth, H = innerHeight;
    return W <= 640 ? [0.06, 0.94, 0.06, Math.max(0.3, r.top / H - 0.03)] : [Math.min(0.5, r.right / W + 0.04), 0.96, 0.1, 0.9];
  };
  sf.tweak({ clock: () => (track ? { ...lyricClock(track.song, lyr, position(), track.duration), box: lyricBox() } : null) });

  const onSong = async (i) => {
    const song = SONGS[i];
    lyr = null; setVideo(song);
    lyrics(song).then((l) => { if (current === i) lyr = l; });
    const fallback = { bg: song.bg, ink: song.ink };
    if (song.fixed) { drawTitle(lighter(song.bg, song.ink)); return glide(fallback); }
    const pal = await palette(await cover(song.id), fallback);
    if (current === i) { drawTitle(lighter(pal.bg, pal.ink)); glide(pal); }
  };

  // ---------- card + player ----------
  const render = () => {
    const t = track ? [track.title, track.artist] : ["", ""];
    root.style.setProperty("--art", track?.art ? `url("${track.art}")` : "none");
    for (const [sel, txt] of [[".mini-title", t[0]], [".mini-artist", t[1]], [".player-title", t[0]], [".player-artist", t[1]]]) {
      const el = $(sel); if (el && el.textContent !== txt) el.textContent = txt;
    }
    const playing = !!track?.playing;
    miniPlay.innerHTML = playing ? pauseIcon(20) : playIcon(20);
    miniPlay.setAttribute("aria-label", playing ? "Pause" : "Play");
    const pp = $(".player-play");
    if (pp) { pp.innerHTML = playing ? pauseIcon(26) : playIcon(26); pp.setAttribute("aria-label", playing ? "Pause" : "Play"); }
    // the "listen on Spotify" tag always points at the song that's on
    const href = track ? `https://open.spotify.com/track/${track.song.id}` : "https://open.spotify.com";
    document.querySelectorAll(".sp-link").forEach((a) => { if (a.href !== href) a.href = href; });
    list.querySelectorAll(".k-row").forEach((b, i) => { b.classList.toggle("on", i === current); b.classList.toggle("live", i === current && playing); });
    tick();
  };
  const tick = () => {
    const bar = $(".player-progress span"); if (!bar || !track) return;
    const p = position();
    bar.style.width = `${Math.min(100, (p / track.duration) * 100)}%`;
    const [a, b] = document.querySelectorAll(".player-times span");
    a.textContent = fmt(p); b.textContent = `-${fmt(track.duration - p)}`;
  };
  setInterval(tick, 250);

  // big screens: the full player is always open, docked on top of the KARAOKE panel.
  // small screens: the mini card, which morphs into the player when tapped.
  const dockMQ = matchMedia("(min-width: 900px) and (min-height: 800px)");
  const buildPlayer = (docked = false) => {
    const player = document.createElement("div");
    player.className = docked ? "player docked" : "player";
    player.innerHTML = `
      ${docked ? "" : `<button class="player-close" aria-label="Collapse">${chevronIcon}</button>`}
      <div class="player-art"></div>
      <div class="player-meta"><h3 class="player-title"></h3><p class="player-artist"></p></div>
      <div class="player-progress" role="slider" aria-label="Seek"><span></span></div>
      <div class="player-times"><span>0:00</span><span>-0:00</span></div>
      <div class="player-controls">
        <button class="player-prev" aria-label="Previous">${prevIcon}</button>
        <button class="player-play" aria-label="Pause"></button>
        <button class="player-next" aria-label="Next">${nextIcon}</button>
      </div>
      <a class="sp-link" target="_blank" rel="noopener">${spotifyIcon}<span>LISTEN ON SPOTIFY</span></a>`;
    player.querySelector(".player-close")?.addEventListener("click", collapse);
    player.querySelector(".player-prev").addEventListener("click", () => act("prev"));
    player.querySelector(".player-next").addEventListener("click", () => act("next"));
    player.querySelector(".player-play").addEventListener("click", () => act("toggle"));
    player.querySelector(".player-progress").addEventListener("click", (e) => {
      if (!track) return;
      const r = e.currentTarget.getBoundingClientRect(), ms = ((e.clientX - r.left) / r.width) * track.duration;
      track = { ...track, position: ms, at: performance.now() }; tick(); act("seek", ms);
    });
    if (docked) side.prepend(player);
    else {
      const backdrop = document.createElement("div");
      backdrop.className = "np-backdrop";
      backdrop.addEventListener("click", collapse);
      np.append(backdrop, player);
    }
    render();
  };
  const layout = () => {
    if (!started) return;
    const docked = side.querySelector(".player.docked");
    if (dockMQ.matches) {
      if (expanded) { expanded = false; $(".np .player")?.remove(); $(".np-backdrop")?.remove(); mini.style.visibility = "visible"; }
      mini.hidden = true;
      if (!docked) buildPlayer(true);
    } else { docked?.remove(); mini.hidden = false; }
    side.classList.toggle("docked", dockMQ.matches);
  };
  dockMQ.addEventListener("change", layout);
  const expand = () => {
    if (expanded || !track || dockMQ.matches) return;
    expanded = true;
    animateView(() => { buildPlayer(); mini.style.visibility = "hidden"; }, opts)
      .add(mini, ".player").add(miniArt, ".player-art")
      .add(".mini-title", ".player-title").add(".mini-artist", ".player-artist")
      .add(".mini-play").enter({ opacity: [0, 1] }).exit({ opacity: 0 })
      .add(".np-backdrop").class("np-backdrop").enter({ opacity: [0, 1] });
  };
  const collapse = () => {
    if (!expanded) return;
    expanded = false;
    animateView(() => { $(".np .player")?.remove(); $(".np-backdrop")?.remove(); mini.style.visibility = "visible"; }, opts)
      .add(".player", mini).add(".player-art", miniArt)
      .add(".player-title", ".mini-title").add(".player-artist", ".mini-artist")
      .add(".mini-play").enter({ opacity: [0, 1] }).exit({ opacity: 0 })
      .add(".np-backdrop").class("np-backdrop").exit({ opacity: 0 });
  };

  // ---------- playback ----------
  const onState = (t) => {
    if (t.index !== current) { current = t.index; onSong(current); syncTweaks(); }
    track = t; render();
    if (video && videos[SONGS[current]?.id] === video) { if (t.playing && video.paused) video.play().catch(() => {}); else if (!t.playing && !video.paused) video.pause(); }
  };
  // Spotify's preview clips, played directly and preloaded; the Spotify embed only if a clip can't load
  const viaEmbed = () => guest({ tracks: SONGS, onState });
  let ctl = demo ? demoPlayer(onState)
    : SONGS.every((s) => s.preview) ? previews({ tracks: SONGS, onState, onError: (i) => { console.info("[karaoke] preview failed, using the Spotify embed"); ctl.stop(); ctl = viaEmbed(); ctl.playAt(i); } })
    : viaEmbed();
  // lyrics and the background video are fetched up front too, so nothing waits when a song starts
  SONGS.forEach((s) => lyrics(s));
  const act = (what, arg) => {
    if (!track) return;
    if (what === "toggle") { const was = track.playing; track = { ...track, position: position(), at: performance.now(), playing: !was }; render(); ctl.toggle(was); }
    else ctl[what](arg);
  };
  const choose = (i) => {
    if (!started) { started = true; side.classList.add("playing"); slide(0.6); layout(); }
    drawTitle(lighter(SONGS[i].bg, SONGS[i].ink)); // the title takes the new song's colour right away
    if (i === current && track) return act("toggle");
    ctl.playAt(i);
  };

  mini.querySelector(".sp-mini").innerHTML = spotifyIcon;
  mini.addEventListener("click", (e) => { if (e.target.closest(".sp-link")) return; if (e.target.closest(".mini-play")) { e.stopPropagation(); return act("toggle"); } expand(); });
  mini.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); mini.click(); } });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") collapse(); });
  render();
  return { refresh: () => { drawTitle(); render(); } };
}

// ?demo: a fake player so the whole flow can be seen without Spotify
function demoPlayer(onState) {
  let i = 0, pos = 0, playing = false, at = 0, timer = 0;
  const len = new URLSearchParams(location.search).get("demo") === "preview" ? 16000 : 200000; // ?demo=preview acts like Spotify's short preview
  const emit = () => onState({ index: i, song: SONGS[i], title: SONGS[i].title, artist: SONGS[i].artist, playing, position: pos, duration: len, at, art: "" });
  const run = () => { clearInterval(timer); timer = setInterval(() => { if (playing) { pos += 1000; at = performance.now(); emit(); } }, 1000); };
  return {
    playAt: (n) => { i = (n + SONGS.length) % SONGS.length; pos = 0; playing = true; at = performance.now(); emit(); run(); },
    toggle: (was) => { playing = !was; at = performance.now(); emit(); },
    next() { this.playAt(i + 1); }, prev() { this.playAt(i - 1); },
    seek: (ms) => { pos = ms; at = performance.now(); emit(); },
  };
}
