// scenes.js — one job: build the yard's starting state and the four
// deterministic demo scenes the screenshots are taken from.
// Every scene is built only with the game's own painting and spawning calls,
// then settled by running the real simulation a fixed number of steps.

import { M, ZONES, GRID_W, GRID_H } from './config.js';
import { makeBall, makeCrate, makePlank, addImpulseTo } from './bodies.js';

function fillRect(grid, x, y, w, h, m, rng) {
  for (let j = y; j < y + h; j++) {
    for (let i = x; i < x + w; i++) {
      grid.set(i, j, m, rng);
    }
  }
}

// A triangular pile of loose material, like sand poured from a bucket.
function pile(grid, cx, baseY, radius, m, rng) {
  for (let r = 0; r < radius; r++) {
    const y = baseY - r;
    const half = radius - r;
    for (let x = cx - half; x <= cx + half; x++) {
      if (rng.chance(0.92)) grid.set(x, y, m, rng);
    }
  }
}

// The fixed furniture every game starts with: tank, shelf and beacon.
function buildFurniture(grid, rng) {
  const t = ZONES.tank;
  fillRect(grid, t.x - 2, t.y - 2, 2, t.h + 4, M.METAL, rng); // tank left wall
  fillRect(grid, t.x + t.w, t.y - 2, 2, t.h + 4, M.METAL, rng); // tank right wall
  fillRect(grid, t.x - 2, t.y + t.h, t.w + 4, 2, M.METAL, rng); // tank floor
  const s = ZONES.shelf;
  fillRect(grid, s.x, s.y, s.w, s.h, M.WOOD, rng);
  const b = ZONES.beacon;
  fillRect(grid, b.x, b.y + b.h, b.w, 2, M.METAL, rng); // brazier base
  fillRect(grid, b.x, b.y + b.h - 3, 2, 3, M.METAL, rng);
  fillRect(grid, b.x + b.w - 2, b.y + b.h - 3, 2, 3, M.METAL, rng);
  // Stone floor along the bottom of the yard.
  fillRect(grid, 0, GRID_H - 2, GRID_W, 2, M.STONE, rng);
}

// A modest starting yard: a sand dune, a pool, a crate and a ball.
export function buildStartingYard(grid, bodies, rng) {
  buildFurniture(grid, rng);
  pile(grid, 40, GRID_H - 3, 16, M.SAND, rng);
  fillRect(grid, 130, GRID_H - 6, 34, 3, M.WATER, rng);
  bodies.push(makeCrate(30 * 5, 120 * 5));
  bodies.push(makeBall(90 * 5, 60 * 5, 16, 'rubber'));
}

// A tower of crates, planks and stone on the shelf.
function buildTower(bodies, rng, height) {
  const baseX = (ZONES.shelf.x + 10) * 5;
  const baseY = ZONES.shelf.y * 5;
  let y = baseY;
  for (let i = 0; i < height; i++) {
    if (i % 2 === 0) {
      bodies.push(makeCrate(baseX, y - 24));
      bodies.push(makeCrate(baseX + 52, y - 24));
      bodies.push(makePlank(baseX + 26, y - 52));
      y -= 56;
    } else {
      bodies.push(makeCrate(baseX + 26, y - 24));
      y -= 50;
    }
  }
  void rng;
  return { x: baseX + 26, topY: y };
}

function lightBeacon(grid, rng) {
  // A small cluster of flame at the brazier's base, never a solid block.
  const b = ZONES.beacon;
  fillRect(grid, b.x + 3, b.y + b.h - 1, b.w - 6, 2, M.FIRE, rng);
  grid.set(b.x + 5, b.y + b.h - 3, M.FIRE, rng);
  grid.set(b.x + b.w - 6, b.y + b.h - 3, M.FIRE, rng);
  grid.set(b.x + b.w / 2, b.y + b.h - 3, M.FIRE, rng);
}

function fillTank(grid, rng, fraction) {
  const t = ZONES.tank;
  const rows = Math.floor(t.h * fraction);
  fillRect(grid, t.x, t.y + t.h - rows, t.w, rows, M.WATER, rng);
}

