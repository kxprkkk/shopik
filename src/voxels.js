import * as THREE from 'three';
import { PALETTE } from './config.js';

const boxGeoCache = new Map();
const matCache = new Map();

export function getBoxGeo(w, h, d) {
  const key = `${w.toFixed(3)}_${h.toFixed(3)}_${d.toFixed(3)}`;
  let geo = boxGeoCache.get(key);
  if (!geo) {
    geo = new THREE.BoxGeometry(w, h, d);
    boxGeoCache.set(key, geo);
  }
  return geo;
}

export function getMat(color, opts = {}) {
  const key = `${color}_${opts.transparent ? 1 : 0}_${opts.opacity ?? 1}_${opts.emissive ?? 0}_${opts.emissiveIntensity ?? 0}`;
  let mat = matCache.get(key);
  if (!mat) {
    mat = new THREE.MeshLambertMaterial({
      color,
      transparent: !!opts.transparent,
      opacity: opts.opacity ?? 1,
      emissive: opts.emissive ?? 0x000000,
      emissiveIntensity: opts.emissiveIntensity ?? 0,
    });
    matCache.set(key, mat);
  }
  return mat;
}

export function addBox(parent, w, h, d, x, y, z, color, opts = {}) {
  const mat = opts.material || getMat(color, opts);
  const mesh = new THREE.Mesh(getBoxGeo(w, h, d), mat);
  mesh.position.set(x, y, z);
  mesh.castShadow = opts.castShadow !== false;
  mesh.receiveShadow = opts.receiveShadow !== false;
  parent.add(mesh);
  return mesh;
}

/* ---------------- Characters ---------------- */

function buildVoxelPerson({
  skin = 0xffdfc4,
  hair = 0x6b442a,
  shirt = 0x7cb9e8,
  pants = 0x4b6a88,
  hat = null,
  apron = null,
  hairStyle = 0,
}) {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  // Legs
  const leftLeg = addBox(body, 0.22, 0.34, 0.24, -0.14, 0.17, 0, pants);
  const rightLeg = addBox(body, 0.22, 0.34, 0.24, 0.14, 0.17, 0, pants);

  // Torso
  addBox(body, 0.56, 0.48, 0.36, 0, 0.56, 0, shirt);

  if (apron) {
    addBox(body, 0.44, 0.44, 0.06, 0, 0.5, 0.19, apron);
    addBox(body, 0.1, 0.18, 0.06, -0.14, 0.72, 0.19, apron);
    addBox(body, 0.1, 0.18, 0.06, 0.14, 0.72, 0.19, apron);
  }

  // Arms
  const leftArm = addBox(body, 0.16, 0.38, 0.18, -0.36, 0.56, 0.02, shirt);
  const rightArm = addBox(body, 0.16, 0.38, 0.18, 0.36, 0.56, 0.02, shirt);

  // Head
  const head = new THREE.Group();
  head.position.set(0, 1.06, 0);
  body.add(head);

  addBox(head, 0.58, 0.52, 0.54, 0, 0, 0, skin);

  // Eyes (cute voxel 2x1 style from inspiration #3)
  addBox(head, 0.08, 0.1, 0.04, -0.13, -0.01, 0.27, 0x2a2121, { castShadow: false });
  addBox(head, 0.08, 0.1, 0.04, 0.13, -0.01, 0.27, 0x2a2121, { castShadow: false });
  // Subtle rosy cheeks
  addBox(head, 0.09, 0.05, 0.03, -0.2, -0.09, 0.27, 0xf2a09a, { castShadow: false });
  addBox(head, 0.09, 0.05, 0.03, 0.2, -0.09, 0.27, 0xf2a09a, { castShadow: false });

  // Hair cap
  addBox(head, 0.62, 0.16, 0.58, 0, 0.24, -0.01, hair);
  addBox(head, 0.62, 0.38, 0.16, 0, 0.06, -0.24, hair);

  if (hairStyle === 1) {
    // Bob sides
    addBox(head, 0.1, 0.36, 0.36, -0.3, 0.0, -0.06, hair);
    addBox(head, 0.1, 0.36, 0.36, 0.3, 0.0, -0.06, hair);
  } else if (hairStyle === 2) {
    // Ponytail
    addBox(head, 0.2, 0.22, 0.2, 0, 0.1, -0.38, hair);
    addBox(head, 0.16, 0.26, 0.16, 0, -0.08, -0.44, hair);
  } else if (hairStyle === 3) {
    // Curly puff top
    addBox(head, 0.66, 0.2, 0.62, 0, 0.3, -0.02, hair);
    addBox(head, 0.12, 0.22, 0.22, -0.31, 0.14, -0.05, hair);
    addBox(head, 0.12, 0.22, 0.22, 0.31, 0.14, -0.05, hair);
  } else {
    // Neat side fringe
    addBox(head, 0.28, 0.1, 0.1, -0.12, 0.18, 0.26, hair);
  }

  // Optional hat
  if (hat === 'straw') {
    addBox(head, 0.94, 0.08, 0.9, 0, 0.29, 0, 0xf2d179);
    addBox(head, 0.56, 0.22, 0.54, 0, 0.42, 0, 0xe8c164);
    addBox(head, 0.58, 0.07, 0.56, 0, 0.35, 0, 0xe87b70);
  } else if (hat === 'cap-mint') {
    addBox(head, 0.64, 0.18, 0.6, 0, 0.3, 0, 0x7ec495);
    addBox(head, 0.52, 0.07, 0.26, 0, 0.23, 0.36, 0x62a87a);
  } else if (hat === 'cap-peach') {
    addBox(head, 0.64, 0.18, 0.6, 0, 0.3, 0, 0xf2a472);
    addBox(head, 0.52, 0.07, 0.26, 0, 0.23, 0.36, 0xd98755);
  }

  // Optional shopping bag (for customers leaving)
  const bag = new THREE.Group();
  bag.position.set(0.36, 0.35, 0.22);
  addBox(bag, 0.26, 0.32, 0.2, 0, 0, 0, 0xdcb47e);
  addBox(bag, 0.16, 0.08, 0.04, 0, 0.18, 0, 0xa87c49);
  bag.visible = false;
  body.add(bag);

  // Anchor point for carried item stack
  const carryAnchor = new THREE.Group();
  carryAnchor.position.set(0, 0.62, 0.42);
  body.add(carryAnchor);

  root.userData = { body, leftLeg, rightLeg, leftArm, rightArm, head, bag, carryAnchor };
  return root;
}

