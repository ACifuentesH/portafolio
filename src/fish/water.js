// Pool light, printed: a slow net of water lines rendered as grainy risograph ink.
// Drawn small (half resolution, ~24fps) and multiplied over the paper so it stays very light.
const VS = `attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}`;
const FS = `#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform vec2 res;uniform float t,scale;uniform vec3 ink;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
// meandering contour lines of slowly warped noise: the loose net of light on a pool floor
float caustic(vec2 uv){
  vec2 w=vec2(vn(uv*1.1+vec2(t*.21,0.)),vn(uv*1.1+vec2(5.2,-t*.17)));
  vec2 q=uv+(w-.5)*1.1;
  float n=vn(q*2.)*.62+vn(q*4.1+vec2(-t*.12,t*.09))*.38;
  return 1.-smoothstep(.01,.034,abs(n-.5));}
void main(){
  vec2 px=gl_FragCoord.xy,uv=px/res.y*scale;
  float v=caustic(uv);
  float g=h(floor(px)),g2=vn(px*.18),g3=vn(px*.012);   // grain, speckle, uneven inking
  float a=smoothstep(.35,.65,v+(g-.5)*.55+(g2-.5)*.35+(g3-.5)*.3);
  gl_FragColor=vec4(mix(vec3(1.),ink,a),1.);}`;

export function water(canvas, opts) {
  const gl = canvas.getContext("webgl", { antialias: false, alpha: false });
  if (!gl) { canvas.remove(); return null; }
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) { canvas.remove(); return null; }
  gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(pr, "p"); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const U = (n) => gl.getUniformLocation(pr, n), uRes = U("res"), uT = U("t"), uScale = U("scale"), uInk = U("ink");
  const RES = 0.5;
  const size = () => { canvas.width = Math.ceil(innerWidth * RES); canvas.height = Math.ceil(innerHeight * RES); gl.viewport(0, 0, canvas.width, canvas.height); draw(); };
  const hex = (c) => [1, 3, 5].map((k) => parseInt(c.slice(k, k + 2), 16) / 255);
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let time = 7, last = performance.now(), acc = 0;
  function draw() {
    gl.uniform2f(uRes, canvas.width, canvas.height); gl.uniform1f(uT, time);
    gl.uniform1f(uScale, opts.scale); gl.uniform3fv(uInk, hex(opts.ink)); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  const loop = (now) => {
    const dt = Math.min(0.1, (now - last) / 1000); last = now; acc += dt;
    if (acc >= 1 / 24) { time += acc * opts.speed; acc = 0; draw(); }
    requestAnimationFrame(loop);
  };
  size(); addEventListener("resize", size);
  if (!reduce) requestAnimationFrame(loop);
  return { draw };
}
