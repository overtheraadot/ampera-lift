import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import nbt from 'prismarine-nbt';
import { PNG } from 'pngjs';

const ROOT = new URL('../.world-src/map/Palembang', import.meta.url).pathname;
const REGION_DIR = path.join(ROOT, 'region');
const OUT = new URL('../public/world', import.meta.url).pathname;
fs.mkdirSync(OUT, { recursive: true });

const AIR = new Set(['minecraft:air', 'minecraft:cave_air', 'minecraft:void_air']);
const WATER = new Set(['minecraft:water', 'minecraft:flowing_water']);

// Representative colours for top blocks (Minecraft-ish palette).
const COLORS = {
  'minecraft:water': [58, 106, 148],
  'minecraft:grass_block': [104, 142, 66],
  'minecraft:short_grass': [110, 148, 72],
  'minecraft:tall_grass': [110, 148, 72],
  'minecraft:fern': [96, 132, 62],
  'minecraft:jungle_leaves': [58, 112, 44],
  'minecraft:oak_leaves': [80, 128, 48],
  'minecraft:birch_leaves': [110, 144, 66],
  'minecraft:dirt': [134, 96, 67],
  'minecraft:coarse_dirt': [128, 92, 62],
  'minecraft:stone': [125, 125, 125],
  'minecraft:smooth_stone': [156, 156, 156],
  'minecraft:cobblestone': [120, 120, 120],
  'minecraft:gravel': [136, 126, 120],
  'minecraft:sand': [220, 208, 160],
  'minecraft:smooth_sandstone': [224, 212, 168],
  'minecraft:sandstone': [216, 204, 158],
  'minecraft:cut_sandstone': [218, 206, 160],
  'minecraft:bedrock': [60, 60, 60],
  'minecraft:stone_bricks': [122, 122, 122],
  'minecraft:white_concrete': [207, 213, 214],
  'minecraft:white_terracotta': [209, 178, 161],
  'minecraft:white_wool': [233, 236, 236],
  'minecraft:quartz_block': [235, 229, 222],
  'minecraft:smooth_quartz': [235, 229, 222],
  'minecraft:quartz_slab': [235, 229, 222],
  'minecraft:quartz_pillar': [235, 229, 222],
  'minecraft:glass': [190, 220, 230],
  'minecraft:tinted_glass': [70, 85, 95],
  'minecraft:gray_concrete': [54, 57, 61],
  'minecraft:gray_concrete_powder': [76, 80, 83],
  'minecraft:light_gray_concrete': [127, 127, 123],
  'minecraft:black_concrete': [8, 10, 15],
  'minecraft:yellow_terracotta': [186, 133, 35],
  'minecraft:orange_terracotta': [161, 83, 37],
  'minecraft:red_terracotta': [143, 61, 46],
  'minecraft:brown_terracotta': [77, 51, 35],
  'minecraft:terracotta': [152, 94, 67],
  'minecraft:brick': [150, 97, 83],
  'minecraft:brick_slab': [150, 97, 83],
  'minecraft:polished_granite_slab': [154, 106, 89],
  'minecraft:polished_granite': [154, 106, 89],
  'minecraft:polished_andesite': [132, 134, 133],
  'minecraft:polished_andesite_slab': [132, 134, 133],
  'minecraft:cobbled_deepslate_slab': [77, 77, 80],
  'minecraft:deepslate': [77, 77, 80],
  'minecraft:mushroom_stem': [202, 194, 184],
  'minecraft:iron_block': [220, 220, 220],
  'minecraft:mossy_stone_bricks': [110, 118, 100],
  'minecraft:cyan_terracotta': [87, 91, 91],
  'minecraft:light_blue_concrete': [49, 135, 190],
  'minecraft:blue_concrete': [44, 46, 143],
  'minecraft:green_concrete': [73, 91, 36],
  'minecraft:lime_concrete': [94, 169, 24],
  'minecraft:red_concrete': [142, 32, 32],
  'minecraft:pink_concrete': [214, 101, 143],
};
function colorFor(name) {
  if (COLORS[name]) return COLORS[name];
  const n = name.replace('minecraft:', '');
  if (n.includes('leaves')) return [72, 118, 50];
  if (n.includes('water')) return [58, 106, 148];
  if (n.includes('sand')) return [218, 206, 160];
  if (n.includes('quartz')) return [235, 229, 222];
  if (n.includes('white')) return [205, 210, 210];
  if (n.includes('gray') || n.includes('andesite') || n.includes('stone')) return [130, 130, 130];
  if (n.includes('terracotta')) return [160, 100, 70];
  if (n.includes('planks') || n.includes('wood')) return [150, 112, 72];
  if (n.includes('brick')) return [150, 97, 83];
  if (n.includes('concrete')) return [150, 150, 150];
  if (n.includes('dirt') || n.includes('mud')) return [130, 94, 64];
  if (n.includes('grass') || n.includes('fern')) return [104, 142, 66];
  return [140, 136, 120];
}

