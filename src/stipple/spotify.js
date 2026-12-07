// Spotify: login (PKCE, no secret needed), Web Playback SDK (plays in this tab on desktop)
// and the Web API (reads / controls whatever is playing, e.g. the Spotify app on a phone).
const AUTH = "https://accounts.spotify.com";
const API = "https://api.spotify.com/v1";
const SCOPES = "streaming user-read-email user-read-private user-read-playback-state user-modify-playback-state user-top-read";
const K = { id: "sf-spotify-client", tok: "sf-spotify-token", ver: "sf-spotify-verifier" };

const store = {
  get: (k) => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch {} },
};

export const clientId = () => store.get(K.id) || import.meta.env.VITE_SPOTIFY_CLIENT_ID || "";
export const setClientId = (v) => store.set(K.id, (v || "").trim() || null);
const redirectUri = () => location.origin + location.pathname;

const b64url = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

export async function login() {
  const verifier = b64url(crypto.getRandomValues(new Uint8Array(48)));
  sessionStorage.setItem(K.ver, verifier);
  const challenge = b64url(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier)));
  const q = new URLSearchParams({ client_id: clientId(), response_type: "code", redirect_uri: redirectUri(), scope: SCOPES, code_challenge_method: "S256", code_challenge: challenge });
  location.assign(`${AUTH}/authorize?${q}`);
}

export function logout() { store.set(K.tok, null); }

async function tokenRequest(body) {
  const r = await fetch(`${AUTH}/api/token`, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ client_id: clientId(), ...body }) });
  if (!r.ok) throw new Error(`token ${r.status}`);
  const j = await r.json(), old = JSON.parse(store.get(K.tok) || "{}");
  const t = { access: j.access_token, refresh: j.refresh_token || old.refresh, exp: Date.now() + (j.expires_in - 60) * 1000 };
  store.set(K.tok, JSON.stringify(t));
  return t;
}

// back from the Spotify login page with ?code=...
export async function handleRedirect() {
  const q = new URLSearchParams(location.search), code = q.get("code"), err = q.get("error");
  if (!code && !err) return null;
  q.delete("code"); q.delete("state"); q.delete("error");
  history.replaceState(null, "", location.pathname + (q.size ? `?${q}` : ""));
  if (err) return err;
  const verifier = sessionStorage.getItem(K.ver);
  sessionStorage.removeItem(K.ver);
  await tokenRequest({ grant_type: "authorization_code", code, redirect_uri: redirectUri(), code_verifier: verifier });
  return "ok";
}

let refreshing = null;
export async function token() {
  const t = JSON.parse(store.get(K.tok) || "null");
  if (!t) return null;
  if (Date.now() < t.exp) return t.access;
  refreshing ??= tokenRequest({ grant_type: "refresh_token", refresh_token: t.refresh }).finally(() => (refreshing = null));
  try { return (await refreshing).access; } catch { logout(); return null; }
}
export const loggedIn = () => !!store.get(K.tok);

export async function api(path, { method = "GET", body } = {}) {
  const tk = await token();
  if (!tk) throw new Error("no token");
  const r = await fetch(API + path, { method, headers: { Authorization: `Bearer ${tk}`, ...(body ? { "Content-Type": "application/json" } : {}) }, body: body && JSON.stringify(body) });
  if (r.status === 204 || r.status === 202) return null;
  const txt = await r.text(), j = txt ? JSON.parse(txt) : null;
  if (!r.ok) { const e = new Error(j?.error?.message || `api ${r.status}`); e.status = r.status; e.reason = j?.error?.reason; throw e; }
  return j;
}

const loadSdk = () => new Promise((res, rej) => {
  if (window.Spotify) return res(window.Spotify);
  window.onSpotifyWebPlaybackSDKReady = () => res(window.Spotify);
  const s = document.createElement("script");
  s.src = "https://sdk.scdn.co/spotify-player.js"; s.onerror = rej;
  document.head.append(s);
});

