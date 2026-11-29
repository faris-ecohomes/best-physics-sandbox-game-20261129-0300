// GritLab — tiny deterministic random number helpers.
// A mulberry32 generator so scenes and colour speckle are stable per seed,
// plus small helpers for picking directions and jittering values.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function makeRng(seed) {
  const next = mulberry32(seed);
  return {
    next,
    // Float in [min, max).
    range(min, max) {
      return min + next() * (max - min);
    },
    // Integer in [min, max] inclusive.
    int(min, max) {
      return min + Math.floor(next() * (max - min + 1));
    },
    // True with probability p.
    chance(p) {
      return next() < p;
    },
    // -1 or +1, for the sideways sweep direction of a row.
    side() {
      return next() < 0.5 ? -1 : 1;
    },
    // Pick one element of an array.
    pick(list) {
      return list[Math.floor(next() * list.length)];
    },
  };
}

// Cheap per-cell speckle so flat fills read as grainy material instead
// of a solid colour block. Deterministic in x, y and the cell type.
export function speckle(x, y, type) {
  let h = (x * 374761393 + y * 668265263 + type * 974634211) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h = (h ^ (h >>> 16)) >>> 0;
  return (h % 1000) / 1000;
}
