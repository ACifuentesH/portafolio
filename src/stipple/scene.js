// Stipple Flow (Copy) — scene from Swishy (https://swishy.ai/templates/stipple-flow-copy),
// Swishy Template Licence v1: free for commercial use in your own products; not for resale as a template.
// Ported to plain WebGL2 and driven by the song: the lyrics are the letters, the beat moves the dots.
// Params: colours, flow / grain / blur / size, fontFamily, shift (0 = original layout, 1 = centred),
// clock() -> { beats, text, reveal, box } or null, video (<video>) + videoMix (0..1).
export const DEFAULTS = { flow: 1, backgroundColor: "#1db954", ink: "#000000", grain: 1, blur: 1, size: 1, shift: 0, fontFamily: "Montserrat" };

const SCENE_GLSL = `vec2 scr(vec2 uv) { vec2 p = (uv - 0.5) * vec2(u.iResolution.z, 1.0); return vec2(p.x, -p.y) / u.view.x; }
vec4 render(vec2 uv) {
  vec2 px = uv * u.iResolution.xy;
  // song mode (u.vid.w = 1): everything in the background runs on the beat (u.vid.z = beats played).
  // ph: the wave/haze turn once a bar (4 beats); kick: a hit that fades right after each beat
  bool onBeat = u.vid.w > 0.5;
  float beats = u.vid.z;
  float ph = onBeat ? beats * 1.5707963 : u.iTime.y;
  float kick = onBeat ? exp(-fract(beats) * 5.0) : 0.0;
  float wave = 0.12 * sin(ph + uv.y * 3.0) + kick * 0.06 * sin(uv.y * 8.0 + beats * 2.0);
  float focus = max(smoothstep(0.3, 0.85, uv.x + wave + u.view.y * 0.22), u.view.z);
  float rad = (mix(0.055, 0.014, focus) + u.fx.x * 0.02) * u.fx.y;
  vec2 asp = vec2(1.0 / u.iResolution.z, 1.0);
  float s = 0.0;
  for (int i = 0; i < 12; i++) {
    float fi = float(i); float an = fi * 2.39996;
    s += texture(iChannel0, uv + vec2(cos(an), sin(an)) * sqrt((fi + 0.5) / 12.0) * rad * asp).a;
  }
  s /= 12.0;
  float halo = 0.0;
  for (int i = 0; i < 8; i++) {
    float an = float(i) * 0.785398 + 0.3;
    halo += texture(iChannel0, uv + vec2(cos(an), sin(an)) * (rad * 2.5 + 0.035) * asp).a;
  }
  halo /= 8.0;
  vec2 fl = vec2(cos(ph), sin(ph)) * 0.4 + kick * vec2(0.08, -0.05);
  float haze = 0.5 + 0.5 * simplex2(uv * vec2(3.0, 2.0) + fl);
  float lum = s * 0.9 + halo * 0.45 + (haze * 0.14 * (1.0 - focus * 0.4) + kick * 0.07) * (1.0 - u.vid.x * 0.7);
  // background video, drawn with the same dots (dark parts of the frame = ink), cleared around the words
  if (u.vid.x > 0.001) {
    float sa = u.iResolution.z, va = u.vid.y;
    vec2 vu = sa > va ? vec2(uv.x, (uv.y - 0.5) * (va / sa) + 0.5) : vec2((uv.x - 0.5) * (sa / va) + 0.5, uv.y);
    vec3 vc = texture(iChannel1, vu).rgb;
    // dots go where the video is dark; on a dark background (view.w = 1) where it is bright instead,
    // so a dark clip doesn't flood the screen with ink
    float vy = dot(vc, vec3(0.299, 0.587, 0.114));
    float vl = smoothstep(0.3, 1.0, mix(1.0 - vy, vy, u.view.w));
    lum = max(lum, vl * 0.72 * u.vid.x * (1.0 - clamp(halo * 2.2, 0.0, 1.0)));
  }
  // flowing grain: instead of re-rolling every step, the dot field drifts on a slow looping current
  // and is gently warped by noise, so the stipple streams instead of flickering
  float cell = max(1.0, u.fx.z);
  // the dot field: a slow loop normally; with a song it steps forward on every beat (quick move, then holds)
  float sb = floor(beats) + smoothstep(0.0, 0.3, fract(beats));
  vec2 drift = onBeat ? vec2(sb * 7.0, sin(sb * 1.3) * 9.0) * u.fx.w + vec2(cos(ph), sin(ph * 2.0) * 0.5) * 40.0 * u.fx.w
                      : vec2(cos(u.iTime.y), sin(u.iTime.y * 2.0) * 0.5) * 60.0 * u.fx.w;
  vec2 warp = vec2(simplex2(uv * 2.2 + fl), simplex2(uv * 2.2 - fl + 7.3)) * 14.0 * u.fx.w;
  float th = hash21(floor((px + drift + warp) / cell));
  float v = smoothstep(th - 0.1, th + 0.1, lum * 1.12);
  vec3 col = mix(u.bg.rgb, u.ink.rgb, v);
  return vec4(col, 1.0);
}`;

