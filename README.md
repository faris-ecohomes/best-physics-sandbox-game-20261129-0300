[![make.fun](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/faris-ecohomes/best-physics-sandbox-game-20261129-0300/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/faris-ecohomes/best-physics-sandbox-game-20261129-0300/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)

# TUMBLEYARD — a 2D physics sandbox

An original 2D physics sandbox for the make.fun best-physics-sandbox-game
bounty. A cellular powder sim (sand, water, oil, fire, lava, acid, ice,
gunpowder, seeds that sprout) plus rigid bodies — balls, crates and planks
that stack, bounce and shove particles aside. Paint with the mouse, flip
gravity, trigger quakes, and chase three live challenges: Fill the Tank,
Light the Beacon, Quake-Proof Tower.

Play: open `game/index.html` in a desktop browser. Paint with the mouse
(right-drag erases), spawn balls/crates/planks, use the brush, gravity and
wind sliders, G flips gravity, Q quakes, Space pauses, X clears. Hotkeys
1–0 pick materials, B/C/P pick tools. No libraries, no network, all offline.

## How it works

- `game/` is the whole game (11 ES-module source files, one job each, plus
  `index.html`/`style.css`); `screenshots/` holds four real captures of the
  running game (1280×800).
- `main.ts` is the entry program: it copies `game/` and `screenshots/` to
  `$MAKEFUN_OUTPUT_DIR` and writes `dossier.json` with the kit's vendored
  make.fun library. The output is a pure function of the repository files,
  so two runs write the same bytes.

## Verification (sandbox-equivalent, run locally, 29 Nov 2026)

Copied the entry to a read-only temp dir and ran `main.ts` twice under
`unshare -rn` (no network): both runs exit 0, `diff -r` of the two output
trees identical, all 18 output files' SHA-256 hashes identical.
dossier.json sha256: 2e8d01cb24c37131ec1554a6c6c7e48f1aa3d362b732c8d140bef284dd802996
(482,348 bytes). Screenshots retaken this session in headless Chrome from
the rebuilt game running: 1-hero.jpg 640c384a…, 2-collapse.jpg 3843e6ba…,
3-water.jpg 97524d53…, 4-fire.jpg 6d80f8a2… (each 1280×800, ~75–81 KiB).
