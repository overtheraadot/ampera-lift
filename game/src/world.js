// Binary world loader and terrain mesher. THREE is the vendored global.
import { DX, DZ, OX, OZ } from './config.js';

const W = 3000;
const H = 3000;

// ---------------------------------------------------------------- block colours
const BASE = {
  water: [46, 104, 142],
  grass_block: [106, 142, 68],
  short_grass: [110, 148, 72],
  tall_grass: [110, 148, 72],
  fern: [96, 132, 62],
  jungle_leaves: [58, 112, 44],
  oak_leaves: [80, 128, 48],
  birch_leaves: [110, 144, 66],
  dark_oak_leaves: [66, 106, 42],
  mangrove_leaves: [72, 116, 50],
  azalea_leaves: [86, 128, 56],
  flowering_azalea_leaves: [104, 130, 70],
  dirt: [134, 96, 67],
  coarse_dirt: [126, 90, 62],
  stone: [125, 125, 125],
  smooth_stone: [156, 156, 156],
  cobblestone: [120, 120, 120],
  gravel: [136, 126, 120],
  sand: [220, 208, 160],
  smooth_sandstone: [224, 212, 168],
  sandstone: [216, 204, 158],
  cut_sandstone: [218, 206, 160],
  stone_bricks: [122, 122, 122],
  cracked_stone_bricks: [114, 114, 110],
  mossy_stone_bricks: [110, 118, 100],
  white_concrete: [214, 219, 218],
  white_terracotta: [209, 178, 161],
  quartz_block: [235, 229, 222],
  smooth_quartz: [235, 229, 222],
  quartz_slab: [235, 229, 222],
  smooth_quartz_slab: [235, 229, 222],
  quartz_pillar: [238, 232, 225],
  calcite: [222, 220, 211],
  gray_concrete: [60, 63, 68],
  gray_concrete_powder: [80, 84, 87],
  light_gray_concrete: [127, 127, 123],
  black_concrete: [24, 26, 30],
  cyan_terracotta: [87, 91, 91],
  terracotta: [152, 94, 67],
  orange_terracotta: [161, 83, 37],
  red_terracotta: [143, 61, 46],
  yellow_terracotta: [186, 133, 35],
  brown_terracotta: [77, 51, 35],
  pink_terracotta: [161, 88, 78],
  brick: [150, 97, 83],
  bricks: [150, 97, 83],
  breeze: [150, 97, 83],
  polished_andesite: [132, 134, 133],
  andesite: [132, 134, 133],
  polished_diorite_slab: [200, 200, 198],
  polished_granite: [154, 106, 89],
  granite: [150, 104, 88],
  deepslate: [77, 77, 80],
  deepslate_tiles: [70, 70, 74],
  polished_blackstone: [50, 48, 52],
  iron_block: [210, 210, 212],
  iron_bars: [160, 162, 165],
  mushroom_stem: [202, 194, 184],
  blue_wool: [44, 60, 130],
  gray_wool: [100, 102, 106],
  rail: [150, 140, 118],
  smooth_stone_slab: [156, 156, 156],
};

function colorFor(name) {
  const n = name.replace('minecraft:', '').replace(/_slab$|_stairs$|_wall$|_trapdoor$|_fence$/, '');
  if (BASE[name] || BASE[n]) return BASE[name] || BASE[n];
  if (n.includes('leaves')) return [72, 118, 50];
  if (n.includes('water')) return BASE.water;
  if (n.includes('sand')) return [218, 206, 160];
  if (n.includes('quartz') || n.includes('calcite')) return [235, 229, 222];
  if (n.includes('white') || n.includes('diorite')) return [208, 212, 210];
  if (n.includes('gray') || n.includes('andesite') || n.includes('stone') || n.includes('deepslate')) return [128, 130, 132];
  if (n.includes('terracotta')) return [160, 100, 70];
  if (n.includes('planks') || n.includes('wood') || n.includes('log')) return [150, 112, 72];
  if (n.includes('brick')) return [150, 97, 83];
  if (n.includes('concrete')) return [150, 150, 150];
  if (n.includes('dirt') || n.includes('mud')) return [130, 94, 64];
  if (n.includes('grass') || n.includes('fern') || n.includes('moss')) return [104, 142, 66];
  if (n.includes('wool')) return [140, 140, 145];
  return [142, 136, 122];
}

// ------------------------------------------------------------------ world load
export async function loadWorld(base) {
  const [terrain, surface, palette, meta] = await Promise.all([
    fetch(base + 'world/terrain.bin').then((r) => r.arrayBuffer()),
    fetch(base + 'world/surface.bin').then((r) => r.arrayBuffer()),
    fetch(base + 'world/palette.json').then((r) => r.json()),
    fetch(base + 'world/meta.json').then((r) => r.json()),
  ]);
  return {
    heights: new Int16Array(terrain),
    surf: new Uint16Array(surface),
    palette,
    meta,
  };
}

