// GritLab — bootstrap and the main loop.
// Owns the game state, wires input to the grid and bodies, runs the fixed
// timestep, and keeps the HUD (challenge bars, counters, tool readouts)
// in step with the simulation.

import { M, MATERIALS, PAINT_TOOLS, TUNE } from './config.js';
import { makeRng } from './rng.js';
import { SandGrid } from './grid.js';
import { heatBlast } from './materials.js';
import { spawnBody, stepBodies, applyBlast } from './bodies.js';
import { Challenges } from './challenges.js';
import { Input } from './input.js';
import { Renderer } from './render.js';
import { buildScene, SCENES } from './scenes.js';
import { Sfx } from './audio.js';

const canvas = document.querySelector('#sim');
const rng = makeRng(20261129);
const grid = new SandGrid();
const bodies = [];
const challenges = new Challenges();
const renderer = new Renderer(canvas);
const sfx = new Sfx();

const state = {
  tool: M.SAND,
  toolName: 'Sand',
  brush: 4,
  gravity: 1,
  wind: 0,
  paused: false,
  scene: 'demo',
  shake: 0,
  time: 0,
};

// World effects the cellular simulation can trigger.
const fx = {
  get gravity() {
    return state.gravity;
  },
  get wind() {
    return state.wind;
  },
  explode(gx, gy, radius) {
    const removed = grid.blast(gx, gy, radius);
    heatBlast(grid, gx, gy, radius + 2, rng);
    applyBlast(bodies, gx, gy, radius, 26);
    state.shake = Math.min(14, state.shake + 7);
    sfx.boom();
    return removed;
  },
};

function loadScene(name) {
  state.scene = SCENES[name] ? name : 'demo';
  buildScene(grid, bodies, state.scene, rng);
  challenges.beaconBurn = 0;
  challenges.quakeCheckAt = 0;
  challenges.towerDone = false;
  challenges.tankDone = false;
  challenges.beaconDone = false;
  const label = document.querySelector('#sceneName');
  if (label) label.textContent = SCENES[state.scene].label;
}

function quake() {
  state.shake = 12;
  const now = performance.now() / 1000;
  challenges.noteQuake(now, bodies);
  for (const body of bodies) {
    body.vx += (rng.next() - 0.5) * 16;
    body.vy -= rng.next() * 6;
    body.spin += (rng.next() - 0.5) * 8;
    body.sleep = 0;
  }
  // Rumble the loose material: jolt powder and liquid cells sideways.
  for (let n = 0; n < 900; n++) {
    const x = rng.int(2, grid.w - 3);
    const y = rng.int(2, grid.h - 3);
    const t = grid.get(x, y);
    if (t === M.SAND || t === M.WATER || t === M.OIL || t === M.ASH || t === M.POWDER) {
      const dir = rng.side();
      if (grid.isEmpty(x + dir, y)) grid.moveTo(x, y, x + dir, y);
    }
  }
  sfx.thud(1);
}

function clearAll() {
  grid.type.fill(M.EMPTY);
  grid.life.fill(0);
  bodies.length = 0;
  state.shake = 0;
}

function setTool(tool) {
  // Toolbar buttons hand over strings; material ids must be numbers so
  // the painter's type check accepts them.
  if (typeof tool === 'string' && /^\d+$/.test(tool)) tool = Number(tool);
  state.tool = tool;
  if (typeof tool === 'number') {
    state.toolName = MATERIALS[tool].name;
  } else if (tool === 'eraser') {
    state.toolName = 'Eraser';
  } else {
    state.toolName = tool.replace('ball-', '').replace('-', ' ');
  }
  Input.markActiveTool(tool);
  const label = document.querySelector('#toolName');
  if (label) label.textContent = state.toolName;
}

function setPaused(paused) {
  state.paused = paused;
  const btn = document.querySelector('#btnPause');
  if (btn) btn.textContent = paused ? '▶ Resume' : '⏸ Pause';
}

function doAction(name) {
  if (name === 'pause') {
    setPaused(!state.paused);
  } else if (name === 'flip') {
    state.gravity *= -1;
    const label = document.querySelector('#gravVal');
    if (label) label.textContent = (state.gravity > 0 ? '↓' : '↑') + ' ' + Math.abs(state.gravity).toFixed(1) + 'g';
    sfx.thud(0.4);
  } else if (name === 'quake') {
    quake();
  } else if (name === 'clear') {
    clearAll();
  } else if (name === 'sound') {
    sfx.ensure();
    sfx.setMuted(!sfx.muted);
    const btn = document.querySelector('#btnSound');
    if (btn) btn.textContent = sfx.muted ? '🔇 Sound off' : '🔊 Sound on';
  } else if (name.startsWith('scene:')) {
    loadScene(name.slice(6));
  }
}

