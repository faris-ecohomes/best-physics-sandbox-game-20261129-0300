// input.js — one job: mouse, keyboard and toolbar input.
// It translates pointer and key events into game actions and keeps the
// toolbar's selected states in sync. It owns no simulation state itself.

import { M, MATERIALS, PAINTABLE, BODY_TOOLS, CELL } from './config.js';
import { makeBall, makeCrate, makePlank } from './bodies.js';

// Build the material palette buttons inside #materials.
export function buildPalette(container, game) {
  container.innerHTML = '';
  for (const entry of PAINTABLE) {
    const def = MATERIALS[entry.id];
    const btn = document.createElement('button');
    btn.className = 'mat-btn';
    btn.dataset.material = String(entry.id);
    const [r, g, b] = def.color;
    btn.innerHTML =
      `<span class="swatch" style="background: rgb(${r},${g},${b})"></span>` +
      `<span class="mat-name">${def.name}</span>` +
      `<span class="mat-key">${entry.key.toUpperCase()}</span>`;
    btn.addEventListener('click', () => {
      game.selectedMaterial = entry.id;
      game.selectedTool = 'paint';
      refreshToolbar(game);
    });
    container.appendChild(btn);
  }
  for (const tool of BODY_TOOLS) {
    const btn = document.createElement('button');
    btn.className = 'mat-btn tool-btn';
    btn.dataset.tool = tool.id;
    btn.innerHTML =
      `<span class="swatch tool-glyph">${tool.id === 'ball' ? '●' : tool.id === 'crate' ? '■' : '▬'}</span>` +
      `<span class="mat-name">${tool.name}</span>` +
      `<span class="mat-key">${tool.key.toUpperCase()}</span>`;
    btn.addEventListener('click', () => {
      game.selectedTool = tool.id;
      refreshToolbar(game);
    });
    container.appendChild(btn);
  }
  const erase = document.createElement('button');
  erase.className = 'mat-btn tool-btn';
  erase.dataset.tool = 'erase';
  erase.innerHTML =
    `<span class="swatch tool-glyph">✕</span><span class="mat-name">Eraser</span><span class="mat-key">E</span>`;
  erase.addEventListener('click', () => {
    game.selectedTool = 'erase';
    refreshToolbar(game);
  });
  container.appendChild(erase);
}

export function refreshToolbar(game) {
  document.querySelectorAll('#materials .mat-btn').forEach((btn) => {
    const mat = btn.dataset.material;
    const tool = btn.dataset.tool;
    const active =
      (mat !== undefined && game.selectedTool === 'paint' && Number(mat) === game.selectedMaterial) ||
      (tool !== undefined && game.selectedTool === tool);
    btn.classList.toggle('selected', !!active);
  });
  const brushLabel = document.getElementById('brush-value');
  if (brushLabel) brushLabel.textContent = `${game.brush}px`;
  const pauseBtn = document.getElementById('btn-pause');
  if (pauseBtn) pauseBtn.textContent = game.paused ? '▶ Resume' : '⏸ Pause';
}

function canvasPos(canvas, event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: event.clientX - rect.left,
    y: event.clientY - rect.top,
  };
}

function spawnBody(game, x, y) {
  const tool = game.selectedTool;
  if (tool === 'ball') {
    const kinds = ['wood', 'rubber', 'steel'];
    const kind = kinds[game.rng.int(kinds.length)];
    game.bodies.push(makeBall(x, y, 14 + game.rng.int(12), kind));
    game.audio.pop();
  } else if (tool === 'crate') {
    game.bodies.push(makeCrate(x, y));
    game.audio.thud();
  } else if (tool === 'plank') {
    game.bodies.push(makePlank(x, y));
    game.audio.thud();
  }
}

