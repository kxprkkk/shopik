export const PALETTE = {
  grassTop: 0x99d468,
  grassAlt: 0x8eca5d,
  grassHill: 0x86c456,
  dirtLight: 0xb98a5a,
  dirtMid: 0x9e7146,
  dirtDark: 0x7f5734,
  path: 0xe6c38c,
  pathAlt: 0xdcb67d,
  soil: 0x7c5438,
  soilDark: 0x67442c,
  water: 0x54ced4,
  waterDeep: 0x3eb3bc,
  woodLight: 0xc9935b,
  woodMid: 0xa67340,
  woodDark: 0x7c522c,
  barnRed: 0xc94e46,
  barnRoof: 0x9c3732,
  cream: 0xfff5e1,
  cottageRoof: 0x5684be,
  cottageRoofDark: 0x436a9c,
  siloMetal: 0xc8cfd6,
  siloTop: 0xdfe6ec,
  pineLight: 0x5a9e53,
  pineMid: 0x458543,
  pineDark: 0x346b36,
  canopyLight: 0x6db356,
  canopyMid: 0x559944,
  cornGold: 0xf7cf47,
  cornLeaf: 0x6cb84c,
  eggWhite: 0xfffaf0,
  appleRed: 0xe85f58,
  milkBlue: 0x8ec9f0,
  lanternGlow: 0xffd57a,
  awningA: 0xf39486,
  awningB: 0xfff6e5,
  registerBody: 0x8ec5a8,
  registerDark: 0x5d9478,
};

export const PRODUCTS = {
  corn: {
    id: 'corn',
    name: 'Kukurydza',
    basePrice: 5,
    cssClass: 'item-corn',
    crateX: 2.3,
    crateZ: 6.1,
  },
  egg: {
    id: 'egg',
    name: 'Jajka',
    basePrice: 9,
    cssClass: 'item-egg',
    crateX: 3.7,
    crateZ: 6.1,
  },
  apple: {
    id: 'apple',
    name: 'Jabłka',
    basePrice: 14,
    cssClass: 'item-apple',
    crateX: 5.1,
    crateZ: 6.1,
  },
  milk: {
    id: 'milk',
    name: 'Mleko',
    basePrice: 22,
    cssClass: 'item-milk',
    crateX: 6.5,
    crateZ: 6.1,
  },
};

export const PRODUCT_ORDER = ['corn', 'egg', 'apple', 'milk'];

export const UNLOCK_PADS = [
  {
    id: 'coop',
    label: 'Kurnik',
    cost: 25,
    x: -2.8,
    z: 1.5,
    requires: null,
  },
  {
    id: 'orchard',
    label: 'Sad jabłoni',
    cost: 85,
    x: 7.4,
    z: -3.2,
    requires: 'coop',
  },
  {
    id: 'cashier',
    label: 'Kasjer',
    cost: 150,
    x: -1.1,
    z: 4.5,
    requires: 'coop',
  },
  {
    id: 'pasture',
    label: 'Zagroda krówek',
    cost: 210,
    x: -1.4,
    z: -4.8,
    requires: 'orchard',
  },
  {
    id: 'helper',
    label: 'Pomocnik',
    cost: 320,
    x: -4.4,
    z: 3.8,
    requires: 'orchard',
  },
];

export const UPGRADES = [
  {
    id: 'speed',
    name: 'Szybszy krok',
    desc: 'Szybciej poruszasz się po farmie',
    maxLevel: 5,
    costs: [20, 45, 90, 160, 260],
  },
  {
    id: 'capacity',
    name: 'Większy udźwig',
    desc: 'Nosisz więcej towaru naraz',
    maxLevel: 5,
    costs: [18, 40, 80, 145, 240],
  },
  {
    id: 'harvest',
    name: 'Sprawny zbiór',
    desc: 'Szybsze zbieranie i obsługa kasy',
    maxLevel: 5,
    costs: [25, 55, 110, 190, 300],
  },
  {
    id: 'prices',
    name: 'Lepsze ceny',
    desc: 'Wyższa cena za każdy produkt',
    maxLevel: 5,
    costs: [35, 75, 140, 240, 380],
  },
];

export const DAY_DURATION_SEC = 240; // ~4 min: Morning -> Day -> Evening -> Night
export const CRATE_MAX_STOCK = 36;

export const WORLD_BOUNDS = {
  minX: -12.4,
  maxX: 12.2,
  minZ: -10.8,
  maxZ: 10.2,
};

export const ZONES = {
  registerPos: { x: 0.4, z: 6.1 },
  checkoutStand: { x: 0.4, z: 4.5, radius: 1.45 },
  sleepZone: { x: -7.1, z: 6.3, radius: 1.55 },
  queueFront: { x: 0.4, z: 7.75 },
  queueSpacing: 1.48,
  maxQueue: 6,
  spawnPoint: { x: -2.0, z: 18.0 },
  exitPoint: { x: 4.5, z: 18.0 },
  bridgeEntry: { x: 0.4, z: 16.5 },
};