const SCENES = {
  // The cover: everything at once — tower, dunes, pool, tank, beacon, lava.
  hero(grid, bodies, rng) {
    buildStartingYard(grid, bodies, rng);
    const tower = buildTower(bodies, rng, 3);
    bodies.push(makeBall(tower.x, tower.topY - 30, 15, 'steel'));
    pile(grid, 150, GRID_H - 3, 12, M.SAND, rng);
    fillTank(grid, rng, 0.55);
    lightBeacon(grid, rng);
    // A lava fall from the top left onto a stone slab, steaming where it
    // meets a splash of water — kept clear of the tank, so the tank keeps
    // the water the player pours into it.
    fillRect(grid, 120, 4, 4, 22, M.LAVA, rng);
    fillRect(grid, 110, 30, 28, 3, M.STONE, rng);
    fillRect(grid, 130, 27, 8, 3, M.WATER, rng);
    // Powder kegs beside a wooden hut, ready to go up.
    fillRect(grid, 60, GRID_H - 10, 8, 7, M.POWDER, rng);
    fillRect(grid, 70, GRID_H - 8, 6, 5, M.POWDER, rng);
    fillRect(grid, 58, GRID_H - 18, 3, 8, M.WOOD, rng);
    fillRect(grid, 78, GRID_H - 18, 3, 8, M.WOOD, rng);
    fillRect(grid, 56, GRID_H - 20, 26, 3, M.WOOD, rng);
    // A seedling drinking from the pool.
    grid.set(140, GRID_H - 8, M.SEED, rng);
    return {
      steps: 150,
      finish() {
        // Two balls caught mid-flight and a fresh flame in the beacon.
        bodies.push(makeBall(520, 130, 15, 'rubber'));
        bodies.push(makeBall(760, 90, 18, 'wood'));
        lightBeacon(grid, rng);
      },
    };
  },

  // A tall tower a heartbeat after the quake: crates mid-tumble.
  collapse(grid, bodies, rng) {
    buildStartingYard(grid, bodies, rng);
    const tower = buildTower(bodies, rng, 4);
    bodies.push(makeBall(tower.x, tower.topY - 30, 15, 'steel'));
    pile(grid, 150, GRID_H - 3, 12, M.SAND, rng);
    fillTank(grid, rng, 0.3);
    return {
      steps: 0,
      finish() {
        addImpulseTo(bodies, tower.x, 500, 400, 9);
        // Jolt the tower sideways, then let the sim run.
        for (const b of bodies) b.vx += 2.5;
      },
      extraSteps: 55,
    };
  },

  // Water on the move: the tank filling, a stream pouring in, oil afloat.
  water(grid, bodies, rng) {
    buildStartingYard(grid, bodies, rng);
    fillTank(grid, rng, 0.62);
    // Oil floating on the pool, rainbow-slick.
    fillRect(grid, 132, GRID_H - 7, 30, 1, M.OIL, rng);
    // A seedling by the pool.
    grid.set(126, GRID_H - 8, M.SEED, rng);
    grid.set(128, GRID_H - 9, M.LEAF, rng);
    return {
      steps: 110,
      finish() {
        // A fresh stream pouring into the tank from above.
        const t = ZONES.tank;
        for (let y = 8; y < t.y; y++) {
          grid.set(t.x + 10, y, M.WATER, rng);
          if (y % 3 === 0) grid.set(t.x + 11, y, M.WATER, rng);
        }
      },
    };
  },

  // Fire at work: a wooden hut burning, lava meeting water, powder lit.
  fire(grid, bodies, rng) {
    buildStartingYard(grid, bodies, rng);
    // A stone hut with timber beams inside: the stone survives the burn,
    // the timber catches, and a powder trail runs out of its door.
    fillRect(grid, 58, GRID_H - 26, 3, 23, M.STONE, rng);
    fillRect(grid, 84, GRID_H - 26, 3, 23, M.STONE, rng);
    fillRect(grid, 56, GRID_H - 28, 33, 3, M.STONE, rng);
    fillRect(grid, 61, GRID_H - 5, 23, 2, M.WOOD, rng);
    fillRect(grid, 64, GRID_H - 20, 4, 13, M.WOOD, rng);
    fillRect(grid, 76, GRID_H - 20, 4, 13, M.WOOD, rng);
    fillRect(grid, 64, GRID_H - 22, 16, 2, M.WOOD, rng);
    // Light the timber now, so the hut is mid-burn when the shot is taken.
    grid.set(66, GRID_H - 18, M.FIRE, rng);
    grid.set(78, GRID_H - 18, M.FIRE, rng);
    grid.set(70, GRID_H - 22, M.FIRE, rng);
    for (let x = 88; x < 100; x++) grid.set(x, GRID_H - 4, M.POWDER, rng);
    // Lava pool to the right, hissing where it touches a splash of water.
    fillRect(grid, 102, GRID_H - 8, 24, 4, M.LAVA, rng);
    fillRect(grid, 128, GRID_H - 7, 6, 3, M.WATER, rng);
    lightBeacon(grid, rng);
    return {
      steps: 70,
      finish() {
        // Fresh flames on the hut's timber and the powder trail alight.
        grid.set(66, GRID_H - 18, M.FIRE, rng);
        grid.set(78, GRID_H - 18, M.FIRE, rng);
        grid.set(70, GRID_H - 22, M.FIRE, rng);
        grid.set(96, GRID_H - 4, M.FIRE, rng);
        grid.set(98, GRID_H - 4, M.FIRE, rng);
        lightBeacon(grid, rng);
      },
    };
  },
};

// Build a named scene into a fresh grid; returns { steps, finish, extraSteps }.
export function buildScene(name, grid, bodies, rng) {
  grid.clear();
  bodies.length = 0;
  const scene = SCENES[name] || SCENES.hero;
  return scene(grid, bodies, rng);
}
