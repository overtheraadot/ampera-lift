// Bridge, towers, city props and the coin. THREE is the vendored global.
import {
  DECK_Y, ROAD_HALF, BRIDGE_LEN, LIFT_A, LIFT_B, TOWER_S, TOWER_HALF_S,
  LIFT_HEIGHT, BRIDGE_ANGLE, OX, OZ,
} from './config.js';

const DECK_HALF = 6.8;
const WATER_Y = -56.5;

// ------------------------------------------------------------------ materials
const MAT = {
  quartz: new THREE.MeshLambertMaterial({ color: 0xf6f3ea }),
  quartzSoft: new THREE.MeshLambertMaterial({ color: 0xe6e1d5 }),
  road: new THREE.MeshLambertMaterial({ color: 0x3f4349 }),
  deck: new THREE.MeshLambertMaterial({ color: 0x9ba1a7 }),
  rail: new THREE.MeshLambertMaterial({ color: 0xf3efe4 }),
  steel: new THREE.MeshLambertMaterial({ color: 0x33373e }),
  pier: new THREE.MeshLambertMaterial({ color: 0x7b8087 }),
  lane: new THREE.MeshLambertMaterial({ color: 0xf7eccb }),
  pink: new THREE.MeshLambertMaterial({ color: 0xff4fa3, emissive: 0x5c0a30 }),
  glow: new THREE.MeshBasicMaterial({ color: 0xffedb8 }),
  window: new THREE.MeshLambertMaterial({ color: 0x8fb6c9, emissive: 0x1d323d }),
  wood: new THREE.MeshLambertMaterial({ color: 0x6b4a33 }),
  roofA: new THREE.MeshLambertMaterial({ color: 0xb9543f }),
  roofB: new THREE.MeshLambertMaterial({ color: 0x6e7a86 }),
  roofC: new THREE.MeshLambertMaterial({ color: 0x3f6f66 }),
  wallA: new THREE.MeshLambertMaterial({ color: 0xe6dcc6 }),
  wallB: new THREE.MeshLambertMaterial({ color: 0xdcc4ad }),
  wallC: new THREE.MeshLambertMaterial({ color: 0xcfd6d0 }),
  wallD: new THREE.MeshLambertMaterial({ color: 0xc9b18f }),
  hazard: new THREE.MeshLambertMaterial({ color: 0xf2c53d }),
};

