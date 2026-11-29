// rng.js — one job: a tiny seeded random generator (mulberry32).
// Every random choice in the simulation goes through one of these, so a
// screenshot scene built with a fixed seed plays out identically every time.

export function makeRng(seed) {
  let a = seed >>> 0;
  return {
    next() {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    // Integer in [0, n).
    int(n) {
      return Math.floor(this.next() * n);
    },
    // True with probability p (0..1).
    chance(p) {
      return this.next() < p;
    },
    // -1 or +1, used to alternate scan direction per row.
    sign() {
      return this.next() < 0.5 ? -1 : 1;
    },
    // Integer in [min, max] inclusive.
    range(min, max) {
      return min + Math.floor(this.next() * (max - min + 1));
    },
  };
}
