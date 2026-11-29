// GritLab — the cellular grid that holds every grain of the sandbox.
// Cells are flat typed arrays; one simulation step sweeps bottom-up so
// falling material settles naturally, and a per-frame stamp stops a cell
// from being moved twice in the same step.

import { GRID_W, GRID_H, M, KIND, MATERIALS } from './config.js';
import { updateCell } from './materials.js';

export class SandGrid {
  constructor(width = GRID_W, height = GRID_H) {
    this.w = width;
    this.h = height;
    this.type = new Uint8Array(width * height);
    this.life = new Uint8Array(width * height);
    this.stamp = new Int32Array(width * height);
    this.frame = 0;
    this.counts = new Int32Array(17);
  }

  idx(x, y) {
    return y * this.w + x;
  }

  inside(x, y) {
    return x >= 0 && y >= 0 && x < this.w && y < this.h;
  }

  get(x, y) {
    if (!this.inside(x, y)) return M.WALL;
    return this.type[this.idx(x, y)];
  }

  getLife(x, y) {
    if (!this.inside(x, y)) return 0;
    return this.life[this.idx(x, y)];
  }

  set(x, y, type, life = 0) {
    if (!this.inside(x, y)) return;
    const i = this.idx(x, y);
    this.type[i] = type;
    this.life[i] = life;
    this.stamp[i] = this.frame;
  }

  clearCell(x, y) {
    if (!this.inside(x, y)) return;
    const i = this.idx(x, y);
    this.type[i] = M.EMPTY;
    this.life[i] = 0;
  }

  isEmpty(x, y) {
    return this.inside(x, y) && this.type[this.idx(x, y)] === M.EMPTY;
  }

  kindAt(x, y) {
    if (!this.inside(x, y)) return KIND.SOLID;
    return MATERIALS[this.type[this.idx(x, y)]].kind;
  }

  isSolidAt(x, y) {
    return this.kindAt(x, y) === KIND.SOLID;
  }

  densityAt(x, y) {
    if (!this.inside(x, y)) return 99;
    return MATERIALS[this.type[this.idx(x, y)]].density;
  }

  // Swap the contents of two cells, keeping their life values.
  swap(x1, y1, x2, y2) {
    if (!this.inside(x1, y1) || !this.inside(x2, y2)) return false;
    const a = this.idx(x1, y1);
    const b = this.idx(x2, y2);
    const t = this.type[a];
    this.type[a] = this.type[b];
    this.type[b] = t;
    const l = this.life[a];
    this.life[a] = this.life[b];
    this.life[b] = l;
    this.stamp[a] = this.frame;
    this.stamp[b] = this.frame;
    return true;
  }

  // Move a cell's contents into an empty neighbour.
  moveTo(x, y, nx, ny) {
    if (!this.isEmpty(nx, ny)) return false;
    const a = this.idx(x, y);
    const b = this.idx(nx, ny);
    this.type[b] = this.type[a];
    this.life[b] = this.life[a];
    this.type[a] = M.EMPTY;
    this.life[a] = 0;
    this.stamp[b] = this.frame;
    return true;
  }

  // Paint a filled disc of one material, used by the brush and by scenes.
  disc(cx, cy, radius, type, life = 0) {
    const r = Math.max(0, Math.round(radius));
    for (let y = cy - r; y <= cy + r; y++) {
      for (let x = cx - r; x <= cx + r; x++) {
        const dx = x - cx;
        const dy = y - cy;
        if (dx * dx + dy * dy <= r * r + r) {
          if (this.inside(x, y)) this.set(x, y, type, life);
        }
      }
    }
  }

  // Fill a rectangle of cells with one material.
  rect(x0, y0, x1, y1, type, life = 0) {
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        if (this.inside(x, y)) this.set(x, y, type, life);
      }
    }
  }

  // Count cells of one type inside a rectangle (inclusive bounds).
  countIn(type, x0, y0, x1, y1) {
    let n = 0;
    const ax = Math.max(0, x0);
    const ay = Math.max(0, y0);
    const bx = Math.min(this.w - 1, x1);
    const by = Math.min(this.h - 1, y1);
    for (let y = ay; y <= by; y++) {
      for (let x = ax; x <= bx; x++) {
        if (this.type[this.idx(x, y)] === type) n++;
      }
    }
    return n;
  }

  // Count every material once; cheap enough to run a few times a second.
  recount() {
    this.counts.fill(0);
    for (let i = 0; i < this.type.length; i++) {
      this.counts[this.type[i]]++;
    }
    return this.counts;
  }

  // One full simulation step. fx carries the world effects the cells can
  // trigger: explode(x, y, radius), ignite(x, y) and quake handling.
  step(rng, fx) {
    this.frame++;
    for (let y = this.h - 1; y >= 0; y--) {
      const dir = rng.side();
      const start = dir > 0 ? 0 : this.w - 1;
      const end = dir > 0 ? this.w : -1;
      for (let x = start; x !== end; x += dir) {
        const i = this.idx(x, y);
        if (this.stamp[i] === this.frame) continue;
        const t = this.type[i];
        if (t === M.EMPTY) continue;
        this.stamp[i] = this.frame;
        updateCell(this, x, y, t, rng, fx);
      }
    }
  }

  // Radial blast: clear cells, leave fire and ash, and return how many
  // cells were removed so the caller can scale sound and shake.
  blast(cx, cy, radius) {
    let removed = 0;
    for (let y = cy - radius; y <= cy + radius; y++) {
      for (let x = cx - radius; x <= cx + radius; x++) {
        if (!this.inside(x, y)) continue;
        const dx = x - cx;
        const dy = y - cy;
        if (dx * dx + dy * dy > radius * radius) continue;
        const t = this.type[this.idx(x, y)];
        if (t === M.WALL || t === M.EMPTY) continue;
        removed++;
        if (dx * dx + dy * dy < 4) {
          this.set(x, y, M.FIRE, 20);
        } else if (t === M.WOOD || t === M.PLANT) {
          this.set(x, y, M.ASH, 0);
        } else {
          this.clearCell(x, y);
        }
      }
    }
    return removed;
  }
}