// the runtime's "hash" and "simplex2" includes (standard versions)
// hash: a well-mixed one (the simple version left vertical streaks in the grain)
const INCLUDES = `float hash21(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
vec3 _perm(vec3 x){ return mod(((x * 34.0) + 1.0) * x, 289.0); }
float simplex2(vec2 v){
  const vec4 C = vec4(0.211324865405187, 0.366025403784439, -0.577350269189626, 0.024390243902439);
  vec2 i = floor(v + dot(v, C.yy)); vec2 x0 = v - i + dot(i, C.xx);
  vec2 i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
  vec4 x12 = x0.xyxy + C.xxzz; x12.xy -= i1; i = mod(i, 289.0);
  vec3 p = _perm(_perm(i.y + vec3(0.0, i1.y, 1.0)) + i.x + vec3(0.0, i1.x, 1.0));
  vec3 m = max(0.5 - vec3(dot(x0, x0), dot(x12.xy, x12.xy), dot(x12.zw, x12.zw)), 0.0); m = m * m; m = m * m;
  vec3 x = 2.0 * fract(p * C.www) - 1.0; vec3 h = abs(x) - 0.5; vec3 ox = floor(x + 0.5); vec3 a0 = x - ox;
  m *= 1.79284291400159 - 0.85373472095314 * (a0 * a0 + h * h);
  vec3 g; g.x = a0.x * x0.x + h.x * x0.y; g.yz = a0.yz * x12.xz + h.yz * x12.yw;
  return 130.0 * dot(m, g);
}`;

const VS = `#version 300 es
in vec2 p; void main(){ gl_Position = vec4(p, 0.0, 1.0); }`;
const FS = `#version 300 es
precision highp float;
struct U { vec3 iResolution; vec2 iTime; vec4 fx; vec4 view; vec4 bg; vec4 ink; vec4 vid; };
uniform U u; uniform sampler2D iChannel0; uniform sampler2D iChannel1; out vec4 outColor;
${INCLUDES}
${SCENE_GLSL}
void main(){ outColor = render(gl_FragCoord.xy / u.iResolution.xy); }`;

const rgb = (hex) => { const h = String(hex).replace("#", ""), f = h.length === 3 ? [...h].map((c) => c + c).join("") : h.slice(0, 6), n = parseInt(f, 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255, 1]; };

const luma = (h) => { const n = parseInt(String(h).slice(1), 16); return (n >> 16 & 255) * 0.299 + (n >> 8 & 255) * 0.587 + (n & 255) * 0.114; };