function readHeightmapPadded(longs, bits = 9) {
  const vals = new Int16Array(256);
  const per = Math.floor(64 / bits);
  const mask = (1n << BigInt(bits)) - 1n;
  for (let i = 0; i < 256; i++) {
    const l = BigInt.asUintN(64, BigInt(longs[Math.floor(i / per)] ?? 0));
    vals[i] = Number((l >> BigInt((i % per) * bits)) & mask) - 64;
  }
  return vals;
}

function decodeSection(sec) {
  const pal = sec.block_states.palette;
  const n = pal.length;
  if (n === 1) {
    const name = pal[0].Name;
    return { names: [name], data: null, fill: AIR.has(name) ? 0 : 1, name };
  }
  const bits = Math.max(4, Math.ceil(Math.log2(n)));
  const per = Math.floor(64 / bits);
  const data = sec.block_states.data;
  const out = new Uint16Array(4096);
  const mask = (1n << BigInt(bits)) - 1n;
  for (let i = 0; i < 4096; i++) {
    const li = Math.floor(i / per);
    if (li >= data.length) break;
    const l = BigInt.asUintN(64, BigInt(data[li]));
    out[i] = Number((l >> BigInt((i % per) * bits)) & mask);
  }
  return { names: pal.map((p) => p.Name), data: out, fill: -1 };
}

async function readChunks(file) {
  const fd = fs.openSync(file, 'r');
  const head = Buffer.alloc(4096);
  fs.readSync(fd, head, 0, 4096, 0);
  const chunks = [];
  for (let i = 0; i < 1024; i++) {
    const entry = head.readUInt32BE(i * 4);
    if (!entry) continue;
    const off = (entry >>> 8) * 4096;
    const hdr = Buffer.alloc(5);
    fs.readSync(fd, hdr, 0, 5, off);
    const len = hdr.readUInt32BE(0);
    if (len <= 1) continue;
    const data = Buffer.alloc(len - 1);
    fs.readSync(fd, data, 0, len - 1, off + 5);
    let raw;
    try { raw = hdr[4] === 2 ? zlib.inflateSync(data) : zlib.gunzipSync(data); } catch { continue; }
    let v;
    try { v = nbt.simplify((await nbt.parse(raw)).parsed); } catch { continue; }
    chunks.push({ x: i % 32, z: Math.floor(i / 32), v });
  }
  fs.closeSync(fd);
  return chunks;
}

const W = 3000, H = 3000;
const heights = new Int16Array(W * H).fill(-64);
const surf = new Uint16Array(W * H);
const palette = [];
const paletteIndex = new Map();
const counts = new Map();
let waterY = -9999;
const bridgeCells = [];

