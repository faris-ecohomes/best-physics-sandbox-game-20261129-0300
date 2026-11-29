// render.js — one job: draw the yard on the canvas.
// The look is a warm workshop at dusk: dark timber background, glowing fire
// and lava, glossy water, and crisp outlines on the built structures.

import { CELL, GRID_W, GRID_H, M, MATERIALS, ZONES, CANVAS_W, CANVAS_H } from './config.js';

// Pre-rendered background gradient (built once, blitted every frame).
let background = null;

function buildBackground() {
  const c = document.createElement('canvas');
  c.width = CANVAS_W;
  c.height = CANVAS_H;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, CANVAS_H);
  grad.addColorStop(0, '#241f1a');
  grad.addColorStop(0.6, '#1c1915');
  grad.addColorStop(1, '#161310');
  g.fillStyle = grad;
  g.fillRect(0, 0, CANVAS_W, CANVAS_H);
  // Faint workshop floorboards along the bottom.
  g.strokeStyle = 'rgba(255,255,255,0.03)';
  g.lineWidth = 1;
  for (let y = CANVAS_H - 120; y < CANVAS_H; y += 24) {
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(CANVAS_W, y);
    g.stroke();
  }
  // Vignette.
  const v = g.createRadialGradient(
    CANVAS_W / 2, CANVAS_H / 2, CANVAS_H * 0.35,
    CANVAS_W / 2, CANVAS_H / 2, CANVAS_H * 0.85,
  );
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(1, 'rgba(0,0,0,0.35)');
  g.fillStyle = v;
  g.fillRect(0, 0, CANVAS_W, CANVAS_H);
  return c;
}

function cellColor(m, shade, aux) {
  const def = MATERIALS[m];
  if (!def) return '#000';
  let [r, g, b] = def.color;
  const s = shade - (def.spread >> 1);
  r = Math.max(0, Math.min(255, r + s));
  g = Math.max(0, Math.min(255, g + s));
  b = Math.max(0, Math.min(255, b + s));
  if (m === M.FIRE) {
    // Young flame is bright yellow-white, old flame deep red.
    const t = aux / 26;
    if (t > 0.6) { r = 255; g = 210; b = 80; }
    else if (t > 0.3) { r = 255; g = 140; b = 40; }
    else { r = 220; g = 60; b = 20; }
  }
  if (m === M.LAVA) {
    const t = (shade % 7) / 7;
    r = 255;
    g = Math.floor(60 + t * 90);
    b = 10;
  }
  if (m === M.WATER) {
    // A lighter glint on the surface of a pool.
    if (shade > def.spread - 3) { r = 110; g = 180; b = 235; }
  }
  return `rgb(${r},${g},${b})`;
}

function drawZones(ctx, challenges, now) {
  // Tank: metal rim and a dashed waterline target.
  const t = ZONES.tank;
  ctx.strokeStyle = '#c8ccd4';
  ctx.lineWidth = 3;
  ctx.strokeRect(t.x * CELL - 8, t.y * CELL - 4, t.w * CELL + 16, t.h * CELL + 8);
  ctx.setLineDash([6, 6]);
  ctx.strokeStyle = 'rgba(120,190,255,0.55)';
  ctx.lineWidth = 2;
  const halfY = (t.y + t.h / 2) * CELL;
  ctx.beginPath();
  ctx.moveTo(t.x * CELL, halfY);
  ctx.lineTo((t.x + t.w) * CELL, halfY);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = 'rgba(200,220,255,0.85)';
  ctx.font = 'bold 12px sans-serif';
  ctx.fillText('TANK — fill to the line', t.x * CELL + 4, t.y * CELL - 10);

  // Shelf: a timber platform; keep the label short so the tower never covers it.
  const s = ZONES.shelf;
  ctx.fillStyle = '#6b4a26';
  ctx.fillRect(s.x * CELL, s.y * CELL, s.w * CELL, s.h * CELL);
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = 'bold 12px sans-serif';
  ctx.fillText('SHELF', (s.x + s.w) * CELL - 48, s.y * CELL - 10);

  // Beacon: a brazier that glows while lit.
  const b = ZONES.beacon;
  const lit = challenges[1] && challenges[1].litSeconds > 0;
  const glow = lit ? 0.5 + 0.4 * Math.sin(now / 160) : 0.12;
  const gx = (b.x + b.w / 2) * CELL;
  const gy = (b.y + b.h / 2) * CELL;
  const radial = ctx.createRadialGradient(gx, gy, 4, gx, gy, 70);
  radial.addColorStop(0, `rgba(255,170,60,${glow})`);
  radial.addColorStop(1, 'rgba(255,170,60,0)');
  ctx.fillStyle = radial;
  ctx.fillRect(gx - 70, gy - 70, 140, 140);
  ctx.fillStyle = '#3a3f4a';
  ctx.beginPath();
  ctx.moveTo(b.x * CELL, (b.y + b.h) * CELL);
  ctx.lineTo((b.x + b.w) * CELL, (b.y + b.h) * CELL);
  ctx.lineTo((b.x + b.w - 3) * CELL, (b.y + b.h + 3) * CELL);
  ctx.lineTo((b.x + 3) * CELL, (b.y + b.h + 3) * CELL);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = 'bold 12px sans-serif';
  ctx.fillText('BEACON — keep it lit', b.x * CELL - 14, b.y * CELL - 10);
}

