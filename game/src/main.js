// main.js — one job: boot the game, run the loop, and own the shared state.
// In shot mode (?shot=hero|collapse|water|fire) it builds one deterministic
// scene, settles it with the real simulation, renders once, and stops —
// that frozen frame is what the screenshots capture.

import { CANVAS_W, CANVAS_H, PHYSICS } from './config.js';
import { makeRng } from './rng.js';
import { Grid } from './grid.js';
import { stepBodies, addImpulseTo } from './bodies.js';
import { makeChallenges, updateChallenges, challengesDone } from './challenges.js';
import { drawWorld, drawCursor } from './render.js';
import { bindInput, buildPalette, refreshToolbar } from './input.js';
import { buildStartingYard, buildScene } from './scenes.js';
import { makeAudio } from './audio.js';

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') || 7);

const canvas = document.getElementById('game');
canvas.width = CANVAS_W;
canvas.height = CANVAS_H;
const ctx = canvas.getContext('2d');

const rng = makeRng(shotName ? seed : (Date.now() % 2147483647));
const grid = new Grid();
const bodies = [];
const challenges = makeChallenges();
const audio = makeAudio();

const game = {
  grid,
  bodies,
  rng,
  audio,
  challenges,
  selectedMaterial: 2, // sand
  selectedTool: 'paint',
  brush: 3,
  gravityScale: 1,
  gravityDir: 1,
  wind: 0,
  paused: false,
  cursor: null,
  lastQuakeAt: 0,
  quake() {
    addImpulseTo(bodies, CANVAS_W / 2, CANVAS_H / 2, 900, PHYSICS.quakeImpulse);
    for (const b of bodies) b.vx += (rng.next() - 0.5) * 6;
    game.lastQuakeAt = performance.now();
    audio.quake();
  },
  flipGravity() {
    game.gravityDir *= -1;
    for (const b of bodies) b.vy = -b.vy * 0.5;
    const label = document.getElementById('btn-flip');
    if (label) label.textContent = game.gravityDir >= 0 ? '⬇ Gravity: down' : '⬆ Gravity: up';
  },
  clearYard() {
    grid.clear();
    bodies.length = 0;
    buildStartingYard(grid, bodies, rng);
    game.lastQuakeAt = 0;
  },
};

function stepSimulation() {
  const simCtx = {
    rng,
    gravityDir: game.gravityDir,
    wind: game.wind,
    addImpulse: (x, y, r, p) => addImpulseTo(bodies, x, y, r, p),
  };
  grid.step(simCtx);
  stepBodies(bodies, {
    grid,
    rng,
    gravity: PHYSICS.gravity * game.gravityScale,
    wind: game.wind,
    gravityDir: game.gravityDir,
  });
}

function updateHud(now) {
  updateChallenges(challenges, grid, now, game.lastQuakeAt);
  const list = document.getElementById('challenges');
  if (list) {
    challenges.forEach((c, i) => {
      const item = list.children[i];
      if (!item) return;
      const fill = item.querySelector('.fill');
      if (fill) fill.style.width = `${Math.round(c.progress * 100)}%`;
      const state = item.querySelector('.state');
      if (state) state.textContent = c.done ? '✓ DONE' : c.armed ? '⚡ QUAKE!' : `${Math.round(c.progress * 100)}%`;
      item.classList.toggle('done', c.done);
    });
  }
  const done = challengesDone(challenges);
  const doneEl = document.getElementById('challenges-done');
  if (doneEl) doneEl.textContent = `${done} / ${challenges.length} done`;
  const stats = document.getElementById('stats');
  if (stats) {
    stats.textContent =
      `${grid.count.toLocaleString('en-US')} particles · ${bodies.length} bodies · ` +
      `${game.gravityDir >= 0 ? 'gravity ↓' : 'gravity ↑'} ${game.gravityScale.toFixed(1)}× · ` +
      `wind ${game.wind > 0 ? '→' : game.wind < 0 ? '←' : '—'} ${Math.abs(game.wind).toFixed(1)}`;
  }
}

let lastChimeCount = 0;
function maybeChime() {
  const done = challengesDone(challenges);
  if (done > lastChimeCount) audio.chime();
  lastChimeCount = done;
}

if (shotName) {
  // ---- Screenshot mode: deterministic scene, one frozen render. ----
  document.title = `TUMBLEYARD — ${shotName}`;
  buildPalette(document.getElementById('materials'), game);
  refreshToolbar(game);
  const scene = buildScene(shotName, grid, bodies, rng);
  for (let i = 0; i < scene.steps; i++) stepSimulation();
  if (scene.finish) scene.finish();
  for (let i = 0; i < (scene.extraSteps || 0); i++) stepSimulation();
  updateHud(performance.now());
  drawWorld(ctx, grid, bodies, challenges, performance.now());
  document.body.classList.add('shot-ready');
} else {
  // ---- Interactive mode. ----
  buildStartingYard(grid, bodies, rng);
  buildPalette(document.getElementById('materials'), game);
  bindInput(canvas, game);
  refreshToolbar(game);
  updateHud(performance.now());

  let last = performance.now();
  let frames = 0;
  let fpsTime = last;
  function frame(now) {
    const dt = now - last;
    last = now;
    if (!game.paused) {
      stepSimulation();
      updateChallenges(challenges, grid, now, game.lastQuakeAt);
      maybeChime();
    }
    drawWorld(ctx, grid, bodies, challenges, now);
    if (game.cursor && (game.selectedTool === 'paint' || game.selectedTool === 'erase')) {
      drawCursor(ctx, game.cursor.x, game.cursor.y, game.brush, game.selectedTool === 'erase' ? 'Eraser' : 'Brush');
    }
    frames++;
    if (now - fpsTime > 500) {
      const fps = Math.round((frames * 1000) / (now - fpsTime));
      frames = 0;
      fpsTime = now;
      const fpsEl = document.getElementById('fps');
      if (fpsEl) fpsEl.textContent = `${fps} fps`;
      updateHud(now);
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