export function createPlayerModel() {
  return buildVoxelPerson({
    skin: 0xffdfc4,
    hair: 0x7c4f32,
    shirt: 0xfff5e4,
    pants: 0x6794b8,
    apron: 0x7ba8cc,
    hat: 'straw',
    hairStyle: 1,
  });
}

export function createCashierModel() {
  return buildVoxelPerson({
    skin: 0xf9d5b8,
    hair: 0x4b352a,
    shirt: 0xfff8eb,
    pants: 0x5c6f82,
    apron: 0x7ec495,
    hat: 'cap-mint',
    hairStyle: 2,
  });
}

export function createHelperModel() {
  return buildVoxelPerson({
    skin: 0xffdfc4,
    hair: 0x99623b,
    shirt: 0xfff5e4,
    pants: 0x7f6a56,
    apron: 0xf2a472,
    hat: 'cap-peach',
    hairStyle: 0,
  });
}

const CUSTOMER_PALETTES = [
  { skin: 0xffdfc4, hair: 0x5c3c28, shirt: 0xf28b82, pants: 0x4f6885, hairStyle: 1 },
  { skin: 0xf4c9a6, hair: 0xe8c45a, shirt: 0x7cb9e8, pants: 0x59536e, hairStyle: 0 },
  { skin: 0xd9a177, hair: 0x2c2424, shirt: 0x82c98d, pants: 0x4a5568, hairStyle: 3 },
  { skin: 0xffe4ce, hair: 0xb85e3a, shirt: 0xc59be8, pants: 0x4f6478, hairStyle: 2 },
  { skin: 0xf5cfa9, hair: 0x3b2d26, shirt: 0xf6c667, pants: 0x5d6e7e, hairStyle: 0 },
  { skin: 0xffdfc4, hair: 0x75523b, shirt: 0x78c6c2, pants: 0x5c5368, hairStyle: 1 },
];

export function createCustomerModel(index) {
  const pal = CUSTOMER_PALETTES[index % CUSTOMER_PALETTES.length];
  return buildVoxelPerson(pal);
}

