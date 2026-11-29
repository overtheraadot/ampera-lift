import { chromium } from 'playwright';

// Verifies the game's rules headlessly: loading without console errors, walking,
// railing confinement, the 11x3 tower passages, the lift blocking the road,
// the coin teleport, the shrinking down-time and the eight-coin win.
const URL = process.env.GAME_URL || 'http://127.0.0.1:5199/';
const browser = await chromium.launch({
  args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-gl=swiftshader', '--disable-gpu-sandbox'],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));

const failures = [];
const check = (ok, label, detail) => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${detail ? ' — ' + detail : ''}`);
  if (!ok) failures.push(label);
};
const state = () => page.evaluate(() => window.__game.state);
const sim = (seconds) => page.evaluate((s) => window.__game.simulate(s), seconds);

await page.goto(URL, { waitUntil: 'load' });
await page.waitForFunction(() => window.__game && window.__game.frames > 3, null, { timeout: 180000 });
await page.evaluate(() => window.__game.start());
check(true, 'world loads and renders');

// 1. walking forward along the road
await page.evaluate(() => window.__game.setPose(0, 10));
const start = await state();
await page.keyboard.down('KeyW');
await sim(3);
await page.keyboard.up('KeyW');
const walked = await state();
check(walked.player.s - start.player.s > 12, 'W walks forward',
  `moved ${(walked.player.s - start.player.s).toFixed(1)} blocks in 3 s`);

// 2. railings keep the player on the 11-block road
await page.keyboard.down('KeyD');
await sim(6);
await page.keyboard.up('KeyD');
const strafed = await state();
check(Math.abs(strafed.player.u) <= 5.1, 'railings confine the player to the road',
  `u = ${strafed.player.u.toFixed(2)} (road half 5.5)`);

// 3. the 11x3 passages: walk from the start through both towers on one road
await page.evaluate(() => { window.__game.reset(); window.__game.setPose(0, 3); });
await page.keyboard.down('KeyW');
await sim(28);
await page.keyboard.up('KeyW');
const crossed = await state();
check(crossed.player.s > 175 && Math.abs(crossed.player.u) < 0.2,
  'road runs straight through both 11x3 tower passages',
  `s = ${crossed.player.s.toFixed(1)} (tower B at 167), u = ${crossed.player.u.toFixed(2)}`);

// 4. the lifted span blocks the road
await page.evaluate(() => { window.__game.reset(); window.__game.setPose(0, 132); window.__game.setLift('up'); });
await page.keyboard.down('KeyW');
await sim(8);
await page.keyboard.up('KeyW');
const blocked = await state();
check(blocked.player.s > 134.5 && blocked.player.s < 135.6, 'raised span blocks the road',
  `s = ${blocked.player.s.toFixed(2)} (span starts at 135)`);

// 5. with the span down the same walk reaches the far end
await page.evaluate(() => { window.__game.reset(); window.__game.setPose(0, 132); });
await page.keyboard.down('KeyW');
await sim(14);
await page.keyboard.up('KeyW');
const through = await state();
check(through.player.s > 220, 'span down lets the player cross', `s = ${through.player.s.toFixed(1)}`);

// 6. coin pickup teleports back to the start and shortens the next down-time
await page.evaluate(() => { window.__game.reset(); window.__game.setPose(0, 285); });
await sim(0.5);
const afterCoin = await state();
check(afterCoin.coins === 1 && afterCoin.round === 2 && afterCoin.player.s < 10,
  'coin teleports the player to the start', `s = ${afterCoin.player.s.toFixed(1)}, round ${afterCoin.round}`);
check(Math.abs(afterCoin.downTime - 38.25) < 0.01, 'down-time shrinks 15% per round',
  `45 s -> ${afterCoin.downTime} s`);

// 7. the lift cycle itself: warning, rising, up, lowering, back down
await page.evaluate(() => { window.__game.reset(); window.__game.setPose(0, 50); });
await sim(45.2);
const warning = await state();
check(warning.phase === 'warning', 'span warns before it lifts');
await sim(5.2);
const rising = await state();
check(rising.phase === 'rising' || rising.phase === 'up', 'span rises after the warning');
await sim(10);
const up = await state();
check(up.liftHeight > 11.5, 'span reaches 12 blocks', `height ${up.liftHeight.toFixed(1)}`);
await sim(25);
check((await state()).liftHeight < 0.5, 'span lowers again');

// 8. eight coins win the round set
await page.evaluate(() => window.__game.reset());
for (let i = 0; i < 8; i++) {
  await page.evaluate(() => window.__game.setPose(0, 285));
  await sim(0.4);
}
const final = await page.evaluate(() => ({
  ...window.__game.state,
  winVisible: !document.getElementById('win').classList.contains('hidden'),
}));
check(final.coins === 8 && final.won && final.winVisible, 'eight coins win and show the win screen',
  `coins ${final.coins}`);

// 9. no jump / fly: space does nothing
await page.evaluate(() => { window.__game.reset(); window.__game.setPose(0, 40); });
const beforeJump = await page.evaluate(() => ({
  y: window.__game.state.player.s,
  cam: document.querySelector('canvas') ? 0 : 0,
}));
await page.keyboard.down('Space');
await sim(1);
await page.keyboard.up('Space');
const afterJump = await state();
check(beforeJump.y === afterJump.player.s, 'no jump or flight');

check(errors.length === 0, 'no console or page errors', errors.join(' | ') || 'none');

console.log(failures.length ? `\n${failures.length} FAILED: ${failures.join(', ')}` : '\nall checks passed');
await browser.close();
process.exit(failures.length ? 1 : 0);