// ------------------------------------------------------------------ geometry merge
// The browser build has no three/addons, so the builder packs its boxes and
// cylinders into one indexed BufferGeometry itself. Every primitive used here
// carries position, normal and uv, all non-interleaved.
function mergeGeometries(list) {
  let verts = 0;
  let indices = 0;
  for (const g of list) {
    verts += g.getAttribute('position').count;
    const idx = g.getIndex();
    indices += idx ? idx.count : g.getAttribute('position').count;
  }

  const position = new Float32Array(verts * 3);
  const normal = new Float32Array(verts * 3);
  const uv = new Float32Array(verts * 2);
  const index = verts > 65535 ? new Uint32Array(indices) : new Uint16Array(indices);

  let vOff = 0;
  let iOff = 0;
  for (const g of list) {
    const p = g.getAttribute('position');
    const n = g.getAttribute('normal');
    const t = g.getAttribute('uv');
    position.set(p.array, vOff * 3);
    if (n) normal.set(n.array, vOff * 3);
    if (t) uv.set(t.array, vOff * 2);
    const src = g.getIndex();
    if (src) {
      for (let i = 0; i < src.count; i++) index[iOff + i] = src.array[i] + vOff;
      iOff += src.count;
    } else {
      for (let i = 0; i < p.count; i++) index[iOff + i] = vOff + i;
      iOff += p.count;
    }
    vOff += p.count;
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(position, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
  merged.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  merged.setIndex(new THREE.BufferAttribute(index, 1));
  return merged;
}

class Builder {
  constructor() { this.buckets = new Map(); }
  add(key, geo) {
    if (!this.buckets.has(key)) this.buckets.set(key, []);
    this.buckets.get(key).push(geo);
  }
  box(key, cx, cy, cz, sx, sy, sz, ry = 0) {
    const g = new THREE.BoxGeometry(sx, sy, sz);
    if (ry) g.rotateY(ry);
    g.translate(cx, cy, cz);
    this.add(key, g);
  }
  cyl(key, cx, cy, cz, r, h, seg = 8, axis = 'y') {
    const g = new THREE.CylinderGeometry(r, r, h, seg);
    if (axis === 'z') g.rotateX(Math.PI / 2);
    if (axis === 'x') g.rotateZ(Math.PI / 2);
    g.translate(cx, cy, cz);
    this.add(key, g);
  }
  flush(group) {
    for (const [key, list] of this.buckets) {
      if (!list.length) continue;
      const merged = mergeGeometries(list);
      if (!merged) continue;
      merged.computeBoundingSphere();
      group.add(new THREE.Mesh(merged, MAT[key]));
    }
    this.buckets.clear();
  }
}

// ------------------------------------------------------------------ deck parts
function addDeck(b, s0, s1, withLamps) {
  const mid = (s0 + s1) / 2;
  const len = s1 - s0;
  // structural slab, road surface and outer shoulders
  b.box('deck', 0, DECK_Y - 1.1, mid, DECK_HALF * 2, 1.9, len);
  b.box('road', 0, DECK_Y - 0.17, mid, ROAD_HALF * 2, 0.34, len);
  for (const side of [-1, 1]) {
    b.box('quartzSoft', side * (ROAD_HALF + 0.55), DECK_Y - 0.05, mid, 1.1, 0.3, len);
    // railing posts + two rails
    const step = 3.2;
    for (let s = s0 + 1.4; s < s1 - 1; s += step) {
      b.box('rail', side * (DECK_HALF - 0.25), DECK_Y + 0.65, s, 0.22, 1.4, 0.22);
    }
    b.box('rail', side * (DECK_HALF - 0.25), DECK_Y + 1.28, mid, 0.16, 0.16, len - 0.6);
    b.box('rail', side * (DECK_HALF - 0.25), DECK_Y + 0.72, mid, 0.3, 0.1, len - 0.6);
    // edge line
    b.box('lane', side * (ROAD_HALF - 0.35), DECK_Y + 0.02, mid, 0.14, 0.035, len - 1);
  }
  // centre dashes
  for (let s = s0 + 2; s < s1 - 3; s += 9) {
    b.box('lane', 0, DECK_Y + 0.02, s, 0.24, 0.035, 3.4);
  }
  if (withLamps) {
    for (let s = s0 + 12; s < s1 - 8; s += 24) {
      for (const side of [-1, 1]) {
        b.box('steel', side * 6.1, DECK_Y + 1.7, s, 0.18, 3.4, 0.18);
        b.box('steel', side * 5.7, DECK_Y + 3.35, s, 1.0, 0.14, 0.14);
        b.box('glow', side * 5.25, DECK_Y + 3.15, s, 0.62, 0.24, 0.42);
      }
    }
  }
}

// Lifting centre span: same road language, built separately so it can rise.
function buildLiftSpan() {
  const b = new Builder();
  const group = new THREE.Group();
  group.name = 'liftSpan';
  const s0 = LIFT_A + 0.15;
  const s1 = LIFT_B - 0.15;
  addDeck(b, s0, s1, false);
  // hazard stripes at the two open ends and along both lifted edges
  for (const s of [s0 + 0.55, s1 - 0.55]) {
    b.box('hazard', 0, DECK_Y + 0.03, s, ROAD_HALF * 2, 0.04, 0.7);
    b.box('pink', 0, DECK_Y + 0.04, s + (s === s0 + 0.55 ? 0.5 : -0.5), ROAD_HALF * 2, 0.04, 0.22);
  }
  for (const side of [-1, 1]) {
    b.box('hazard', side * (DECK_HALF - 0.35), DECK_Y + 0.4, (s0 + s1) / 2, 0.35, 0.12, s1 - s0);
    b.box('pink', side * (DECK_HALF - 0.05), DECK_Y - 0.4, (s0 + s1) / 2, 0.3, 0.5, s1 - s0);
  }
  b.flush(group);
  return group;
}

// ------------------------------------------------------------------ towers
function addTower(b, sCenter) {
  const depth = TOWER_HALF_S * 2;
  for (const side of [-1, 1]) {
    // pylon legs: inner faces sit exactly on the 11 block road edge
    b.box('quartz', side * 9.6, (DECK_Y + WATER_Y) / 2, sCenter, 8.2, DECK_Y - WATER_Y, depth + 0.6);
    for (const y of [-52, -46, -40, -35]) {
      b.box('quartzSoft', side * 9.6, y, sCenter, 8.5, 0.55, depth + 0.9);
    }
    b.box('quartz', side * 8.6, -8, sCenter, 6.2, 40, depth);
    b.box('quartzSoft', side * 8.0, 3.0, sCenter, 5.0, 14.5, depth + 0.5);
    // white quartz vertical rhythm on the road-facing face
    for (const side2 of [-1, 1]) {
      for (let i = 0; i < 5; i++) {
        const y = -26 + i * 6.4;
        b.box('quartzSoft', side2 * 5.76, y, sCenter, 0.5, 4.6, depth + 0.7);
      }
    }
  }
  // lintel above the passage: exactly 3 blocks of headroom under it
  b.box('quartz', 0, DECK_Y + 3.9, sCenter, ROAD_HALF * 2, 1.8, depth + 0.2);
  // cross braces and cap
  for (const y of [-22, -13, -4]) {
    b.box('quartzSoft', 0, y, sCenter, 11.6, 1.2, depth - 1.6);
    b.box('quartz', 0, y + 1.0, sCenter, 10.6, 0.45, depth - 1.2);
  }
  b.box('quartz', 0, 6.0, sCenter, 22.0, 1.5, depth + 1.0);
  b.box('quartzSoft', 0, 7.35, sCenter, 16.0, 1.2, depth);
  // slim pink keystones, front and back
  for (const dir of [-1, 1]) {
    b.box('pink', 0, 7.35, sCenter + dir * (depth / 2 + 0.05), 4.2, 0.9, 0.12);
    b.box('pink', 0, DECK_Y + 2.82, sCenter + dir * (depth / 2 + 0.14), 3.0, 0.26, 0.1);
  }
  // cable anchors under the cap
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      b.cyl('steel', side * 10.4, 5.0 - i * 0.7, sCenter, 0.08, 0.5, 5, 'z');
    }
  }
}