function drawBody(ctx, b) {
  if (b.shape === 'ball') {
    const grad = ctx.createRadialGradient(
      b.x - b.r * 0.35, b.y - b.r * 0.4, b.r * 0.1, b.x, b.y, b.r,
    );
    if (b.kind === 'steel') {
      grad.addColorStop(0, '#e8edf2');
      grad.addColorStop(0.6, '#9aa4b0');
      grad.addColorStop(1, '#5c6672');
    } else if (b.kind === 'rubber') {
      grad.addColorStop(0, '#ff8a7a');
      grad.addColorStop(0.6, '#d94f3d');
      grad.addColorStop(1, '#8f2f24');
    } else {
      grad.addColorStop(0, '#e8b06a');
      grad.addColorStop(0.6, '#b57e35');
      grad.addColorStop(1, '#7a5220');
    }
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 2;
    ctx.stroke();
    // A spoke so spin is visible.
    ctx.strokeStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.moveTo(b.x, b.y);
    ctx.lineTo(b.x + Math.cos(b.angle) * b.r * 0.8, b.y + Math.sin(b.angle) * b.r * 0.8);
    ctx.stroke();
    return;
  }
  // Box: crate or plank, timber with a darker frame and nails.
  const x = b.x - b.w / 2;
  const y = b.y - b.h / 2;
  ctx.fillStyle = b.kind === 'plank' ? '#a8763e' : '#c08a4a';
  ctx.fillRect(x, y, b.w, b.h);
  ctx.strokeStyle = '#6b4a26';
  ctx.lineWidth = 3;
  ctx.strokeRect(x + 1.5, y + 1.5, b.w - 3, b.h - 3);
  ctx.strokeStyle = 'rgba(107,74,38,0.8)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + b.w, y + b.h);
  ctx.moveTo(x + b.w, y);
  ctx.lineTo(x, y + b.h);
  ctx.stroke();
}

export function drawWorld(ctx, grid, bodies, challenges, now) {
  if (!background) background = buildBackground();
  ctx.drawImage(background, 0, 0);
  drawZones(ctx, challenges, now);
  // Particles, cell by cell. Only non-empty cells draw.
  for (let y = 0; y < GRID_H; y++) {
    for (let x = 0; x < GRID_W; x++) {
      const i = y * GRID_W + x;
      const m = grid.mat[i];
      if (m === M.EMPTY) continue;
      ctx.fillStyle = cellColor(m, grid.shade[i], grid.aux[i]);
      ctx.fillRect(x * CELL, y * CELL, CELL, CELL);
    }
  }
  for (const b of bodies) drawBody(ctx, b);
}

// The aiming ring and brush preview under the cursor.
export function drawCursor(ctx, px, py, radiusCells, toolName) {
  const r = radiusCells * CELL;
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(px, py, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.font = 'bold 12px sans-serif';
  ctx.fillText(toolName, px + r + 8, py + 4);
}
