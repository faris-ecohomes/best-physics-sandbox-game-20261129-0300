// GritLab — what each material does, cell by cell.
// The grid hands every live cell here once per step; this module decides
// whether it falls, flows, burns, melts, sprouts or blows up. Gravity and
// wind arrive through fx so the player can flip the world upside down.

import { M, KIND, MATERIALS, TUNE } from './config.js';

// Neighbour offsets in reading order; used for fire spread and melting.
const NEIGHBOURS = [
  [0, -1], [1, 0], [0, 1], [-1, 0],
  [1, -1], [1, 1], [-1, 1], [-1, -1],
];

function isFlammable(type) {
  return MATERIALS[type].flammable === true;
}

function isHot(type) {
  return type === M.FIRE || type === M.LAVA;
}

// A powder grain: fall straight, fall diagonally, then slide sideways.
function fallPowder(grid, x, y, rng, down, slide) {
  const ny = y + down;
  if (grid.isEmpty(x, ny)) return grid.moveTo(x, y, x, ny);
  // Sink through a lighter liquid instead of resting on it.
  const below = grid.get(x, ny);
  const me = MATERIALS[grid.get(x, y)];
  if (MATERIALS[below].kind === KIND.LIQUID && me.density > MATERIALS[below].density) {
    return grid.swap(x, y, x, ny);
  }
  const dir = rng.side();
  for (const d of [dir, -dir]) {
    if (grid.isEmpty(x + d, ny)) return grid.moveTo(x, y, x + d, ny);
    const b2 = grid.get(x + d, ny);
    if (MATERIALS[b2].kind === KIND.LIQUID && me.density > MATERIALS[b2].density) {
      return grid.swap(x, y, x + d, ny);
    }
  }
  if (slide > 0) {
    const d = rng.side();
    if (grid.isEmpty(x + d, y)) return grid.moveTo(x, y, x + d, y);
  }
  return false;
}

// A liquid cell: fall, fall diagonally, then spread sideways.
function flowLiquid(grid, x, y, rng, down, spread, wind) {
  const ny = y + down;
  if (grid.isEmpty(x, ny)) return grid.moveTo(x, y, x, ny);
  const below = grid.get(x, ny);
  const me = MATERIALS[grid.get(x, y)];
  // Heavier liquid sinks through a lighter one (water under oil).
  if (MATERIALS[below].kind === KIND.LIQUID && me.density > MATERIALS[below].density) {
    return grid.swap(x, y, x, ny);
  }
  const dir = rng.side();
  for (const d of [dir, -dir]) {
    if (grid.isEmpty(x + d, ny)) return grid.moveTo(x, y, x + d, ny);
  }
  // Spread across the surface, nudged by the wind slider.
  const windPush = wind !== 0 && rng.chance(Math.min(0.6, Math.abs(wind) / 10)) ? Math.sign(wind) : 0;
  const order = windPush !== 0 ? [windPush, -windPush] : [dir, -dir];
  for (let step = 1; step <= spread; step++) {
    for (const d of order) {
      const nx = x + d * step;
      if (grid.isEmpty(nx, y)) {
        grid.moveTo(x, y, nx, y);
        return true;
      }
      if (!grid.isEmpty(nx, y) && grid.get(nx, y) !== grid.get(x, y)) break;
    }
    if (rng.chance(0.35)) break;
  }
  return false;
}

// A gas cell: drift up (or down when gravity is flipped), wobble sideways.
function riseGas(grid, x, y, rng, down, wind) {
  const ny = y - down;
  if (grid.isEmpty(x, ny)) return grid.moveTo(x, y, x, ny);
  const dir = rng.side();
  for (const d of [dir, -dir]) {
    if (grid.isEmpty(x + d, ny)) return grid.moveTo(x, y, x + d, ny);
  }
  const push = wind !== 0 && rng.chance(0.25) ? Math.sign(wind) : dir;
  if (grid.isEmpty(x + push, y)) return grid.moveTo(x, y, x + push, y);
  return false;
}

// Try to set a neighbour on fire; returns true when it caught.
function tryIgnite(grid, x, y, rng, chance) {
  const t = grid.get(x, y);
  if (t === M.EMPTY || t === M.FIRE) return false;
  if (t === M.POWDER) {
    // Gunpowder does not just burn — it detonates.
    grid.clearCell(x, y);
    return 'boom';
  }
  if (isFlammable(t) && rng.chance(chance)) {
    grid.set(x, y, M.FIRE, MATERIALS[M.FIRE].life + rng.int(0, 12));
    return true;
  }
  return false;
}

