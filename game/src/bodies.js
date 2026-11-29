// GritLab — rigid bodies: bouncy balls, stackable crates and planks.
// They fall, bounce, stack on solid grid structures, collide with each
// other, float a little in water, and shove loose particles aside as they
// push through sand or splash through a pool.

import { M } from './config.js';

// Body material presets: restitution (bounciness), density (how hard it
// sinks and how much it weighs in a collision), colour and size.
export const BODY_PRESETS = {
  'ball-rubber': { kind: 'ball', r: 3.4, rest: 0.72, density: 1.0, color: '#e5484d' },
  'ball-wood': { kind: 'ball', r: 3.8, rest: 0.42, density: 1.4, color: '#c08a4e' },
  'ball-steel': { kind: 'ball', r: 3.2, rest: 0.25, density: 3.2, color: '#9aa7b5' },
  crate: { kind: 'box', w: 7, h: 7, rest: 0.12, density: 1.8, color: '#b07a3e' },
  plank: { kind: 'box', w: 14, h: 2.4, rest: 0.18, density: 1.2, color: '#8a6a42' },
};

let nextId = 1;

export class Body {
  constructor(presetId, gx, gy) {
    const p = BODY_PRESETS[presetId];
    this.id = nextId++;
    this.preset = presetId;
    this.kind = p.kind;
    this.x = gx;
    this.y = gy;
    this.vx = 0;
    this.vy = 0;
    this.r = p.r || 0;
    this.w = p.w || 0;
    this.h = p.h || 0;
    this.rest = p.rest;
    this.density = p.density;
    this.color = p.color;
    this.angle = 0;
    this.spin = 0;
    this.grounded = false;
    this.sleep = 0;
  }

  halfW() {
    return this.kind === 'ball' ? this.r : this.w / 2;
  }

  halfH() {
    return this.kind === 'ball' ? this.r : this.h / 2;
  }

  mass() {
    if (this.kind === 'ball') return this.density * this.r * this.r;
    return this.density * this.w * this.h;
  }
}

export function spawnBody(list, presetId, gx, gy) {
  if (list.length >= 60) list.shift();
  const body = new Body(presetId, gx, gy);
  list.push(body);
  return body;
}

// Push a body out of any solid grid cell it overlaps. Circles resolve
// against the nearest point of each cell; boxes resolve axis by axis.
function collideGrid(body, grid) {
  const hw = body.halfW();
  const hh = body.halfH();
  const x0 = Math.floor(body.x - hw);
  const x1 = Math.floor(body.x + hw);
  const y0 = Math.floor(body.y - hh);
  const y1 = Math.floor(body.y + hh);
  body.grounded = false;

  for (let cy = y0; cy <= y1; cy++) {
    for (let cx = x0; cx <= x1; cx++) {
      if (!grid.isSolidAt(cx, cy)) continue;
      if (body.kind === 'ball') {
        const nx = Math.max(cx, Math.min(body.x, cx + 1));
        const ny = Math.max(cy, Math.min(body.y, cy + 1));
        let dx = body.x - nx;
        let dy = body.y - ny;
        let d = Math.hypot(dx, dy);
        if (d >= body.r) continue;
        if (d < 0.001) {
          dx = 0;
          dy = -1;
          d = 1;
        }
        const push = body.r - d;
        const ux = dx / d;
        const uy = dy / d;
        body.x += ux * push;
        body.y += uy * push;
        const vn = body.vx * ux + body.vy * uy;
        if (vn < 0) {
          body.vx -= (1 + body.rest) * vn * ux;
          body.vy -= (1 + body.rest) * vn * uy;
          if (uy < -0.6 && body.vy < 0.5) body.grounded = true;
        }
      } else {
        // Box: resolve on the axis of least penetration.
        const ox = Math.min(body.x + hw, cx + 1) - Math.max(body.x - hw, cx);
        const oy = Math.min(body.y + hh, cy + 1) - Math.max(body.y - hh, cy);
        if (ox <= 0 || oy <= 0) continue;
        if (ox < oy) {
          body.x += body.x < cx + 0.5 ? -ox : ox;
          body.vx = -body.vx * body.rest;
        } else {
          body.y += body.y < cy + 0.5 ? -oy : oy;
          if (body.vy > 0) body.grounded = true;
          body.vy = body.vy > 0 ? 0 : -body.vy * body.rest;
          body.angle *= 0.8;
        }
      }
    }
  }
  // Keep bodies inside the world.
  if (body.x - hw < 0) { body.x = hw; body.vx = Math.abs(body.vx) * body.rest; }
  if (body.x + hw > grid.w) { body.x = grid.w - hw; body.vx = -Math.abs(body.vx) * body.rest; }
  if (body.y - hh < 0) { body.y = hh; body.vy = Math.abs(body.vy) * body.rest; }
  if (body.y + hh > grid.h) {
    body.y = grid.h - hh;
    if (body.vy > 0) body.grounded = true;
    body.vy = -Math.abs(body.vy) * body.rest;
    if (Math.abs(body.vy) < 0.4) body.vy = 0;
  }
}

