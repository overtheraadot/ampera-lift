import { chromium } from 'playwright';
import fs from 'node:fs';

const URL = process.env.GAME_URL || 'http://127.0.0.1:5199/';
fs.mkdirSync('screenshots', { recursive: true });

const browser = await chromium.launch({
  args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-gl=swiftshader', '--disable-gpu-sandbox'],
});
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push(e.message));

await page.goto(URL, { waitUntil: 'load' });
await page.waitForFunction(() => window.__game && window.__game.frames > 3, null, { timeout: 180000 });
await page.evaluate(() => window.__game.start());

const shots = [
  // 1. hero: both white towers, cables, road and the city on both banks
  { name: '01-hero-bridge', cam: [-44, -11, 52, 4, -27, 180], before: () => window.__game.setLift('down') },
  // 2. first-person on the road, looking through the 11-wide / 3-high tower passage
  { name: '02-tower-passage', cam: [0, -30.2, 116, 0, -30.4, 152] },
  // 3. the centre span lifted 12 blocks, seen from the river
  { name: '03-lift-raised', cam: [46, -14, 133, 0, -25, 152], before: () => window.__game.setLift('up') },
  // 4. the pink make.fun coin waiting at the far end, houses beside the road
  { name: '04-coin-finish', cam: [3.4, -29.6, 275, 0, -30.1, 287], before: () => window.__game.setLift('down') },
  // 5. aerial of the bridge threading the city and the Musi
  { name: '05-city-river', cam: [-96, 30, 74, 12, -46, 235], before: () => window.__game.setLift('down') },
];

for (const shot of shots) {
  if (shot.before) await page.evaluate(shot.before);
  await page.evaluate((c) => window.__game.freeCamLocal(...c), shot.cam);
  const start = await page.evaluate(() => window.__game.frames);
  await page.waitForFunction((s) => window.__game.frames > s + 2, start, { timeout: 60000 });
  await page.waitForTimeout(150);
  await page.screenshot({ path: `screenshots/${shot.name}.png` });
  console.log('shot', shot.name);
}

console.log('errors:', errors.length ? errors : 'none');
await browser.close();
