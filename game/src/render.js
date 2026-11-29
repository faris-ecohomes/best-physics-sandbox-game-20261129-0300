// GritLab — everything the player sees.
// The grid is painted into a small offscreen image (one pixel per cell)
// and scaled up crisply, then bodies and challenge markers are drawn on
// top. No images are loaded: every material is coloured in code.

import { GRID_W, GRID_H, CELL, M, MATERIALS, ZONES } from './config.js';
import { speckle } from './rng.js';

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.off = document.createElement('canvas');
    this.off.width = GRID_W;
    this.off.height = GRID_H;
    this.offCtx = this.off.getContext('2d');
    this.image = this.offCtx.createImageData(GRID_W, GRID_H);
    this.shakeX = 0;
    this.shakeY = 0;
  }

  // Colour of one cell, with grain from speckle and a flicker for fire.
  cellColor(type, x, y, life, time) {
    const base = MATERIALS[type].color;
    const grain = speckle(x, y, type);
    let r = base[0];
    let g = base[1];
    let b = base[2];
    const jitter = (grain - 0.5) * 26;
    r += jitter;
    g += jitter;
    b += jitter;
    if (type === M.FIRE) {
      // Fresh flames burn yellow-white, old ones sink to deep red.
      const heat = Math.max(0, Math.min(1, life / 30));
      const flicker = Math.sin(time * 0.09 + x * 1.7 + y * 2.3) * 18;
      r = 255;
      g = 90 + heat * 140 + flicker;
      b = 20 + heat * 40;
    }
    if (type === M.LAVA) {
      const pulse = Math.sin(time * 0.05 + x * 0.6) * 14;
      r += pulse;
      g += pulse * 0.4;
    }
    if (type === M.WATER) {
      const wave = Math.sin(time * 0.04 + x * 0.35 + y * 0.2) * 10;
      b += wave;
      g += wave * 0.5;
    }
    if (type === M.STEAM) {
      return [216, 226, 232, 150];
    }
    return [Math.max(0, Math.min(255, r)), Math.max(0, Math.min(255, g)), Math.max(0, Math.min(255, b)), 255];
  }

  drawGrid(grid, time) {
    const data = this.image.data;
    for (let y = 0; y < GRID_H; y++) {
      for (let x = 0; x < GRID_W; x++) {
        const i = y * GRID_W + x;
        const type = grid.type[i];
        const o = i * 4;
        if (type === M.EMPTY) {
          data[o] = 14;
          data[o + 1] = 16;
          data[o + 2] = 24;
          data[o + 3] = 255;
          continue;
        }
        const [r, g, b, a] = this.cellColor(type, x, y, grid.life[i], time);
        data[o] = r;
        data[o + 1] = g;
        data[o + 2] = b;
        data[o + 3] = a;
      }
    }
    this.offCtx.putImageData(this.image, 0, 0);
    const ctx = this.ctx;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(this.off, 0, 0, GRID_W * CELL, GRID_H * CELL);
  }

  drawBodies(bodies) {
    const ctx = this.ctx;
    for (const body of bodies) {
      const px = body.x * CELL;
      const py = body.y * CELL;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(body.angle);
      if (body.kind === 'ball') {
        const r = body.r * CELL;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fillStyle = body.color;
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = 'rgba(0,0,0,0.45)';
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(-r * 0.35, -r * 0.4, r * 0.28, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255,255,255,0.35)';
        ctx.fill();
      } else {
        const w = body.w * CELL;
        const h = body.h * CELL;
        ctx.fillStyle = body.color;
        ctx.fillRect(-w / 2, -h / 2, w, h);
        ctx.lineWidth = 2;
        ctx.strokeStyle = 'rgba(0,0,0,0.5)';
        ctx.strokeRect(-w / 2, -h / 2, w, h);
        // Crate cross-brace or plank grain so boxes read as built things.
        ctx.beginPath();
        if (body.preset === 'crate') {
          ctx.moveTo(-w / 2, -h / 2);
          ctx.lineTo(w / 2, h / 2);
          ctx.moveTo(w / 2, -h / 2);
          ctx.lineTo(-w / 2, h / 2);
        } else {
          ctx.moveTo(-w / 2 + 3, 0);
          ctx.lineTo(w / 2 - 3, 0);
        }
        ctx.strokeStyle = 'rgba(0,0,0,0.35)';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  // Outlines for the challenge zones so the player can see the goals.
  drawZones(time) {
    const ctx = this.ctx;
    ctx.save();
    ctx.setLineDash([6, 5]);
    ctx.lineWidth = 2;

    // Tank basin, bottom right.
    const t = ZONES.tank;
    ctx.strokeStyle = '#59a7ff';
    ctx.strokeRect(t.x0 * CELL, t.y0 * CELL, (t.x1 - t.x0) * CELL, (t.y1 - t.y0) * CELL);
    ctx.setLineDash([]);
    ctx.fillStyle = '#9cc8ff';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText('TANK — fill with water', t.x0 * CELL + 6, t.y0 * CELL - 8);

    // Beacon platform, top centre, with a pulsing halo.
    const b = ZONES.beacon;
    const pulse = 10 + Math.sin(time * 0.08) * 4;
    ctx.beginPath();
    ctx.arc(b.x * CELL, b.y * CELL, pulse + 12, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255,190,60,0.8)';
    ctx.setLineDash([4, 4]);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#ffd166';
    ctx.fillText('BEACON', b.x * CELL - 26, b.y * CELL - pulse - 14);

    // Tower height line.
    const z = ZONES.tower;
    const lineY = (z.floorY - z.needHeight) * CELL;
    ctx.strokeStyle = 'rgba(255,90,90,0.9)';
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.moveTo(z.x0 * CELL, lineY);
    ctx.lineTo(z.x1 * CELL, lineY);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#ff8f8f';
    ctx.fillText('TOWER LINE — stack 5 above, then quake', z.x0 * CELL + 4, lineY - 8);
    ctx.restore();
  }

  draw(grid, bodies, time) {
    const ctx = this.ctx;
    ctx.save();
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.translate(this.shakeX, this.shakeY);
    this.drawGrid(grid, time);
    this.drawZones(time);
    this.drawBodies(bodies);
    ctx.restore();
  }
}
