// challenges.js — one job: the three goals that turn free play into a game.
// Each challenge watches the yard and reports progress 0..1 plus a done flag.
// The tower challenge arms when the tower is tall, then a quake decides it.

import { M, ZONES, CELL } from './config.js';

export function makeChallenges() {
  return [
    {
      id: 'tank',
      title: 'Fill the Tank',
      hint: 'Pour water into the tank on the right until it is half full.',
      progress: 0,
      done: false,
    },
    {
      id: 'beacon',
      title: 'Light the Beacon',
      hint: 'Keep a flame burning in the brazier up top for 5 seconds.',
      progress: 0,
      done: false,
      litSeconds: 0,
    },
    {
      id: 'tower',
      title: 'Quake-Proof Tower',
      hint: 'Stack stone or wood on the shelf, then survive a quake.',
      progress: 0,
      done: false,
      armed: false,
      armedHeight: 0,
      quakeAt: 0,
    },
  ];
}

// Called once per frame with the live grid; `now` is milliseconds.
// `quakeHappenedAt` is the timestamp of the last quake, or 0.
export function updateChallenges(challenges, grid, now, quakeHappenedAt) {
  const [tank, beacon, tower] = challenges;

  // 1 — Fill the Tank: half of the tank's inside must be water.
  const tankCells = ZONES.tank.w * ZONES.tank.h;
  const water = grid.countIn(M.WATER, ZONES.tank.x, ZONES.tank.y, ZONES.tank.w, ZONES.tank.h);
  tank.progress = Math.min(1, water / (tankCells * 0.5));
  if (tank.progress >= 1) tank.done = true;

  // 2 — Light the Beacon: fire inside the brazier zone, 5 seconds total.
  const fire = grid.countIn(M.FIRE, ZONES.beacon.x, ZONES.beacon.y, ZONES.beacon.w, ZONES.beacon.h);
  if (fire >= 2) beacon.litSeconds += 1 / 60;
  beacon.progress = Math.min(1, beacon.litSeconds / 5);
  if (beacon.progress >= 1) beacon.done = true;

  // 3 — Quake-Proof Tower: build tall on the shelf, then quake.
  const shelfTop = ZONES.shelf.y;
  const heightCells = grid.columnHeight(
    ZONES.shelf.x, shelfTop - 30, ZONES.shelf.w, 30,
  );
  const heightPx = heightCells * CELL;
  const needPx = 90;
  if (!tower.done) {
    if (!tower.armed && heightPx >= needPx) {
      tower.armed = true;
      tower.armedHeight = heightPx;
    }
    if (tower.armed) {
      tower.progress = Math.min(1, heightPx / needPx);
      if (quakeHappenedAt > 0 && now - quakeHappenedAt > 1200 && now - quakeHappenedAt < 5000) {
        // Two seconds after the quake, the tower must still stand tall.
        if (heightPx >= tower.armedHeight * 0.7) {
          tower.done = true;
          tower.progress = 1;
        } else {
          tower.armed = false;
          tower.progress = Math.min(1, heightPx / needPx);
        }
      }
    } else {
      tower.progress = Math.min(1, heightPx / needPx);
    }
  }
  return challenges;
}

export function challengesDone(challenges) {
  return challenges.filter((c) => c.done).length;
}
