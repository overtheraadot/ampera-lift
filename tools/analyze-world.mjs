import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import nbt from 'prismarine-nbt';

const ROOT = new URL('../.world-src/map/Palembang', import.meta.url).pathname;
const REGION_DIR = path.join(ROOT, 'region');

function readHeightmap(longs, bits = 9) {
  // Heightmaps use the padded layout: floor(64/bits) values per long.
  const vals = new Int16Array(256);
  const per = Math.floor(64 / bits);
  const mask = (1n << BigInt(bits)) - 1n;
  for (let i = 0; i < 256; i++) {
    const l = BigInt.asUintN(64, BigInt(longs[Math.floor(i / per)] ?? 0));
    const offset = BigInt((i % per) * bits);
    vals[i] = Number((l >> offset) & mask) - 64;
  }
  return vals;
}

function getBlock(sections, x, y, z) {
  const si = Math.floor(y / 16);
  const sec = sections.find((s) => s.Y === si);
  if (!sec || !sec.block_states) return 'minecraft:air';
  const pal = sec.block_states.palette;
  if (pal.length === 1) return pal[0].Name;
  const bits = Math.max(4, Math.ceil(Math.log2(pal.length)));
  const per = Math.floor(64 / bits);
  const idx = (((y % 16) + 16) % 16) * 256 + z * 16 + x;
  const li = Math.floor(idx / per);
  const data = sec.block_states.data;
  if (!data || li >= data.length) return 'minecraft:air';
  const l = BigInt.asUintN(64, BigInt(data[li]));
  const sub = Number((l >> BigInt((idx % per) * bits)) & ((1n << BigInt(bits)) - 1n));
  return pal[sub]?.Name ?? 'minecraft:air';
}

async function readRegionAsync(file) {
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
    let parsed;
    try { parsed = (await nbt.parse(raw)).parsed; } catch { continue; }
    chunks.push({ x: i % 32, z: Math.floor(i / 32), nbt: nbt.simplify(parsed) });
  }
  fs.closeSync(fd);
  return chunks;
}

const files = fs.readdirSync(REGION_DIR).filter((f) => f.endsWith('.mca')).sort();
const H = new Int16Array(3000 * 3000).fill(-9999);
const SURF = new Int16Array(3000 * 3000).fill(-1);
const palette = [];
const paletteMap = new Map();
const counts = new Map();
let minY = 9999, maxY = -9999, waterCols = 0, landCols = 0;

for (const f of files) {
  const m = f.match(/r\.(-?\d+)\.(-?\d+)\.mca/);
  const rx = +m[1], rz = +m[2];
  const chunks = await readRegionAsync(path.join(REGION_DIR, f));
  for (const ch of chunks) {
    const v = ch.nbt;
    const baseX = (rx * 32 + ch.x) * 16;
    const baseZ = (rz * 32 + ch.z) * 16;
    const hmRaw = v.Heightmaps?.WORLD_SURFACE;
    if (!hmRaw) continue;
    const hm = readHeightmap(hmRaw);
    for (let z = 0; z < 16; z++) {
      for (let x = 0; x < 16; x++) {
        const wx = baseX + x, wz = baseZ + z;
        if (wx < 0 || wz < 0 || wx >= 3000 || wz >= 3000) continue;
        const y = hm[z * 16 + x];
        const yy = Math.max(-64, Math.min(319, y));
        const name = getBlock(v.sections, x, yy, z);
        const k = wz * 3000 + wx;
        H[k] = yy;
        let pi = paletteMap.get(name);
        if (pi === undefined) { pi = palette.length; palette.push(name); paletteMap.set(name, pi); }
        SURF[k] = pi;
        counts.set(name, (counts.get(name) ?? 0) + 1);
        if (name === 'minecraft:water') waterCols++; else landCols++;
        if (yy < minY) minY = yy;
        if (yy > maxY) maxY = yy;
      }
    }
  }
  console.log('done', f);
}

console.log('Y range', minY, maxY, 'water', waterCols, 'land', landCols);
console.log('top blocks:');
[...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 40).forEach(([k, n]) => console.log(n, k));

const at = (x, z) => palette[SURF[z * 3000 + x]];
for (let z = 1200; z <= 1800; z += 15) {
  let row = '';
  for (let x = 1100; x <= 1900; x += 15) {
    const s = at(x, z);
    row += s === 'minecraft:water' ? '~' : (H[z * 3000 + x] > -40 ? '#' : '.');
  }
  console.log(String(z).padStart(5), row);
}
console.log('--- around spawn 8px ---');
for (let z = 1400; z <= 1620; z += 10) {
  let row = '';
  for (let x = 1350; x <= 1650; x += 10) {
    const s = at(x, z);
    row += s === 'minecraft:water' ? '~' : '.';
  }
  console.log(String(z).padStart(5), row);
}
fs.writeFileSync('world-stats.json', JSON.stringify({ minY, maxY, waterCols, palette, counts: [...counts.entries()] }, null, 2));