export function stippleFlow(canvas, params = {}) {
  const P = { ...DEFAULTS, ...params };
  const gl = canvas.getContext("webgl2", { antialias: false, alpha: false, powerPreference: "high-performance" });
  if (!gl) throw new Error("WebGL2 not available");
  const sh = (t, src) => { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
  const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr); gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(pr, "p"); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const U = (n) => gl.getUniformLocation(pr, n);
  const uRes = U("u.iResolution"), uTime = U("u.iTime"), uFx = U("u.fx"), uView = U("u.view"), uBg = U("u.bg"), uInk = U("u.ink"), uVid = U("u.vid");
  gl.uniform1i(U("iChannel0"), 0); gl.uniform1i(U("iChannel1"), 1);
  const texture = (unit) => {
    const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    return t;
  };
  texture(1); texture(0); // unit 1: background video, unit 0 (left active): the words
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);

  // ---------- size: sharp, but within what the GPU keeps up with ----------
  // Starts at the screen's resolution (capped), and steps down if frames start taking too long.
  let quality = 1;
  const resize = () => {
    const r = canvas.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2);
    const budget = Math.sqrt(2.4e6 / Math.max(1, r.width * r.height)); // at most ~2.4 Mpx
    const k = Math.min(dpr, budget) * quality;
    const w = Math.max(1, Math.round(r.width * k)), h = Math.max(1, Math.round(r.height * k));
    if (w !== canvas.width || h !== canvas.height) { canvas.width = w; canvas.height = h; }
  };
  let slowAvg = 16, checkAt = 0;
  const watchSpeed = (dt, now) => {
    if (dt > 1000) return; // tab was in the background
    slowAvg += (dt - slowAvg) * 0.05;
    if (now > checkAt && slowAvg > 22 && quality > 0.72) { quality *= 0.85; resize(); checkAt = now + 1500; slowAvg = 16; }
  };

  // ---------- the words: a texture of the current line, wrapped and centred in a box ----------
  // The layout (font size, line breaks) is measured once per line; lighting the next word only repaints.
  let TW = 960, TH = 540, texKey = "", layout = null, layoutKey = "";
  const tc = document.createElement("canvas"), ctx = tc.getContext("2d");
  const measure = (text, box, font) => {
    const words = text.split(/\s+/).filter(Boolean), bw = (box[1] - box[0]) * TW, bh = (box[3] - box[2]) * TH;
    let fs = Math.min(TH / 3.2, bh), lines = [[]];
    for (; fs > 8; fs *= 0.93) {
      ctx.font = "800 " + fs + "px " + font;
      const sp = ctx.measureText(" ").width; lines = [[]]; let w = 0, ok = true;
      for (const wd of words) {
        const ww = ctx.measureText(wd).width; if (ww > bw) { ok = false; break; }
        if (w && w + sp + ww > bw) { lines.push([]); w = 0; }
        lines[lines.length - 1].push({ wd, ww }); w += (w ? sp : 0) + ww;
      }
      if (ok && lines.length * fs * 1.02 <= bh) break;
    }
    const sp = ctx.measureText(" ").width, lh = fs * 1.02, cx = ((box[0] + box[1]) / 2) * TW;
    const top = ((box[2] + box[3]) / 2) * TH - (lines.length * lh) / 2 + lh / 2, placed = [];
    lines.forEach((ln, li) => {
      let x = cx - (ln.reduce((a, w) => a + w.ww, 0) + sp * (ln.length - 1)) / 2;
      for (const w of ln) { placed.push({ ...w, x, y: top + li * lh }); x += w.ww + sp; }
    });
    return { font: "800 " + fs + "px " + font, placed };
  };
  const paintWords = (reveal) => {
    ctx.clearRect(0, 0, TW, TH); ctx.fillStyle = "#fff"; ctx.textBaseline = "middle"; ctx.textAlign = "left"; ctx.font = layout.font;
    layout.placed.forEach(({ wd, x, y }, k) => {
      const part = reveal - k; // 0..1 inside a word: a held note or a syllable, lit letter by letter
      ctx.globalAlpha = part >= 1 ? 1 : 0.16; ctx.fillText(wd, x, y);
      if (part > 0 && part < 1) { const ch = [...wd]; ctx.globalAlpha = 1; ctx.fillText(ch.slice(0, Math.max(1, Math.ceil(part * ch.length))).join(""), x, y); }
    });
    ctx.globalAlpha = 1;
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, tc);
  };

  // ---------- background video: uploaded only when it shows a new frame ----------
  let vNew = true, vWatched = null;
  const watchVideo = (v) => {
    if (v === vWatched) return;
    vWatched = v; vNew = true;
    if (v && v.requestVideoFrameCallback) { const on = () => { if (vWatched !== v) return; vNew = true; v.requestVideoFrameCallback(on); }; v.requestVideoFrameCallback(on); }
  };

  const draw = (now = performance.now()) => {
    const W = canvas.width, H = canvas.height, minDim = Math.min(W, H);
    const th = Math.max(1, Math.round((TW * H) / W)); if (th !== TH) { TH = th; tc.width = TW; tc.height = TH; layoutKey = ""; }
    const font = P.fontFamily + ", system-ui, sans-serif";
    const c = P.clock?.();
    if (c && c.box) {
      const box = c.box.map((v) => Math.round(v * 200) / 200), text = String(c.text || "").toUpperCase().trim();
      const lk = text + "|" + box + "|" + font + "|" + TH;
      if (lk !== layoutKey) { layoutKey = lk; texKey = ""; layout = measure(text, box, font); }
      const key = lk + "|" + Math.round(c.reveal * 40) / 40;
      if (key !== texKey) { texKey = key; paintWords(c.reveal); }
    }
    // without a song the haze just loops slowly
    const t = c ? (c.beats / 16) % 1 : (now / 12000) % 1, beatT = c ? c.beats - Math.floor(c.beats) : 0;
    gl.viewport(0, 0, W, H);
    gl.uniform3f(uRes, W, H, W / H);
    gl.uniform2f(uTime, t, t * Math.PI * 2);
    // blur is measured against the screen height, so on tall screens shrink it with the letters
    const narrow = Math.min(1, W / H / (16 / 9));
    // lyrics: a soft pulse on the beat, little blur so the words read
    gl.uniform4f(uFx, Math.exp(-beatT * 7) * 0.45, P.blur * narrow * 0.5, 1.5 * P.grain * (minDim / 1080), P.flow * (minDim / 1080));
    gl.uniform4f(uView, P.size, P.shift, 0.75, luma(P.backgroundColor) < luma(P.ink) ? 1 : 0);
    gl.uniform4fv(uBg, rgb(P.backgroundColor)); gl.uniform4fv(uInk, rgb(P.ink));
    const v = P.video, mixV = v && v.readyState >= 2 && v.videoWidth ? P.videoMix || 0 : 0;
    watchVideo(v);
    if (mixV > 0.001 && (vNew || !v.requestVideoFrameCallback)) {
      vNew = false;
      gl.activeTexture(gl.TEXTURE1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, v); gl.activeTexture(gl.TEXTURE0);
    }
    gl.uniform4f(uVid, mixV, v && v.videoHeight ? v.videoWidth / v.videoHeight : 16 / 9, c ? c.beats : 0, c ? 1 : 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  let raf = 0, last = performance.now();
  const loop = (now) => { watchSpeed(now - last, now); last = now; draw(now); raf = requestAnimationFrame(loop); };
  resize(); tc.width = TW; tc.height = TH;
  raf = requestAnimationFrame(loop);
  addEventListener("resize", () => { resize(); draw(); });
  return { set(next) { Object.assign(P, next); }, draw, stop: () => cancelAnimationFrame(raf), get params() { return { ...P }; } };
}
