// GritLab — mouse, touch, keyboard and toolbar input.
// Converts screen pixels to grid cells, paints or erases while a button
// is held, spawns bodies on click, and maps every hotkey. The game logic
// never touches the DOM directly; it only receives the callbacks here.

import { PAINT_TOOLS, BODY_TOOLS } from './config.js';

export class Input {
  constructor(canvas, handlers) {
    this.canvas = canvas;
    this.h = handlers;
    this.painting = false;
    this.erasing = false;
    this.lastSpawn = 0;
    this.bindPointer();
    this.bindKeys();
    this.bindToolbar();
  }

  // Screen position -> grid cell, honouring the canvas's drawn size.
  toCell(event) {
    const rect = this.canvas.getBoundingClientRect();
    const scaleX = this.canvas.width / rect.width;
    const scaleY = this.canvas.height / rect.height;
    const px = (event.clientX - rect.left) * scaleX;
    const py = (event.clientY - rect.top) * scaleY;
    return {
      x: Math.floor(px / 5),
      y: Math.floor(py / 5),
    };
  }

  bindPointer() {
    const canvas = this.canvas;

    canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    canvas.addEventListener('pointerdown', (e) => {
      canvas.setPointerCapture(e.pointerId);
      const cell = this.toCell(e);
      this.h.onFirstGesture();
      if (e.button === 2) {
        this.erasing = true;
        this.h.eraseAt(cell.x, cell.y);
      } else {
        this.painting = true;
        this.applyTool(cell.x, cell.y);
      }
    });

    canvas.addEventListener('pointermove', (e) => {
      if (!this.painting && !this.erasing) return;
      const cell = this.toCell(e);
      if (this.erasing) {
        this.h.eraseAt(cell.x, cell.y);
      } else {
        this.applyTool(cell.x, cell.y);
      }
    });

    const stop = () => {
      this.painting = false;
      this.erasing = false;
    };
    canvas.addEventListener('pointerup', stop);
    canvas.addEventListener('pointercancel', stop);
    canvas.addEventListener('pointerleave', stop);

    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.h.adjustBrush(e.deltaY < 0 ? 1 : -1);
    }, { passive: false });
  }

  // A click with a body tool drops a body; dragging with one keeps
  // dropping, throttled so the player cannot flood the world.
  applyTool(gx, gy) {
    const tool = this.h.currentTool();
    if (tool.startsWith('ball-') || tool === 'crate' || tool === 'plank') {
      const now = performance.now();
      if (now - this.lastSpawn < 130) return;
      this.lastSpawn = now;
      this.h.spawnAt(tool, gx, gy);
      return;
    }
    if (tool === 'eraser') {
      this.h.eraseAt(gx, gy);
      return;
    }
    this.h.paintAt(gx, gy);
  }

  bindKeys() {
    const toolKeys = {};
    for (const t of PAINT_TOOLS) toolKeys[t.key] = t.id;
    for (const t of BODY_TOOLS) toolKeys[t.key] = t.id;

    window.addEventListener('keydown', (e) => {
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
      const key = e.key.toLowerCase();
      if (toolKeys[key] !== undefined) {
        this.h.setTool(toolKeys[key]);
        return;
      }
      switch (key) {
        case ' ':
          e.preventDefault();
          this.h.action('pause');
          break;
        case 'g':
          this.h.action('flip');
          break;
        case 'k':
          this.h.action('quake');
          break;
        case 'x':
          this.h.action('clear');
          break;
        case 'v':
          this.h.setTool('eraser');
          break;
        case 's':
          this.h.action('sound');
          break;
        default:
          break;
      }
    });
  }

  // Wire the toolbar buttons and sliders that live in index.html.
  bindToolbar() {
    const doc = document;
    for (const btn of doc.querySelectorAll('[data-tool]')) {
      btn.addEventListener('click', () => this.h.setTool(btn.dataset.tool));
    }
    for (const btn of doc.querySelectorAll('[data-action]')) {
      btn.addEventListener('click', () => this.h.action(btn.dataset.action));
    }
    for (const btn of doc.querySelectorAll('[data-scene]')) {
      btn.addEventListener('click', () => this.h.action('scene:' + btn.dataset.scene));
    }
    const brush = doc.querySelector('#brush');
    if (brush) {
      brush.addEventListener('input', () => this.h.setBrush(Number(brush.value)));
    }
    const gravity = doc.querySelector('#gravity');
    if (gravity) {
      gravity.addEventListener('input', () => this.h.setGravity(Number(gravity.value) / 100));
    }
    const wind = doc.querySelector('#wind');
    if (wind) {
      wind.addEventListener('input', () => this.h.setWind(Number(wind.value) / 10));
    }
  }

  // Highlight the active tool button after a hotkey or click.
  static markActiveTool(toolId) {
    for (const btn of document.querySelectorAll('[data-tool]')) {
      btn.classList.toggle('active', btn.dataset.tool === String(toolId));
    }
  }
}
