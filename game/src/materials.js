// materials.js — one job: how each material behaves in the grid.
// Every rule here is a small, predictable physical habit: sand piles, water
// spreads, oil floats and burns, lava ignites and cools, acid eats, seeds grow.

import { M, MATERIALS, KIND } from './config.js';

function isEmpty(grid, x, y) {
  return grid.inBounds(x, y) && grid.mat[grid.idx(x, y)] === M.EMPTY;
}

function at(grid, x, y) {
  return grid.inBounds(x, y) ? grid.mat[grid.idx(x, y)] : M.WALL;
}

// Move the particle at (x, y) into an empty cell; returns true on success.
function moveParticle(grid, x, y, nx, ny) {
  if (!isEmpty(grid, nx, ny)) return false;
  const si = grid.idx(x, y);
  const ti = grid.idx(nx, ny);
  grid.mat[ti] = grid.mat[si];
  grid.shade[ti] = grid.shade[si];
  grid.aux[ti] = grid.aux[si];
  grid.mat[si] = M.EMPTY;
  grid.shade[si] = 0;
  grid.aux[si] = 0;
  grid.stamp[ti] = grid.stepId;
  return true;
}

function isFlammable(m) {
  const d = MATERIALS[m];
  return !!d && !!d.flammable;
}

function isHot(m) {
  return m === M.FIRE || m === M.LAVA;
}

// A neighbour ignites this cell: turn it into fire.
function ignite(grid, x, y, rng) {
  const i = grid.idx(x, y);
  grid.mat[i] = M.FIRE;
  grid.aux[i] = MATERIALS[M.FIRE].life;
  grid.shade[i] = Math.floor(rng.next() * 40);
}

function updatePowder(grid, x, y, m, ctx) {
  const { rng, gravityDir: dir } = ctx;
  const below = at(grid, x, y + dir);
  // Sink through liquid: a grain is heavier than water or oil.
  if (below === M.WATER || below === M.OIL || below === M.ACID) {
    if (grid.swap(x, y, x, y + dir)) return;
  }
  const spread = rng.sign();
  if (moveParticle(grid, x, y, x, y + dir)) return;
  if (moveParticle(grid, x, y, x + spread, y + dir)) return;
  if (moveParticle(grid, x, y, x - spread, y + dir)) return;
  // Seeds sprout when they touch water.
  if (m === M.SEED) {
    const wet =
      at(grid, x + 1, y) === M.WATER || at(grid, x - 1, y) === M.WATER ||
      at(grid, x, y + 1) === M.WATER || at(grid, x, y - 1) === M.WATER;
    if (wet && rng.chance(0.03)) {
      const i = grid.idx(x, y);
      grid.mat[i] = M.LEAF;
      grid.aux[i] = 40;
    }
  }
}

function updateLiquid(grid, x, y, m, ctx) {
  const { rng, gravityDir: dir, wind } = ctx;
  const spread = rng.sign();
  // Lava is thick: it only creeps every third step.
  if (m === M.LAVA && grid.stepId % 3 !== 0) {
    heatNeighbours(grid, x, y, ctx);
    return;
  }
  // Oil floats on water.
  if (m === M.OIL && at(grid, x, y + dir) === M.WATER) {
    if (moveParticle(grid, x, y, x, y - dir)) return;
  }
  if (moveParticle(grid, x, y, x, y + dir)) return;
  if (moveParticle(grid, x, y, x + spread, y + dir)) return;
  if (moveParticle(grid, x, y, x - spread, y + dir)) return;
  const rate = MATERIALS[m].spreadRate || 3;
  const windDir = wind > 0.05 ? 1 : wind < -0.05 ? -1 : 0;
  // Spread one cell at a time: a liquid must flow around a wall, never
  // teleport through it to an empty cell on the far side.
  let cx = x;
  let moved = false;
  for (let s = 0; s < rate; s++) {
    const nx = cx + (windDir !== 0 && rng.chance(0.6) ? windDir : spread);
    if (moveParticle(grid, cx, y, nx, y)) {
      cx = nx;
      moved = true;
    } else break;
  }
  if (moved) return;
  if (m === M.LAVA) heatNeighbours(grid, x, y, ctx);
  if (m === M.ACID) dissolveNeighbours(grid, x, y, ctx);
}

// Lava heats what it touches: water flashes to steam and lava turns to stone,
// flammables catch, ice melts.
function heatNeighbours(grid, x, y, ctx) {
  const { rng } = ctx;
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  for (const [dx, dy] of dirs) {
    const n = at(grid, x + dx, y + dy);
    if (n === M.WATER) {
      const i = grid.idx(x, y);
      grid.mat[i] = M.STONE;
      grid.aux[i] = 0;
      grid.set(x + dx, y + dy, M.STEAM, rng);
      return;
    }
    if (isFlammable(n) && rng.chance(0.25)) ignite(grid, x + dx, y + dy, rng);
    if (n === M.ICE && rng.chance(0.2)) grid.set(x + dx, y + dy, M.WATER, rng);
    if (n === M.POWDER && rng.chance(0.5)) ignite(grid, x + dx, y + dy, rng);
  }
}

