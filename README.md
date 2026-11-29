# GritLab — Powder & Physics Sandbox

[![make.fun](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/faris-ecohomes/best-physics-sandbox-game-20261129-0300/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/faris-ecohomes/best-physics-sandbox-game-20261129-0300/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)

An original 2D physics sandbox that runs offline in a desktop browser from
static files — no build step, no network, no libraries. Paint matter onto a
200×160 cellular grid and watch it behave: sand piles, water flows, oil
floats and burns, lava creeps and cools to stone in water with a puff of
steam, acid eats wood and metal, ice melts near heat, gunpowder detonates,
and seeds sprout into plants when they touch water. Drop bouncy, wooden and
steel balls, stack crates and bridge gaps with planks — rigid bodies that
collide, rest on your structures, sink through sand and splash through
pools.

## How to play

Open `game/index.html` in desktop Chrome (or serve `game/` with any static
server). Left-drag paints the selected material, right-drag erases, and the
mouse wheel resizes the brush. Pick a material or a body from the toolbar,
or use the hotkeys: `1–0` and `Q–Y` for materials, `B`/`N`/`M` for balls,
`C` for crates, `P` for planks, `V` for the eraser, `Space` to pause,
`G` to flip gravity, `K` for a quake, `X` to clear. The brush, gravity and
wind sliders tune the world live, and the scene buttons load four staged
starting builds.

## Challenges

Three live goals with progress bars sit beside the canvas:

- **Fill the Tank** — pour water into the basin at bottom right.
- **Light the Beacon** — hold flame on the beacon platform up top.
- **Quake-Proof Tower** — stack five bodies above the red line, then
  survive a quake with at least four still standing.

Sounds are synthesized live with WebAudio — no audio files.

## Layout

- `game/index.html` — page, toolbar, challenge panel
- `game/style.css` — dark workbench theme
- `game/src/config.js` — grid size, materials, tuning
- `game/src/rng.js` — seeded random helpers
- `game/src/grid.js` — the cellular grid and its step
- `game/src/materials.js` — per-material behaviour (flow, burn, melt, grow, explode)
- `game/src/bodies.js` — rigid-body physics and particle shoving
- `game/src/challenges.js` — the three live challenges
- `game/src/input.js` — mouse, touch, keyboard and toolbar input
- `game/src/render.js` — grid, body and challenge-zone drawing
- `game/src/scenes.js` — four preset starting scenes
- `game/src/audio.js` — synthesized WebAudio sounds
- `game/src/main.js` — bootstrap and fixed-step loop
- `main.ts` — the make.fun hand-in program (copies `game/` + `screenshots/`,
  writes `dossier.json` with the kit's `vendor/makefun-game.ts`)

## License

MIT — see `LICENSE`.
