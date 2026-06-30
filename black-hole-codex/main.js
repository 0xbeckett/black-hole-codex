/* Black Hole Codex — WebGL driver
 * Original from-first-principles Schwarzschild geodesic renderer.
 * Sets up a full-screen quad, compiles the GLSL in index.html, drives an
 * orbiting camera and an adaptive quality controller for a smooth ~60fps.
 */
'use strict';

const canvas = document.getElementById('gl');
const loader = document.getElementById('loader');
const gl = canvas.getContext('webgl', {
  antialias: false, alpha: false, depth: false,
  premultipliedAlpha: false, powerPreference: 'high-performance'
});

function fail(msg){
  loader.innerHTML = '<div class="err">' + msg + '</div>';
  loader.classList.remove('hidden');
  console.error(msg);
}
if(!gl){ fail('WebGL is not available in this browser.'); throw new Error('no webgl'); }

/* ---- shader compilation ------------------------------------------------- */
function compile(type, src){
  const s = gl.createShader(type);
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if(!gl.getShaderParameter(s, gl.COMPILE_STATUS)){
    throw new Error('Shader compile error:\n' + gl.getShaderInfoLog(s));
  }
  return s;
}
let prog;
try {
  const vs = compile(gl.VERTEX_SHADER, document.getElementById('vert').textContent);
  const fs = compile(gl.FRAGMENT_SHADER, document.getElementById('frag').textContent);
  prog = gl.createProgram();
  gl.attachShader(prog, vs); gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if(!gl.getProgramParameter(prog, gl.LINK_STATUS)){
    throw new Error('Link error:\n' + gl.getProgramInfoLog(prog));
  }
} catch(e){ fail(e.message); throw e; }
gl.useProgram(prog);

/* full-screen triangle */
const buf = gl.createBuffer();
gl.bindBuffer(gl.ARRAY_BUFFER, buf);
gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 3,-1, -1,3]), gl.STATIC_DRAW);
const loc = gl.getAttribLocation(prog, 'p');
gl.enableVertexAttribArray(loc);
gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

const U = {
  res:   gl.getUniformLocation(prog, 'uRes'),
  time:  gl.getUniformLocation(prog, 'uTime'),
  cam:   gl.getUniformLocation(prog, 'uCamPos'),
  basis: gl.getUniformLocation(prog, 'uCamBasis'),
  fov:   gl.getUniformLocation(prog, 'uFov'),
  steps: gl.getUniformLocation(prog, 'uSteps'),
  tilt:  gl.getUniformLocation(prog, 'uDiskTilt'),
};

/* ---- responsive sizing + adaptive resolution scale ---------------------- */
let dpr = 1, scale = 1.0;          // scale lowered automatically if slow
const QUALITY = { High: {steps: 280, scale: 1.0},
                  Med:  {steps: 180, scale: 0.8},
                  Low:  {steps: 110, scale: 0.6} };
let qName = 'High';
let steps = QUALITY.High.steps;

function resize(){
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = Math.max(1, Math.floor(window.innerWidth  * dpr * scale));
  const h = Math.max(1, Math.floor(window.innerHeight * dpr * scale));
  if(canvas.width !== w || canvas.height !== h){
    canvas.width = w; canvas.height = h;
  }
  canvas.style.width = window.innerWidth + 'px';
  canvas.style.height = window.innerHeight + 'px';
  gl.viewport(0, 0, w, h);
}
window.addEventListener('resize', resize);
resize();

/* ---- camera ------------------------------------------------------------- */
// spherical orbit around origin (the black hole)
let yaw = 0.6, pitch = 0.16, dist = 16.0;
let autoSpin = true;
let dragging = false, lastX = 0, lastY = 0;
const tilt = 1.05;   // disk tilt (radians) — gives the classic oblique view

function setCamUniforms(){
  const cp = Math.cos(pitch), sp = Math.sin(pitch);
  const cy = Math.cos(yaw),   sy = Math.sin(yaw);
  const pos = [ dist*cp*sy, dist*sp, dist*cp*cy ];

  // forward = look at origin
  const f = norm([-pos[0], -pos[1], -pos[2]]);
  const wup = [0,1,0];
  let r = norm(cross(f, wup));
  if(!isFinite(r[0])) r = [1,0,0];
  const u = cross(r, f);

  gl.uniform3f(U.cam, pos[0], pos[1], pos[2]);
  // column-major mat3: right, up, forward
  gl.uniformMatrix3fv(U.basis, false, new Float32Array([
    r[0], r[1], r[2],
    u[0], u[1], u[2],
    f[0], f[1], f[2],
  ]));
}
function norm(v){ const l=Math.hypot(v[0],v[1],v[2])||1; return [v[0]/l,v[1]/l,v[2]/l]; }
function cross(a,b){ return [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]]; }

