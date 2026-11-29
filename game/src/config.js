// config.js — one job: every constant of TUMBLEYARD in one place.
// The playfield is a grid of square cells drawn on a canvas; the sidebar
// (DOM) holds the toolbar, so the canvas is the yard itself.

export const CELL = 5; // pixels per cell
export const GRID_W = 212; // cells across the yard
export const GRID_H = 160; // cells down the yard
export const CANVAS_W = GRID_W * CELL; // 1060
export const CANVAS_H = GRID_H * CELL; // 800

// Material ids. Keep EMPTY = 0 so a fresh Uint8Array is an empty yard.
export const M = {
  EMPTY: 0,
  WALL: 1,
  SAND: 2,
  WATER: 3,
  OIL: 4,
  FIRE: 5,
  SMOKE: 6,
  STEAM: 7,
  WOOD: 8,
  STONE: 9,
  METAL: 10,
  LAVA: 11,
  ACID: 12,
  ICE: 13,
  POWDER: 14,
  SEED: 15,
  LEAF: 16,
  ASH: 17,
};

// Kinds drive the shared movement rules in grid.js / materials.js.
export const KIND = {
  STATIC: 'static', // never moves: wall, wood, stone, metal, ice
  POWDER: 'powder', // falls and piles: sand, powder, ash, seed
  LIQUID: 'liquid', // falls and spreads: water, oil, lava, acid
  GAS: 'gas', // rises and drifts: fire, smoke, steam
  PLANT: 'plant', // leaf: static but burns and grows from seed
};

// Per-material table: name, base colour, shade spread, kind, behaviour flags.
export const MATERIALS = {
  [M.WALL]: { name: 'Wall', color: [74, 79, 94], spread: 8, kind: KIND.STATIC },
  [M.SAND]: { name: 'Sand', color: [217, 160, 102], spread: 26, kind: KIND.POWDER },
  [M.WATER]: { name: 'Water', color: [61, 143, 209], spread: 18, kind: KIND.LIQUID, spreadRate: 5 },
  [M.OIL]: { name: 'Oil', color: [94, 75, 139], spread: 16, kind: KIND.LIQUID, spreadRate: 3, flammable: true },
  [M.FIRE]: { name: 'Fire', color: [255, 122, 26], spread: 40, kind: KIND.GAS, life: 26 },
  [M.SMOKE]: { name: 'Smoke', color: [138, 138, 146], spread: 14, kind: KIND.GAS, life: 90 },
  [M.STEAM]: { name: 'Steam', color: [207, 216, 220], spread: 10, kind: KIND.GAS, life: 70 },
  [M.WOOD]: { name: 'Wood', color: [138, 90, 43], spread: 20, kind: KIND.STATIC, flammable: true },
  [M.STONE]: { name: 'Stone', color: [154, 154, 162], spread: 12, kind: KIND.STATIC },
  [M.METAL]: { name: 'Metal', color: [184, 192, 204], spread: 10, kind: KIND.STATIC },
  [M.LAVA]: { name: 'Lava', color: [255, 77, 0], spread: 30, kind: KIND.LIQUID, spreadRate: 1, hot: true },
  [M.ACID]: { name: 'Acid', color: [125, 220, 42], spread: 18, kind: KIND.LIQUID, spreadRate: 4 },
  [M.ICE]: { name: 'Ice', color: [168, 230, 240], spread: 12, kind: KIND.STATIC },
  [M.POWDER]: { name: 'Powder', color: [58, 58, 64], spread: 10, kind: KIND.POWDER, explosive: true },
  [M.SEED]: { name: 'Seed', color: [127, 174, 76], spread: 16, kind: KIND.POWDER },
  [M.LEAF]: { name: 'Leaf', color: [78, 154, 61], spread: 22, kind: KIND.PLANT, flammable: true },
  [M.ASH]: { name: 'Ash', color: [110, 110, 110], spread: 12, kind: KIND.POWDER },
};

// The materials the player can paint, in toolbar order, with hotkeys.
export const PAINTABLE = [
  { id: M.SAND, key: '1' },
  { id: M.WATER, key: '2' },
  { id: M.STONE, key: '3' },
  { id: M.WOOD, key: '4' },
  { id: M.METAL, key: '5' },
  { id: M.FIRE, key: '6' },
  { id: M.LAVA, key: '7' },
  { id: M.OIL, key: '8' },
  { id: M.ACID, key: '9' },
  { id: M.ICE, key: '0' },
  { id: M.POWDER, key: 'q' },
  { id: M.SEED, key: 'w' },
];

// Rigid-body spawn tools (keyboard: b = ball, c = crate, p = plank).
export const BODY_TOOLS = [
  { id: 'ball', key: 'b', name: 'Ball' },
  { id: 'crate', key: 'c', name: 'Crate' },
  { id: 'plank', key: 'p', name: 'Plank' },
];

// The yard's fixed furniture: tank (right), shelf (left), beacon (top centre).
// Zones are in cell coordinates; challenges.js reads them.
export const ZONES = {
  tank: { x: 176, y: 118, w: 30, h: 36 }, // the U-shaped tank to fill with water
  tankWalls: { x: 174, y: 116, w: 34, h: 2 }, // its rim, drawn as metal
  shelf: { x: 8, y: 132, w: 56, h: 3 }, // platform to build a tower on
  beacon: { x: 98, y: 26, w: 16, h: 8 }, // brazier to keep lit
};

export const PHYSICS = {
  gravity: 0.35, // px per frame^2 for rigid bodies
  maxFall: 14,
  bounce: 0.45, // ball restitution
  airDrag: 0.995,
  windForce: 0.06,
  quakeImpulse: 7,
};
