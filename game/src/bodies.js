// bodies.js — one job: the rigid bodies that live on top of the powder grid.
// Balls bounce, crates stack, planks bridge. They fall under the same gravity
// as the particles, collide with each other, and shove particles aside as
// they sink through sand or splash through water.

import { CANVAS_W, CANVAS_H, PHYSICS, M } from './config.js';

let nextId = 1;

export function makeBall(x, y, r, kind) {
  return {
    id: nextId++, shape: 'ball', kind: kind || 'wood',
    x, y, r, vx: 0, vy: 0, angle: 0, angVel: 0,
    bounce: kind === 'rubber' ? 0.75 : kind === 'steel' ? 0.3 : PHYSICS.bounce,
    density: kind === 'steel' ? 2.2 : kind === 'rubber' ? 0.7 : 1,
  };
}

export function makeCrate(x, y, w, h) {
  return {
    id: nextId++, shape: 'box', kind: 'crate',
    x, y, w: w || 46, h: h || 46, vx: 0, vy: 0,
  };
}

export function makePlank(x, y, w) {
  return {
    id: nextId++, shape: 'box', kind: 'plank',
    x, y, w: w || 110, h: 12, vx: 0, vy: 0,
  };
}

// Push a body away from a point (explosions, quakes).
export function addImpulseTo(bodies, px, py, radius, power) {
  for (const b of bodies) {
    const dx = b.x - px;
    const dy = b.y - py;
    const d = Math.hypot(dx, dy) || 1;
    if (d > radius) continue;
    const f = power * (1 - d / radius);
    b.vx += (dx / d) * f;
    b.vy += (dy / d) * f - power * 0.4;
  }
}

function bodyBounds(b) {
  if (b.shape === 'ball') return { x: b.x - b.r, y: b.y - b.r, w: b.r * 2, h: b.r * 2 };
  return { x: b.x - b.w / 2, y: b.y - b.h / 2, w: b.w, h: b.h };
}

// A body sinking into powder or liquid shoves those particles aside.
function displaceParticles(grid, b, rng) {
  const bb = bodyBounds(b);
  const cell = 5;
  const x0 = Math.max(0, Math.floor(bb.x / cell));
  const x1 = Math.min(grid.w - 1, Math.floor((bb.x + bb.w) / cell));
  const y0 = Math.max(0, Math.floor(bb.y / cell));
  const y1 = Math.min(grid.h - 1, Math.floor((bb.y + bb.h) / cell));
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const m = grid.mat[grid.idx(x, y)];
      if (m === M.EMPTY || m === M.WALL || m === M.WOOD || m === M.STONE || m === M.METAL || m === M.ICE) continue;
      // Try to move the particle to a free neighbour, preferring up and out.
      const tries = [[0, -1], [1, -1], [-1, -1], [1, 0], [-1, 0], [0, 1]];
      for (const [dx, dy] of tries) {
        const nx = x + dx;
        const ny = y + dy;
        if (!grid.inBounds(nx, ny)) continue;
        if (grid.mat[grid.idx(nx, ny)] !== M.EMPTY) continue;
        grid.swap(x, y, nx, ny);
        break;
      }
    }
  }
  void rng;
}

// Solid grid materials a body can rest on. Powder, liquid and gas give way;
// timber, stone, metal, ice and wall hold a body's weight.
const SOLID = new Set([M.WALL, M.WOOD, M.STONE, M.METAL, M.ICE]);