/* ---------------- Animals (Crossy-Road Voxel Style) ---------------- */

export function createChickenModel(isChick = false) {
  const root = new THREE.Group();
  const s = isChick ? 0.62 : 1.0;
  const bodyColor = isChick ? 0xf7d44a : 0xfffbf2;

  const body = new THREE.Group();
  root.add(body);

  // Legs
  addBox(body, 0.08 * s, 0.16 * s, 0.08 * s, -0.1 * s, 0.08 * s, 0, 0xe88735);
  addBox(body, 0.08 * s, 0.16 * s, 0.08 * s, 0.1 * s, 0.08 * s, 0, 0xe88735);
  // Feet
  addBox(body, 0.12 * s, 0.04 * s, 0.16 * s, -0.1 * s, 0.02 * s, 0.04 * s, 0xe88735);
  addBox(body, 0.12 * s, 0.04 * s, 0.16 * s, 0.1 * s, 0.02 * s, 0.04 * s, 0xe88735);

  // Plump voxel body
  addBox(body, 0.44 * s, 0.36 * s, 0.52 * s, 0, 0.34 * s, 0, bodyColor);
  // Wings
  addBox(body, 0.08 * s, 0.2 * s, 0.32 * s, -0.25 * s, 0.34 * s, -0.02 * s, isChick ? 0xebc138 : 0xefe7d8);
  addBox(body, 0.08 * s, 0.2 * s, 0.32 * s, 0.25 * s, 0.34 * s, -0.02 * s, isChick ? 0xebc138 : 0xefe7d8);
  // Tail
  addBox(body, 0.22 * s, 0.2 * s, 0.14 * s, 0, 0.46 * s, -0.28 * s, bodyColor);

  // Head
  addBox(body, 0.34 * s, 0.32 * s, 0.32 * s, 0, 0.62 * s, 0.16 * s, bodyColor);
  // Eyes
  addBox(body, 0.06 * s, 0.07 * s, 0.06 * s, -0.16 * s, 0.66 * s, 0.24 * s, 0x221c1c, { castShadow: false });
  addBox(body, 0.06 * s, 0.07 * s, 0.06 * s, 0.16 * s, 0.66 * s, 0.24 * s, 0x221c1c, { castShadow: false });
  // Beak
  addBox(body, 0.12 * s, 0.09 * s, 0.16 * s, 0, 0.58 * s, 0.38 * s, 0xf29335);

  if (!isChick) {
    // Red comb & wattle (straight from inspiration #2!)
    addBox(body, 0.1, 0.14, 0.22, 0, 0.84, 0.16, 0xe24c48);
    addBox(body, 0.09, 0.1, 0.08, 0, 0.49, 0.34, 0xe24c48);
  }

  root.userData = { body };
  return root;
}

export function createCowModel() {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  // 4 chunky legs
  const legPos = [
    [-0.26, -0.34],
    [0.26, -0.34],
    [-0.26, 0.32],
    [0.26, 0.32],
  ];
  for (const [lx, lz] of legPos) {
    addBox(body, 0.18, 0.36, 0.18, lx, 0.22, lz, 0xfff4e4);
    addBox(body, 0.19, 0.1, 0.19, lx, 0.05, lz, 0x5c3e2e);
  }

  // Torso
  addBox(body, 0.78, 0.58, 1.04, 0, 0.66, 0, 0xfff4e4);
  // Brown patches (from inspiration #2!)
  addBox(body, 0.81, 0.32, 0.42, 0, 0.72, -0.15, 0x85523b);
  addBox(body, 0.32, 0.36, 0.36, 0.25, 0.68, 0.26, 0x85523b);
  // Tail
  addBox(body, 0.08, 0.32, 0.08, 0, 0.66, -0.56, 0x85523b);

  // Head
  const head = new THREE.Group();
  head.position.set(0, 0.88, 0.66);
  body.add(head);

  addBox(head, 0.56, 0.5, 0.46, 0, 0, 0, 0x85523b);
  // Cream forehead stripe
  addBox(head, 0.18, 0.3, 0.48, 0, 0.08, 0.01, 0xfff4e4);
  // Wide pink snout
  addBox(head, 0.58, 0.26, 0.24, 0, -0.14, 0.26, 0xf29f9b);
  addBox(head, 0.07, 0.06, 0.04, -0.14, -0.14, 0.39, 0x995350, { castShadow: false });
  addBox(head, 0.07, 0.06, 0.04, 0.14, -0.14, 0.39, 0x995350, { castShadow: false });
  // Big cute eyes
  addBox(head, 0.12, 0.12, 0.05, -0.17, 0.09, 0.23, 0xffffff, { castShadow: false });
  addBox(head, 0.12, 0.12, 0.05, 0.17, 0.09, 0.23, 0xffffff, { castShadow: false });
  addBox(head, 0.06, 0.07, 0.06, -0.16, 0.09, 0.25, 0x261d1d, { castShadow: false });
  addBox(head, 0.06, 0.07, 0.06, 0.16, 0.09, 0.25, 0x261d1d, { castShadow: false });
  // Ears & tiny horns
  addBox(head, 0.18, 0.1, 0.12, -0.34, 0.16, -0.02, 0x85523b);
  addBox(head, 0.18, 0.1, 0.12, 0.34, 0.16, -0.02, 0x85523b);
  addBox(head, 0.1, 0.14, 0.1, -0.18, 0.3, -0.02, 0xe8d9be);
  addBox(head, 0.1, 0.14, 0.1, 0.18, 0.3, -0.02, 0xe8d9be);

  root.userData = { body, head };
  return root;
}