// Acid slowly eats wood, stone and metal, and is sometimes spent doing it.
function dissolveNeighbours(grid, x, y, ctx) {
  const { rng } = ctx;
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  for (const [dx, dy] of dirs) {
    const n = at(grid, x + dx, y + dy);
    if ((n === M.WOOD || n === M.STONE || n === M.METAL) && rng.chance(0.02)) {
      grid.set(x + dx, y + dy, M.SMOKE, rng);
      if (rng.chance(0.3)) grid.set(x, y, M.EMPTY, rng);
      return;
    }
  }
}

function updateGas(grid, x, y, m, ctx) {
  const { rng, gravityDir: dir, wind } = ctx;
  const i = grid.idx(x, y);
  // Age out: fire burns down, smoke and steam thin away.
  if (grid.aux[i] > 0) {
    grid.aux[i]--;
    if (grid.aux[i] === 0) {
      grid.set(x, y, m === M.FIRE && rng.chance(0.25) ? M.ASH : M.EMPTY, rng);
      return;
    }
  }
  const up = -dir;
  const spread = rng.sign();
  const windDir = wind > 0.05 ? 1 : wind < -0.05 ? -1 : 0;
  if (moveParticle(grid, x, y, x, y + up)) return;
  if (moveParticle(grid, x, y, x + spread, y + up)) return;
  if (moveParticle(grid, x, y, x - spread, y + up)) return;
  if (windDir !== 0 && rng.chance(0.4)) moveParticle(grid, x, y, x + windDir, y);
  if (m === M.FIRE) {
    // Fire spreads to whatever it can burn, and puffs smoke.
    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1]];
    for (const [dx, dy] of dirs) {
      const n = at(grid, x + dx, y + dy);
      if (isFlammable(n) && rng.chance(0.12)) ignite(grid, x + dx, y + dy, rng);
      if (n === M.POWDER && rng.chance(0.3)) {
        ignite(grid, x + dx, y + dy, rng);
        if (ctx.addImpulse) ctx.addImpulse((x + dx) * 5, (y + dy) * 5, 60, 3);
      }
      if (n === M.ICE && rng.chance(0.1)) grid.set(x + dx, y + dy, M.WATER, rng);
    }
    if (rng.chance(0.02)) grid.set(x, y + up, M.SMOKE, rng);
  }
}

function updateStatic(grid, x, y, m, ctx) {
  const { rng } = ctx;
  // Ice melts near heat; wood catches near flame or lava.
  const hot =
    isHot(at(grid, x + 1, y)) || isHot(at(grid, x - 1, y)) ||
    isHot(at(grid, x, y + 1)) || isHot(at(grid, x, y - 1));
  if (m === M.ICE && hot && rng.chance(0.08)) {
    grid.set(x, y, M.WATER, rng);
    return;
  }
  if (m === M.WOOD && hot && rng.chance(0.05)) {
    ignite(grid, x, y, rng);
  }
}

function updatePlant(grid, x, y, m, ctx) {
  const { rng } = ctx;
  const i = grid.idx(x, y);
  // A leaf grows a wooden stalk and spreads leaves while it has water nearby.
  const wet =
    at(grid, x + 1, y) === M.WATER || at(grid, x - 1, y) === M.WATER ||
    at(grid, x, y + 1) === M.WATER || at(grid, x, y - 1) === M.WATER;
  if (wet && grid.aux[i] > 0) {
    grid.aux[i]--;
    if (rng.chance(0.05) && isEmpty(grid, x, y + 1)) grid.set(x, y + 1, M.WOOD, rng);
    if (rng.chance(0.04) && isEmpty(grid, x + 1, y)) grid.set(x + 1, y, M.LEAF, rng);
    if (rng.chance(0.04) && isEmpty(grid, x - 1, y)) grid.set(x - 1, y, M.LEAF, rng);
  }
  const hot =
    isHot(at(grid, x + 1, y)) || isHot(at(grid, x - 1, y)) ||
    isHot(at(grid, x, y + 1)) || isHot(at(grid, x, y - 1));
  if (hot && rng.chance(0.08)) ignite(grid, x, y, rng);
}

// The one entry point grid.js calls for every live cell.
export function updateCell(grid, x, y, m, ctx) {
  const kind = MATERIALS[m].kind;
  if (kind === KIND.POWDER) updatePowder(grid, x, y, m, ctx);
  else if (kind === KIND.LIQUID) updateLiquid(grid, x, y, m, ctx);
  else if (kind === KIND.GAS) updateGas(grid, x, y, m, ctx);
  else if (kind === KIND.PLANT) updatePlant(grid, x, y, m, ctx);
  else updateStatic(grid, x, y, m, ctx);
}
