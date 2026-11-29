// GritLab — shared constants for the powder sandbox.
// One place for grid size, material ids, palettes and tuning knobs so
// every module agrees on what a cell means.

export const GRID_W = 200;
export const GRID_H = 160;
export const CELL = 5;
export const CANVAS_W = GRID_W * CELL;
export const CANVAS_H = GRID_H * CELL;

// Material ids. 0 is always empty air.
export const M = {
  EMPTY: 0,
  WALL: 1,
  SAND: 2,
  WATER: 3,
  OIL: 4,
  FIRE: 5,
  LAVA: 6,
  STONE: 7,
  WOOD: 8,
  METAL: 9,
  ACID: 10,
  ICE: 11,
  POWDER: 12,
  SEED: 13,
  PLANT: 14,
  ASH: 15,
  STEAM: 16,
};

// Kind drives the movement family a material belongs to.
export const KIND = {
  AIR: 0,
  SOLID: 1,
  POWDER: 2,
  LIQUID: 3,
  GAS: 4,
};

// Per-material behaviour table. Density decides who sinks through whom:
// a heavier liquid or powder swaps down past a lighter one.
export const MATERIALS = [
  { name: 'air', kind: KIND.AIR, color: [0, 0, 0], density: 0 },
  { name: 'wall', kind: KIND.SOLID, color: [96, 96, 110], density: 99, solid: true },
  { name: 'sand', kind: KIND.POWDER, color: [214, 178, 110], density: 5, slide: 1 },
  { name: 'water', kind: KIND.LIQUID, color: [52, 130, 220], density: 3, spread: 5 },
  { name: 'oil', kind: KIND.LIQUID, color: [122, 84, 32], density: 2, spread: 4, flammable: true },
  { name: 'fire', kind: KIND.GAS, color: [255, 128, 32], density: 0, life: 26 },
  { name: 'lava', kind: KIND.LIQUID, color: [232, 72, 20], density: 6, spread: 1, hot: true },
  { name: 'stone', kind: KIND.SOLID, color: [128, 124, 118], density: 99, solid: true },
  { name: 'wood', kind: KIND.SOLID, color: [146, 102, 58], density: 99, solid: true, flammable: true },
  { name: 'metal', kind: KIND.SOLID, color: [168, 178, 190], density: 99, solid: true },
  { name: 'acid', kind: KIND.LIQUID, color: [118, 214, 64], density: 4, spread: 4 },
  { name: 'ice', kind: KIND.SOLID, color: [176, 224, 240], density: 99, solid: true },
  { name: 'gunpowder', kind: KIND.POWDER, color: [52, 52, 56], density: 5, slide: 1, flammable: true },
  { name: 'seed', kind: KIND.POWDER, color: [160, 120, 64], density: 4, slide: 1 },
  { name: 'plant', kind: KIND.SOLID, color: [74, 164, 74], density: 99, solid: true, flammable: true },
  { name: 'ash', kind: KIND.POWDER, color: [150, 148, 144], density: 1, slide: 2 },
  { name: 'steam', kind: KIND.GAS, color: [216, 226, 232], density: 0, life: 90 },
];

// Paintable materials in toolbar order (id, label, hotkey).
export const PAINT_TOOLS = [
  { id: M.WALL, label: 'Wall', key: '1' },
  { id: M.SAND, label: 'Sand', key: '2' },
  { id: M.WATER, label: 'Water', key: '3' },
  { id: M.OIL, label: 'Oil', key: '4' },
  { id: M.FIRE, label: 'Fire', key: '5' },
  { id: M.LAVA, label: 'Lava', key: '6' },
  { id: M.STONE, label: 'Stone', key: '7' },
  { id: M.WOOD, label: 'Wood', key: '8' },
  { id: M.METAL, label: 'Metal', key: '9' },
  { id: M.ACID, label: 'Acid', key: '0' },
  { id: M.ICE, label: 'Ice', key: 'q' },
  { id: M.POWDER, label: 'Powder', key: 'w' },
  { id: M.SEED, label: 'Seed', key: 'e' },
  { id: M.PLANT, label: 'Plant', key: 'r' },
  { id: M.ASH, label: 'Ash', key: 't' },
  { id: M.STEAM, label: 'Steam', key: 'y' },
];

// Rigid-body spawn tools.
export const BODY_TOOLS = [
  { id: 'ball-rubber', label: 'Bouncy Ball', key: 'b' },
  { id: 'ball-wood', label: 'Wood Ball', key: 'n' },
  { id: 'ball-steel', label: 'Steel Ball', key: 'm' },
  { id: 'crate', label: 'Crate', key: 'c' },
  { id: 'plank', label: 'Plank', key: 'p' },
];

// Tuning knobs for the simulation step.
export const TUNE = {
  fireSpreadChance: 0.06,
  lavaCoolChance: 0.35,
  acidEatChance: 0.22,
  iceMeltChance: 0.10,
  seedSproutChance: 0.05,
  plantGrowChance: 0.03,
  steamCondenseChance: 0.02,
  explosionRadius: 9,
  quakeStrength: 7,
  maxBodies: 60,
};

// Challenge zones are defined in grid cells by the scene builders;
// these are the defaults the demo scene uses.
export const ZONES = {
  tank: { x0: 168, y0: 118, x1: 197, y1: 156, need: 340 },
  beacon: { x: 100, y: 26 },
  tower: { x0: 84, y0: 60, x1: 116, y1: 156, floorY: 150, needHeight: 26 },
};
