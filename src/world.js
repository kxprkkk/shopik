import * as THREE from 'three';
import { PALETTE, ZONES } from './config.js';
import {
  addBox,
  createCashRegister,
  createFlowerCluster,
  createLanternPost,
  createPineTree,
  createZoneRing,
} from './voxels.js';

export function buildWorld(scene) {
  const world = new THREE.Group();
  scene.add(world);

  // Shared night-emissive materials updated smoothly by day/night cycle
  const windowGlowMat = new THREE.MeshLambertMaterial({
    color: 0xb9d6e8,
    emissive: new THREE.Color(0xffc766),
    emissiveIntensity: 0,
  });

  const lanternGlowMat = new THREE.MeshLambertMaterial({
    color: 0xfff0c4,
    emissive: new THREE.Color(0xffcf6e),
    emissiveIntensity: 0.15,
  });

  const fairyLightMat = new THREE.MeshLambertMaterial({
    color: 0xffeeb5,
    emissive: new THREE.Color(0xffd26a),
    emissiveIntensity: 0,
  });

  const nightPointLights = [];
  function addWarmLight(x, y, z, distance = 8.5, maxIntensity = 2.4) {
    const light = new THREE.PointLight(0xffc970, 0, distance, 1.6);
    light.position.set(x, y, z);
    world.add(light);
    nightPointLights.push({ light, maxIntensity });
    return light;
  }

  /* ---------------- Terrain Island & Stepped Dirt Cliff ---------------- */
  // Main farm grass slab
  addBox(world, 28, 0.6, 25, 0, -0.3, -0.5, PALETTE.grassTop, { castShadow: false });
  // Banded dirt layers beneath island (classic voxel diorama look!)
  addBox(world, 28.4, 0.9, 25.4, 0, -1.05, -0.5, PALETTE.dirtLight, { castShadow: false });
  addBox(world, 28.8, 1.0, 25.8, 0, -2.0, -0.5, PALETTE.dirtMid, { castShadow: false });
  addBox(world, 29.2, 1.2, 26.2, 0, -3.1, -0.5, PALETTE.dirtDark, { castShadow: false });

  // Subtle pastel grass tile variation
  for (let gx = -12; gx <= 12; gx += 2) {
    for (let gz = -11; gz <= 9; gz += 2) {
      if ((gx + gz) % 4 === 0) {
        addBox(world, 1.95, 0.03, 1.95, gx, 0.015, gz, PALETTE.grassAlt, { castShadow: false });
      }
    }
  }

  // Far side meadow across the turquoise stream (where customers arrive!)
  addBox(world, 28, 0.6, 6.5, 0, -0.3, 19.2, PALETTE.grassTop, { castShadow: false });
  addBox(world, 28.4, 1.8, 6.9, 0, -1.5, 19.2, PALETTE.dirtMid, { castShadow: false });
  // Entry road across meadow
  addBox(world, 28, 0.06, 2.6, 0, 0.03, 17.9, PALETTE.path, { castShadow: false });

  /* ---------------- Turquoise Voxel Stream & Bridge ---------------- */
  // River bed
  addBox(world, 30, 1.4, 5.2, 0, -1.65, 13.8, PALETTE.dirtDark, { castShadow: false });
  // Translucent turquoise water
  addBox(world, 30, 0.72, 4.8, 0, -0.62, 13.8, PALETTE.water, {
    transparent: true,
    opacity: 0.82,
    castShadow: false,
  });

  // Animated water ripple strips
  const ripples = [];
  for (let i = 0; i < 10; i++) {
    const r = addBox(
      world,
      1.2 + (i % 3) * 0.5,
      0.04,
      0.22,
      -12 + i * 2.7,
      -0.24,
      12.7 + (i % 3) * 0.95,
      0xbff5f7,
      { transparent: true, opacity: 0.55, castShadow: false }
    );
    ripples.push({ mesh: r, baseX: r.position.x, phase: i * 0.7 });
  }

  // Wooden bridge leading straight to the farm gate & queue
  const bridge = new THREE.Group();
  bridge.position.set(ZONES.queueFront.x, 0, 13.8);
  for (let i = -3; i <= 3; i++) {
    const archY = Math.cos((i / 3.5) * (Math.PI / 2)) * 0.16;
    addBox(bridge, 2.7, 0.18, 0.64, 0, 0.04 + archY, i * 0.76, i % 2 === 0 ? PALETTE.woodLight : PALETTE.woodMid);
  }
  // Bridge side rails
  for (const sx of [-1.28, 1.28]) {
    addBox(bridge, 0.14, 0.68, 0.14, sx, 0.36, -2.1, PALETTE.woodDark);
    addBox(bridge, 0.14, 0.76, 0.14, sx, 0.42, 0, PALETTE.woodDark);
    addBox(bridge, 0.14, 0.68, 0.14, sx, 0.36, 2.1, PALETTE.woodDark);
    addBox(bridge, 0.12, 0.12, 4.4, sx, 0.68, 0, PALETTE.woodLight);
  }
  world.add(bridge);

  /* ---------------- Warm Dirt Paths ---------------- */
  // Main entrance & queue avenue
  addBox(world, 2.4, 0.05, 8.6, 0.4, 0.025, 7.6, PALETTE.path, { castShadow: false });
  // Cross path from cottage to stall to cornfield
  addBox(world, 17.5, 0.05, 2.1, 0.4, 0.025, 4.2, PALETTE.path, { castShadow: false });
  // North spine path toward barn, coop, orchard & pasture
  addBox(world, 2.1, 0.05, 11.2, 2.2, 0.025, -1.6, PALETTE.path, { castShadow: false });
  // Stepping stones to cottage door
  addBox(world, 2.4, 0.05, 2.1, -7.1, 0.025, 5.5, PALETTE.pathAlt, { castShadow: false });

  /* ---------------- Stepped Background Hills & Pines ---------------- */
  const hillConfigs = [
    [-14.5, 0.6, -11.5, 6.5, 1.2, 6.5],
    [-15.5, 1.5, -12.2, 4.2, 1.0, 4.5],
    [-7.5, 0.55, -13.6, 9.0, 1.1, 4.4],
    [1.8, 0.65, -13.8, 9.6, 1.3, 4.6],
    [3.0, 1.55, -14.4, 5.5, 0.9, 3.0],
    [11.2, 0.6, -13.4, 8.4, 1.2, 5.2],
    [14.8, 0.65, -6.5, 4.8, 1.3, 9.5],
    [15.4, 1.5, -7.2, 3.2, 0.9, 6.0],
    [-15.2, 0.65, -2.5, 4.4, 1.3, 9.8],
    [-15.2, 0.55, 6.5, 4.2, 1.1, 7.6],
  ];
  for (const [x, y, z, w, h, d] of hillConfigs) {
    addBox(world, w, h, d, x, y, z, PALETTE.grassHill);
    addBox(world, w - 0.1, h * 0.45, d - 0.1, x, y - h * 0.5, z, PALETTE.dirtLight);
  }

  const pineCoords = [
    [-14.4, 1.2, -10.8, 1.1],
    [-15.6, 2.0, -12.3, 0.95],
    [-11.8, 1.1, -13.6, 1.05],
    [-6.2, 1.1, -14.0, 1.15],
    [-2.4, 1.1, -13.5, 0.9],
    [2.6, 2.0, -14.3, 1.15],
    [6.6, 1.2, -13.7, 1.0],
    [11.4, 1.2, -13.1, 1.1],
    [14.8, 1.3, -9.2, 1.0],
    [15.3, 1.9, -6.2, 1.15],
    [14.5, 1.3, -3.2, 0.9],
    [-14.9, 1.3, -4.5, 1.05],
    [-14.9, 1.3, 0.2, 0.95],
    [-14.8, 1.1, 5.4, 1.0],
    [-11.8, 0, 19.6, 0.95],
    [-8.2, 0, 20.4, 1.1],
    [8.8, 0, 20.1, 1.05],
    [12.0, 0, 19.4, 0.9],
  ];
  for (const [px, py, pz, sc] of pineCoords) {
    const p = createPineTree(sc);
    p.position.set(px, py, pz);
    world.add(p);
  }

  /* ---------------- Front Farm Fence & Entrance Gate ---------------- */
  function addFenceRow(x1, z1, x2, z2, posts) {
    for (let i = 0; i <= posts; i++) {
      const t = i / posts;
      const x = x1 + (x2 - x1) * t;
      const z = z1 + (z2 - z1) * t;
      addBox(world, 0.18, 0.85, 0.18, x, 0.42, z, PALETTE.woodDark);
    }
    const cx = (x1 + x2) * 0.5;
    const cz = (z1 + z2) * 0.5;
    const len = Math.hypot(x2 - x1, z2 - z1);
    const angle = Math.atan2(x2 - x1, z2 - z1);
    const railGroup = new THREE.Group();
    railGroup.position.set(cx, 0, cz);
    railGroup.rotation.y = angle;
    addBox(railGroup, 0.08, 0.12, len, 0, 0.62, 0, PALETTE.woodLight);
    addBox(railGroup, 0.08, 0.12, len, 0, 0.34, 0, PALETTE.woodLight);
    world.add(railGroup);
  }

  // Front farm boundary along the stream with open entrance around x = 0.4
  addFenceRow(-12.2, 10.6, -1.6, 10.6, 6);
  addFenceRow(2.4, 10.6, 12.2, 10.6, 6);

  // Entrance wooden archway right in front of the queue!
  const arch = new THREE.Group();
  arch.position.set(0.4, 0, 10.6);
  addBox(arch, 0.28, 2.5, 0.28, -1.9, 1.25, 0, PALETTE.woodDark);
  addBox(arch, 0.28, 2.5, 0.28, 1.9, 1.25, 0, PALETTE.woodDark);
  addBox(arch, 4.35, 0.28, 0.34, 0, 2.48, 0, PALETTE.woodMid);
  // Decorative sign board on top with pastel awning accent
  addBox(arch, 2.2, 0.56, 0.16, 0, 2.86, 0.04, PALETTE.woodLight);
  addBox(arch, 1.96, 0.36, 0.18, 0, 2.86, 0.05, PALETTE.cream);
  addBox(arch, 2.34, 0.12, 0.24, 0, 3.18, 0.04, PALETTE.awningA);
  // Hanging warm lantern on gatepost
  addBox(arch, 0.22, 0.28, 0.22, -1.6, 2.12, 0, 0xffe49e, { material: lanternGlowMat, castShadow: false });
  addBox(arch, 0.22, 0.28, 0.22, 1.6, 2.12, 0, 0xffe49e, { material: lanternGlowMat, castShadow: false });
  world.add(arch);
  addWarmLight(0.4, 2.5, 10.6, 9.0, 2.2);

  /* ---------------- Cozy Blue-Roof Cottage ("Domek" - Sleep Spot) ---------------- */
  const cottage = new THREE.Group();
  cottage.position.set(-9.6, 0, 5.8);
  // Stone foundation
  addBox(cottage, 4.3, 0.36, 3.8, 0, 0.18, 0, 0xb8b2a6);
  // Cream plaster walls
  addBox(cottage, 4.0, 2.25, 3.5, 0, 1.48, 0, PALETTE.cream);
  // Timber corner beams
  for (const sx of [-1.96, 1.96]) {
    for (const sz of [-1.7, 1.7]) {
      addBox(cottage, 0.2, 2.3, 0.2, sx, 1.48, sz, PALETTE.woodMid);
    }
  }
  // Stepped pastel-blue voxel roof
  const roofSteps = [
    [4.6, 0.38, 4.1, 2.74],
    [4.2, 0.38, 3.3, 3.12],
    [3.8, 0.38, 2.5, 3.5],
    [3.4, 0.38, 1.7, 3.88],
    [3.0, 0.36, 0.9, 4.24],
  ];
  roofSteps.forEach(([rw, rh, rd, ry], idx) => {
    addBox(cottage, rw, rh, rd, 0, ry, 0, idx % 2 === 0 ? PALETTE.cottageRoof : PALETTE.cottageRoofDark);
  });
  // Brick chimney
  addBox(cottage, 0.62, 1.35, 0.62, -1.1, 4.15, -0.7, 0xb36456);
  addBox(cottage, 0.76, 0.18, 0.76, -1.1, 4.86, -0.7, 0x8f4e43);

  // Wooden door facing right (+X toward the farm yard)
  addBox(cottage, 0.14, 1.42, 0.92, 2.02, 1.06, 0.45, PALETTE.woodMid);
  addBox(cottage, 0.1, 0.12, 0.12, 2.1, 1.02, 0.74, 0xf2c94c);
  // Cozy porch step
  addBox(cottage, 0.7, 0.22, 1.3, 2.35, 0.11, 0.45, PALETTE.woodLight);
  // Warm cottage windows (glow gold at night!)
  addBox(cottage, 0.12, 0.72, 0.72, 2.02, 1.55, -0.82, 0xb9d6e8, { material: windowGlowMat, castShadow: false });
  addBox(cottage, 0.76, 0.72, 0.12, -0.85, 1.55, 1.78, 0xb9d6e8, { material: windowGlowMat, castShadow: false });
  addBox(cottage, 0.76, 0.72, 0.12, 0.78, 1.55, 1.78, 0xb9d6e8, { material: windowGlowMat, castShadow: false });
  // Attic round-ish voxel window
  addBox(cottage, 0.14, 0.56, 0.56, 2.0, 3.05, 0, 0xb9d6e8, { material: windowGlowMat, castShadow: false });
  // Window flower box
  addBox(cottage, 0.94, 0.24, 0.34, 0.78, 0.96, 1.92, PALETTE.woodMid);
  addBox(cottage, 0.76, 0.2, 0.22, 0.78, 1.15, 1.92, 0xf29a8f, { castShadow: false });
  world.add(cottage);

  // Warm cottage porch light + sleep zone ring
  addWarmLight(-7.0, 2.5, 6.2, 12.0, 3.4);
  const sleepRing = createZoneRing(1.25, 0xffd97d);
  sleepRing.position.set(ZONES.sleepZone.x, 0, ZONES.sleepZone.z);
  sleepRing.visible = false;
  world.add(sleepRing);

  /* ---------------- Iconic Red Barn & Silo (Inspiration #5 & #6) ---------------- */
  const barn = new THREE.Group();
  barn.position.set(-8.6, 0, -6.8);
  // Foundation & red walls
  addBox(barn, 5.2, 0.3, 4.4, 0, 0.15, 0, 0xaba398);
  addBox(barn, 4.9, 2.5, 4.1, 0, 1.55, 0, PALETTE.barnRed);
  // Cream vertical trim
  for (const sx of [-2.42, 2.42]) {
    for (const sz of [-2.02, 2.02]) {
      addBox(barn, 0.22, 2.55, 0.22, sx, 1.55, sz, PALETTE.cream);
    }
  }
  // Barn gambrel roof
  addBox(barn, 5.4, 0.55, 4.5, 0, 3.05, 0, PALETTE.barnRoof);
  addBox(barn, 4.6, 0.55, 3.5, 0, 3.58, 0, PALETTE.barnRed);
  addBox(barn, 3.4, 0.52, 2.3, 0, 4.08, 0, PALETTE.barnRoof);
  addBox(barn, 2.0, 0.42, 1.2, 0, 4.52, 0, PALETTE.barnRoof);
  // Double barn doors facing front (+Z)
  addBox(barn, 1.95, 1.85, 0.16, 0, 1.22, 2.06, PALETTE.cream);
  addBox(barn, 1.65, 1.6, 0.2, 0, 1.2, 2.09, PALETTE.barnRed);
  addBox(barn, 0.14, 1.7, 0.24, 0, 1.22, 2.11, PALETTE.cream);
  // Warm loft window
  addBox(barn, 0.84, 0.72, 0.16, 0, 3.15, 2.12, 0xb9d6e8, { material: windowGlowMat, castShadow: false });
  // Side barn windows
  addBox(barn, 0.14, 0.65, 0.65, 2.48, 1.65, -0.7, 0xb9d6e8, { material: windowGlowMat, castShadow: false });
  addBox(barn, 0.14, 0.65, 0.65, 2.48, 1.65, 0.7, 0xb9d6e8, { material: windowGlowMat, castShadow: false });

  // String of warm fairy lights across barn front eaves (like Inspiration #6!)
  for (let i = -4; i <= 4; i++) {
    const droop = Math.cos((i / 4.5) * (Math.PI / 2)) * 0.16;
    addBox(barn, 0.13, 0.13, 0.13, i * 0.56, 2.66 - droop, 2.28, 0xffeeb5, {
      material: fairyLightMat,
      castShadow: false,
    });
  }
  world.add(barn);
  addWarmLight(-8.6, 2.6, -4.2, 9.5, 2.2);

  // Silo next to the barn with twinkling fairy-light rings!
  const silo = new THREE.Group();
  silo.position.set(-11.8, 0, -8.5);
  addBox(silo, 2.0, 4.6, 2.0, 0, 2.3, 0, PALETTE.siloMetal);
  addBox(silo, 1.7, 0.55, 1.7, 0, 4.88, 0, PALETTE.siloTop);
  addBox(silo, 1.15, 0.42, 1.15, 0, 5.34, 0, PALETTE.siloTop);
  // Fairy light bulbs wrapping silo
  for (const ringY of [2.1, 3.3, 4.35]) {
    for (let a = 0; a < 8; a++) {
      const ang = (a / 8) * Math.PI * 2;
      addBox(
        silo,
        0.13,
        0.13,
        0.13,
        Math.cos(ang) * 1.08,
        ringY,
        Math.sin(ang) * 1.08,
        0xffeeb5,
        { material: fairyLightMat, castShadow: false }
      );
    }
  }
  world.add(silo);

  // Decorative hay bales near barn
  addBox(world, 0.95, 0.65, 0.65, -5.6, 0.32, -7.8, 0xf0c95b);
  addBox(world, 0.95, 0.65, 0.65, -5.4, 0.32, -7.0, 0xe8be4d);
  addBox(world, 0.9, 0.6, 0.6, -5.5, 0.92, -7.4, 0xf5d46e);

  /* ---------------- Market Stall ("Lada") & Cash Register ("Kasa") ---------------- */
  const stall = new THREE.Group();
  world.add(stall);

  // Main wooden checkout counter
  addBox(stall, 2.1, 0.95, 1.1, ZONES.registerPos.x, 0.48, ZONES.registerPos.z, PALETTE.woodMid);
  addBox(stall, 2.26, 0.14, 1.24, ZONES.registerPos.x, 1.0, ZONES.registerPos.z, PALETTE.woodLight);

  // Compact awning posts over the register counter only (keeps player & crates clearly visible!)
  addBox(stall, 0.15, 2.65, 0.15, -0.58, 1.32, 5.72, PALETTE.woodDark);
  addBox(stall, 0.15, 2.65, 0.15, 1.42, 1.32, 5.72, PALETTE.woodDark);
  addBox(stall, 0.15, 2.48, 0.15, -0.58, 1.24, 6.62, PALETTE.woodDark);
  addBox(stall, 0.15, 2.48, 0.15, 1.42, 1.24, 6.62, PALETTE.woodDark);

  // Pastel peach & cream striped mini-awning over the cash register
  const stripeCount = 6;
  const awningWidth = 2.46;
  const sw = awningWidth / stripeCount;
  for (let i = 0; i < stripeCount; i++) {
    const sx = -0.81 + sw * (i + 0.5);
    const col = i % 2 === 0 ? PALETTE.awningA : PALETTE.awningB;
    addBox(stall, sw + 0.01, 0.15, 1.22, sx, 2.64, 6.22, col);
    addBox(stall, sw + 0.01, 0.22, 0.1, sx, 2.47, 6.82, col);
  }

  // Hanging warm lamp under stall awning
  addBox(stall, 0.22, 0.22, 0.22, 0.4, 2.4, 6.22, 0xffe49e, { material: lanternGlowMat, castShadow: false });
  addWarmLight(1.4, 2.5, 6.3, 12.5, 3.0);

  // Cash Register on the counter
  const register = createCashRegister();
  register.position.set(ZONES.registerPos.x, 1.07, ZONES.registerPos.z);
  register.rotation.y = 0; // faces front toward customers
  stall.add(register);

  // Checkout stand ring behind the register
  const checkoutRing = createZoneRing(1.05, 0x7fd49a);
  checkoutRing.position.set(ZONES.checkoutStand.x, 0, ZONES.checkoutStand.z);
  world.add(checkoutRing);

  /* ---------------- Path Lanterns & Pastel Flowerbeds ---------------- */
  const lanternPositions = [
    [-2.0, 6.6, 0],
    [3.8, 3.0, Math.PI],
    [9.8, 3.2, Math.PI],
    [-4.8, 3.2, Math.PI],
    [-1.2, 16.4, 0],
  ];
  for (const [lx, lz, rot] of lanternPositions) {
    const post = createLanternPost(lanternGlowMat);
    post.position.set(lx, 0, lz);
    post.rotation.y = rot;
    world.add(post);
    addWarmLight(lx, 2.0, lz, 9.5, 2.2);
  }

  const flowerPositions = [
    [-5.8, 8.6, 0],
    [-4.2, 9.2, 2],
    [-11.4, 8.8, 1],
    [4.4, 9.1, 3],
    [7.8, 8.8, 0],
    [10.2, 5.4, 4],
    [-4.6, -5.2, 1],
    [11.0, -8.5, 2],
    [-6.2, 19.2, 0],
    [5.8, 19.4, 3],
  ];
  for (const [fx, fz, pi] of flowerPositions) {
    const fl = createFlowerCluster(pi);
    fl.position.set(fx, 0, fz);
    world.add(fl);
  }

  /* ---------------- Night Fireflies ---------------- */
  const fireflies = [];
  const fireflyMat = new THREE.MeshBasicMaterial({
    color: 0xffe985,
    transparent: true,
    opacity: 0,
  });
  const fireflyGeo = new THREE.BoxGeometry(0.14, 0.14, 0.14);
  for (let i = 0; i < 18; i++) {
    const m = new THREE.Mesh(fireflyGeo, fireflyMat);
    const baseX = -10 + (i * 3.7) % 21;
    const baseZ = -8 + (i * 5.3) % 21;
    m.position.set(baseX, 0.8 + (i % 4) * 0.35, baseZ);
    world.add(m);
    fireflies.push({
      mesh: m,
      baseX,
      baseZ,
      baseY: m.position.y,
      phase: i * 1.17,
      speed: 0.7 + (i % 5) * 0.18,
    });
  }

  /* ---------------- Static Colliders (simple AABB obstacles) ---------------- */
  const obstacles = [
    { minX: -11.9, maxX: -7.4, minZ: 3.7, maxZ: 7.9 }, // Cottage
    { minX: -11.3, maxX: -6.0, minZ: -9.1, maxZ: -4.5 }, // Barn
    { minX: -13.0, maxX: -10.6, minZ: -9.7, maxZ: -7.3 }, // Silo
    { minX: -0.8, maxX: 7.4, minZ: 5.45, maxZ: 6.75 }, // Market counter + crates line
  ];

  function updateEnvironment(time, nightFactor) {
    // Animate stream ripples
    for (const r of ripples) {
      r.mesh.position.x = r.baseX + Math.sin(time * 0.8 + r.phase) * 0.55;
    }

    // Warm night glow on windows, lanterns, fairy lights & point lights
    windowGlowMat.emissiveIntensity = nightFactor * 1.15;
    windowGlowMat.color.setHex(nightFactor > 0.35 ? 0xffe4a8 : 0xb9d6e8);
    lanternGlowMat.emissiveIntensity = 0.12 + nightFactor * 1.35;
    fairyLightMat.emissiveIntensity = nightFactor * (1.05 + Math.sin(time * 3.5) * 0.15);

    for (const pl of nightPointLights) {
      pl.light.intensity = nightFactor * pl.maxIntensity;
    }

    // Fireflies appear softly during dusk/night
    const ffOpacity = Math.max(0, (nightFactor - 0.35) / 0.65);
    fireflyMat.opacity = ffOpacity * 0.85;
    if (ffOpacity > 0.01) {
      for (const ff of fireflies) {
        ff.mesh.visible = true;
        ff.mesh.position.x = ff.baseX + Math.sin(time * ff.speed + ff.phase) * 0.85;
        ff.mesh.position.z = ff.baseZ + Math.cos(time * ff.speed * 0.8 + ff.phase) * 0.75;
        ff.mesh.position.y = ff.baseY + Math.sin(time * 2.1 + ff.phase) * 0.28;
      }
    } else {
      for (const ff of fireflies) ff.mesh.visible = false;
    }

    // Pulse checkout ring subtly
    checkoutRing.userData.mat.opacity = 0.52 + Math.sin(time * 3.2) * 0.16;

    // Sleep ring pulses warmly at night
    sleepRing.visible = nightFactor > 0.55;
    if (sleepRing.visible) {
      sleepRing.userData.mat.opacity = 0.65 + Math.sin(time * 3.8) * 0.22;
    }
  }

  return {
    world,
    register,
    checkoutRing,
    sleepRing,
    obstacles,
    updateEnvironment,
  };
}