// Wire canvas pointer + keyboard + toolbar buttons. `game` is the shared
// state object owned by main.js.
export function bindInput(canvas, game) {
  let painting = false;
  let eraseMode = false;

  function paintAt(event) {
    const p = canvasPos(canvas, event);
    const cx = Math.floor(p.x / CELL);
    const cy = Math.floor(p.y / CELL);
    const material = eraseMode || game.selectedTool === 'erase' ? M.EMPTY : game.selectedMaterial;
    const painted = game.grid.paint(cx, cy, game.brush, material, game.rng);
    if (painted > 0 && material === M.WATER) game.audio.splash();
    if (painted > 0 && material === M.FIRE) game.audio.crackle();
    game.cursor = { x: p.x, y: p.y };
  }

  canvas.addEventListener('pointerdown', (event) => {
    game.audio.unlock();
    canvas.setPointerCapture(event.pointerId);
    const p = canvasPos(canvas, event);
    game.cursor = { x: p.x, y: p.y };
    if (event.button === 2) {
      eraseMode = true;
      painting = true;
      paintAt(event);
      return;
    }
    if (game.selectedTool === 'ball' || game.selectedTool === 'crate' || game.selectedTool === 'plank') {
      spawnBody(game, p.x, p.y);
      return;
    }
    painting = true;
    paintAt(event);
  });

  canvas.addEventListener('pointermove', (event) => {
    const p = canvasPos(canvas, event);
    game.cursor = { x: p.x, y: p.y };
    if (painting) paintAt(event);
  });

  canvas.addEventListener('pointerup', () => {
    painting = false;
    eraseMode = false;
  });

  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  window.addEventListener('keydown', (event) => {
    if (event.target && (event.target.tagName === 'INPUT' || event.target.tagName === 'TEXTAREA')) return;
    const key = event.key.toLowerCase();
    const paint = PAINTABLE.find((e) => e.key === key);
    if (paint) {
      game.selectedMaterial = paint.id;
      game.selectedTool = 'paint';
      refreshToolbar(game);
      return;
    }
    const tool = BODY_TOOLS.find((t) => t.key === key);
    if (tool) {
      game.selectedTool = tool.id;
      refreshToolbar(game);
      return;
    }
    if (key === 'e') {
      game.selectedTool = 'erase';
      refreshToolbar(game);
    } else if (key === ' ') {
      event.preventDefault();
      game.paused = !game.paused;
      refreshToolbar(game);
    } else if (key === 'g') {
      game.flipGravity();
    } else if (key === 'q') {
      game.quake();
    } else if (key === 'x') {
      game.clearYard();
    } else if (key === '[') {
      game.brush = Math.max(1, game.brush - 1);
      refreshToolbar(game);
    } else if (key === ']') {
      game.brush = Math.min(12, game.brush + 1);
      refreshToolbar(game);
    }
  });

  // Toolbar buttons and sliders.
  const wire = (id, fn) => {
    const el = document.getElementById(id);
    if (el) el.addEventListener('click', fn);
  };
  wire('btn-quake', () => game.quake());
  wire('btn-flip', () => game.flipGravity());
  wire('btn-pause', () => {
    game.paused = !game.paused;
    refreshToolbar(game);
  });
  wire('btn-clear', () => game.clearYard());
  wire('btn-mute', () => {
    const muted = game.audio.toggleMute();
    const el = document.getElementById('btn-mute');
    if (el) el.textContent = muted ? '🔇 Muted' : '🔊 Sound';
  });
  wire('btn-help', () => {
    const el = document.getElementById('help-panel');
    if (el) el.classList.toggle('open');
  });

  const gravitySlider = document.getElementById('gravity-slider');
  if (gravitySlider) {
    gravitySlider.addEventListener('input', () => {
      game.gravityScale = Number(gravitySlider.value);
      const label = document.getElementById('gravity-value');
      if (label) label.textContent = `${game.gravityScale.toFixed(1)}×`;
    });
  }
  const windSlider = document.getElementById('wind-slider');
  if (windSlider) {
    windSlider.addEventListener('input', () => {
      game.wind = Number(windSlider.value);
      const label = document.getElementById('wind-value');
      if (label) label.textContent = game.wind > 0 ? `→ ${game.wind.toFixed(1)}` : game.wind < 0 ? `← ${(-game.wind).toFixed(1)}` : 'calm';
    });
  }
  const brushSlider = document.getElementById('brush-slider');
  if (brushSlider) {
    brushSlider.addEventListener('input', () => {
      game.brush = Number(brushSlider.value);
      refreshToolbar(game);
    });
  }
}