/* pointer / touch interaction */
function down(x,y){ dragging=true; lastX=x; lastY=y; autoSpin=false; syncSpinBtn(); }
function move(x,y){
  if(!dragging) return;
  yaw   -= (x-lastX)*0.005;
  pitch += (y-lastY)*0.005;
  pitch = Math.max(-1.45, Math.min(1.45, pitch));
  lastX=x; lastY=y;
}
function up(){ dragging=false; }
canvas.addEventListener('mousedown', e=>down(e.clientX,e.clientY));
window.addEventListener('mousemove', e=>move(e.clientX,e.clientY));
window.addEventListener('mouseup', up);
canvas.addEventListener('touchstart', e=>{ const t=e.touches[0]; down(t.clientX,t.clientY); }, {passive:true});
canvas.addEventListener('touchmove', e=>{ const t=e.touches[0]; move(t.clientX,t.clientY); }, {passive:true});
canvas.addEventListener('touchend', up);
canvas.addEventListener('wheel', e=>{
  e.preventDefault();
  dist = Math.max(7.5, Math.min(34.0, dist + e.deltaY*0.012));
}, {passive:false});

/* ---- UI ----------------------------------------------------------------- */
const btnQ = document.getElementById('btnQ');
const btnSpin = document.getElementById('btnSpin');
const btnFs = document.getElementById('btnFs');
const badge = document.getElementById('badge');
const fpsEl = document.getElementById('fps');

function applyQuality(){
  steps = QUALITY[qName].steps;
  scale = QUALITY[qName].scale;
  btnQ.textContent = 'Quality: ' + qName;
  resize();
}
btnQ.addEventListener('click', ()=>{
  qName = qName==='High' ? 'Med' : qName==='Med' ? 'Low' : 'High';
  userLockedQuality = true;
  applyQuality();
});
function syncSpinBtn(){ btnSpin.setAttribute('aria-pressed', String(autoSpin)); btnSpin.textContent='Auto-orbit: '+(autoSpin?'On':'Off'); }
btnSpin.addEventListener('click', ()=>{ autoSpin=!autoSpin; syncSpinBtn(); });
btnFs.addEventListener('click', ()=>{
  if(!document.fullscreenElement) (document.documentElement.requestFullscreen||function(){})();
  else document.exitFullscreen && document.exitFullscreen();
});

/* ---- adaptive quality (keep ~60fps) ------------------------------------- */
let userLockedQuality = false;
let frameCount = 0, fpsAccum = 0, fpsTimer = 0, shownFps = 60;

/* ---- render loop -------------------------------------------------------- */
let startT = performance.now();
let last = startT;
let firstFrame = true;

function frame(now){
  const dt = (now - last)/1000; last = now;
  const t = (now - startT)/1000;

  if(autoSpin) yaw += dt*0.085;

  // smooth fov from aspect so phones aren't over-zoomed
  const aspect = window.innerWidth/window.innerHeight;
  const fov = 0.92 * (aspect < 1 ? 1.18 : 1.0);

  gl.uniform2f(U.res, canvas.width, canvas.height);
  gl.uniform1f(U.time, t);
  gl.uniform1f(U.fov, fov);
  gl.uniform1i(U.steps, steps);
  gl.uniform1f(U.tilt, tilt);
  setCamUniforms();

  gl.drawArrays(gl.TRIANGLES, 0, 3);

  // fps tracking + auto degrade/upgrade
  fpsAccum += dt; frameCount++; fpsTimer += dt;
  if(fpsTimer >= 0.5){
    shownFps = frameCount/fpsAccum;
    if(!userLockedQuality){
      if(shownFps < 45 && qName!=='Low'){ qName = qName==='High'?'Med':'Low'; applyQuality(); }
      else if(shownFps > 58 && qName==='Low'){ qName='Med'; applyQuality(); }
    }
    fpsEl.textContent = Math.round(shownFps) + ' fps · ' + canvas.width + '×' + canvas.height;
    badge.textContent = 'rs = 1.0 · steps ' + steps + ' · ' + qName.toLowerCase();
    fpsAccum = 0; frameCount = 0; fpsTimer = 0;
  }

  if(firstFrame){ firstFrame=false; setTimeout(()=>loader.classList.add('hidden'), 120); }
  requestAnimationFrame(frame);
}
syncSpinBtn();
applyQuality();
requestAnimationFrame(frame);
