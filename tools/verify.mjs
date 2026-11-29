import { chromium } from 'playwright';

const URL = process.env.GAME_URL || 'http://127.0.0.1:5199/';
const browser = await chromium.launch({
  args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-gl=swiftshader', '--disable-gpu-sandbox'],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));

const t0 = Date.now();
await page.goto(URL, { waitUntil: 'load' });
await page.waitForFunction(() => window.__game && window.__game.frames > 3, null, { timeout: 180000 });
console.log('loaded in', Date.now() - t0, 'ms');

const f0 = await page.evaluate(() => window.__game.frames);
await page.waitForTimeout(2000);
const f1 = await page.evaluate(() => window.__game.frames);
console.log('fps ~', ((f1 - f0) / 2).toFixed(1));

await page.evaluate(() => window.__game.start());
const s0 = await page.evaluate(() => window.__game.state);
console.log('start state', JSON.stringify(s0));

// walk forward
await page.keyboard.down('KeyW');
await page.waitForTimeout(2500);
await page.keyboard.up('KeyW');
const s1 = await page.evaluate(() => window.__game.state);
console.log('after W', JSON.stringify(s1.player), 'moved s by', (s1.player.s - s0.player.s).toFixed(2));

// railing: strafe hard right, u must stay inside the road
await page.keyboard.down('KeyD');
await page.waitForTimeout(2500);
await page.keyboard.up('KeyD');
const s2 = await page.evaluate(() => window.__game.state);
console.log('after D, u =', s2.player.u.toFixed(2), '(road half = 5.5)');

// lift up: walking into the span must be blocked
await page.evaluate(() => { window.__game.setPose(0, 120); window.__game.setLift('up'); });
await page.keyboard.down('KeyW');
await page.waitForTimeout(6000);
await page.keyboard.up('KeyW');
const s3 = await page.evaluate(() => window.__game.state);
console.log('blocked at gap: s =', s3.player.s.toFixed(2), 'liftHeight =', s3.liftHeight);

// lift down: the same walk must get through
await page.evaluate(() => window.__game.setLift('down'));
await page.keyboard.down('KeyW');
await page.waitForTimeout(9000);
await page.keyboard.up('KeyW');
const s4 = await page.evaluate(() => window.__game.state);
console.log('through gap: s =', s4.player.s.toFixed(2));

// coin pickup + teleport back to start with a shorter down time
await page.evaluate(() => window.__game.setPose(0, 286));
await page.waitForTimeout(600);
const s5 = await page.evaluate(() => window.__game.state);
console.log('after coin', JSON.stringify({ round: s5.round, coins: s5.coins, s: s5.player.s, phase: s5.phase, downTime: s5.downTime }));

// collect the rest to reach the win screen
for (let i = 0; i < 7; i++) {
  await page.evaluate(() => window.__game.setPose(0, 286));
  await page.waitForTimeout(450);
}
const s6 = await page.evaluate(() => ({ ...window.__game.state, winVisible: !document.getElementById('win').classList.contains('hidden') }));
console.log('final', JSON.stringify({ coins: s6.coins, won: s6.won, winVisible: s6.winVisible, downTime: s6.downTime }));

console.log('errors:', errors.length ? errors : 'none');
await browser.close();
process.exit(errors.length ? 1 : 0);
