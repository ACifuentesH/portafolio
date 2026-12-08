// Karaoke UI: the KARAOKE playlist, the now-playing card (docked player on big screens, a mini card that
// morphs into the player on small ones), and the link to the scene: lyrics as the letters, beat-synced
// dots, the song's colours and its background video.
import { animateView, spring } from "motion";
import { previews } from "./previews.js";
import { SONGS, meta, lyrics, lyricClock, mixHex, lighter, stippleMask } from "./karaoke.js";

const icon = (d, s) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${d}</svg>`;
const playIcon = (s) => icon(`<path d="M7 4.5v15l13-7.5z"/>`, s);
const pauseIcon = (s) => icon(`<rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/>`, s);
const prevIcon = icon(`<path d="M7 5h2v14H7zM20 5v14l-10-7z"/>`, 22);
const nextIcon = icon(`<path d="M15 5h2v14h-2zM4 5v14l10-7z"/>`, 22);
const chevronIcon = `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>`;
const spotifyIcon = icon(`<path d="M12 1.5a10.5 10.5 0 1 0 0 21 10.5 10.5 0 0 0 0-21Zm4.8 15.1a.65.65 0 0 1-.9.22c-2.47-1.5-5.58-1.85-9.24-1.02a.65.65 0 1 1-.29-1.27c4-.91 7.44-.52 10.2 1.17.31.19.4.59.22.9Zm1.29-2.86a.82.82 0 0 1-1.12.27c-2.83-1.74-7.14-2.24-10.49-1.23a.82.82 0 1 1-.47-1.56c3.82-1.16 8.57-.6 11.81 1.4.38.23.5.74.27 1.12Zm.11-2.98C14.8 8.74 9.2 8.55 5.96 9.53a.98.98 0 1 1-.57-1.88c3.72-1.13 9.9-.91 13.8 1.4a.98.98 0 0 1-1 1.69Z"/>`, 16);
const eq = `<span class="eq" aria-hidden="true"><i></i><i></i><i></i></span>`;
const fmt = (ms) => { const s = Math.max(0, Math.round(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
const ease = (k) => 1 - (1 - k) ** 3;
const $ = (s) => document.querySelector(s);

export function karaoke({ sf, params, paint }) {
  const side = $("#side"), list = $("#kList"), title = $("#kTitle"), mini = $("#mini"), np = $(".np");
  const miniArt = mini.querySelector(".mini-art"), miniPlay = mini.querySelector(".mini-play");
  let track = null, lyr = null, current = -1, expanded = false;

  // ---------- title: drawn once as a mask; its colour is just CSS (--accent), so it changes instantly ----------
  const drawTitle = () => { const url = `url("${stippleMask(title, "KARAOKE")}")`; title.style.webkitMaskImage = title.style.maskImage = url; };
  drawTitle();
  let resizeT = 0;
  addEventListener("resize", () => { clearTimeout(resizeT); resizeT = setTimeout(drawTitle, 150); });

  // ---------- playlist ----------
  list.innerHTML = SONGS.map((s, i) => `
    <li><button class="k-row" data-i="${i}">
      <span class="k-num">${String(i + 1).padStart(2, "0")}</span>
      <span class="k-art" data-art="${s.id}"></span>
      <span class="k-text"><b>${s.title}</b><small>${s.artist}</small></span>
      <span class="k-bpm">${s.bpm} BPM</span>${eq}
    </button></li>`).join("");
  const rows = [...list.querySelectorAll(".k-row")];
  SONGS.forEach((s) => meta(s.id).then((m) => { if (m.art) list.querySelector(`[data-art="${s.id}"]`).style.backgroundImage = `url("${m.art}")`; }));
  list.addEventListener("click", (e) => { const b = e.target.closest(".k-row"); if (b) choose(+b.dataset.i); });

  // ---------- colours ----------
  // the accent (title, numbers, eq) switches at once; the scene glides to the new colours
  let colorAnim = 0;
  const colours = ({ bg, ink }, instant = false) => {
    cancelAnimationFrame(colorAnim);
    document.documentElement.style.setProperty("--accent", lighter(bg, ink));
    const from = { bg: params.backgroundColor, ink: params.ink }, t0 = performance.now();
    const step = (now) => {
      const k = instant ? 1 : ease(Math.min(1, (now - t0) / 500));
      params.backgroundColor = mixHex(from.bg, bg, k); params.ink = mixHex(from.ink, ink, k);
      sf.set({ backgroundColor: params.backgroundColor, ink: params.ink });
      if (k < 1) colorAnim = requestAnimationFrame(step); else paint(); // page colours once, at the end
    };
    step(t0);
  };

  // ---------- background videos: one per song, all loading from the start; each follows the audio ----------
  const videos = Object.fromEntries(SONGS.filter((s) => s.video).map((s) => {
    const v = Object.assign(document.createElement("video"), { muted: true, loop: true, playsInline: true, preload: "auto", src: s.video });
    v.setAttribute("playsinline", ""); v.setAttribute("muted", "");
    return [s.id, v];
  }));
  let video = null, vmix = 0, vAnim = 0;
  const fadeVideo = (to) => {
    cancelAnimationFrame(vAnim);
    const from = vmix, t0 = performance.now();
    const step = (now) => { const k = ease(Math.min(1, (now - t0) / 600)); vmix = from + (to - from) * k; sf.set({ videoMix: vmix }); if (k < 1) vAnim = requestAnimationFrame(step); };
    vAnim = requestAnimationFrame(step);
  };
  const setVideo = (song) => {
    const v = videos[song.id] || null;
    if (video && video !== v) video.pause();
    if (v) { video = v; sf.set({ video: v }); fadeVideo(1); } else fadeVideo(0);
  };
  const followAudio = () => {
    if (!video || videos[SONGS[current]?.id] !== video) return;
    const t = (player.time() / 1000) % (video.duration || Infinity);
    if (Math.abs(video.currentTime - t) > 0.25) video.currentTime = t;
    if (track.playing && video.paused) video.play().catch(() => {});
    else if (!track.playing && !video.paused) video.pause();
  };

  // ---------- the scene follows the song ----------
  // where the words go: the free part of the screen next to (desktop) or above (phone) the column
  let box = null;
  const measureBox = () => {
    const r = side.getBoundingClientRect(), W = innerWidth, H = innerHeight;
    box = W <= 640 ? [0.06, 0.94, 0.06, Math.max(0.3, r.top / H - 0.03)] : [Math.min(0.5, r.right / W + 0.04), 0.96, 0.1, 0.9];
  };
  new ResizeObserver(measureBox).observe(side);
  addEventListener("resize", measureBox);
  measureBox();
  sf.set({ clock: () => (track ? { ...lyricClock(track.song, lyr, player.time(), track.duration), box } : null) });

  // ---------- card + player ----------
  const setText = (sel, txt) => { const el = $(sel); if (el && el.textContent !== txt) el.textContent = txt; };
  const render = () => {
    const playing = !!track?.playing, song = track?.song;
    document.documentElement.style.setProperty("--art", track?.art ? `url("${track.art}")` : "none");
    for (const sel of [".mini-title", ".player-title"]) setText(sel, song?.title || "");
    for (const sel of [".mini-artist", ".player-artist"]) setText(sel, song?.artist || "");
    miniPlay.innerHTML = playing ? pauseIcon(20) : playIcon(20);
    miniPlay.setAttribute("aria-label", playing ? "Pause" : "Play");
    const pp = $(".player-play");
    if (pp) { pp.innerHTML = playing ? pauseIcon(26) : playIcon(26); pp.setAttribute("aria-label", playing ? "Pause" : "Play"); }
    // the "listen on Spotify" tag always points at the song that's on
    const href = song ? `https://open.spotify.com/track/${song.id}` : "https://open.spotify.com";
    document.querySelectorAll(".sp-link").forEach((a) => { if (a.href !== href) a.href = href; });
    rows.forEach((b, i) => { b.classList.toggle("on", i === current); b.classList.toggle("live", i === current && playing); });
  };
  // progress: a transform (no layout) every frame; the time labels only when the second changes
  let shownSec = -1;
  const tick = () => {
    requestAnimationFrame(tick);
    const bar = $(".player-progress span"); if (!bar || !track) return;
    const p = player.time(), d = track.duration;
    bar.style.transform = `scaleX(${Math.min(1, p / d)})`;
    const sec = Math.floor(p / 1000);
    if (sec !== shownSec) { shownSec = sec; const [a, b] = document.querySelectorAll(".player-times span"); a.textContent = fmt(p); b.textContent = `-${fmt(d - p)}`; }
  };
  requestAnimationFrame(tick);

  // big screens: the full player is always open, docked on top of the KARAOKE panel.
  // small screens: the mini card, which morphs into the player when tapped.
  const dockMQ = matchMedia("(min-width: 900px) and (min-height: 800px)");
  const buildPlayer = (docked = false) => {
    const el = document.createElement("div");
    el.className = docked ? "player docked" : "player";
    el.innerHTML = `
      ${docked ? "" : `<button class="player-close" aria-label="Collapse">${chevronIcon}</button>`}
      <div class="player-art"></div>
      <div class="player-meta"><h3 class="player-title"></h3><p class="player-artist"></p></div>
      <div class="player-progress" role="slider" aria-label="Seek"><span></span></div>
      <div class="player-times"><span>0:00</span><span>-0:00</span></div>
      <div class="player-controls">
        <button class="player-prev" aria-label="Previous">${prevIcon}</button>
        <button class="player-play" aria-label="Play"></button>
        <button class="player-next" aria-label="Next">${nextIcon}</button>
      </div>
      <a class="sp-link" target="_blank" rel="noopener">${spotifyIcon}<span>LISTEN ON SPOTIFY</span></a>`;
    el.querySelector(".player-close")?.addEventListener("click", collapse);
    el.querySelector(".player-prev").addEventListener("click", () => player.prev());
    el.querySelector(".player-next").addEventListener("click", () => player.next());
    el.querySelector(".player-play").addEventListener("click", () => player.toggle());
    el.querySelector(".player-progress").addEventListener("click", (e) => {
      if (!track) return;
      const r = e.currentTarget.getBoundingClientRect();
      player.seek(((e.clientX - r.left) / r.width) * track.duration);
    });
    if (docked) side.prepend(el);
    else {
      const backdrop = document.createElement("div");
      backdrop.className = "np-backdrop";
      backdrop.addEventListener("click", collapse);
      np.append(backdrop, el);
    }
    shownSec = -1; render();
  };
  const layout = () => {
    const docked = side.querySelector(".player.docked");
    if (dockMQ.matches) {
      if (expanded) { expanded = false; $(".np .player")?.remove(); $(".np-backdrop")?.remove(); mini.style.visibility = "visible"; }
      mini.hidden = true;
      if (!docked) buildPlayer(true);
    } else { docked?.remove(); mini.hidden = false; }
    side.classList.toggle("docked", dockMQ.matches);
  };
  dockMQ.addEventListener("change", layout);
  const opts = { type: spring, visualDuration: 0.45, bounce: 0.2 };
  const expand = () => {
    if (expanded || dockMQ.matches) return;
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

  // ---------- EDIT: per-song colours and lyrics sync (saved in this browser; COPY JSON to bake them in) ----------
  const TKEY = "karaoke-colors-v1";
  const saved = (() => { try { return JSON.parse(localStorage.getItem(TKEY) || "{}"); } catch { return {}; } })();
  const store = () => { try { localStorage.setItem(TKEY, JSON.stringify(saved)); } catch {} };
  const original = Object.fromEntries(SONGS.map((s) => [s.id, { bg: s.bg, ink: s.ink, previewAt: s.previewAt }]));
  for (const s of SONGS) if (saved[s.id]) Object.assign(s, saved[s.id]);
  const songBg = $("#songBg"), songInk = $("#songInk"), songAt = $("#songAt"), songName = $("#songName");
  const syncTweaks = () => {
    const s = SONGS[current]; if (!s) return;
    songBg.disabled = songInk.disabled = songAt.disabled = false;
    songName.textContent = s.title; songBg.value = s.bg; songInk.value = s.ink; songAt.value = s.previewAt ?? 0;
  };
  const keep = (s) => { saved[s.id] = { bg: s.bg, ink: s.ink, previewAt: s.previewAt }; store(); };
  const recolour = () => {
    const s = SONGS[current]; if (!s) return;
    Object.assign(s, { bg: songBg.value, ink: songInk.value }); keep(s); colours(s, true);
  };
  songBg.addEventListener("input", recolour);
  songInk.addEventListener("input", recolour);
  songAt.addEventListener("input", () => { const s = SONGS[current]; if (!s || songAt.value === "") return; s.previewAt = +songAt.value; keep(s); });
  $("#copyColors").addEventListener("click", (e) => {
    const out = Object.fromEntries(SONGS.map((s) => [s.title, { id: s.id, bg: s.bg, ink: s.ink, previewAt: s.previewAt }]));
    navigator.clipboard?.writeText(JSON.stringify(out, null, 2)).then(() => { e.target.textContent = "COPIED ✓"; setTimeout(() => (e.target.textContent = "COPY JSON"), 1400); });
  });
  $("#resetColors").addEventListener("click", () => {
    const s = SONGS[current]; if (!s) return;
    Object.assign(s, original[s.id]); delete saved[s.id]; store();
    colours(s, true); syncTweaks();
  });

  // ---------- playback ----------
  const onSong = (i) => {
    const song = SONGS[i];
    lyr = null; lyrics(song).then((l) => { if (current === i) lyr = l; });
    colours(song); setVideo(song); syncTweaks();
  };
  const onState = (t) => {
    if (t.index !== current) { current = t.index; onSong(current); }
    track = t; render(); followAudio();
  };
  const player = previews({ tracks: SONGS, onState });
  const choose = (i) => (i === current ? player.toggle() : player.playAt(i));
  SONGS.forEach((s) => lyrics(s)); // fetched up front, so nothing waits when a song starts

  mini.querySelector(".sp-mini").innerHTML = spotifyIcon;
  mini.addEventListener("click", (e) => {
    if (e.target.closest(".sp-link")) return;
    if (e.target.closest(".mini-play")) { e.stopPropagation(); return player.toggle(); }
    expand();
  });
  mini.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); mini.click(); } });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") collapse(); });

  // ---------- open straight on the first song ----------
  // browsers only allow sound after the visitor interacts with the page: try right away, and otherwise
  // start on the first tap / key anywhere (a tap on a control does its own thing)
  layout();
  player.cue(0);
  colours(SONGS[0], true);
  player.play();
  const firstTouch = (e) => {
    removeEventListener("click", firstTouch, true); removeEventListener("keydown", firstTouch, true);
    if (!player.playing && !e.target.closest?.("button, a, input, .mini, .panel")) player.play();
  };
  // (click, not pointerdown: on phones only the end of a tap counts as an interaction)
  addEventListener("click", firstTouch, true); addEventListener("keydown", firstTouch, true);

}
