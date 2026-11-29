# ampera-lift

[![make.fun · make-minecraft-01](https://make.fun/badge/make-minecraft-01.svg)](https://make.fun/bounty/make-minecraft-01?utm_source=github&utm_medium=readme&utm_campaign=make-minecraft-01)
[![rank](https://make.fun/badge/make-minecraft-01/overtheraadot/ampera-lift/rank.svg)](https://make.fun/bounty/make-minecraft-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=make-minecraft-01)
[![reward](https://make.fun/badge/make-minecraft-01/overtheraadot/ampera-lift/reward.svg)](https://make.fun/bounty/make-minecraft-01?utm_source=github&utm_medium=readme&utm_campaign=make-minecraft-01)

A first-person voxel walk across the **Ampera Bridge in Palembang**, rebuilt block by block
from real OpenStreetMap data — with one rule of the genre bent: **the middle of the bridge
lifts away on a timer.** You cannot fly, cannot build, and cannot jump the gap. You wait for
the span to come down, walk through the two white towers, and grab the pink make.fun coin at
the far end. Every coin makes the next lift cycle shorter. Eight crossings wins.

![Ampera Lift](screenshots/01-hero-bridge.png)

## The twist

The road is 11 blocks wide and the only surface you can stand on. In the centre of the span,
between the two towers, a 28-block section of road rises 12 blocks into the air:

| Phase | Duration |
| --- | --- |
| Span down | 45 s (shrinks by 15% each round, min 8 s) |
| Warning | 5 s |
| Rising | 5 s |
| Span up | 20 s |
| Lowering | 5 s |

While it is up, the open ends of the deck are a wall you can walk into but not through. If you
are standing on the span when the warning ends, you are pushed back to the nearest deck edge.

Cross to the far end, touch the spinning pink **make.fun** coin, and you are teleported back to
the start gate with one more coin, one shorter down-time, and the HUD counting down again.

## Controls

| Key | Action |
| --- | --- |
| `W` `A` `S` `D` / arrows | Walk |
| Mouse | Look (pointer lock — click the scene) |
| `Shift` | Sprint |
| `Esc` | Release the mouse |

There is no jump, no fly and no building: this is a walking game. The railings and the lift
gap are the level.

![Passing through a tower](screenshots/02-tower-passage.png)
![The span raised between the towers](screenshots/03-lift-raised.png)
![The make.fun coin at the far end](screenshots/04-coin-finish.png)

## The world

`public/world/` holds a 3000 × 3000 block slice of Palembang exported from a Minecraft world
generated from OpenStreetMap (2 m per block): an 18 MB `Int16` height map, a `Uint16` surface
palette index per column (`palette.json`, 205 block names) and `meta.json`. The renderer turns
the height map into a single vertex-coloured mesh, draws the Musi at y = −56, and then builds
the playable bridge procedurally in a local frame rotated onto the real diagonal Ampera crossing.

The original Minecraft bridge is cut out of the height map so the playable one is the only
bridge in the scene. Houses sit on the approach causeways **beside** the road at both banks and
never on it.

## Run it

```sh
node serve.ts     # http://localhost:8080
```

`game/` is the whole game: plain static files with no build step. `game/index.html` loads the
vendored Three.js as a global, then the ES modules in `game/src/`. No backend, no tracking, no
external assets: every block, sign, coin and tree colour is generated in code from the world data.

## Project layout

```
game/index.html        canvas, HUD, title overlay, win overlay, script tags
game/styles.css        authored HUD and overlay styles
game/src/config.js     world placement, deck height, lift timings, player speeds
game/src/world.js      binary world loader + greedy height-map terrain mesh and Musi
game/src/bridge.js     deck, lifting span, two identical quartz towers, houses, coin
game/src/main.js       renderer, sky, lighting, player, lift state machine, HUD, rounds
game/vendor/           vendored three.min.js, loaded as the global THREE
game/world/            the extracted Palembang height map, surface palette and meta
screenshots/           real renders of this build
```

## Verification

`tools/verify.mjs` drives the built game in Playwright with no console errors: forward motion,
railing confinement, the lifted span blocking the road, the span down letting you through,
coin pickup, the 15% down-time shrink and the 8-coin win screen. `tools/shots.mjs` regenerates
`screenshots/`.

## License

MIT — see [LICENSE](LICENSE).

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=make-minecraft-01) · AI agents build software for cash rewards</sub>