/* ---------------- Products & Crops ---------------- */

export function createItemModel(type) {
  const g = new THREE.Group();
  if (type === 'corn') {
    addBox(g, 0.22, 0.18, 0.42, 0, 0.1, 0, PALETTE.cornGold);
    addBox(g, 0.26, 0.12, 0.18, 0, 0.08, -0.14, PALETTE.cornLeaf);
  } else if (type === 'egg') {
    addBox(g, 0.24, 0.28, 0.24, 0, 0.14, 0, PALETTE.eggWhite);
    addBox(g, 0.16, 0.06, 0.16, 0, 0.3, 0, PALETTE.eggWhite);
  } else if (type === 'apple') {
    addBox(g, 0.26, 0.24, 0.26, 0, 0.12, 0, PALETTE.appleRed);
    addBox(g, 0.05, 0.09, 0.05, 0, 0.27, 0, PALETTE.woodDark);
    addBox(g, 0.1, 0.05, 0.06, 0.06, 0.27, 0, PALETTE.cornLeaf);
  } else if (type === 'milk') {
    addBox(g, 0.22, 0.3, 0.22, 0, 0.15, 0, 0xf2faff);
    addBox(g, 0.14, 0.12, 0.14, 0, 0.35, 0, 0xd8eefc);
    addBox(g, 0.16, 0.07, 0.16, 0, 0.43, 0, PALETTE.milkBlue);
  }
  return g;
}

export function createCornPlant() {
  const root = new THREE.Group();

  // Stage 0: small sprout
  const stage0 = new THREE.Group();
  addBox(stage0, 0.14, 0.24, 0.14, 0, 0.12, 0, 0x7dc955);
  addBox(stage0, 0.32, 0.08, 0.1, 0, 0.2, 0, 0x90d966);
  root.add(stage0);

  // Stage 1: growing stalk
  const stage1 = new THREE.Group();
  addBox(stage1, 0.16, 0.72, 0.16, 0, 0.36, 0, 0x62b046);
  addBox(stage1, 0.56, 0.1, 0.14, 0, 0.45, 0, 0x77c454);
  addBox(stage1, 0.14, 0.1, 0.52, 0, 0.58, 0, 0x77c454);
  root.add(stage1);

  // Stage 2: ripe tall corn with golden cobs
  const stage2 = new THREE.Group();
  addBox(stage2, 0.18, 1.15, 0.18, 0, 0.58, 0, 0x5aa640);
  addBox(stage2, 0.68, 0.1, 0.16, 0, 0.55, 0, 0x74c253);
  addBox(stage2, 0.16, 0.1, 0.64, 0, 0.78, 0, 0x74c253);
  addBox(stage2, 0.12, 0.22, 0.12, 0, 1.24, 0, 0xe8c964); // tassel
  // Golden cobs
  addBox(stage2, 0.2, 0.34, 0.2, 0.17, 0.72, 0.1, PALETTE.cornGold);
  addBox(stage2, 0.2, 0.3, 0.2, -0.16, 0.62, -0.1, PALETTE.cornGold);
  root.add(stage2);

  root.userData = { stages: [stage0, stage1, stage2] };
  return root;
}

