// GritLab — preset scenes: starting builds the player can play with,
// break apart, or use as a stage for each challenge. Every scene is just
// painted cells and spawned bodies, so the player can rebuild any of them
// by hand afterwards.

import { M, ZONES } from './config.js';
import { spawnBody } from './bodies.js';

// A stone floor with a slightly uneven top so it reads as terrain.
function ground(grid, y0, x0, x1, rng) {
  for (let x = x0; x <= x1; x++) {
    const top = y0 + rng.int(0, 1);
    for (let y = top; y < grid.h; y++) {
      grid.set(x, y, y === top && rng.chance(0.3) ? M.SAND : M.STONE, 0);
    }
  }
}

function clearAll(grid, bodies) {
  grid.type.fill(M.EMPTY);
  grid.life.fill(0);
  bodies.length = 0;
}

function buildDemo(grid, bodies, rng) {
  clearAll(grid, bodies);
  ground(grid, 157, 0, 199, rng);

  // Tank basin, bottom right, open at the top.
  const t = ZONES.tank;
  grid.rect(t.x0 - 1, t.y0, t.x0 - 1, t.y1, M.WALL);
  grid.rect(t.x1 + 1, t.y0, t.x1 + 1, t.y1, M.WALL);
  grid.rect(t.x0 - 1, t.y1 + 1, t.x1 + 1, t.y1 + 1, M.WALL);

  // Beacon scaffold, top centre: two posts and a wooden platform.
  const b = ZONES.beacon;
  grid.rect(b.x - 4, b.y + 4, b.x - 4, 156, M.WOOD);
  grid.rect(b.x + 4, b.y + 4, b.x + 4, 156, M.WOOD);
  grid.rect(b.x - 6, b.y + 3, b.x + 6, b.y + 3, M.WOOD);
  grid.rect(b.x - 1, b.y + 2, b.x + 1, b.y + 2, M.WOOD);

  // A starter tower: two crates and a plank inside the tower zone.
  spawnBody(bodies, 'crate', 96, 146);
  spawnBody(bodies, 'crate', 104, 146);
  spawnBody(bodies, 'plank', 100, 138);

  // A sand dune and a water pool on the left for immediate play.
  for (let i = 0; i < 260; i++) {
    const x = 18 + rng.int(-8, 8);
    const y = 152 - Math.abs(18 - x);
    grid.set(x, y, M.SAND, 0);
  }
  grid.rect(30, 148, 52, 155, M.WATER);
  grid.rect(56, 152, 62, 155, M.OIL);

  // A lava pool in a stone cup, with a gunpowder fuse nearby.
  grid.rect(140, 150, 162, 156, M.STONE);
  grid.rect(142, 150, 160, 154, M.LAVA);
  for (let x = 120; x < 140; x++) grid.set(x, 155, M.POWDER, 0);

  // The tank starts part-filled so the first challenge reads as started.
  grid.rect(t.x0, t.y1 - 7, t.x1, t.y1, M.WATER);

  // A few seeds by the pool so the player sees one sprout.
  grid.set(28, 146, M.SEED, 0);
  grid.set(31, 147, M.SEED, 0);
  grid.set(48, 146, M.SEED, 0);
}

function buildCollapse(grid, bodies, rng) {
  clearAll(grid, bodies);
  ground(grid, 157, 0, 199, rng);
  // Stone plinth for the tower.
  grid.rect(78, 152, 122, 156, M.STONE);

  // A tall, slightly wonky stack of crates and planks.
  const stack = [
    ['crate', 92, 148], ['crate', 100, 148], ['crate', 108, 148],
    ['plank', 100, 140],
    ['crate', 94, 135], ['crate', 106, 135],
    ['plank', 100, 127],
    ['crate', 100, 121],
    ['plank', 100, 113],
    ['crate', 97, 107], ['crate', 104, 107],
    ['plank', 100, 99],
    ['ball-wood', 100, 91],
  ];
  for (const [preset, x, y] of stack) spawnBody(bodies, preset, x, y);

  // A steel wrecking ball hanging above, ready to drop.
  spawnBody(bodies, 'ball-steel', 100, 60);
  spawnBody(bodies, 'ball-rubber', 60, 120);

  // Sandbags at the base and a fuse of gunpowder up one side. The fuse
  // stays unlit: the player lights it, so the tower is intact on load.
  grid.rect(76, 150, 82, 151, M.SAND);
  grid.rect(118, 150, 124, 151, M.SAND);
  for (let y = 120; y < 152; y++) grid.set(124, y, M.POWDER, 0);
}

function buildLake(grid, bodies, rng) {
  clearAll(grid, bodies);
  ground(grid, 157, 0, 199, rng);
  // A wide lake with oil slicks floating on top.
  grid.rect(16, 132, 184, 155, M.WATER);
  grid.rect(40, 129, 110, 131, M.OIL);
  grid.rect(140, 130, 168, 131, M.OIL);
  // Ice floes and a wooden raft.
  grid.rect(58, 122, 70, 126, M.ICE);
  grid.rect(120, 124, 130, 127, M.ICE);
  grid.rect(84, 128, 100, 130, M.WOOD);
  spawnBody(bodies, 'ball-rubber', 92, 122);
  spawnBody(bodies, 'crate', 150, 124);
  // A sandy beach on the left and a lava vent on the right.
  grid.rect(0, 150, 16, 156, M.SAND);
  grid.rect(186, 148, 198, 155, M.STONE);
  grid.rect(188, 150, 196, 154, M.LAVA);
}

function buildBonfire(grid, bodies, rng) {
  clearAll(grid, bodies);
  ground(grid, 157, 0, 199, rng);
  // A campfire stack: crossed wood, gunpowder fuse, oil nearby. The fire
  // is already lit — this scene is a bonfire in progress.
  grid.rect(96, 148, 104, 155, M.WOOD);
  grid.rect(92, 152, 108, 154, M.WOOD);
  grid.rect(94, 144, 106, 146, M.WOOD);
  grid.set(99, 147, M.FIRE, 28);
  grid.set(101, 147, M.FIRE, 28);
  grid.set(100, 143, M.FIRE, 24);
  for (let x = 60; x < 96; x++) grid.set(x, 155, M.POWDER, 0);
  grid.rect(20, 150, 44, 155, M.OIL);
  grid.rect(150, 150, 178, 155, M.LAVA);
  grid.rect(148, 148, 180, 149, M.STONE);
  // Seeds and a puddle so something green can grow out of the chaos.
  grid.rect(28, 140, 48, 144, M.WATER);
  grid.set(32, 139, M.SEED, 0);
  grid.set(38, 139, M.SEED, 0);
  grid.set(44, 139, M.SEED, 0);
  spawnBody(bodies, 'ball-steel', 100, 120);
  spawnBody(bodies, 'crate', 130, 146);
}

export const SCENES = {
  demo: { label: 'Demo Yard', build: buildDemo },
  collapse: { label: 'Collapse Tower', build: buildCollapse },
  lake: { label: 'Oil Lake', build: buildLake },
  bonfire: { label: 'Bonfire Night', build: buildBonfire },
};

export function buildScene(grid, bodies, name, rng) {
  const scene = SCENES[name] || SCENES.demo;
  scene.build(grid, bodies, rng);
  return scene.label;
}