// one normalized track shape for both the SDK and the Web API
const fromSdk = (s) => s && s.track_window?.current_track && {
  title: s.track_window.current_track.name,
  artist: s.track_window.current_track.artists.map((a) => a.name).join(", "),
  art: s.track_window.current_track.album.images.reduce((a, b) => ((b.width || 0) > (a.width || 0) ? b : a), {}).url,
  playing: !s.paused, position: s.position, duration: s.duration, at: performance.now(), local: true,
};
const fromApi = (p) => p?.item && {
  title: p.item.name,
  artist: (p.item.artists || p.item.show && [p.item.show] || []).map((a) => a.name).join(", "),
  art: (p.item.album?.images || p.item.images || [])[0]?.url,
  playing: p.is_playing, position: p.progress_ms, duration: p.item.duration_ms, at: performance.now(),
  device: p.device?.name,
};

// connects everything; onState(track | null), onStatus(message)
export function connect({ onState, onStatus }) {
  let player = null, deviceId = null, local = false, poll = 0;

  const refresh = async () => {
    try {
      const p = await api("/me/player");
      local = !!(deviceId && p?.device?.id === deviceId);
      if (!local) onState(fromApi(p));
    } catch (e) { if (e.status === 401) onStatus("expired"); }
  };
  const startPolling = () => { clearInterval(poll); poll = setInterval(refresh, 4000); refresh(); };

  // desktop browsers: this tab becomes a Spotify Connect device ("Stipple Flow")
  const mobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
  if (!mobile) loadSdk().then((Spotify) => {
    player = new Spotify.Player({ name: "Stipple Flow", volume: 0.7, getOAuthToken: (cb) => token().then(cb) });
    player.addListener("ready", ({ device_id }) => { deviceId = device_id; onStatus("ready"); });
    player.addListener("not_ready", () => { deviceId = null; });
    player.addListener("player_state_changed", (s) => { if (s) { local = true; onState(fromSdk(s)); } });
    player.addListener("account_error", () => onStatus("premium"));
    player.addListener("authentication_error", () => onStatus("expired"));
    player.addListener("initialization_error", () => onStatus("remote"));
    player.connect();
  }).catch(() => onStatus("remote"));
  else onStatus("remote");
  startPolling();

  // play here: move playback to this tab, or start the user's top tracks if nothing was playing
  const playHere = async () => {
    await player?.activateElement?.(); // browsers only allow sound after a tap
    if (!deviceId) return api("/me/player/play", { method: "PUT" }).catch(() => {});
    try { await api("/me/player", { method: "PUT", body: { device_ids: [deviceId], play: true } }); }
    catch { /* no previous session */ }
    setTimeout(async () => {
      const s = await player.getCurrentState();
      if (s?.track_window?.current_track) return;
      const top = await api("/me/top/tracks?limit=30").catch(() => null);
      const uris = top?.items?.map((t) => t.uri);
      await api(`/me/player/play?device_id=${deviceId}`, { method: "PUT", body: uris?.length ? { uris } : { context_uri: "spotify:playlist:37i9dQZF1DXcBWIGoYBM5M" } }).catch(() => onStatus("noplay"));
    }, 900);
  };

  const remote = (path, method = "POST") => api(path, { method }).then(() => setTimeout(refresh, 350)).catch(() => {});
  return {
    playHere,
    toggle: (playing) => (local && player ? player.togglePlay() : remote(playing ? "/me/player/pause" : "/me/player/play", "PUT")),
    next: () => (local && player ? player.nextTrack() : remote("/me/player/next")),
    prev: () => (local && player ? player.previousTrack() : remote("/me/player/previous")),
    seek: (ms) => (local && player ? player.seek(ms) : remote(`/me/player/seek?position_ms=${Math.round(ms)}`, "PUT")),
    get local() { return local; },
  };
}
