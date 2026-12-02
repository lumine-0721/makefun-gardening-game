// BLOOM DAYS - tuning, colours and layout, all in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the window.
// Nothing in the rules depends on the physical size of the canvas.

export const FIELD = { width: 1280, height: 720 };

/** One simulation tick, in seconds: exactly 60 updates per second, whatever the display rate. */
export const STEP = 1 / 60;

/** The HUD band across the top of the screen. */
export const HUD = { height: 112 };

/** Six columns and three rows of garden beds, with paths between them. */
export const GARDEN = {
  cols: 6,
  rows: 3,
  bedW: 158,
  bedH: 112,
  left: 90,
  top: 178,
  gapX: 20,
  gapY: 48,
  pathY: 636,
};

export const GARDENER = {
  width: 60,
  height: 78,
  speed: 330,
};

/** The well is the bottom-right corner: standing on it refills the watering can. */
export const WELL = { x: 1132, y: 602, r: 38 };

export const CAN = {
  capacity: 100,
  refillRate: 185,
  waterPerUse: 22,
  sprayDuration: 0.5,
};

export const SEASON = {
  days: 12,
  secondsPerDay: 12,
};

/** Flower lives shown as five blossoms in the HUD; lose one whenever a bloom withers. */
export const MAX_LIVES = 5;

/** How many seeds the gardener starts with and the coin value of a harvested bloom. */
export const START_SEEDS = 12;
export const HARVEST_COINS = 12;

/**
 * The crop catalogue. Growth is measured in seconds of well-watered time per stage; each stage
 * is thirstier than the last, so the player must keep returning with the can. A bloom that is
 * neglected for `bloomGrace` seconds of dry time withers.
 */
export const CROPS = [
  {
    name: 'SUNFLOWER', short: 'Sunflower',
    growth: [3.5, 4.5, 5.0],
    thirst: [0.52, 0.78, 1.04, 1.28],
    reward: 18,
    bloomGrace: 12,
    petal: '#f5b72e', centre: '#6d4322', sprout: '#5fa746', bud: '#e7a83a',
  },
  {
    name: 'TULIP', short: 'Tulip',
    growth: [2.8, 3.8, 4.2],
    thirst: [0.46, 0.70, 0.94, 1.18],
    reward: 12,
    bloomGrace: 10,
    petal: '#e45d72', centre: '#a32e4a', sprout: '#63ad4e', bud: '#c9506b',
  },
  {
    name: 'DAISY', short: 'Daisy',
    growth: [2.2, 3.0, 3.4],
    thirst: [0.40, 0.62, 0.84, 1.06],
    reward: 9,
    bloomGrace: 9,
    petal: '#fdfbf4', centre: '#e7b335', sprout: '#5ba84b', bud: '#e5e0cd',
  },
  {
    name: 'LAVENDER', short: 'Lavender',
    growth: [4.2, 5.2, 5.6],
    thirst: [0.58, 0.88, 1.14, 1.40],
    reward: 24,
    bloomGrace: 14,
    petal: '#9468c9', centre: '#5e3b93', sprout: '#62a558', bud: '#7e5aad',
  },
];

export const STAGE = { SEED: 0, SPROUT: 1, BUD: 2, BLOOM: 3, WITHERED: 4 };
export const STAGE_NAMES = ['Seed', 'Sprout', 'Bud', 'Bloom', 'Withered'];

/**
 * Each new day offers one of these seasonal choices; picking one changes the rest of the season.
 * `key` is stored in the world so the renderer and the end panel can name the active choice.
 */
export const BOONS = [
  { key: 'none', name: 'Sunny Days', description: 'A gentle, ordinary season.', thirst: 1.0, growth: 1.0, aphid: 1.0 },
  { key: 'rain', name: 'Rainy Spell', description: 'Thirst grows more slowly.', thirst: 0.74, growth: 1.05, aphid: 1.0 },
  { key: 'heat', name: 'Hot Spell', description: 'Crops grow faster, but drink more.', thirst: 1.30, growth: 1.28, aphid: 1.0 },
  { key: 'bloom', name: 'Flower Festival', description: 'Blooms fetch double the coins.', thirst: 1.05, growth: 1.0, aphid: 1.0, harvest: 2 },
  { key: 'pests', name: 'Aphid Season', description: 'More bugs, but rich harvests.', thirst: 1.0, growth: 1.0, aphid: 1.8, harvest: 1.5 },
];

/** Bright daytime palette: warm soil, green leaves and clear blue sky, never neon. */
export const PALETTE = {
  page: '#d9e5cb',
  skyTop: '#bfe3f2',
  skyBottom: '#e9f4dc',
  sun: '#ffe89a',
  cloud: '#ffffff',
  hillFar: '#b7d6a2',
  hillNear: '#93c27c',
  hedge: '#5d9d55',
  grass: '#a9cf8a',
  walk: '#eadfc0',
  walkEdge: '#d8c9a1',
  soil: '#9c6c48',
  soilDark: '#7d5539',
  soilEdge: '#b98a5e',
  moisture: '#5aaede',
  moistureBack: '#e7d9bc',
  leaf: '#59a34c',
  leafDark: '#3d7d39',
  stem: '#4a8e42',
  water: '#63b9e6',
  waterDark: '#3b8fc2',
  canBody: '#7ba9c4',
  canDark: '#4d7894',
  canHi: '#c9e5f1',
  skin: '#eec39a',
  hat: '#e58f57',
  shirt: '#5c9dc4',
  trousers: '#476b51',
  aphid: '#6ea83d',
  aphidDark: '#3f6d25',
  panel: '#fffaf0',
  panelEdge: '#c99a63',
  panelShadow: 'rgba(63, 48, 30, 0.28)',
  text: '#3c3428',
  muted: '#776a57',
  accent: '#c9632f',
  good: '#3f8d54',
  life: '#e2687d',
  lifeCore: '#f6c445',
  coin: '#e5ad33',
  seed: '#a9763f',
  calendar: '#f7e9c4',
};

export const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';