// The single dispatch the grid calls for every live cell.
export function updateCell(grid, x, y, type, rng, fx) {
  const down = fx.gravity >= 0 ? 1 : -1;
  const wind = fx.wind || 0;

  switch (type) {
    case M.SAND:
      fallPowder(grid, x, y, rng, down, 1);
      break;

    case M.WATER: {
      flowLiquid(grid, x, y, rng, down, MATERIALS[M.WATER].spread, wind);
      // A seed resting in water sprouts into a plant.
      for (const [dx, dy] of NEIGHBOURS) {
        if (grid.get(x + dx, y + dy) === M.SEED && rng.chance(TUNE.seedSproutChance)) {
          grid.set(x + dx, y + dy, M.PLANT, 0);
        }
      }
      break;
    }

    case M.OIL: {
      flowLiquid(grid, x, y, rng, down, MATERIALS[M.OIL].spread, wind);
      for (const [dx, dy] of NEIGHBOURS) {
        const n = grid.get(x + dx, y + dy);
        if (isHot(n) && rng.chance(0.25)) {
          grid.set(x, y, M.FIRE, 18);
          break;
        }
      }
      break;
    }

    case M.FIRE: {
      const life = grid.getLife(x, y) - 1;
      if (life <= 0) {
        grid.set(x, y, rng.chance(0.12) ? M.ASH : M.EMPTY, 0);
        break;
      }
      grid.set(x, y, M.FIRE, life);
      riseGas(grid, x, y, rng, down, wind);
      for (const [dx, dy] of NEIGHBOURS) {
        const result = tryIgnite(grid, x + dx, y + dy, rng, TUNE.fireSpreadChance);
        if (result === 'boom') fx.explode(x + dx, y + dy, TUNE.explosionRadius);
      }
      break;
    }

    case M.LAVA: {
      // Lava creeps: it only gets a move on some steps.
      if (rng.chance(0.45)) flowLiquid(grid, x, y, rng, down, MATERIALS[M.LAVA].spread, wind);
      for (const [dx, dy] of NEIGHBOURS) {
        const n = grid.get(x + dx, y + dy);
        if (n === M.WATER) {
          // Quenched: lava becomes stone, water flashes to steam.
          grid.set(x, y, M.STONE, 0);
          grid.set(x + dx, y + dy, M.STEAM, 60);
          return;
        }
        if (n === M.ICE && rng.chance(TUNE.iceMeltChance * 3)) {
          grid.set(x + dx, y + dy, M.WATER, 0);
        }
        if (isFlammable(n) && rng.chance(TUNE.fireSpreadChance * 2)) {
          const result = tryIgnite(grid, x + dx, y + dy, rng, 0.6);
          if (result === 'boom') fx.explode(x + dx, y + dy, TUNE.explosionRadius);
        }
      }
      break;
    }

    case M.ACID: {
      flowLiquid(grid, x, y, rng, down, MATERIALS[M.ACID].spread, wind);
      for (const [dx, dy] of NEIGHBOURS) {
        const n = grid.get(x + dx, y + dy);
        if ((n === M.WOOD || n === M.STONE || n === M.METAL || n === M.ICE || n === M.PLANT) &&
            rng.chance(TUNE.acidEatChance)) {
          grid.clearCell(x + dx, y + dy);
          // The acid is spent dissolving its victim.
          if (rng.chance(0.5)) grid.clearCell(x, y);
          return;
        }
      }
      break;
    }

    case M.ICE: {
      for (const [dx, dy] of NEIGHBOURS) {
        const n = grid.get(x + dx, y + dy);
        if (isHot(n) && rng.chance(TUNE.iceMeltChance)) {
          grid.set(x, y, M.WATER, 0);
          return;
        }
      }
      break;
    }

    case M.POWDER: {
      fallPowder(grid, x, y, rng, down, 1);
      for (const [dx, dy] of NEIGHBOURS) {
        if (isHot(grid.get(x + dx, y + dy))) {
          grid.clearCell(x, y);
          fx.explode(x, y, TUNE.explosionRadius);
          return;
        }
      }
      break;
    }

    case M.SEED: {
      fallPowder(grid, x, y, rng, down, 1);
      for (const [dx, dy] of NEIGHBOURS) {
        if (grid.get(x + dx, y + dy) === M.WATER && rng.chance(TUNE.seedSproutChance)) {
          grid.set(x, y, M.PLANT, 0);
          return;
        }
      }
      break;
    }

    case M.PLANT: {
      // Grow upward when water is touching the stalk.
      let wet = false;
      for (const [dx, dy] of NEIGHBOURS) {
        const n = grid.get(x + dx, y + dy);
        if (n === M.WATER) wet = true;
        if (isHot(n) && rng.chance(TUNE.fireSpreadChance)) {
          grid.set(x, y, M.FIRE, 20);
          return;
        }
      }
      if (wet && rng.chance(TUNE.plantGrowChance) && grid.isEmpty(x, y - 1)) {
        grid.set(x, y - 1, M.PLANT, 0);
      }
      break;
    }

    case M.WOOD: {
      for (const [dx, dy] of NEIGHBOURS) {
        const n = grid.get(x + dx, y + dy);
        if (isHot(n) && rng.chance(TUNE.fireSpreadChance * 0.7)) {
          grid.set(x, y, M.FIRE, 30);
          return;
        }
      }
      break;
    }

    case M.ASH:
      // Ash is feather-light: it drifts sideways more than it falls.
      if (rng.chance(0.5)) {
        const dir = rng.side();
        if (grid.isEmpty(x + dir, y)) grid.moveTo(x, y, x + dir, y);
      } else {
        fallPowder(grid, x, y, rng, down, 2);
      }
      break;

    case M.STEAM: {
      const life = grid.getLife(x, y) - 1;
      if (life <= 0) {
        grid.set(x, y, rng.chance(TUNE.steamCondenseChance * 8) ? M.WATER : M.EMPTY, 0);
        break;
      }
      grid.set(x, y, M.STEAM, life);
      riseGas(grid, x, y, rng, down, wind);
      break;
    }

    default:
      // WALL, STONE, METAL: solid and inert, nothing to do.
      break;
  }
}

// Paint a soft radial glow of heat into the grid — used by explosions
// to set nearby gunpowder and oil alight a beat later.
export function heatBlast(grid, cx, cy, radius, rng) {
  for (let y = cy - radius; y <= cy + radius; y++) {
    for (let x = cx - radius; x <= cx + radius; x++) {
      if (!grid.inside(x, y)) continue;
      const dx = x - cx;
      const dy = y - cy;
      if (dx * dx + dy * dy > radius * radius) continue;
      const t = grid.get(x, y);
      if (t === M.POWDER && rng.chance(0.6)) {
        grid.clearCell(x, y);
        grid.set(x, y, M.FIRE, 24);
      } else if (t === M.OIL && rng.chance(0.5)) {
        grid.set(x, y, M.FIRE, 22);
      }
    }
  }
}