const files = fs.readdirSync(REGION_DIR).filter((f) => f.endsWith('.mca')).sort();
for (const f of files) {
  const m = f.match(/r\.(-?\d+)\.(-?\d+)\.mca/);
  const rx = +m[1], rz = +m[2];
  const chunks = await readChunks(path.join(REGION_DIR, f));
  for (const ch of chunks) {
    const v = ch.v;
    const baseX = (rx * 32 + ch.x) * 16;
    const baseZ = (rz * 32 + ch.z) * 16;
    const found = new Uint8Array(256);
    const secs = (v.sections || []).filter((s) => s.block_states?.palette).sort((a, b) => b.Y - a.Y);
    for (const sec of secs) {
      if (found.every((x) => x)) break;
      const dec = decodeSection(sec);
      if (dec.fill === 0) continue;
      const pal = dec.names;
      const solidPal = pal.map((nm) => !AIR.has(nm));
      if (dec.data === null) {
        if (dec.fill !== 1) continue;
        for (let z = 0; z < 16; z++) for (let x = 0; x < 16; x++) {
          const ci = z * 16 + x;
          if (found[ci]) continue;
          const y = sec.Y * 16 + 15;
          found[ci] = 1;
          const wx = baseX + x, wz = baseZ + z;
          if (wx < 0 || wz < 0 || wx >= W || wz >= H) continue;
          const k = wz * W + wx;
          heights[k] = y; surf[k] = putPal(pal[0]);
          bump(pal[0]);
          if (WATER.has(pal[0])) waterY = Math.max(waterY, y);
        }
        continue;
      }
      for (let y = 15; y >= 0; y--) {
        for (let z = 0; z < 16; z++) for (let x = 0; x < 16; x++) {
          const ci = z * 16 + x;
          if (found[ci]) continue;
          const val = dec.data[y * 256 + ci];
          if (!solidPal[val]) continue;
          found[ci] = 1;
          const wx = baseX + x, wz = baseZ + z;
          if (wx < 0 || wz < 0 || wx >= W || wz >= H) continue;
          const name = pal[val];
          const wy = sec.Y * 16 + y;
          const k = wz * W + wx;
          heights[k] = wy; surf[k] = putPal(name);
          bump(name);
          if (WATER.has(name)) waterY = Math.max(waterY, wy);
          if (wy >= -34 && wy <= -30 && (name.includes('quartz') || name.includes('white_concrete'))) {
            if (wx > 1300 && wx < 2200 && wz > 1350 && wz < 1650) bridgeCells.push([wx, wy, wz, name]);
          }
        }
      }
    }
  }
  console.log('region', f, 'done');
}

function putPal(name) {
  let i = paletteIndex.get(name);
  if (i === undefined) { i = palette.length; palette.push(name); paletteIndex.set(name, i); }
  return i;
}
function bump(name) { counts.set(name, (counts.get(name) ?? 0) + 1); }

console.log('waterY', waterY);
console.log('top blocks', [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 30));
console.log('palette size', palette.length);
if (bridgeCells.length) {
  let minX = 1e9, maxX = -1e9, minZ = 1e9, maxZ = -1e9;
  const byY = new Map();
  for (const [x, y, z] of bridgeCells) {
    minX = Math.min(minX, x); maxX = Math.max(maxX, x);
    minZ = Math.min(minZ, z); maxZ = Math.max(maxZ, z);
    byY.set(y, (byY.get(y) ?? 0) + 1);
  }
  console.log('BRIDGE bbox', minX, maxX, minZ, maxZ, 'byY', byY);
}
// Sample rows across the bridge
for (let z = 1490; z <= 1525; z += 5) {
  const row = [];
  for (let x = 1400; x <= 2100; x += 25) {
    const k = z * W + x;
    row.push(`${heights[k]}:${palette[surf[k]].replace('minecraft:', '')}`);
  }
  console.log('z', z, row.join(' | '));
}

// write raw terrain data (palette + height + surface id)
fs.writeFileSync(path.join(OUT, 'palette.json'), JSON.stringify(palette));
fs.writeFileSync(path.join(OUT, 'terrain.bin'), Buffer.from(new Int16Array(heights).buffer));
fs.writeFileSync(path.join(OUT, 'surface.bin'), Buffer.from(surf.buffer));
fs.writeFileSync(path.join(OUT, 'meta.json'), JSON.stringify({ width: W, height: H, waterY, paletteSize: palette.length }));

// Top-down aerial preview.
const png = new PNG({ width: W, height: H });
for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) {
  const k = z * W + x;
  const name = palette[surf[k]];
  const [r, g, b] = colorFor(name);
  const shade = 1 + (heights[k] + 50) * 0.0012;
  const i = k * 4;
  png.data[i] = Math.min(255, r * shade);
  png.data[i + 1] = Math.min(255, g * shade);
  png.data[i + 2] = Math.min(255, b * shade);
  png.data[i + 3] = 255;
}
fs.writeFileSync('../map-preview.png', PNG.sync.write(png));
console.log('wrote preview');