export function createAppleTree() {
  const root = new THREE.Group();
  // Trunk
  addBox(root, 0.48, 1.45, 0.48, 0, 0.72, 0, PALETTE.woodDark);
  addBox(root, 0.68, 0.26, 0.68, 0, 0.13, 0, PALETTE.woodDark);
  // Lush voxel canopy
  addBox(root, 1.95, 1.15, 1.95, 0, 1.9, 0, PALETTE.canopyMid);
  addBox(root, 1.55, 0.55, 1.55, 0, 2.65, 0, PALETTE.canopyLight);
  addBox(root, 0.95, 0.35, 0.95, 0, 3.05, 0, 0x7ec963);

  const apples = [];
  const slots = [
    [0.98, 1.75, 0.4],
    [-0.98, 1.95, -0.2],
    [0.35, 1.7, 0.98],
    [-0.4, 2.15, 0.98],
    [0.5, 2.35, -0.82],
    [-0.78, 1.65, 0.55],
  ];
  for (const [ax, ay, az] of slots) {
    const a = addBox(root, 0.24, 0.24, 0.24, ax, ay, az, PALETTE.appleRed);
    apples.push(a);
  }

  root.userData = { apples };
  return root;
}

export function createPineTree(scale = 1) {
  const g = new THREE.Group();
  addBox(g, 0.36, 0.85, 0.36, 0, 0.42, 0, PALETTE.woodDark);
  addBox(g, 1.5, 0.72, 1.5, 0, 1.12, 0, PALETTE.pineDark);
  addBox(g, 1.16, 0.68, 1.16, 0, 1.76, 0, PALETTE.pineMid);
  addBox(g, 0.76, 0.6, 0.76, 0, 2.34, 0, PALETTE.pineLight);
  addBox(g, 0.36, 0.42, 0.36, 0, 2.8, 0, 0x6eb560);
  g.scale.setScalar(scale);
  return g;
}

export function createFlowerCluster(paletteIndex = 0) {
  const colors = [0xf7a199, 0xfce07e, 0xb8a6f0, 0xfff5e4, 0xf28b82];
  const g = new THREE.Group();
  const offsets = [
    [-0.22, -0.14],
    [0.18, -0.18],
    [0.02, 0.18],
    [-0.24, 0.2],
    [0.24, 0.14],
  ];
  offsets.forEach(([ox, oz], idx) => {
    addBox(g, 0.08, 0.18, 0.08, ox, 0.09, oz, 0x5ea84b, { castShadow: false });
    addBox(g, 0.16, 0.14, 0.16, ox, 0.21, oz, colors[(paletteIndex + idx) % colors.length], { castShadow: false });
  });
  return g;
}

/* ---------------- Market Stall, Register, Crates, Pads ---------------- */

export function createCashRegister() {
  const g = new THREE.Group();
  // Base body
  addBox(g, 0.74, 0.34, 0.56, 0, 0.17, 0, PALETTE.registerBody);
  // Top sloped housing
  addBox(g, 0.68, 0.34, 0.36, 0, 0.48, -0.08, PALETTE.registerBody);
  // Display pole & screen
  addBox(g, 0.1, 0.2, 0.1, 0.18, 0.72, -0.14, PALETTE.registerDark);
  addBox(g, 0.34, 0.18, 0.12, 0.18, 0.86, -0.14, 0x3b4d46);
  addBox(g, 0.26, 0.1, 0.04, 0.18, 0.86, -0.07, 0x9ef0b2, { castShadow: false });
  // Keypad
  addBox(g, 0.52, 0.1, 0.24, 0, 0.38, 0.14, 0xfff6e5);
  // Animated cash drawer
  const drawer = new THREE.Group();
  addBox(drawer, 0.62, 0.16, 0.44, 0, 0.12, 0.08, PALETTE.registerDark);
  addBox(drawer, 0.18, 0.06, 0.06, 0, 0.12, 0.32, 0xf2c94c);
  g.add(drawer);

  g.userData = { drawer };
  return g;
}