function addCables(b, sCenter) {
  // signature Ampera fan cables, anchored at the tower top and reaching the deck
  for (const side of [-1, 1]) {
    for (const dir of [-1, 1]) {
      for (let i = 1; i <= 3; i++) {
        const sEnd = sCenter + dir * (10 + i * 14);
        if (sEnd < 2 || sEnd > BRIDGE_LEN - 2) continue;
        const a = new THREE.Vector3(side * 10.0, 5.0, sCenter);
        const bb = new THREE.Vector3(side * (DECK_HALF - 0.5), DECK_Y + 1.0, sEnd);
        const len = a.distanceTo(bb);
        const g = new THREE.CylinderGeometry(0.055, 0.055, len, 4);
        const m = new THREE.Matrix4();
        const up = new THREE.Vector3(0, 1, 0);
        const dirv = bb.clone().sub(a).normalize();
        const q = new THREE.Quaternion().setFromUnitVectors(up, dirv);
        m.compose(a.clone().add(bb).multiplyScalar(0.5), q, new THREE.Vector3(1, 1, 1));
        g.applyMatrix4(m);
        b.add('quartzSoft', g);
      }
    }
  }
}

// ------------------------------------------------------------------ city props
function mulberry(seed) {
  let t = seed + 0x6d2b79f5;
  return () => {
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function addHouse(b, s, side, rnd) {
  const walls = ['wallA', 'wallB', 'wallC', 'wallD'][Math.floor(rnd() * 4)];
  const roof = ['roofA', 'roofB', 'roofC'][Math.floor(rnd() * 3)];
  const u = side * (11.5 + rnd() * 12);
  const w = 6 + rnd() * 3;
  const d = 6 + rnd() * 3;
  const h = 3.4 + rnd() * 2.4;
  b.box(walls, u, DECK_Y + h / 2, s, w, h, d);
  b.box(roof, u, DECK_Y + h + 0.45, s, w + 0.9, 0.9, d + 0.9);
  b.box(roof, u, DECK_Y + h + 1.15, s, w * 0.55, 0.7, d * 0.55);
  // facade towards the road
  const faceU = u - side * (w / 2 + 0.06);
  b.box('wood', faceU, DECK_Y + 1.05, s, 0.12, 2.1, 1.5);
  for (let i = -1; i <= 1; i += 2) {
    b.box('window', faceU, DECK_Y + h - 1.0, s + i * (d * 0.25), 0.12, 1.1, 1.2);
  }
  // little garden wall / hedge beside the road
  b.box('quartzSoft', side * 8.6, DECK_Y + 0.35, s, 0.4, 0.7, d + 1.5);
}

function addApproach(b, s0, s1, seed) {
  const rnd = mulberry(seed);
  const len = s1 - s0;
  const mid = (s0 + s1) / 2;
  for (const side of [-1, 1]) {
    // elevated approach causeway that carries the houses beside the road
    b.box('quartzSoft', side * 20, (DECK_Y - 1.9 + WATER_Y) / 2, mid, 25, DECK_Y - 1.9 - WATER_Y, len);
    b.box('deck', side * 20, DECK_Y - 1.0, mid, 25, 1.8, len);
    b.box('quartzSoft', side * 20, DECK_Y - 0.08, mid, 25, 0.2, len);
    b.box('quartz', side * 32.5, DECK_Y - 0.4, mid, 1.4, 1.2, len);
    for (let s = s0 + 5; s < s1 - 3; s += 10) {
      b.box('quartz', side * 32.6, DECK_Y - 4.5, s, 1.1, 8, 1.2);
    }
    // houses beside the road, never on it
    for (let s = s0 + 7; s < s1 - 4; s += 9.5) addHouse(b, s + rnd() * 1.6, side, rnd);
  }
}

function addStartGate(b) {
  for (const side of [-1, 1]) {
    b.box('quartz', side * 7.2, DECK_Y + 2.6, 1.2, 0.9, 5.2, 0.9);
  }
  b.box('pink', 0, DECK_Y + 5.6, 1.2, 15.4, 1.5, 1.0);
  b.box('quartzSoft', 0, DECK_Y + 4.75, 1.2, 15.4, 0.4, 1.1);
}

function addFinish(b) {
  for (let i = -5; i <= 5; i++) {
    b.box(i % 2 === 0 ? 'quartz' : 'pink', i * 1.0, DECK_Y + 0.03, BRIDGE_LEN - 9, 0.95, 0.05, 1.6);
  }
  for (const side of [-1, 1]) {
    b.box('quartz', side * 7.0, DECK_Y + 2.2, BRIDGE_LEN - 5, 0.8, 4.4, 0.8);
  }
  b.box('pink', 0, DECK_Y + 4.6, BRIDGE_LEN - 5, 14.4, 1.2, 0.8);
}

// ------------------------------------------------------------------ text sign
function textPlane(text, width, height, color = '#2c3038') {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 256;
  const g = c.getContext('2d');
  g.clearRect(0, 0, c.width, c.height);
  g.fillStyle = color;
  g.font = 'bold 150px Arial, Helvetica, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, 512, 132);
  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 4;
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(width, height),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false })
  );
  return mesh;
}

