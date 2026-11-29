// GritLab — the three live challenges that turn free play into goals.
// Each one reads the grid and the bodies every frame and reports a
// progress value from 0 to 1 plus a short hint for the player.

import { M, ZONES } from './config.js';

export class Challenges {
  constructor() {
    this.beaconBurn = 0;
    this.quakeCheckAt = 0;
    this.quakePreCount = 0;
    this.towerDone = false;
    this.tankDone = false;
    this.beaconDone = false;
  }

  // Count bodies stacked high inside the tower zone: their centre must
  // sit above the height line and between the zone's side walls.
  towerCount(bodies) {
    const z = ZONES.tower;
    let n = 0;
    for (const b of bodies) {
      if (b.x >= z.x0 && b.x <= z.x1 && b.y <= z.floorY - z.needHeight) n++;
    }
    return n;
  }

  // Call when the player hits Quake: the tower must still stand two
  // seconds later for the challenge to count as survived.
  noteQuake(now, bodies) {
    this.quakePreCount = this.towerCount(bodies);
    this.quakeCheckAt = now + 2;
  }

  update(grid, bodies, now, dt) {
    const out = [];

    // 1 — Fill the Tank: pour water into the basin on the right until
    // the gauge reads full.
    const tank = ZONES.tank;
    const water = grid.countIn(M.WATER, tank.x0, tank.y0, tank.x1, tank.y1);
    const tankProgress = Math.min(1, water / tank.need);
    if (tankProgress >= 1) this.tankDone = true;
    out.push({
      id: 'tank',
      name: 'Fill the Tank',
      hint: `${water} / ${tank.need} water in the basin`,
      progress: tankProgress,
      done: this.tankDone,
    });

    // 2 — Light the Beacon: hold flame on the beacon platform for three
    // seconds in total.
    const b = ZONES.beacon;
    const flames = grid.countIn(M.FIRE, b.x - 5, b.y - 5, b.x + 5, b.y + 5);
    if (flames > 0) this.beaconBurn += dt;
    const beaconProgress = Math.min(1, this.beaconBurn / 3);
    if (beaconProgress >= 1) this.beaconDone = true;
    out.push({
      id: 'beacon',
      name: 'Light the Beacon',
      hint: flames > 0 ? 'Burning… keep the flame on it' : 'Touch fire to the beacon',
      progress: beaconProgress,
      done: this.beaconDone,
    });

    // 3 — Quake-Proof Tower: stack five bodies above the red line, then
    // survive a quake with at least four still up there.
    const stacked = this.towerCount(bodies);
    if (this.quakeCheckAt > 0 && now >= this.quakeCheckAt) {
      if (this.quakePreCount >= 5 && stacked >= 4) this.towerDone = true;
      this.quakeCheckAt = 0;
    }
    const towerProgress = Math.min(1, stacked / 5);
    out.push({
      id: 'tower',
      name: 'Quake-Proof Tower',
      hint: this.towerDone
        ? 'Tower survived the quake!'
        : stacked >= 5
          ? 'Now press QUAKE and hold it together'
          : `${stacked} / 5 stacked above the line`,
      progress: this.towerDone ? 1 : towerProgress,
      done: this.towerDone,
    });

    return out;
  }

  allDone() {
    return this.tankDone && this.beaconDone && this.towerDone;
  }
}
