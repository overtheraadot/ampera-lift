// Ampera Lift: renderer, sky, player, lift state machine, HUD and rounds.
// THREE is the vendored global loaded by index.html before this module.
import { loadWorld, buildTerrain } from './world.js';
import { buildBridge, createCoin } from './bridge.js';
import * as C from './config.js';

// ------------------------------------------------------------------ renderer
// The vendored build defaults to legacy colour handling; use the linear workflow
// the authored hex colours expect (three >= 152 does this by default).
if (THREE.ColorManagement && 'legacyMode' in THREE.ColorManagement) THREE.ColorManagement.legacyMode = false;

const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
// The vendored build predates outputColorSpace; keep sRGB output either way.
if ('outputColorSpace' in renderer && THREE.SRGBColorSpace) {
  renderer.outputColorSpace = THREE.SRGBColorSpace;
} else if (THREE.sRGBEncoding !== undefined) {
  renderer.outputEncoding = THREE.sRGBEncoding;
}

const scene = new THREE.Scene();
const SKY_TOP = new THREE.Color(0x4b86bd);
const SKY_BOTTOM = new THREE.Color(0xd7e6ef);
scene.fog = new THREE.Fog(0xbdd3e2, 120, 430);
scene.background = SKY_BOTTOM.clone();

const camera = new THREE.PerspectiveCamera(72, window.innerWidth / window.innerHeight, 0.1, 2200);