// Push a body out of every solid grid cell it overlaps, so crates rest on
// shelves and balls roll along stone instead of falling through the yard.
function collideGrid(b, grid) {
  const cell = 5;
  if (b.shape === 'ball') {
    const bb = bodyBounds(b);
    const x0 = Math.max(0, Math.floor(bb.x / cell));
    const x1 = Math.min(grid.w - 1, Math.floor((bb.x + bb.w - 0.01) / cell));
    const y0 = Math.max(0, Math.floor(bb.y / cell));
    const y1 = Math.min(grid.h - 1, Math.floor((bb.y + bb.h - 0.01) / cell));
    for (let cy = y0; cy <= y1; cy++) {
      for (let cx = x0; cx <= x1; cx++) {
        if (!SOLID.has(grid.mat[grid.idx(cx, cy)])) continue;
        const rx = cx * cell;
        const ry = cy * cell;
        const nx = Math.max(rx, Math.min(b.x, rx + cell));
        const ny = Math.max(ry, Math.min(b.y, ry + cell));
        let dx = b.x - nx;
        let dy = b.y - ny;
        let d = Math.hypot(dx, dy);
        if (d >= b.r) continue;
        if (d === 0) { dx = 0; dy = -1; d = 1; }
        const ux = dx / d;
        const uy = dy / d;
        b.x += ux * (b.r - d);
        b.y += uy * (b.r - d);
        const vn = b.vx * ux + b.vy * uy;
        if (vn < 0) {
          if (vn > -0.8) {
            // Resting contact: kill the inward velocity, no bounce.
            b.vx -= vn * ux;
            b.vy -= vn * uy;
          } else {
            b.vx -= (1 + b.bounce) * vn * ux;
            b.vy -= (1 + b.bounce) * vn * uy;
          }
        }
      }
    }
    return;
  }
  // Box: resolve each overlapped solid cell along its smallest axis.
  for (let pass = 0; pass < 2; pass++) {
    const bb = bodyBounds(b);
    const x0 = Math.max(0, Math.floor(bb.x / cell));
    const x1 = Math.min(grid.w - 1, Math.floor((bb.x + bb.w - 0.01) / cell));
    const y0 = Math.max(0, Math.floor(bb.y / cell));
    const y1 = Math.min(grid.h - 1, Math.floor((bb.y + bb.h - 0.01) / cell));
    for (let cy = y0; cy <= y1; cy++) {
      for (let cx = x0; cx <= x1; cx++) {
        if (!SOLID.has(grid.mat[grid.idx(cx, cy)])) continue;
        const rx = cx * cell;
        const ry = cy * cell;
        const cur = bodyBounds(b);
        const ox = Math.min(cur.x + cur.w, rx + cell) - Math.max(cur.x, rx);
        const oy = Math.min(cur.y + cur.h, ry + cell) - Math.max(cur.y, ry);
        if (ox <= 0 || oy <= 0) continue;
        if (ox < oy) {
          b.x += (cur.x + cur.w / 2 < rx + cell / 2 ? -ox : ox);
          b.vx = 0;
        } else {
          const up = cur.y + cur.h / 2 < ry + cell / 2;
          b.y += up ? -oy : oy;
          b.vy = 0;
        }
      }
    }
  }
}

function collideWalls(b, gravityDir) {
  const floor = CANVAS_H;
  if (b.shape === 'ball') {
    if (b.x - b.r < 0) { b.x = b.r; b.vx = Math.abs(b.vx) * b.bounce; }
    if (b.x + b.r > CANVAS_W) { b.x = CANVAS_W - b.r; b.vx = -Math.abs(b.vx) * b.bounce; }
    if (gravityDir >= 0) {
      if (b.y + b.r > floor) { b.y = floor - b.r; b.vy = -Math.abs(b.vy) * b.bounce; b.angVel *= 0.6; }
      if (b.y - b.r < 0) { b.y = b.r; b.vy = Math.abs(b.vy) * b.bounce; }
    } else {
      if (b.y - b.r < 0) { b.y = b.r; b.vy = Math.abs(b.vy) * b.bounce; b.angVel *= 0.6; }
      if (b.y + b.r > floor) { b.y = floor - b.r; b.vy = -Math.abs(b.vy) * b.bounce; }
    }
  } else {
    const hw = b.w / 2;
    const hh = b.h / 2;
    if (b.x - hw < 0) { b.x = hw; b.vx = 0; }
    if (b.x + hw > CANVAS_W) { b.x = CANVAS_W - hw; b.vx = 0; }
    if (gravityDir >= 0) {
      if (b.y + hh > floor) { b.y = floor - hh; b.vy = 0; }
      if (b.y - hh < 0) { b.y = hh; b.vy = 0; }
    } else {
      if (b.y - hh < 0) { b.y = hh; b.vy = 0; }
      if (b.y + hh > floor) { b.y = floor - hh; b.vy = 0; }
    }
  }
}