// Simple pairwise impulses between bodies.
function collideBodies(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  if (a.kind === 'ball' && b.kind === 'ball') {
    const dist = Math.hypot(dx, dy);
    const min = a.r + b.r;
    if (dist >= min || dist < 0.001) return;
    const ux = dx / dist;
    const uy = dy / dist;
    const overlap = min - dist;
    const total = a.mass() + b.mass();
    a.x -= ux * overlap * (b.mass() / total);
    a.y -= uy * overlap * (b.mass() / total);
    b.x += ux * overlap * (a.mass() / total);
    b.y += uy * overlap * (a.mass() / total);
    const rvn = (b.vx - a.vx) * ux + (b.vy - a.vy) * uy;
    if (rvn < 0) {
      const rest = Math.min(a.rest, b.rest);
      const impulse = (-(1 + rest) * rvn) / (1 / a.mass() + 1 / b.mass());
      a.vx -= impulse * ux / a.mass();
      a.vy -= impulse * uy / a.mass();
      b.vx += impulse * ux / b.mass();
      b.vy += impulse * uy / b.mass();
    }
    return;
  }
  // Everything else resolves as overlapping rectangles.
  const overlapX = (a.halfW() + b.halfW()) - Math.abs(dx);
  const overlapY = (a.halfH() + b.halfH()) - Math.abs(dy);
  if (overlapX <= 0 || overlapY <= 0) return;
  const total = a.mass() + b.mass();
  if (overlapX < overlapY) {
    const s = dx >= 0 ? 1 : -1;
    a.x -= s * overlapX * (b.mass() / total);
    b.x += s * overlapX * (a.mass() / total);
    const avg = (a.vx + b.vx) / 2;
    a.vx = avg - (a.vx - avg) * a.rest;
    b.vx = avg - (b.vx - avg) * b.rest;
  } else {
    const s = dy >= 0 ? 1 : -1;
    a.y -= s * overlapY * (b.mass() / total);
    b.y += s * overlapY * (a.mass() / total);
    if (s > 0 && a.vy > 0) a.grounded = true;
    if (s < 0 && b.vy > 0) b.grounded = true;
    const avg = (a.vy + b.vy) / 2;
    a.vy = avg - (a.vy - avg) * a.rest;
    b.vy = avg - (b.vy - avg) * b.rest;
  }
}

// Shove loose particles out of the body's way so a steel ball sinks
// through sand instead of hovering on it, and a crate splashes through
// water instead of stopping dead.
function shoveParticles(body, grid, rng) {
  const hw = body.halfW();
  const hh = body.halfH();
  const x0 = Math.floor(body.x - hw);
  const x1 = Math.floor(body.x + hw);
  const y0 = Math.floor(body.y - hh);
  const y1 = Math.floor(body.y + hh);
  const speed = Math.hypot(body.vx, body.vy);
  if (speed < 0.15) return;
  for (let cy = y0; cy <= y1; cy++) {
    for (let cx = x0; cx <= x1; cx++) {
      if (!grid.inside(cx, cy)) continue;
      const t = grid.get(cx, cy);
      if (t === M.EMPTY) continue;
      if (grid.isSolidAt(cx, cy)) continue;
      // Try to push the particle to a free neighbour outside the body.
      const tries = [
        [cx + (body.vx >= 0 ? 1 : -1), cy],
        [cx, cy - 1],
        [cx + 1, cy],
        [cx - 1, cy],
        [cx, cy + 1],
      ];
      for (const [nx, ny] of tries) {
        if (!grid.isEmpty(nx, ny)) continue;
        if (nx >= x0 && nx <= x1 && ny >= y0 && ny <= y1) continue;
        grid.moveTo(cx, cy, nx, ny);
        break;
      }
    }
  }
}

// One physics step for every body. dt is in simulation seconds.
export function stepBodies(list, grid, dt, gravity, rng) {
  const g = 34 * gravity;
  for (const body of list) {
    const centre = grid.get(Math.floor(body.x), Math.floor(body.y));
    // Buoyancy: water and oil push light bodies back up.
    let buoy = 0;
    if (centre === M.WATER || centre === M.OIL) {
      buoy = (3.4 - body.density) * 26;
    }
    body.vy += (g - buoy) * dt;
    body.vx *= 0.995;
    body.vy *= 0.995;
    if (Math.abs(body.vx) < 0.02) body.vx = 0;
    body.x += body.vx * dt;
    body.y += body.vy * dt;
    body.angle += body.spin * dt;
    body.spin *= 0.9;
    body.angle *= 0.98;
    collideGrid(body, grid);
    shoveParticles(body, grid, rng);
    if (body.grounded && Math.abs(body.vy) < 0.3 && Math.abs(body.vx) < 0.3) {
      body.sleep++;
    } else {
      body.sleep = 0;
    }
  }
  for (let i = 0; i < list.length; i++) {
    for (let j = i + 1; j < list.length; j++) {
      collideBodies(list[i], list[j]);
    }
  }
}

// Radial impulse from an explosion: bodies fly away from the blast.
export function applyBlast(list, cx, cy, radius, power) {
  for (const body of list) {
    const dx = body.x - cx;
    const dy = body.y - cy;
    const d = Math.hypot(dx, dy);
    if (d > radius + 4 || d < 0.01) continue;
    const fall = 1 - d / (radius + 4);
    const push = power * fall;
    body.vx += (dx / d) * push;
    body.vy += (dy / d) * push - push * 0.4;
    body.spin += (Math.random() - 0.5) * 6;
    body.sleep = 0;
  }
}