// sky dome
const sky = new THREE.Mesh(
  new THREE.SphereGeometry(1300, 32, 16),
  new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      top: { value: SKY_TOP },
      bottom: { value: SKY_BOTTOM },
    },
    vertexShader: `varying vec3 vPos; void main(){ vPos = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `varying vec3 vPos; uniform vec3 top; uniform vec3 bottom;
      void main(){ float h = clamp(normalize(vPos).y * 1.5 + 0.25, 0.0, 1.0); gl_FragColor = vec4(mix(bottom, top, pow(h, 0.75)), 1.0); }`,
  })
);
scene.add(sky);

// Light intensities below are authored for physical units (three >= 155). The
// vendored build predates that, where the same number is about PI times brighter,
// so scale them once to keep the intended exposure.
const LIGHT = Number(THREE.REVISION) < 155 ? 1 / Math.PI : 1;

scene.add(new THREE.AmbientLight(0xfff6e8, 0.55 * LIGHT));
scene.add(new THREE.HemisphereLight(0xd6e6ff, 0x5a6350, 1.5 * LIGHT));
const sun = new THREE.DirectionalLight(0xfff2dc, 2.6 * LIGHT);
sun.position.set(-160, 240, 120);
scene.add(sun);
const fill = new THREE.DirectionalLight(0xbcd6f0, 1.15 * LIGHT);
fill.position.set(200, 140, -220);
scene.add(fill);

// ------------------------------------------------------------------ HUD refs
const hud = document.getElementById('hud');
const overlay = document.getElementById('overlay');
const winEl = document.getElementById('win');
const startBtn = document.getElementById('startBtn');
const againBtn = document.getElementById('againBtn');
const toastEl = document.getElementById('toast');
const elRound = document.getElementById('round');
const elLift = document.getElementById('lift');
const elLiftBar = document.getElementById('liftBar');
const elCoins = document.getElementById('coins');
const elMsg = document.getElementById('msg');

// ------------------------------------------------------------------ game state
const player = { u: 0, s: 6, yaw: 0, pitch: -0.03 };
const vel = { u: 0, s: 0 };
const startYaw = Math.atan2(-C.DX, -C.DZ);
player.yaw = startYaw;

const lift = { phase: 'down', t: 0, height: 0, downTime: C.DOWN_TIME_START };
let coins = 0;
let round = 1;
let running = false;
let won = false;
let clock = new THREE.Clock();
let elapsed = 0;
let frames = 0;
let bobPhase = 0;
let toastTimer = 0;
let cinematic = null;

const keys = new Set();

const PHASE_TIME = {
  down: () => lift.downTime,
  warning: () => C.WARN_TIME,
  rising: () => C.RISE_TIME,
  up: () => C.UP_TIME,
  lowering: () => C.LOWER_TIME,
};

const smooth = (t) => t * t * (3 - 2 * t);

// ------------------------------------------------------------------ build world
let liftSpan = null;
let coin = null;
const coinU = 0;
const coinS = C.BRIDGE_LEN - 13;

async function init() {
  // The world data sits beside the page, so plain relative fetches need no base path.
  const base = new URL('./', document.baseURI).href;
  const world = await loadWorld(base);

  const terrain = buildTerrain(world, { uMin: -330, uMax: 330, sMin: -270, sMax: 520, step: 2 });
  const worldGroup = new THREE.Group();
  worldGroup.position.set(C.OX, 0, C.OZ);
  worldGroup.rotation.y = C.BRIDGE_ANGLE;
  worldGroup.add(terrain);
  scene.add(worldGroup);

  const bridge = buildBridge();
  scene.add(bridge.group);
  liftSpan = bridge.liftSpan;
  coin = createCoin();
  coin.position.set(coinU, C.DECK_Y + 1.9, coinS);
  bridge.group.add(coin);

  // spawn on the start of the road
  syncCamera();
  startBtn.disabled = false;
  startBtn.textContent = 'CLICK TO PLAY';
  renderer.setAnimationLoop(tick);
  requestAnimationFrame(() => { frames++; renderer.render(scene, camera); });
}

// ------------------------------------------------------------------ lift cycle
function liftHeightAt() {
  const p = Math.min(1, lift.t / PHASE_TIME[lift.phase]());
  if (lift.phase === 'rising') return C.LIFT_HEIGHT * smooth(p);
  if (lift.phase === 'up') return C.LIFT_HEIGHT;
  if (lift.phase === 'lowering') return C.LIFT_HEIGHT * (1 - smooth(p));
  return 0;
}

function advanceLift(dt) {
  lift.t += dt;
  const dur = PHASE_TIME[lift.phase]();
  if (lift.t >= dur) {
    lift.t -= dur;
    if (lift.phase === 'down') {
      lift.phase = 'warning';
      toast('WARNING — SPAN IS CLOSING');
    } else if (lift.phase === 'warning') {
      lift.phase = 'rising';
      pushPlayerOffSpan();
    } else if (lift.phase === 'rising') {
      lift.phase = 'up';
      lift.t = 0;
    } else if (lift.phase === 'up') {
      lift.phase = 'lowering';
    } else {
      lift.phase = 'down';
      toast('SPAN DOWN — CROSS NOW');
    }
  }
  lift.height = liftHeightAt();
  if (liftSpan) liftSpan.position.y = lift.height;
}

function pushPlayerOffSpan() {
  if (player.s <= C.LIFT_A || player.s >= C.LIFT_B) return;
  const toStart = player.s - C.LIFT_A;
  const toEnd = C.LIFT_B - player.s;
  player.s = toStart < toEnd ? C.LIFT_A - 1.4 : C.LIFT_B + 1.4;
  player.s = Math.max(1.2, Math.min(C.BRIDGE_LEN - 2, player.s));
  toast('SPAN RISING — STEP BACK');
}

// ------------------------------------------------------------------ player
function updatePlayer(dt) {
  const f = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0);
  const r = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
  const speed = keys.has('ShiftLeft') || keys.has('ShiftRight') ? C.SPRINT_SPEED : C.WALK_SPEED;

  let tx = 0;
  let tz = 0;
  if (f || r) {
    const sinY = Math.sin(player.yaw);
    const cosY = Math.cos(player.yaw);
    tx = -sinY * f + cosY * r;
    tz = -cosY * f - sinY * r;
    const len = Math.hypot(tx, tz);
    tx = (tx / len) * speed;
    tz = (tz / len) * speed;
  }
  // world -> bridge local (walking is always expressed along the road)
  const targetU = tx * C.DZ - tz * C.DX;
  const targetS = tx * C.DX + tz * C.DZ;

  const k = 1 - Math.exp(-dt * 13);
  vel.u += (targetU - vel.u) * k;
  vel.s += (targetS - vel.s) * k;

  const oldS = player.s;
  player.u += vel.u * dt;
  player.s += vel.s * dt;

  // railing: the road is the only place you can walk
  const limit = C.ROAD_HALF - 0.42;
  if (player.u > limit) { player.u = limit; vel.u = Math.min(0, vel.u); }
  if (player.u < -limit) { player.u = -limit; vel.u = Math.max(0, vel.u); }
  player.s = Math.max(1.4, Math.min(C.BRIDGE_LEN - 2.2, player.s));

  // the lifting span is a wall while it is up
  if (lift.height > 0.6) {
    const lo = C.LIFT_A + 0.45;
    const hi = C.LIFT_B - 0.45;
    if (oldS <= lo && player.s > lo) { player.s = lo; vel.s = 0; }
    if (oldS >= hi && player.s < hi) { player.s = hi; vel.s = 0; }
  }

  const moved = Math.hypot(vel.u, vel.s);
  bobPhase += dt * moved * 1.9;

  // coin pickup
  if (!won && Math.abs(player.s - coinS) < 2.6 && Math.abs(player.u - coinU) < 3.2) pickCoin();
}

function syncCamera() {
  const w = C.localToWorld(player.u, player.s);
  const bob = Math.min(movedBob(), 1) * Math.sin(bobPhase) * 0.045;
  camera.position.set(w.x, C.DECK_Y + C.EYE_HEIGHT + bob, w.z);
  camera.rotation.order = 'YXZ';
  camera.rotation.set(player.pitch, player.yaw, 0);
}

function movedBob() {
  return Math.min(1, Math.hypot(vel.u, vel.s) / C.WALK_SPEED);
}

// ------------------------------------------------------------------ round / coin
function pickCoin() {
  coins += 1;
  elCoins.textContent = String(coins);
  if (coins >= C.TOTAL_ROUNDS) {
    won = true;
    running = false;
    document.exitPointerLock?.();
    winEl.classList.remove('hidden');
    return;
  }
  round = coins + 1;
  lift.downTime = Math.max(8, lift.downTime * C.ROUND_SHRINK);
  lift.phase = 'down';
  lift.t = 0;
  lift.height = 0;
  liftSpan.position.y = 0;
  player.u = 0;
  player.s = 6;
  player.yaw = startYaw;
  player.pitch = -0.03;
  vel.u = 0;
  vel.s = 0;
  bobPhase = 0;
  elRound.innerHTML = `${round} <em>/ ${C.TOTAL_ROUNDS}</em>`;
  toast(`ROUND ${round} — SPAN STAYS DOWN ${Math.round(lift.downTime)}s`);
}

function toast(text) {
  toastEl.textContent = text;
  toastEl.classList.remove('hidden');
  toastEl.classList.add('show');
  toastTimer = 2.6;
}

// ------------------------------------------------------------------ HUD
function updateHud() {
  const left = Math.max(0, PHASE_TIME[lift.phase]() - lift.t);
  const pct = Math.max(0, Math.min(1, left / PHASE_TIME[lift.phase]()));
  elLiftBar.style.width = `${(pct * 100).toFixed(1)}%`;

  if (lift.phase === 'down') elLift.textContent = `SPAN DOWN · CLOSES IN ${Math.ceil(left)}s`;
  else if (lift.phase === 'warning') elLift.textContent = `WARNING · CLOSES IN ${Math.ceil(left)}s`;
  else if (lift.phase === 'rising') elLift.textContent = 'SPAN RISING';
  else if (lift.phase === 'up') elLift.textContent = `SPAN UP · LOWERS IN ${Math.ceil(left)}s`;
  else elLift.textContent = 'SPAN LOWERING';

  // contextual prompt at the gap
  const nearGap = player.s > C.LIFT_A - 16 && player.s < C.LIFT_B + 16;
  if (nearGap && lift.height > 0.6) {
    elMsg.textContent = 'SPAN LIFTED — WAIT FOR IT';
    elMsg.classList.add('show');
  } else if (nearGap && lift.phase === 'warning') {
    elMsg.textContent = 'CLOSING — GO!';
    elMsg.classList.add('show');
  } else {
    elMsg.classList.remove('show');
  }
}

// ------------------------------------------------------------------ loop
function tick() {
  const dt = Math.min(0.05, clock.getDelta());
  elapsed += dt;
  frames++;

  if (running) {
    advanceLift(dt);
    updatePlayer(dt);
    if (toastTimer > 0) {
      toastTimer -= dt;
      if (toastTimer <= 0) toastEl.classList.remove('show');
    }
  }

  if (coin) {
    coin.rotation.y = Math.sin(elapsed * 1.3) * 0.6;
    coin.position.y = C.DECK_Y + 1.9 + Math.sin(elapsed * 2.1) * 0.16;
  }

  if (cinematic) {
    camera.position.copy(cinematic.pos);
    camera.rotation.order = 'YXZ';
    camera.lookAt(cinematic.target);
  } else {
    syncCamera();
  }
  sky.position.copy(camera.position);
  updateHud();
  renderer.render(scene, camera);
}

// ------------------------------------------------------------------ input
window.addEventListener('keydown', (e) => {
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
  keys.add(e.code);
});
window.addEventListener('keyup', (e) => keys.delete(e.code));
window.addEventListener('blur', () => keys.clear());

canvas.addEventListener('click', () => {
  if (running && document.pointerLockElement !== canvas) canvas.requestPointerLock?.();
});

document.addEventListener('mousemove', (e) => {
  if (document.pointerLockElement !== canvas || cinematic) return;
  player.yaw -= e.movementX * 0.0022;
  player.pitch -= e.movementY * 0.0022;
  player.pitch = Math.max(-1.35, Math.min(1.25, player.pitch));
});

startBtn.addEventListener('click', () => {
  overlay.classList.add('hidden');
  hud.classList.remove('hidden');
  running = true;
  clock.getDelta();
  canvas.requestPointerLock?.();
});

againBtn.addEventListener('click', () => window.location.reload());

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// ------------------------------------------------------------------ debug hooks (screenshots / verification)
window.__game = {
  get frames() { return frames; },
  get state() {
    return {
      round, coins, won,
      phase: lift.phase,
      phaseLeft: Math.max(0, PHASE_TIME[lift.phase]() - lift.t),
      liftHeight: lift.height,
      downTime: lift.downTime,
      player: { u: player.u, s: player.s, yaw: player.yaw, pitch: player.pitch },
    };
  },
  start() {
    overlay.classList.add('hidden');
    hud.classList.remove('hidden');
    running = true;
    clock.getDelta();
  },
  reset() {
    coins = 0;
    round = 1;
    won = false;
    running = true;
    winEl.classList.add('hidden');
    elCoins.textContent = '0';
    elRound.innerHTML = `1 <em>/ ${C.TOTAL_ROUNDS}</em>`;
    lift.downTime = C.DOWN_TIME_START;
    lift.phase = 'down';
    lift.t = 0;
    lift.height = 0;
    if (liftSpan) liftSpan.position.y = 0;
    player.u = 0;
    player.s = 6;
    player.yaw = startYaw;
    player.pitch = -0.03;
    vel.u = 0;
    vel.s = 0;
    bobPhase = 0;
  },
  setPose(u, s, yaw = startYaw, pitch = -0.03) {
    player.u = u; player.s = s; player.yaw = yaw; player.pitch = pitch;
    vel.u = 0; vel.s = 0;
    cinematic = null;
    syncCamera();
  },
  setLift(phase, t = 0) {
    lift.phase = phase; lift.t = t;
    lift.height = phase === 'up' ? C.LIFT_HEIGHT : phase === 'rising' ? C.LIFT_HEIGHT * smooth(Math.min(1, t / C.RISE_TIME)) : phase === 'lowering' ? C.LIFT_HEIGHT * (1 - smooth(Math.min(1, t / C.LOWER_TIME))) : 0;
    if (liftSpan) liftSpan.position.y = lift.height;
  },
  freeCam(px, py, pz, tx, ty, tz) {
    cinematic = { pos: new THREE.Vector3(px, py, pz), target: new THREE.Vector3(tx, ty, tz) };
  },
  freeCamLocal(u, y, s, tu, ty, ts) {
    const a = C.localToWorld(u, s);
    const b = C.localToWorld(tu, ts);
    cinematic = { pos: new THREE.Vector3(a.x, y, a.z), target: new THREE.Vector3(b.x, ty, b.z) };
  },
  // deterministic fast-forward for tests (no rendering)
  simulate(seconds, dt = 1 / 60) {
    const n = Math.min(60000, Math.round(seconds / dt));
    for (let i = 0; i < n; i++) {
      advanceLift(dt);
      updatePlayer(dt);
    }
    syncCamera();
  },
  clearFreeCam() { cinematic = null; },
  pickup() { if (!won) pickCoin(); },
  flip() { lift.phase = 'up'; lift.height = C.LIFT_HEIGHT; liftSpan.position.y = lift.height; },
};

init().catch((err) => {
  console.error(err);
  startBtn.textContent = 'WORLD FAILED TO LOAD';
});
