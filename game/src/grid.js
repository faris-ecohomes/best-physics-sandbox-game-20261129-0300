// grid.js — one job: the cellular grid that holds every particle.
// Three flat arrays: material id, colour shade, and a per-cell aux value
// (fire life, lava cool-down, seed growth timer). The step loop walks the
// grid in gravity order and hands each cell to materials.js.

import { GRID_W, GRID_H, M, MATERIALS, KIND } from './config.js';
import { updateCell } from './materials.js';

export class Grid {
  constructor() {
    this.w = GRID_W;
    this.h = GRID_H;
    this.mat = new Uint8Array(GRID_W * GRID_H);
    this.shade = new Uint8Array(GRID_W * GRID_H);
    this.aux = new Uint8Array(GRID_W * GRID_H);
    this.stamp = new Uint16Array(GRID_W * GRID_H);
    this.stepId = 0;
    this.count = 0; // live (non-empty) cells, kept exact by set()
  }

  idx(x, y) {
    return y * this.w + x;
  }

  inBounds(x, y) {
    return x >= 0 && y >= 0 && x < this.w && y < this.h;
  }

  get(x, y) {
    if (!this.inBounds(x, y)) return M.WALL; // outside the yard is solid
    return this.mat[this.idx(x, y)];
  }

  set(x, y, m, rng) {
    if (!this.inBounds(x, y)) return false;
    const i = this.idx(x, y);
    const before = this.mat[i];
    if (before === m) return false;
    if (before === M.EMPTY && m !== M.EMPTY) this.count++;
    if (before !== M.EMPTY && m === M.EMPTY) this.count--;
    this.mat[i] = m;
    const def = MATERIALS[m];
    this.shade[i] = def ? def.spread : 0;
    if (rng && def) this.shade[i] = Math.floor(rng.next() * (def.spread + 1));
    this.aux[i] = def && def.life ? def.life : 0;
    return true;
  }

  // Swap the contents of two cells (used when a heavy particle sinks).
  swap(x1, y1, x2, y2) {
    if (!this.inBounds(x1, y1) || !this.inBounds(x2, y2)) return false;
    const a = this.idx(x1, y1);
    const b = this.idx(x2, y2);
    const m = this.mat[a];
    this.mat[a] = this.mat[b];
    this.mat[b] = m;
    const s = this.shade[a];
    this.shade[a] = this.shade[b];
    this.shade[b] = s;
    const u = this.aux[a];
    this.aux[a] = this.aux[b];
    this.aux[b] = u;
    const t = this.stamp[a];
    this.stamp[a] = this.stamp[b];
    this.stamp[b] = t;
    return true;
  }

  clear() {
    this.mat.fill(0);
    this.shade.fill(0);
    this.aux.fill(0);
    this.stamp.fill(0);
    this.count = 0;
  }

  // Paint a disc of material (the brush). Returns cells painted.
  paint(cx, cy, radius, material, rng) {
    let painted = 0;
    const r = Math.max(1, Math.round(radius));
    for (let y = cy - r; y <= cy + r; y++) {
      for (let x = cx - r; x <= cx + r; x++) {
        const dx = x - cx;
        const dy = y - cy;
        if (dx * dx + dy * dy > r * r) continue;
        if (!this.inBounds(x, y)) continue;
        const cur = this.mat[this.idx(x, y)];
        if (material === M.EMPTY) {
          if (cur !== M.EMPTY && cur !== M.WALL && this.set(x, y, M.EMPTY, rng)) painted++;
        } else if (cur === M.EMPTY || cur === M.FIRE || cur === M.SMOKE || cur === M.STEAM) {
          if (this.set(x, y, material, rng)) painted++;
        }
      }
    }
    return painted;
  }

  // One simulation step. ctx: { rng, gravityDir (1 down, -1 up), wind (-1..1),
  // addImpulse(xPx, yPx, radiusPx, power), quakeJitter }.
  step(ctx) {
    this.stepId = (this.stepId + 1) & 0xffff;
    const dir = ctx.gravityDir >= 0 ? 1 : -1;
    const yStart = dir === 1 ? this.h - 1 : 0;
    const yEnd = dir === 1 ? -1 : this.h;
    for (let y = yStart; y !== yEnd; y -= dir) {
      // Alternate horizontal scan direction per row so piles stay even.
      const leftFirst = ((y + this.stepId) & 1) === 0;
      const xStart = leftFirst ? 0 : this.w - 1;
      const xEnd = leftFirst ? this.w : -1;
      const xStep = leftFirst ? 1 : -1;
      for (let x = xStart; x !== xEnd; x += xStep) {
        const i = this.idx(x, y);
        const m = this.mat[i];
        if (m === M.EMPTY || m === M.WALL) continue;
        if (this.stamp[i] === this.stepId) continue; // already moved this step
        const kind = MATERIALS[m].kind;
        if (kind === KIND.STATIC || kind === KIND.PLANT) {
          updateCell(this, x, y, m, ctx);
        } else {
          this.stamp[i] = this.stepId;
          updateCell(this, x, y, m, ctx);
        }
      }
    }
  }

  // Count cells of one material inside a rectangle (challenge checks).
  countIn(material, rx, ry, rw, rh) {
    let n = 0;
    for (let y = ry; y < ry + rh; y++) {
      for (let x = rx; x < rx + rw; x++) {
        if (this.inBounds(x, y) && this.mat[this.idx(x, y)] === material) n++;
      }
    }
    return n;
  }

  // Tallest solid column (stone/wood/metal) standing on a shelf row.
  columnHeight(rx, ry, rw, rh) {
    let best = 0;
    for (let x = rx; x < rx + rw; x++) {
      let h = 0;
      for (let y = ry + rh - 1; y >= ry; y--) {
        const m = this.inBounds(x, y) ? this.mat[this.idx(x, y)] : M.EMPTY;
        if (m === M.STONE || m === M.WOOD || m === M.METAL) h++;
        else break;
      }
      if (h > best) best = h;
    }
    return best;
  }
}