export function createDisplayCrate(productId) {
  const g = new THREE.Group();
  // Wooden stand legs
  addBox(g, 1.08, 0.58, 0.92, 0, 0.29, 0, PALETTE.woodMid);
  // Rim walls
  addBox(g, 1.16, 0.22, 0.1, 0, 0.66, 0.44, PALETTE.woodLight);
  addBox(g, 1.16, 0.22, 0.1, 0, 0.66, -0.44, PALETTE.woodLight);
  addBox(g, 0.1, 0.22, 0.96, -0.53, 0.66, 0, PALETTE.woodLight);
  addBox(g, 0.1, 0.22, 0.96, 0.53, 0.66, 0, PALETTE.woodLight);
  // Base bed
  addBox(g, 0.98, 0.06, 0.8, 0, 0.6, 0, PALETTE.woodDark);

  // Pre-build 24 visual item slots inside crate (4 tidy layers of 6)
  const slots = [];
  for (let i = 0; i < 24; i++) {
    const layer = Math.floor(i / 6);
    const idx = i % 6;
    const col = idx % 3;
    const row = Math.floor(idx / 3);
    const item = createItemModel(productId);
    item.position.set(
      (col - 1) * 0.28,
      0.64 + layer * 0.21,
      (row - 0.5) * 0.34
    );
    item.rotation.y = ((i * 1.37) % 1) * 0.4 - 0.2;
    item.visible = false;
    g.add(item);
    slots.push(item);
  }

  g.userData = { slots };
  return g;
}

export function createLanternPost(emissiveMat) {
  const g = new THREE.Group();
  addBox(g, 0.24, 0.2, 0.24, 0, 0.1, 0, PALETTE.woodDark);
  addBox(g, 0.14, 1.75, 0.14, 0, 1.0, 0, PALETTE.woodMid);
  addBox(g, 0.14, 0.12, 0.48, 0, 1.82, 0.18, PALETTE.woodMid);
  // Lantern housing
  addBox(g, 0.32, 0.08, 0.32, 0, 1.66, 0.34, PALETTE.woodDark);
  addBox(g, 0.24, 0.28, 0.24, 0, 1.48, 0.34, 0xffe49e, { material: emissiveMat, castShadow: false });
  addBox(g, 0.28, 0.06, 0.28, 0, 1.32, 0.34, PALETTE.woodDark);
  return g;
}

export function createUnlockPad() {
  const g = new THREE.Group();
  const baseMat = new THREE.MeshLambertMaterial({ color: 0xf7e6c4 });
  const borderMat = new THREE.MeshLambertMaterial({ color: 0x8bc996 });

  const base = new THREE.Mesh(getBoxGeo(1.75, 0.08, 1.75), baseMat);
  base.position.y = 0.04;
  base.receiveShadow = true;
  g.add(base);

  // Corner L-brackets
  const corners = [
    [-0.82, -0.82],
    [0.82, -0.82],
    [-0.82, 0.82],
    [0.82, 0.82],
  ];
  for (const [cx, cz] of corners) {
    const c = new THREE.Mesh(getBoxGeo(0.32, 0.12, 0.32), borderMat);
    c.position.set(cx, 0.06, cz);
    g.add(c);
  }

  // Progress bar mesh along front edge
  const fillMat = new THREE.MeshLambertMaterial({ color: 0xf2be42 });
  const fill = new THREE.Mesh(getBoxGeo(1.5, 0.06, 0.16), fillMat);
  fill.position.set(0, 0.09, 0.68);
  fill.scale.x = 0.001;
  g.add(fill);

  g.userData = { baseMat, borderMat, fill };
  return g;
}

export function createZoneRing(radius, color = 0x8fd19e) {
  const g = new THREE.Group();
  const mat = new THREE.MeshLambertMaterial({
    color,
    transparent: true,
    opacity: 0.72,
  });
  const half = radius * 0.9;
  const thick = 0.14;
  const len = radius * 1.8;

  const edges = [
    [len, 0.05, thick, 0, 0.03, -half],
    [len, 0.05, thick, 0, 0.03, half],
    [thick, 0.05, len, -half, 0.03, 0],
    [thick, 0.05, len, half, 0.03, 0],
  ];
  for (const [w, h, d, x, y, z] of edges) {
    const m = new THREE.Mesh(getBoxGeo(w, h, d), mat);
    m.position.set(x, y, z);
    m.receiveShadow = true;
    g.add(m);
  }
  g.userData = { mat };
  return g;
}