// ------------------------------------------------------------------ coin
export function createCoin(logoUrl) {
  const group = new THREE.Group();
  const coinMat = new THREE.MeshLambertMaterial({ color: 0xff4fa3, emissive: 0x8a1350 });
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 0.26, 40), coinMat);
  rim.rotation.x = Math.PI / 2;
  group.add(rim);

  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#ff4fa3';
  g.beginPath();
  g.arc(128, 128, 124, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = '#ffe6f2';
  g.lineWidth = 10;
  g.beginPath();
  g.arc(128, 128, 108, 0, Math.PI * 2);
  g.stroke();
  g.fillStyle = '#ffffff';
  g.font = 'bold 62px Arial, Helvetica, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('make', 128, 108);
  g.fillText('.fun', 128, 172);
  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 4;
  const faceMat = new THREE.MeshBasicMaterial({ map: tex, transparent: true });
  for (const z of [-0.14, 0.14]) {
    const face = new THREE.Mesh(new THREE.CircleGeometry(1.13, 40), faceMat);
    face.position.z = z;
    if (z < 0) face.rotation.y = Math.PI;
    group.add(face);
  }
  const halo = new THREE.Mesh(
    new THREE.TorusGeometry(1.5, 0.06, 8, 40),
    new THREE.MeshBasicMaterial({ color: 0xffb3d8, transparent: true, opacity: 0.55 })
  );
  group.add(halo);
  group.position.set(0, DECK_Y + 1.9, BRIDGE_LEN - 13);
  group.name = 'coin';
  return group;
}

// ------------------------------------------------------------------ assemble
export function buildBridge() {
  const group = new THREE.Group();
  group.name = 'bridge';
  const b = new Builder();

  addDeck(b, 0, LIFT_A - 0.2, true);
  addDeck(b, LIFT_B + 0.2, BRIDGE_LEN, true);

  // piers under the static deck
  for (let s = 78; s < 228; s += 30) {
    if (s > LIFT_A - 6 && s < LIFT_B + 6) continue;
    for (const side of [-1, 1]) {
      b.box('pier', side * 4.2, (DECK_Y - 2 + WATER_Y) / 2, s, 2.2, DECK_Y - 2 - WATER_Y, 2.4);
    }
    b.box('pier', 0, DECK_Y - 2.4, s, 11.4, 1.4, 2.8);
  }
  // abutments where the bridge leaves the banks
  b.box('pier', 0, (DECK_Y - 2 + WATER_Y) / 2, 62, 15, DECK_Y - 2 - WATER_Y, 4);

  for (const s of TOWER_S) { addTower(b, s); addCables(b, s); }
  addApproach(b, 0, 64, 11);
  addApproach(b, 236, BRIDGE_LEN, 77);
  addStartGate(b);
  addFinish(b);

  b.flush(group);

  // "AMPERA" wordmark on both towers, one facing each bank
  for (const [i, s] of TOWER_S.entries()) {
    const sign = textPlane('AMPERA', 15, 3.75);
    sign.position.set(0, -22, s + (i === 0 ? -TOWER_HALF_S - 0.18 : TOWER_HALF_S + 0.18));
    if (i !== 0) sign.rotation.y = Math.PI;
    group.add(sign);
  }

  const liftSpan = buildLiftSpan();
  liftSpan.position.y = 0;
  group.add(liftSpan);

  group.position.set(OX, 0, OZ);
  group.rotation.y = BRIDGE_ANGLE;
  return { group, liftSpan };
}
