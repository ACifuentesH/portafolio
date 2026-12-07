// Now-playing card: mini bar that morphs into the full player (View Transitions via motion),
// fed by the real Spotify session from spotify.js.
import { animateView, spring } from "motion";
import * as sp from "./spotify.js";
import { guest } from "./guest.js";

const playIcon = (s) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="currentColor"><path d="M7 4.5v15l13-7.5z"/></svg>`;
const pauseIcon = (s) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="5" width="4" height="14" rx="1" /><rect x="14" y="5" width="4" height="14" rx="1" /></svg>`;
const prevIcon = `<svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M7 5h2v14H7zM20 5v14l-10-7z" /></svg>`;
const nextIcon = `<svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M15 5h2v14h-2zM4 5v14l10-7z" /></svg>`;
const chevronIcon = `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6" /></svg>`;
const fmt = (ms) => { const s = Math.max(0, Math.round(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };

export function nowPlaying({ onNeedClientId, demo } = {}) {
  const np = document.querySelector(".np");
  const mini = document.getElementById("mini");
  const miniArt = mini.querySelector(".mini-art");
  const miniPlay = mini.querySelector(".mini-play");
  const $ = (s) => np.querySelector(s);
  const opts = { type: spring, visualDuration: 0.45, bounce: 0.2 };
  let expanded = false, track = null, status = "", ctl = null;

  // ---------- what the card says ----------
  const message = () => {
    if (status === "offline") return ["Spotify no cargó", "Revisa tu conexión"];
    if (status === "premium") return ["Necesitas Premium", "Para que suene aquí · pon música en tu app"];
    if (status === "expired") return ["Sesión expirada", "Toca para volver a entrar"];
    if (status === "noplay") return ["No se pudo reproducir", "Abre Spotify y pon una canción"];
    if (status === "remote") return ["Spotify conectado", "Pon música en tu app y aparece aquí"];
    return ["Toca para escuchar", "Spotify listo"];
  };

  const render = () => {
    const [t, a] = track ? [track.title, track.artist] : message();
    np.style.setProperty("--art", track?.art ? `url("${track.art}")` : "none");
    np.classList.toggle("has-track", !!track);
    for (const [sel, txt] of [[".mini-title", t], [".mini-artist", a], [".player-title", t], [".player-artist", track?.device && !track.local ? `${a} · en ${track.device}` : a]]) {
      const el = $(sel); if (el && el.textContent !== txt) el.textContent = txt;
    }
    const playing = !!track?.playing;
    miniPlay.innerHTML = playing ? pauseIcon(20) : playIcon(20);
    miniPlay.setAttribute("aria-label", playing ? "Pause" : "Play");
    miniPlay.hidden = !track;
    const pp = $(".player-play");
    if (pp) { pp.innerHTML = playing ? pauseIcon(26) : playIcon(26); pp.setAttribute("aria-label", playing ? "Pause" : "Play"); }
    tick();
  };

  const position = () => track ? Math.min(track.duration, track.position + (track.playing ? performance.now() - track.at : 0)) : 0;
  const tick = () => {
    const bar = $(".player-progress span"); if (!bar || !track) return;
    const p = position();
    bar.style.width = `${(p / track.duration) * 100}%`;
    const [a, b] = np.querySelectorAll(".player-times span");
    a.textContent = fmt(p); b.textContent = `-${fmt(track.duration - p)}`;
  };
  setInterval(tick, 250);

  // ---------- the full player ----------
  const buildPlayer = () => {
    const backdrop = document.createElement("div");
    backdrop.className = "np-backdrop";
    backdrop.addEventListener("click", collapse);
    const player = document.createElement("div");
    player.className = "player";
    player.innerHTML = `
      <button class="player-close" aria-label="Collapse">${chevronIcon}</button>
      <div class="player-art"></div>
      <div class="player-meta">
        <h3 class="player-title"></h3>
        <p class="player-artist"></p>
      </div>
      <div class="player-progress" role="slider" aria-label="Seek"><span></span></div>
      <div class="player-times"><span>0:00</span><span>-0:00</span></div>
      <div class="player-controls">
        <button class="player-prev" aria-label="Previous">${prevIcon}</button>
        <button class="player-play" aria-label="Pause"></button>
        <button class="player-next" aria-label="Next">${nextIcon}</button>
      </div>
      ${track?.guest && sp.clientId() ? `<button class="player-login">Conectar mi Spotify</button>` : ""}`;
    player.querySelector(".player-login")?.addEventListener("click", () => sp.login());
    player.querySelector(".player-close").addEventListener("click", collapse);
    player.querySelector(".player-prev").addEventListener("click", () => act("prev"));
    player.querySelector(".player-next").addEventListener("click", () => act("next"));
    player.querySelector(".player-play").addEventListener("click", () => act("toggle"));
    player.querySelector(".player-progress").addEventListener("click", (e) => {
      if (!track) return;
      const r = e.currentTarget.getBoundingClientRect(), ms = ((e.clientX - r.left) / r.width) * track.duration;
      track = { ...track, position: ms, at: performance.now() }; tick(); act("seek", ms);
    });
    np.append(backdrop, player);
    render();
  };

  const expand = () => {
    if (expanded) return;
    expanded = true;
    animateView(() => { buildPlayer(); mini.style.visibility = "hidden"; }, opts)
      .add(mini, ".player")
      .add(miniArt, ".player-art")
      .add(".mini-title", ".player-title")
      .add(".mini-artist", ".player-artist")
      .add(".mini-play").enter({ opacity: [0, 1] }).exit({ opacity: 0 })
      .add(".np-backdrop").class("np-backdrop").enter({ opacity: [0, 1] });
  };
  const collapse = () => {
    if (!expanded) return;
    expanded = false;
    animateView(() => { $(".player")?.remove(); $(".np-backdrop")?.remove(); mini.style.visibility = "visible"; }, opts)
      .add(".player", mini)
      .add(".player-art", miniArt)
      .add(".player-title", ".mini-title")
      .add(".player-artist", ".mini-artist")
      .add(".mini-play").enter({ opacity: [0, 1] }).exit({ opacity: 0 })
      .add(".np-backdrop").class("np-backdrop").exit({ opacity: 0 });
  };

  // ---------- actions ----------
  const act = (what, arg) => {
    if (demo) { if (what === "toggle") { track = { ...track, position: position(), at: performance.now(), playing: !track.playing }; render(); } return; }
    if (!ctl || !track) return;
    if (what === "toggle" && track.guest) { ctl.toggle(track.playing); return; }
    if (what === "toggle") { const was = track.playing; track = { ...track, position: position(), at: performance.now(), playing: !was }; render(); ctl.toggle(was); }
    else ctl[what](arg);
  };

  mini.addEventListener("click", (e) => {
    if (e.target.closest(".mini-play")) { e.stopPropagation(); return act("toggle"); }
    if (track) return expand();
    if (status === "expired") { sp.logout(); return sp.login(); }
    ctl?.playHere();
  });
  mini.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); mini.click(); } });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") collapse(); });

  // ---------- start ----------
  const start = () => {
    const handlers = {
      onState: (t) => { track = t || null; render(); },
      onStatus: (s) => { status = s; render(); },
    };
    // no Spotify login on this browser -> guest mode with the public embed player
    if (!sp.clientId() || !sp.loggedIn()) { ctl = guest(handlers); return render(); }
    ctl = sp.connect({
      onState: (t) => { track = t || null; render(); },
      onStatus: (s) => { status = s; if (s === "expired") track = null; render(); },
    });
    render();
  };

  if (demo) {
    track = { title: "Midnight Drive", artist: "Velocity Reigns", art: "", playing: true, position: 108000, duration: 282000, at: performance.now() };
    render();
  } else {
    render();
    sp.handleRedirect().then((r) => { if (r && r !== "ok") status = ""; start(); }).catch(() => { sp.logout(); render(); });
  }

  return { refresh: render };
}