// Terrain is rendered from the extracted height map: one top face per column plus
// stacked side faces where neighbours are lower. Colours come straight from the
// top block of each column, so the city keeps its real layout.
export function buildTerrain(world, opts = {}) {
  const { uMin = -330, uMax = 330, sMin = -270, sMax = 520, step = 2 } = opts;
  const { heights, surf, palette } = world;
  // The Musi surface in the extracted world sits at y = -56.
  const WATER_TOP = -55.9;

  const nx = Math.ceil((uMax - uMin) / step);
  const nz = Math.ceil((sMax - sMin) / step);
  const h = new Float32Array(nx * nz);
  const col = new Float32Array(nx * nz * 3);
  const water = new Uint8Array(nx * nz);

  // local cell -> world column lookup
  const cellWorld = (i, j) => {
    const u = uMin + (i + 0.5) * step;
    const s = sMin + (j + 0.5) * step;
    const x = Math.round(OX + u * DZ + s * DX);
    const z = Math.round(OZ - u * DX + s * DZ);
    return { x, z, u, s };
  };

  // The original Minecraft bridge is replaced by the playable one, so its
  // over-water deck is cut out of the height map instead of doubled up.
  const inOldBridge = (u, s) => s > 58 && s < 238 && Math.abs(u) < 21;

  for (let j = 0; j < nz; j++) {
    for (let i = 0; i < nx; i++) {
      const { x, z, u, s } = cellWorld(i, j);
      const k = j * nx + i;
      if (inOldBridge(u, s)) {
        h[k] = -62;
        water[k] = 1;
        col[k * 3] = 0.2; col[k * 3 + 1] = 0.4; col[k * 3 + 2] = 0.55;
        continue;
      }
      if (x < 0 || z < 0 || x >= W || z >= H) {
        h[k] = -50;
        col[k * 3] = 0.5; col[k * 3 + 1] = 0.52; col[k * 3 + 2] = 0.5;
        continue;
      }
      const ci = z * W + x;
      const name = (palette[surf[ci]] || 'minecraft:stone').replace('minecraft:', '');
      const c = colorFor('minecraft:' + name);
      const isWater = name === 'water' || name === 'flowing_water';
      h[k] = isWater ? -80 : heights[ci];
      water[k] = isWater ? 1 : 0;
      const shade = 1 + (((x * 7 + z * 13) % 11) - 5) * 0.006;
      col[k * 3] = (c[0] / 255) * shade;
      col[k * 3 + 1] = (c[1] / 255) * shade;
      col[k * 3 + 2] = (c[2] / 255) * shade;
    }
  }

  const pos = [];
  const cols = [];
  const idx = [];
  let vi = 0;

  const pushQuad = (ax, ay, az, bx, by, bz, cx, cy, cz, dx, dy, dz, r, g, b) => {
    pos.push(ax, ay, az, bx, by, bz, cx, cy, cz, dx, dy, dz);
    for (let n = 0; n < 4; n++) cols.push(r, g, b);
    idx.push(vi, vi + 1, vi + 2, vi, vi + 2, vi + 3);
    vi += 4;
  };

  for (let j = 0; j < nz; j++) {
    const z0 = sMin + j * step;
    const z1 = z0 + step;
    for (let i = 0; i < nx; i++) {
      const k = j * nx + i;
      const x0 = uMin + i * step;
      const x1 = x0 + step;
      const y = h[k];
      if (water[k]) continue;
      const r = col[k * 3];
      const g = col[k * 3 + 1];
      const b = col[k * 3 + 2];
      // top
      pushQuad(x0, y, z0, x1, y, z0, x1, y, z1, x0, y, z1, r, g, b);

      // sides (only towards lower neighbours)
      const shade = 0.73;
      const sideColor = (k2) => [r * shade, g * shade, b * shade];
      const [sr, sg, sb] = sideColor();
      const hn = (ii, jj) => (ii < 0 || jj < 0 || ii >= nx || jj >= nz ? -60 : (water[jj * nx + ii] ? WATER_TOP - 2.5 : h[jj * nx + ii]));
      if (hn(i - 1, j) < y - 0.01) {
        const ny = hn(i - 1, j);
        pushQuad(x0, ny, z1, x0, ny, z0, x0, y, z0, x0, y, z1, sr, sg, sb);
      }
      if (hn(i + 1, j) < y - 0.01) {
        const ny = hn(i + 1, j);
        pushQuad(x1, ny, z0, x1, ny, z1, x1, y, z1, x1, y, z0, sr, sg, sb);
      }
      if (hn(i, j - 1) < y - 0.01) {
        const ny = hn(i, j - 1);
        pushQuad(x0, ny, z0, x1, ny, z0, x1, y, z0, x0, y, z0, sr * 0.94, sg * 0.94, sb * 0.94);
      }
      if (hn(i, j + 1) < y - 0.01) {
        const ny = hn(i, j + 1);
        pushQuad(x1, ny, z1, x0, ny, z1, x0, y, z1, x1, y, z1, sr * 0.94, sg * 0.94, sb * 0.94);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  geo.setIndex(idx);
  geo.computeBoundingSphere();

  const mesh = new THREE.Mesh(
    geo,
    new THREE.MeshBasicMaterial({ vertexColors: true, fog: true })
  );
  mesh.name = 'terrain';

  const group = new THREE.Group();
  group.add(mesh);

  // Musi river surface: a flat sheet just above the water columns, below every bank.
  const waterGeo = new THREE.PlaneGeometry((uMax - uMin) * 0.96, (sMax - sMin) * 0.96, 1, 1);
  const waterMesh = new THREE.Mesh(
    waterGeo,
    new THREE.MeshPhongMaterial({
      color: 0x2c6c96,
      shininess: 28,
      specular: 0x22485f,
    })
  );
  waterMesh.rotation.x = -Math.PI / 2;
  waterMesh.position.set((uMin + uMax) / 2, WATER_TOP, (sMin + sMax) / 2);
  waterMesh.name = 'water';
  group.add(waterMesh);

  return group;
}