const input = new Input(canvas, {
  currentTool() {
    return state.tool;
  },
  onFirstGesture() {
    sfx.ensure();
  },
  paintAt(gx, gy) {
    if (typeof state.tool !== 'number') return;
    grid.disc(gx, gy, state.brush, state.tool, MATERIALS[state.tool].life || 0);
    sfx.paint();
  },
  eraseAt(gx, gy) {
    grid.disc(gx, gy, state.brush + 1, M.EMPTY);
    // Erasing near a body nudges it away instead of deleting it.
    for (const body of bodies) {
      const dx = body.x - gx;
      const dy = body.y - gy;
      if (Math.hypot(dx, dy) < state.brush + 4) {
        body.vx += dx * 0.2;
        body.vy += dy * 0.2 - 0.5;
      }
    }
  },
  spawnAt(preset, gx, gy) {
    spawnBody(bodies, preset, gx, gy);
    sfx.thud(0.3);
  },
  setTool,
  action: doAction,
  adjustBrush(delta) {
    state.brush = Math.max(1, Math.min(14, state.brush + delta));
    const slider = document.querySelector('#brush');
    if (slider) slider.value = String(state.brush);
    const label = document.querySelector('#brushVal');
    if (label) label.textContent = String(state.brush);
  },
  setBrush(value) {
    state.brush = value;
    const label = document.querySelector('#brushVal');
    if (label) label.textContent = String(value);
  },
  setGravity(value) {
    state.gravity = value === 0 ? 0.1 : value;
    const label = document.querySelector('#gravVal');
    if (label) label.textContent = (state.gravity > 0 ? '↓' : '↑') + ' ' + Math.abs(state.gravity).toFixed(1) + 'g';
  },
  setWind(value) {
    state.wind = value;
    const label = document.querySelector('#windVal');
    if (label) label.textContent = (value > 0 ? '→' : value < 0 ? '←' : '·') + ' ' + Math.abs(value).toFixed(1);
  },
});

// HUD: challenge bars, counters and readouts.
const challengeEls = {
  tank: document.querySelector('#ch-tank'),
  beacon: document.querySelector('#ch-beacon'),
  tower: document.querySelector('#ch-tower'),
};
const doneChallenges = new Set();

function updateHud(results, fps, counts) {
  for (const result of results) {
    const el = challengeEls[result.id];
    if (!el) continue;
    const fill = el.querySelector('.fill');
    const hint = el.querySelector('.hint');
    if (fill) fill.style.width = Math.round(result.progress * 100) + '%';
    if (hint) hint.textContent = result.hint;
    el.classList.toggle('done', result.done);
    if (result.done && !doneChallenges.has(result.id)) {
      doneChallenges.add(result.id);
      sfx.chime();
    }
  }
  const fpsEl = document.querySelector('#fps');
  if (fpsEl) fpsEl.textContent = fps + ' fps';
  const cellEl = document.querySelector('#cellCount');
  if (cellEl) {
    let live = 0;
    for (let i = 1; i < counts.length; i++) live += counts[i];
    cellEl.textContent = live.toLocaleString() + ' grains';
  }
  const bodyEl = document.querySelector('#bodyCount');
  if (bodyEl) bodyEl.textContent = bodies.length + ' bodies';
  const status = document.querySelector('#status');
  if (status) {
    status.textContent = challenges.allDone()
      ? '★ All three challenges complete — master of the sandbox!'
      : 'Paint, stack, burn and break. Fill the tank, light the beacon, quake-proof your tower.';
  }
}

// Fixed-step loop: the grid steps once per frame, bodies integrate in
// real seconds so a heavy scene cannot spiral the timestep.
let last = performance.now();
let frames = 0;
let fps = 60;
// Start the HUD clock full so the first frame already paints real
// counters and challenge bars instead of the placeholder text.
let hudTimer = 0.5;

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  state.time += dt;
  frames++;

  if (!state.paused) {
    grid.step(rng, fx);
    stepBodies(bodies, grid, dt, state.gravity, rng);
  }

  // Screen shake decays back to still.
  if (state.shake > 0.2) {
    renderer.shakeX = (rng.next() - 0.5) * state.shake;
    renderer.shakeY = (rng.next() - 0.5) * state.shake;
    state.shake *= 0.86;
  } else {
    renderer.shakeX = 0;
    renderer.shakeY = 0;
    state.shake = 0;
  }

  const results = challenges.update(grid, bodies, now / 1000, dt);
  renderer.draw(grid, bodies, state.time * 60);

  hudTimer += dt;
  if (hudTimer >= 0.5) {
    // Only trust the frame rate after enough frames; before that keep
    // the last good value so the readout never flashes a nonsense low.
    if (frames >= 10) fps = Math.round(frames / hudTimer);
    frames = 0;
    hudTimer = 0;
    updateHud(results, fps, grid.recount());
  }
}

// Scene from the URL (?scene=collapse) so each screenshot can stage a
// different moment; otherwise the demo yard loads.
const params = new URLSearchParams(window.location.search);
loadScene(params.get('scene') || 'demo');
setTool(M.SAND);
setPaused(false);
requestAnimationFrame(frame);