function collidePair(a, b) {
  if (a.shape === 'ball' && b.shape === 'ball') {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const d = Math.hypot(dx, dy);
    const min = a.r + b.r;
    if (d === 0 || d >= min) return;
    const nx = dx / d;
    const ny = dy / d;
    const overlap = (min - d) / 2;
    const totalMass = a.density + b.density;
    a.x -= nx * overlap * (b.density / totalMass) * 2 * 0.5;
    a.y -= ny * overlap * (b.density / totalMass) * 2 * 0.5;
    b.x += nx * overlap * (a.density / totalMass) * 2 * 0.5;
    b.y += ny * overlap * (a.density / totalMass) * 2 * 0.5;
    const rvx = b.vx - a.vx;
    const rvy = b.vy - a.vy;
    const vn = rvx * nx + rvy * ny;
    if (vn < 0) {
      const e = Math.min(a.bounce, b.bounce);
      const j = (-(1 + e) * vn) / (1 / a.density + 1 / b.density);
      a.vx -= (j / a.density) * nx;
      a.vy -= (j / a.density) * ny;
      b.vx += (j / b.density) * nx;
      b.vy += (j / b.density) * ny;
    }
    return;
  }
  // Ball against box, or box against box: treat the box as an AABB.
  const ball = a.shape === 'ball' ? a : b.shape === 'ball' ? b : null;
  const box = ball === a ? b : a;
  if (ball) {
    const cx = Math.max(box.x - box.w / 2, Math.min(ball.x, box.x + box.w / 2));
    const cy = Math.max(box.y - box.h / 2, Math.min(ball.y, box.y + box.h / 2));
    const dx = ball.x - cx;
    const dy = ball.y - cy;
    const d = Math.hypot(dx, dy);
    if (d >= ball.r) return;
    const nx = d === 0 ? 0 : dx / d;
    const ny = d === 0 ? -1 : dy / d;
    ball.x += nx * (ball.r - d);
    ball.y += ny * (ball.r - d);
    const vn = ball.vx * nx + ball.vy * ny;
    if (vn < 0) {
      ball.vx -= (1 + ball.bounce) * vn * nx;
      ball.vy -= (1 + ball.bounce) * vn * ny;
      box.vy += vn * 0.12;
    }
    return;
  }
  // Box against box: separate along the smallest overlap axis.
  const ax = a.x - a.w / 2;
  const ay = a.y - a.h / 2;
  const bx = b.x - b.w / 2;
  const by = b.y - b.h / 2;
  const overlapX = Math.min(ax + a.w, bx + b.w) - Math.max(ax, bx);
  const overlapY = Math.min(ay + a.h, by + b.h) - Math.max(ay, by);
  if (overlapX <= 0 || overlapY <= 0) return;
  if (overlapX < overlapY) {
    const push = overlapX / 2 * (a.x < b.x ? -1 : 1);
    a.x += push;
    b.x -= push;
    const avg = (a.vx + b.vx) / 2;
    a.vx = avg;
    b.vx = avg;
  } else {
    const push = overlapY / 2 * (a.y < b.y ? -1 : 1);
    a.y += push;
    b.y -= push;
    if (a.y < b.y) {
      a.vy = 0;
      b.vy = Math.max(0, b.vy);
    } else {
      b.vy = 0;
      a.vy = Math.max(0, a.vy);
    }
  }
}

// One physics step for every body. ctx: { grid, rng, gravity (signed),
// wind, gravityDir }.
export function stepBodies(bodies, ctx) {
  const g = ctx.gravity * ctx.gravityDir;
  for (const b of bodies) {
    b.vy += g;
    b.vx += ctx.wind * PHYSICS.windForce;
    b.vx *= PHYSICS.airDrag;
    b.vy = Math.max(-PHYSICS.maxFall, Math.min(PHYSICS.maxFall, b.vy));
    b.x += b.vx;
    b.y += b.vy;
    if (b.shape === 'ball') {
      b.angle += b.angVel;
      b.angVel = b.vx * 0.02;
    }
    collideWalls(b, ctx.gravityDir);
    collideGrid(b, ctx.grid);
  }
  for (let i = 0; i < bodies.length; i++) {
    for (let j = i + 1; j < bodies.length; j++) {
      collidePair(bodies[i], bodies[j]);
    }
  }
  for (const b of bodies) {
    collideWalls(b, ctx.gravityDir);
    collideGrid(b, ctx.grid);
    displaceParticles(ctx.grid, b, ctx.rng);
  }
  // Drop bodies that somehow left the yard.
  for (let i = bodies.length - 1; i >= 0; i--) {
    const b = bodies[i];
    if (b.y < -200 || b.y > CANVAS_H + 200 || b.x < -200 || b.x > CANVAS_W + 200) {
      bodies.splice(i, 1);
    }
  }
}
