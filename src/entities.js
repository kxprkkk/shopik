import * as THREE from 'three';
import {
  CRATE_MAX_STOCK,
  PALETTE,
  PRODUCTS,
  PRODUCT_ORDER,
  UNLOCK_PADS,
  WORLD_BOUNDS,
  ZONES,
} from './config.js';
import {
  addBox,
  createAppleTree,
  createCashierModel,
  createChickenModel,
  createCornPlant,
  createCowModel,
  createCustomerModel,
  createDisplayCrate,
  createHelperModel,
  createItemModel,
  createPlayerModel,
  createUnlockPad,
} from './voxels.js';

function lerpAngle(current, target, t) {
  let diff = target - current;
  while (diff < -Math.PI) diff += Math.PI * 2;
  while (diff > Math.PI) diff -= Math.PI * 2;
  return current + diff * t;
}

function animateWalk(model, walkPhase, isMoving, carryingCount) {
  const { body, leftLeg, rightLeg, leftArm, rightArm } = model.userData;
  if (isMoving) {
    const hop = Math.abs(Math.sin(walkPhase)) * 0.16;
    body.position.y = hop;
    body.rotation.z = Math.sin(walkPhase) * 0.07;
    leftLeg.rotation.x = Math.sin(walkPhase) * 0.55;
    rightLeg.rotation.x = -Math.sin(walkPhase) * 0.55;
    if (carryingCount > 0) {
      leftArm.rotation.x = -1.15;
      rightArm.rotation.x = -1.15;
    } else {
      leftArm.rotation.x = -Math.sin(walkPhase) * 0.45;
      rightArm.rotation.x = Math.sin(walkPhase) * 0.45;
    }
  } else {
    body.position.y *= 0.82;
    body.rotation.z *= 0.82;
    leftLeg.rotation.x *= 0.82;
    rightLeg.rotation.x *= 0.82;
    const targetArm = carryingCount > 0 ? -1.15 : 0;
    leftArm.rotation.x += (targetArm - leftArm.rotation.x) * 0.2;
    rightArm.rotation.x += (targetArm - rightArm.rotation.x) * 0.2;
  }
}

export class GameSimulation {
  constructor({ scene, worldData, state, audio, onStateDirty, onFloatPop, onUnlock, onSleepRequested }) {
    this.scene = scene;
    this.worldData = worldData;
    this.state = state;
    this.audio = audio;
    this.onStateDirty = onStateDirty;
    this.onFloatPop = onFloatPop;
    this.onUnlock = onUnlock;
    this.onSleepRequested = onSleepRequested;

    this.root = new THREE.Group();
    scene.add(this.root);

    // Player
    this.player = {
      mesh: createPlayerModel(),
      x: 1.8,
      z: 3.6,
      rotY: 0,
      walkPhase: 0,
      carried: [], // { type, mesh }
      harvestTimer: 0,
      crateTimer: 0,
      checkoutTimer: 0,
      padPayTimer: 0,
      sleepHoldTimer: 0,
    };
    this.player.mesh.position.set(this.player.x, 0, this.player.z);
    this.root.add(this.player.mesh);

    // Dynamic lists
    this.flyingItems = [];
    this.particles = [];
    this.popAnimators = [];
    this.customers = [];
    this.customerSerial = 0;
    this.spawnTimer = 0.2;
    this.registerDrawerTimer = 0;

    // Stations & interactive world objects
    this.crates = {};
    this.pads = {};
    this.cornPlants = [];
    this.coop = null;
    this.orchard = null;
    this.pasture = null;
    this.cashier = null;
    this.helper = null;

    this._buildCrates();
    this._buildCornField();
    this._buildUnlockPads();
    this._syncUnlockedStructures(true);
  }

  /* ---------------- Stats from Upgrades ---------------- */

  getPlayerSpeed() {
    return 4.9 + this.state.upgrades.speed * 0.55;
  }

  getCarryCapacity() {
    return 5 + this.state.upgrades.capacity * 2;
  }

  getActionInterval() {
    return Math.max(0.14, 0.34 - this.state.upgrades.harvest * 0.04);
  }

  getProductPrice(productId) {
    const base = PRODUCTS[productId].basePrice;
    return Math.round(base * (1 + this.state.upgrades.prices * 0.25));
  }

  getUnlockedProducts() {
    const list = ['corn'];
    if (this.state.unlocked.coop) list.push('egg');
    if (this.state.unlocked.orchard) list.push('apple');
    if (this.state.unlocked.pasture) list.push('milk');
    return list;
  }

  /* ---------------- World Stations Construction ---------------- */

  _buildCrates() {
    for (const id of PRODUCT_ORDER) {
      const cfg = PRODUCTS[id];
      const crate = createDisplayCrate(id);
      crate.position.set(cfg.crateX, 0, cfg.crateZ);
      crate.visible = id === 'corn';
      this.root.add(crate);
      this.crates[id] = {
        id,
        mesh: crate,
        x: cfg.crateX,
        z: cfg.crateZ,
        maxStock: CRATE_MAX_STOCK,
      };
    }
    this._refreshAllCrateVisuals();
  }

  _refreshCrateVisual(id) {
    const crate = this.crates[id];
    if (!crate) return;
    const count = this.state.crates[id] || 0;
    const slots = crate.mesh.userData.slots;
    for (let i = 0; i < slots.length; i++) {
      slots[i].visible = i < count;
    }
  }

  _refreshAllCrateVisuals() {
    for (const id of PRODUCT_ORDER) {
      this._refreshCrateVisual(id);
    }
  }

  _buildCornField() {
    const group = new THREE.Group();
    group.position.set(7.4, 0, 0.7);
    this.root.add(group);

    // Rich tilled soil plot with wooden border
    addBox(group, 4.9, 0.14, 4.9, 0, 0.07, 0, PALETTE.soil, { castShadow: false });
    addBox(group, 5.1, 0.18, 0.18, 0, 0.09, -2.5, PALETTE.woodMid);
    addBox(group, 5.1, 0.18, 0.18, 0, 0.09, 2.5, PALETTE.woodMid);
    addBox(group, 0.18, 0.18, 5.1, -2.5, 0.09, 0, PALETTE.woodMid);
    addBox(group, 0.18, 0.18, 5.1, 2.5, 0.09, 0, PALETTE.woodMid);

    // 3x3 corn stalks (all start ripe!)
    for (let r = -1; r <= 1; r++) {
      for (let c = -1; c <= 1; c++) {
        const plant = createCornPlant();
        const lx = c * 1.38;
        const lz = r * 1.38;
        plant.position.set(lx, 0.12, lz);
        group.add(plant);
        const entry = {
          mesh: plant,
          worldX: 7.4 + lx,
          worldZ: 0.7 + lz,
          growth: 1, // 0..1, ripe when >= 1
          regrowTime: 6.2,
          phase: (r + 2) * 1.1 + c * 0.7,
        };
        this._updateCornVisual(entry);
        this.cornPlants.push(entry);
      }
    }
  }

  _updateCornVisual(entry) {
    const [s0, s1, s2] = entry.mesh.userData.stages;
    s0.visible = entry.growth < 0.45;
    s1.visible = entry.growth >= 0.45 && entry.growth < 1;
    s2.visible = entry.growth >= 1;
  }

  _buildCoop(animatePop) {
    if (this.coop) return;
    const g = new THREE.Group();
    const cx = -3.0;
    const cz = -0.8;
    g.position.set(cx, 0, cz);
    this.root.add(g);

    // Soft fenced pen
    addBox(g, 5.2, 0.04, 4.4, 0, 0.02, 0, 0x9cd96b, { castShadow: false });
    // Fence posts & rails around back, left, right, partial front
    const posts = [
      [-2.6, -2.2], [-0.9, -2.2], [0.9, -2.2], [2.6, -2.2],
      [-2.6, 0], [-2.6, 2.2], [2.6, 0], [2.6, 2.2],
      [-0.9, 2.2],
    ];
    for (const [px, pz] of posts) {
      addBox(g, 0.16, 0.72, 0.16, px, 0.36, pz, PALETTE.woodDark);
    }
    addBox(g, 5.2, 0.1, 0.08, 0, 0.52, -2.2, PALETTE.woodLight);
    addBox(g, 0.08, 0.1, 4.4, -2.6, 0.52, 0, PALETTE.woodLight);
    addBox(g, 0.08, 0.1, 4.4, 2.6, 0.52, 0, PALETTE.woodLight);
    addBox(g, 1.8, 0.1, 0.08, -1.7, 0.52, 2.2, PALETTE.woodLight);

    // Cute miniature wooden coop house
    addBox(g, 1.8, 1.25, 1.4, -1.45, 0.65, -1.25, PALETTE.woodLight);
    addBox(g, 2.1, 0.3, 1.65, -1.45, 1.42, -1.25, PALETTE.barnRed);
    addBox(g, 1.6, 0.25, 1.2, -1.45, 1.68, -1.25, PALETTE.barnRoof);
    addBox(g, 0.55, 0.65, 0.1, -1.45, 0.42, -0.52, PALETTE.woodDark);
    // Ramp
    addBox(g, 0.52, 0.1, 0.65, -1.45, 0.12, -0.22, PALETTE.woodMid);

    // Straw egg collection basket at front-right corner of pen
    const basket = new THREE.Group();
    basket.position.set(1.35, 0, 1.85);
    addBox(basket, 1.35, 0.22, 1.05, 0, 0.11, 0, PALETTE.woodMid);
    addBox(basket, 1.18, 0.12, 0.88, 0, 0.22, 0, 0xf2cf66);
    g.add(basket);

    const eggSlots = [];
    for (let i = 0; i < 8; i++) {
      const egg = createItemModel('egg');
      const col = i % 4;
      const row = Math.floor(i / 4);
      egg.position.set((col - 1.5) * 0.28, 0.26, (row - 0.5) * 0.34);
      egg.visible = i < 3;
      basket.add(egg);
      eggSlots.push(egg);
    }

    // 3 hens + 1 sunny chick wandering inside
    const animals = [];
    const specs = [
      { isChick: false, x: -0.2, z: 0.2 },
      { isChick: false, x: 1.1, z: -0.7 },
      { isChick: false, x: 0.4, z: 0.9 },
      { isChick: true, x: -0.9, z: 1.0 },
    ];
    for (const sp of specs) {
      const m = createChickenModel(sp.isChick);
      m.position.set(sp.x, 0, sp.z);
      g.add(m);
      animals.push({
        mesh: m,
        x: sp.x,
        z: sp.z,
        tx: sp.x,
        tz: sp.z,
        wait: Math.random() * 2,
        hopPhase: Math.random() * 6,
      });
    }

    this.coop = {
      group: g,
      basketWorldX: cx + 1.35,
      basketWorldZ: cz + 1.85,
      eggs: 3,
      maxEggs: 8,
      eggTimer: 0,
      eggSlots,
      animals,
    };

    this.crates.egg.mesh.visible = true;
    if (animatePop) this._startPop(g);
  }

  _buildOrchard(animatePop) {
    if (this.orchard) return;
    const g = new THREE.Group();
    const ox = 8.4;
    const oz = -5.6;
    g.position.set(ox, 0, oz);
    this.root.add(g);

    const trees = [];
    const offsets = [
      [-1.7, -1.1],
      [1.7, -1.2],
      [0.1, 1.5],
    ];
    for (const [tx, tz] of offsets) {
      const tree = createAppleTree();
      tree.position.set(tx, 0, tz);
      g.add(tree);

      // Harvest basket right under tree
      const basket = new THREE.Group();
      basket.position.set(tx, 0, tz + 1.05);
      addBox(basket, 0.9, 0.24, 0.72, 0, 0.12, 0, PALETTE.woodMid);
      g.add(basket);

      const slots = [];
      for (let i = 0; i < 4; i++) {
        const a = createItemModel('apple');
        a.position.set(((i % 2) - 0.5) * 0.34, 0.24, (Math.floor(i / 2) - 0.5) * 0.28);
        a.visible = i < 2;
        basket.add(a);
        slots.push(a);
      }

      trees.push({
        tree,
        worldX: ox + tx,
        worldZ: oz + tz + 1.05,
        count: 2,
        max: 4,
        timer: 0,
        slots,
      });
    }

    this.orchard = { group: g, trees };
    this.crates.apple.mesh.visible = true;
    if (animatePop) this._startPop(g);
  }

  _buildPasture(animatePop) {
    if (this.pasture) return;
    const g = new THREE.Group();
    const px = -1.2;
    const pz = -6.8;
    g.position.set(px, 0, pz);
    this.root.add(g);

    addBox(g, 5.8, 0.04, 4.6, 0, 0.02, 0, 0x9ad669, { castShadow: false });
    const posts = [
      [-2.9, -2.3], [-1.0, -2.3], [1.0, -2.3], [2.9, -2.3],
      [-2.9, 0], [-2.9, 2.3], [2.9, 0], [2.9, 2.3],
      [-1.0, 2.3],
    ];
    for (const [fx, fz] of posts) {
      addBox(g, 0.16, 0.8, 0.16, fx, 0.4, fz, PALETTE.woodDark);
    }
    addBox(g, 5.8, 0.1, 0.08, 0, 0.58, -2.3, PALETTE.woodLight);
    addBox(g, 0.08, 0.1, 4.6, -2.9, 0.58, 0, PALETTE.woodLight);
    addBox(g, 0.08, 0.1, 4.6, 2.9, 0.58, 0, PALETTE.woodLight);
    addBox(g, 2.0, 0.1, 0.08, -1.9, 0.58, 2.3, PALETTE.woodLight);

    // Water trough
    addBox(g, 1.3, 0.36, 0.65, -1.8, 0.18, -1.45, PALETTE.woodMid);
    addBox(g, 1.1, 0.08, 0.48, -1.8, 0.34, -1.45, PALETTE.water, { castShadow: false });

    // Milk stand at front-right
    const stand = new THREE.Group();
    stand.position.set(1.55, 0, 2.05);
    addBox(stand, 1.4, 0.35, 0.95, 0, 0.18, 0, PALETTE.woodMid);
    g.add(stand);

    const milkSlots = [];
    for (let i = 0; i < 6; i++) {
      const m = createItemModel('milk');
      const col = i % 3;
      const row = Math.floor(i / 3);
      m.position.set((col - 1) * 0.36, 0.36, (row - 0.5) * 0.36);
      m.visible = i < 2;
      stand.add(m);
      milkSlots.push(m);
    }

    // 2 cute voxel cows
    const cows = [];
    for (const [cx, cz] of [[-0.8, 0.2], [1.1, -0.5]]) {
      const cow = createCowModel();
      cow.position.set(cx, 0, cz);
      g.add(cow);
      cows.push({
        mesh: cow,
        x: cx,
        z: cz,
        tx: cx,
        tz: cz,
        wait: 1 + Math.random() * 2,
        hopPhase: Math.random() * 5,
      });
    }

    this.pasture = {
      group: g,
      standWorldX: px + 1.55,
      standWorldZ: pz + 2.05,
      milk: 2,
      maxMilk: 6,
      milkTimer: 0,
      milkSlots,
      cows,
    };

    this.crates.milk.mesh.visible = true;
    if (animatePop) this._startPop(g);
  }

  _buildCashier(animatePop) {
    if (this.cashier) return;
    const mesh = createCashierModel();
    mesh.position.set(ZONES.registerPos.x - 0.15, 0, ZONES.registerPos.z - 1.15);
    mesh.rotation.y = 0;
    this.root.add(mesh);
    this.cashier = {
      mesh,
      timer: 0,
      bobTimer: 0,
    };
    if (animatePop) this._startPop(mesh);
  }

  _buildHelper(animatePop) {
    if (this.helper) return;
    const mesh = createHelperModel();
    mesh.position.set(-4.0, 0, 3.6);
    this.root.add(mesh);
    this.helper = {
      mesh,
      x: -4.0,
      z: 3.6,
      rotY: 0,
      walkPhase: 0,
      carried: [],
      maxCarry: 4,
      mode: 'gather',
      actionTimer: 0,
    };
    if (animatePop) this._startPop(mesh);
  }

  _buildUnlockPads() {
    for (const cfg of UNLOCK_PADS) {
      const padMesh = createUnlockPad();
      padMesh.position.set(cfg.x, 0, cfg.z);
      this.root.add(padMesh);
      this.pads[cfg.id] = {
        cfg,
        mesh: padMesh,
        visible: false,
      };
    }
    this._refreshPadVisibility();
  }

  _refreshPadVisibility() {
    for (const cfg of UNLOCK_PADS) {
      const pad = this.pads[cfg.id];
      const already = !!this.state.unlocked[cfg.id];
      const reqMet = !cfg.requires || !!this.state.unlocked[cfg.requires];
      pad.visible = !already && reqMet;
      pad.mesh.visible = pad.visible;
      if (pad.visible) {
        const paid = this.state.padPaid[cfg.id] || 0;
        const frac = Math.max(0.001, Math.min(1, paid / cfg.cost));
        pad.mesh.userData.fill.scale.x = frac;
        pad.mesh.userData.fill.position.x = -0.75 * (1 - frac);
      }
    }
  }

  _syncUnlockedStructures(initial = false) {
    if (this.state.unlocked.coop) this._buildCoop(!initial);
    if (this.state.unlocked.orchard) this._buildOrchard(!initial);
    if (this.state.unlocked.pasture) this._buildPasture(!initial);
    if (this.state.unlocked.cashier) this._buildCashier(!initial);
    if (this.state.unlocked.helper) this._buildHelper(!initial);
    this._refreshPadVisibility();
  }

  _startPop(obj) {
    obj.scale.setScalar(0.05);
    this.popAnimators.push({ obj, t: 0 });
    this._spawnParticles(obj.position.x, 0.9, obj.position.z, 0xffe07d, 14);
  }

  /* ---------------- Visual FX (Flying Items & Particles) ---------------- */

  _spawnFlyingItem(type, fromPos, toPos, onArrive) {
    const mesh = createItemModel(type);
    mesh.position.copy(fromPos);
    this.root.add(mesh);
    this.flyingItems.push({
      mesh,
      from: fromPos.clone(),
      to: toPos.clone(),
      t: 0,
      duration: 0.28,
      arc: 1.25,
      onArrive,
    });
  }

  _spawnParticles(x, y, z, color, count = 8) {
    const geo = new THREE.BoxGeometry(0.16, 0.16, 0.16);
    const mat = new THREE.MeshLambertMaterial({ color });
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      this.root.add(m);
      const ang = Math.random() * Math.PI * 2;
      const spd = 1.4 + Math.random() * 2.4;
      this.particles.push({
        mesh: m,
        vx: Math.cos(ang) * spd,
        vy: 2.6 + Math.random() * 2.4,
        vz: Math.sin(ang) * spd,
        life: 0.55 + Math.random() * 0.25,
        age: 0,
      });
    }
  }

  _addCarriedItem(holder, type, sourcePos) {
    const idx = holder.carried.length;
    const itemMesh = createItemModel(type);
    const anchor = holder.mesh.userData.carryAnchor;
    itemMesh.position.set(0, idx * 0.24, 0);
    itemMesh.visible = false;
    anchor.add(itemMesh);
    const entry = { type, mesh: itemMesh };
    holder.carried.push(entry);

    const dest = new THREE.Vector3(holder.x, 0.9 + idx * 0.22, holder.z);
    this._spawnFlyingItem(type, sourcePos, dest, () => {
      if (entry.mesh.parent) entry.mesh.visible = true;
    });
  }

  _removeCarriedItem(holder, index) {
    const [removed] = holder.carried.splice(index, 1);
    const anchor = holder.mesh.userData.carryAnchor;
    anchor.remove(removed.mesh);
    // Re-stack remaining neatly
    holder.carried.forEach((it, idx) => {
      it.mesh.position.set(0, idx * 0.24, 0);
    });
    return removed.type;
  }

  /* ---------------- Customers & Queue ---------------- */

  _getQueueSlotPos(slotIndex) {
    return {
      x: ZONES.queueFront.x,
      z: ZONES.queueFront.z + slotIndex * ZONES.queueSpacing,
    };
  }

  _spawnCustomer() {
    const waitingCount = this.customers.filter((c) => c.state !== 'leaving').length;
    if (waitingCount >= ZONES.maxQueue) return;

    const unlocked = this.getUnlockedProducts();
    const order = {};
    // Keep Day 1 gentle, then gradually richer baskets
    const maxItems = this.state.day === 1 && unlocked.length === 1 ? 2 : Math.min(3, 1 + unlocked.length);
    const totalCount = 1 + Math.floor(Math.random() * maxItems);
    for (let i = 0; i < totalCount; i++) {
      const prod = unlocked[Math.floor(Math.random() * unlocked.length)];
      order[prod] = (order[prod] || 0) + 1;
    }

    const mesh = createCustomerModel(this.customerSerial++);
    const startAtBridge = this.customers.length === 0;
    const sx = startAtBridge ? ZONES.bridgeEntry.x : ZONES.spawnPoint.x;
    const sz = startAtBridge ? 14.5 : ZONES.spawnPoint.z;
    mesh.position.set(sx, 0, sz);
    this.root.add(mesh);

    this.customers.push({
      id: this.customerSerial,
      mesh,
      x: sx,
      z: sz,
      rotY: Math.PI,
      walkPhase: 0,
      state: 'walking_in', // walking_in -> queued -> leaving
      queueIndex: waitingCount,
      order,
      remaining: { ...order },
      servedFlash: 0,
      waypointStage: startAtBridge ? 1 : 0,
    });
  }

  _getFrontCustomer() {
    return this.customers.find(
      (c) =>
        c.state === 'queued' &&
        c.queueIndex === 0 &&
        Math.hypot(c.x - ZONES.queueFront.x, c.z - ZONES.queueFront.z) < 0.45
    );
  }

  _serveOneItem(customer, allowFromPlayer) {
    // Pick first remaining product we have stock for
    for (const prodId of PRODUCT_ORDER) {
      const need = customer.remaining[prodId] || 0;
      if (need <= 0) continue;

      let sourcePos = null;
      if ((this.state.crates[prodId] || 0) > 0) {
        this.state.crates[prodId] -= 1;
        this._refreshCrateVisual(prodId);
        sourcePos = new THREE.Vector3(this.crates[prodId].x, 0.9, this.crates[prodId].z);
      } else if (allowFromPlayer) {
        const pIdx = this.player.carried.findIndex((it) => it.type === prodId);
        if (pIdx !== -1) {
          this._removeCarriedItem(this.player, pIdx);
          sourcePos = new THREE.Vector3(this.player.x, 1.15, this.player.z);
        }
      }

      if (!sourcePos) continue;

      customer.remaining[prodId] -= 1;
      const dest = new THREE.Vector3(customer.x, 1.1, customer.z);
      this._spawnFlyingItem(prodId, sourcePos, dest, null);
      this.audio.playPop();

      // Check if full order is complete
      const stillNeeds = Object.values(customer.remaining).some((v) => v > 0);
      if (!stillNeeds) {
        this._completeSale(customer);
      }
      this.onStateDirty();
      return true;
    }
    return false;
  }

  _completeSale(customer) {
    let earned = 0;
    for (const [prodId, qty] of Object.entries(customer.order)) {
      earned += this.getProductPrice(prodId) * qty;
    }
    this.state.coins += earned;
    this.state.dayEarned += earned;
    this.state.dayClients += 1;
    this.state.totalClients += 1;
    if (this.state.hintStage < 3) this.state.hintStage = 3;

    this.audio.playRegister();
    this.registerDrawerTimer = 0.42;
    this._spawnParticles(ZONES.registerPos.x, 1.35, ZONES.registerPos.z, 0xf7cf47, 10);
    this.onFloatPop(ZONES.registerPos.x, 1.8, ZONES.registerPos.z, `+${earned}`, 'pop-coin');
    this.onFloatPop(customer.x, 2.0, customer.z, '♥', 'pop-heart');

    customer.state = 'leaving';
    customer.waypointStage = 0;
    customer.mesh.userData.bag.visible = true;

    // Advance everyone behind in queue
    let slot = 0;
    for (const c of this.customers) {
      if (c.state !== 'leaving') {
        c.queueIndex = slot++;
      }
    }
    this.onStateDirty();
  }

  /* ---------------- Night Reset / Morning Refresh ---------------- */

  prepareNewMorning() {
    // Regrow all crops & refresh baskets generously overnight
    for (const plant of this.cornPlants) {
      plant.growth = 1;
      this._updateCornVisual(plant);
    }
    if (this.coop) {
      this.coop.eggs = Math.min(this.coop.maxEggs, Math.max(this.coop.eggs, 5));
      this._refreshCoopEggs();
    }
    if (this.orchard) {
      for (const tr of this.orchard.trees) {
        tr.count = tr.max;
        this._refreshTreeApples(tr);
      }
    }
    if (this.pasture) {
      this.pasture.milk = Math.min(this.pasture.maxMilk, Math.max(this.pasture.milk, 4));
      this._refreshPastureMilk();
    }

    // Clear any leftover night visitors cleanly
    for (const c of this.customers) {
      this.root.remove(c.mesh);
    }
    this.customers = [];
    this.spawnTimer = 1.4;

    // Wake up player on the cottage porch!
    this.player.x = ZONES.sleepZone.x + 0.5;
    this.player.z = ZONES.sleepZone.z;
    this.player.rotY = Math.PI * 0.5;
    this.player.mesh.position.set(this.player.x, 0, this.player.z);
    this.player.sleepHoldTimer = 0;
  }

  _refreshCoopEggs() {
    if (!this.coop) return;
    this.coop.eggSlots.forEach((slot, idx) => {
      slot.visible = idx < this.coop.eggs;
    });
  }

  _refreshTreeApples(tr) {
    tr.slots.forEach((slot, idx) => {
      slot.visible = idx < tr.count;
    });
    const canopyApples = tr.tree.userData.apples;
    canopyApples.forEach((a, idx) => {
      a.visible = idx < Math.max(2, tr.count + 2);
    });
  }

  _refreshPastureMilk() {
    if (!this.pasture) return;
    this.pasture.milkSlots.forEach((slot, idx) => {
      slot.visible = idx < this.pasture.milk;
    });
  }

  /* ---------------- Main Frame Update ---------------- */

  update(dt, time, inputVec, isNight, isPaused) {
    this._updatePopAnimations(dt);
    this._updateFlyingItems(dt);
    this._updateParticles(dt);

    if (this.registerDrawerTimer > 0) {
      this.registerDrawerTimer = Math.max(0, this.registerDrawerTimer - dt);
      const pop = Math.sin((this.registerDrawerTimer / 0.42) * Math.PI);
      this.worldData.register.userData.drawer.position.z = pop * 0.24;
    } else {
      this.worldData.register.userData.drawer.position.z = 0;
    }

    if (isPaused) return;

    this._updatePlayer(dt, time, inputVec, isNight);
    this._updateStations(dt, time);
    this._updateCustomers(dt, isNight);
    this._updateCashier(dt, time);
    this._updateHelper(dt);
  }

  _updatePlayer(dt, time, inputVec, isNight) {
    const p = this.player;
    const len = Math.hypot(inputVec.x, inputVec.y);
    const moving = len > 0.08;

    if (moving) {
      // Camera-relative isometric mapping:
      // Screen right (+X) -> world (+1, -1)/sqrt2
      // Screen down (+Y)  -> world (+1, +1)/sqrt2
      const inv = 0.70710678;
      const wx = (inputVec.x + inputVec.y) * inv;
      const wz = (-inputVec.x + inputVec.y) * inv;
      const mag = Math.min(1, len);
      const speed = this.getPlayerSpeed() * mag;
      const norm = Math.hypot(wx, wz) || 1;
      const nx = wx / norm;
      const nz = wz / norm;

      p.x += nx * speed * dt;
      p.z += nz * speed * dt;
      this._resolveCollisions(p);

      const targetRot = Math.atan2(nx, nz);
      p.rotY = lerpAngle(p.rotY, targetRot, Math.min(1, dt * 14));
      p.walkPhase += dt * (11 + mag * 4);
    }

    p.mesh.position.set(p.x, 0, p.z);
    p.mesh.rotation.y = p.rotY;
    animateWalk(p.mesh, p.walkPhase, moving, p.carried.length);

    // Subtle sway on tall carried stacks
    p.carried.forEach((it, idx) => {
      it.mesh.position.x = moving ? Math.sin(p.walkPhase - idx * 0.4) * 0.025 * idx : 0;
    });

    // Interactions
    this._handlePlayerHarvest(dt);
    this._handlePlayerCrates(dt);
    this._handlePlayerCheckout(dt);
    this._handlePlayerPads(dt);

    // Cottage sleep zone trigger at night
    if (isNight) {
      const dSleep = Math.hypot(p.x - ZONES.sleepZone.x, p.z - ZONES.sleepZone.z);
      if (dSleep < ZONES.sleepZone.radius) {
        p.sleepHoldTimer += dt;
        if (p.sleepHoldTimer > 0.65) {
          p.sleepHoldTimer = 0;
          this.onSleepRequested();
        }
      } else {
        p.sleepHoldTimer = 0;
      }
    } else {
      p.sleepHoldTimer = 0;
    }
  }

  _resolveCollisions(entity) {
    const r = 0.42;
    entity.x = Math.max(WORLD_BOUNDS.minX, Math.min(WORLD_BOUNDS.maxX, entity.x));
    entity.z = Math.max(WORLD_BOUNDS.minZ, Math.min(WORLD_BOUNDS.maxZ, entity.z));

    for (const box of this.worldData.obstacles) {
      const closestX = Math.max(box.minX, Math.min(entity.x, box.maxX));
      const closestZ = Math.max(box.minZ, Math.min(entity.z, box.maxZ));
      const dx = entity.x - closestX;
      const dz = entity.z - closestZ;
      const distSq = dx * dx + dz * dz;
      if (distSq < r * r) {
        const dist = Math.sqrt(distSq);
        if (dist > 0.0001) {
          const push = r - dist;
          entity.x += (dx / dist) * push;
          entity.z += (dz / dist) * push;
        } else {
          // Inside box: push along shallowest axis
          const dl = Math.abs(entity.x - box.minX);
          const dr = Math.abs(box.maxX - entity.x);
          const dt = Math.abs(entity.z - box.minZ);
          const db = Math.abs(box.maxZ - entity.z);
          const m = Math.min(dl, dr, dt, db);
          if (m === dl) entity.x = box.minX - r;
          else if (m === dr) entity.x = box.maxX + r;
          else if (m === dt) entity.z = box.minZ - r;
          else entity.z = box.maxZ + r;
        }
      }
    }
  }

  _handlePlayerHarvest(dt) {
    const p = this.player;
    p.harvestTimer = Math.max(0, p.harvestTimer - dt);
    if (p.harvestTimer > 0) return;
    if (p.carried.length >= this.getCarryCapacity()) return;

    const interval = this.getActionInterval();

    // 1. Corn stalks
    for (const plant of this.cornPlants) {
      if (plant.growth >= 1 && Math.hypot(p.x - plant.worldX, p.z - plant.worldZ) < 1.35) {
        plant.growth = 0;
        this._updateCornVisual(plant);
        this._addCarriedItem(p, 'corn', new THREE.Vector3(plant.worldX, 0.85, plant.worldZ));
        this.audio.playPop();
        this._spawnParticles(plant.worldX, 0.7, plant.worldZ, PALETTE.cornGold, 5);
        p.harvestTimer = interval;
        if (this.state.hintStage === 0) {
          this.state.hintStage = 1;
          this.onStateDirty();
        }
        return;
      }
    }

    // 2. Coop egg basket
    if (this.coop && this.coop.eggs > 0) {
      if (Math.hypot(p.x - this.coop.basketWorldX, p.z - this.coop.basketWorldZ) < 1.55) {
        this.coop.eggs -= 1;
        this._refreshCoopEggs();
        this._addCarriedItem(p, 'egg', new THREE.Vector3(this.coop.basketWorldX, 0.5, this.coop.basketWorldZ));
        this.audio.playPop();
        p.harvestTimer = interval;
        return;
      }
    }

    // 3. Apple orchard baskets
    if (this.orchard) {
      for (const tr of this.orchard.trees) {
        if (tr.count > 0 && Math.hypot(p.x - tr.worldX, p.z - tr.worldZ) < 1.6) {
          tr.count -= 1;
          this._refreshTreeApples(tr);
          this._addCarriedItem(p, 'apple', new THREE.Vector3(tr.worldX, 0.55, tr.worldZ));
          this.audio.playPop();
          p.harvestTimer = interval;
          return;
        }
      }
    }

    // 4. Cow pasture milk stand
    if (this.pasture && this.pasture.milk > 0) {
      if (Math.hypot(p.x - this.pasture.standWorldX, p.z - this.pasture.standWorldZ) < 1.65) {
        this.pasture.milk -= 1;
        this._refreshPastureMilk();
        this._addCarriedItem(p, 'milk', new THREE.Vector3(this.pasture.standWorldX, 0.65, this.pasture.standWorldZ));
        this.audio.playPop();
        p.harvestTimer = interval;
        return;
      }
    }
  }

  _handlePlayerCrates(dt) {
    const p = this.player;
    p.crateTimer = Math.max(0, p.crateTimer - dt);
    if (p.crateTimer > 0 || p.carried.length === 0) return;

    for (const id of PRODUCT_ORDER) {
      const crate = this.crates[id];
      if (!crate.mesh.visible) continue;
      if ((this.state.crates[id] || 0) >= crate.maxStock) continue;
      if (Math.hypot(p.x - crate.x, p.z - crate.z) < 1.75) {
        const idx = p.carried.findIndex((it) => it.type === id);
        if (idx !== -1) {
          this._removeCarriedItem(p, idx);
          const from = new THREE.Vector3(p.x, 1.1, p.z);
          const to = new THREE.Vector3(crate.x, 0.85, crate.z);
          this._spawnFlyingItem(id, from, to, () => {
            this.state.crates[id] = Math.min(crate.maxStock, (this.state.crates[id] || 0) + 1);
            this._refreshCrateVisual(id);
            this.onStateDirty();
          });
          this.audio.playDrop();
          p.crateTimer = 0.14;
          if (this.state.hintStage === 1) {
            this.state.hintStage = 2;
            this.onStateDirty();
          }
          return;
        }
      }
    }
  }

  _handlePlayerCheckout(dt) {
    const p = this.player;
    p.checkoutTimer = Math.max(0, p.checkoutTimer - dt);
    if (p.checkoutTimer > 0) return;

    const d = Math.hypot(p.x - ZONES.checkoutStand.x, p.z - ZONES.checkoutStand.z);
    if (d > ZONES.checkoutStand.radius) return;

    const front = this._getFrontCustomer();
    if (!front) return;

    const served = this._serveOneItem(front, true);
    if (served) {
      p.checkoutTimer = this.getActionInterval() * 1.15;
    }
  }

  _handlePlayerPads(dt) {
    const p = this.player;
    p.padPayTimer = Math.max(0, p.padPayTimer - dt);
    if (p.padPayTimer > 0 || this.state.coins <= 0) return;

    for (const cfg of UNLOCK_PADS) {
      const pad = this.pads[cfg.id];
      if (!pad.visible) continue;
      if (Math.hypot(p.x - cfg.x, p.z - cfg.z) < 1.25) {
        const remaining = cfg.cost - (this.state.padPaid[cfg.id] || 0);
        if (remaining <= 0) continue;
        const step = Math.min(remaining, this.state.coins, Math.max(1, Math.ceil(cfg.cost / 16)));
        this.state.coins -= step;
        this.state.padPaid[cfg.id] = (this.state.padPaid[cfg.id] || 0) + step;
        this.audio.playCoinTick();
        this._spawnParticles(cfg.x, 0.35, cfg.z, 0xf7cf47, 2);
        p.padPayTimer = 0.085;

        if (this.state.padPaid[cfg.id] >= cfg.cost) {
          this.state.unlocked[cfg.id] = true;
          this.audio.playUnlock();
          this._syncUnlockedStructures(false);
          this.onUnlock(cfg.id, cfg.label);
        } else {
          this._refreshPadVisibility();
        }
        this.onStateDirty();
        return;
      }
    }
  }

  /* ---------------- Stations & Animals Simulation ---------------- */

  _updateStations(dt, time) {
    const growBoost = 1 + this.state.upgrades.harvest * 0.14;

    // Cornfield growth & gentle breeze sway
    for (const plant of this.cornPlants) {
      if (plant.growth < 1) {
        plant.growth = Math.min(1, plant.growth + (dt * growBoost) / plant.regrowTime);
        this._updateCornVisual(plant);
      } else {
        plant.mesh.rotation.z = Math.sin(time * 2.1 + plant.phase) * 0.04;
      }
    }

    // Coop egg laying & wandering hens
    if (this.coop) {
      if (this.coop.eggs < this.coop.maxEggs) {
        this.coop.eggTimer += dt * growBoost;
        if (this.coop.eggTimer >= 3.4) {
          this.coop.eggTimer = 0;
          this.coop.eggs += 1;
          this._refreshCoopEggs();
        }
      }
      this._updatePenAnimals(this.coop.animals, dt, -1.9, 1.9, -1.5, 1.2, 1.35);
    }

    // Orchard apples regrowing
    if (this.orchard) {
      for (const tr of this.orchard.trees) {
        if (tr.count < tr.max) {
          tr.timer += dt * growBoost;
          if (tr.timer >= 5.2) {
            tr.timer = 0;
            tr.count += 1;
            this._refreshTreeApples(tr);
          }
        }
      }
    }

    // Pasture milk bottles & grazing cows
    if (this.pasture) {
      if (this.pasture.milk < this.pasture.maxMilk) {
        this.pasture.milkTimer += dt * growBoost;
        if (this.pasture.milkTimer >= 4.4) {
          this.pasture.milkTimer = 0;
          this.pasture.milk += 1;
          this._refreshPastureMilk();
        }
      }
      this._updatePenAnimals(this.pasture.cows, dt, -2.0, 2.0, -1.3, 1.3, 0.8);
    }
  }

  _updatePenAnimals(list, dt, minX, maxX, minZ, maxZ, speed) {
    for (const a of list) {
      const dx = a.tx - a.x;
      const dz = a.tz - a.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 0.12) {
        const step = Math.min(dist, speed * dt);
        a.x += (dx / dist) * step;
        a.z += (dz / dist) * step;
        a.mesh.position.set(a.x, 0, a.z);
        a.mesh.rotation.y = lerpAngle(a.mesh.rotation.y, Math.atan2(dx, dz), dt * 6);
        a.hopPhase += dt * 10;
        a.mesh.userData.body.position.y = Math.abs(Math.sin(a.hopPhase)) * 0.1;
      } else {
        a.mesh.userData.body.position.y *= 0.85;
        a.wait -= dt;
        if (a.wait <= 0) {
          a.tx = minX + Math.random() * (maxX - minX);
          a.tz = minZ + Math.random() * (maxZ - minZ);
          a.wait = 1.4 + Math.random() * 2.6;
        }
      }
    }
  }

  /* ---------------- Customer AI & Queue Flow ---------------- */

  _updateCustomers(dt, isNight) {
    // Spawn customers during daytime
    if (!isNight) {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        this._spawnCustomer();
        const unlockedCount = this.getUnlockedProducts().length;
        const baseInterval = Math.max(2.9, 5.2 - unlockedCount * 0.55);
        this.spawnTimer = baseInterval + Math.random() * 1.4;
      }
    }

    const walkSpeed = 2.65;
    for (let i = this.customers.length - 1; i >= 0; i--) {
      const c = this.customers[i];
      let targetX = c.x;
      let targetZ = c.z;

      if (c.state === 'walking_in') {
        const slot = this._getQueueSlotPos(c.queueIndex);
        if (c.waypointStage === 0) {
          targetX = ZONES.bridgeEntry.x;
          targetZ = ZONES.bridgeEntry.z;
          if (Math.hypot(c.x - targetX, c.z - targetZ) < 0.35) {
            c.waypointStage = 1;
          }
        } else {
          targetX = slot.x;
          targetZ = slot.z;
          if (Math.hypot(c.x - targetX, c.z - targetZ) < 0.2) {
            c.state = 'queued';
          }
        }
      } else if (c.state === 'queued') {
        const slot = this._getQueueSlotPos(c.queueIndex);
        targetX = slot.x;
        targetZ = slot.z;
      } else if (c.state === 'leaving') {
        if (c.waypointStage === 0) {
          targetX = ZONES.queueFront.x + 1.3;
          targetZ = 10.0;
          if (Math.hypot(c.x - targetX, c.z - targetZ) < 0.45) c.waypointStage = 1;
        } else if (c.waypointStage === 1) {
          targetX = ZONES.bridgeEntry.x + 0.65;
          targetZ = ZONES.bridgeEntry.z;
          if (Math.hypot(c.x - targetX, c.z - targetZ) < 0.45) c.waypointStage = 2;
        } else {
          targetX = ZONES.exitPoint.x;
          targetZ = ZONES.exitPoint.z;
          if (Math.hypot(c.x - targetX, c.z - targetZ) < 0.5) {
            this.root.remove(c.mesh);
            this.customers.splice(i, 1);
            continue;
          }
        }
      }

      const dx = targetX - c.x;
      const dz = targetZ - c.z;
      const dist = Math.hypot(dx, dz);
      const isMoving = dist > 0.08;

      if (isMoving) {
        const step = Math.min(dist, walkSpeed * dt);
        c.x += (dx / dist) * step;
        c.z += (dz / dist) * step;
        c.rotY = lerpAngle(c.rotY, Math.atan2(dx, dz), Math.min(1, dt * 10));
        c.walkPhase += dt * 10;
      } else if (c.state === 'queued') {
        // Face neatly toward the cash register
        c.rotY = lerpAngle(c.rotY, Math.PI, Math.min(1, dt * 8));
      }

      c.mesh.position.set(c.x, 0, c.z);
      c.mesh.rotation.y = c.rotY;
      animateWalk(c.mesh, c.walkPhase, isMoving, 0);
    }
  }

  /* ---------------- Hired Cashier & Farm Helper ---------------- */

  _updateCashier(dt, time) {
    if (!this.cashier) return;
    this.cashier.timer = Math.max(0, this.cashier.timer - dt);
    this.cashier.mesh.userData.body.position.y = Math.sin(time * 2.8) * 0.03;

    if (this.cashier.timer > 0) return;
    const front = this._getFrontCustomer();
    if (!front) return;

    const served = this._serveOneItem(front, false);
    if (served) {
      this.cashier.timer = Math.max(0.32, 0.58 - this.state.upgrades.harvest * 0.05);
      this.cashier.mesh.userData.body.position.y = 0.16;
    }
  }

  _updateHelper(dt) {
    const h = this.helper;
    if (!h) return;
    h.actionTimer = Math.max(0, h.actionTimer - dt);

    let target = null;

    if (h.carried.length >= h.maxCarry) {
      h.mode = 'deliver';
    } else if (h.carried.length === 0) {
      h.mode = 'gather';
    }

    if (h.mode === 'deliver' && h.carried.length > 0) {
      const prodId = h.carried[0].type;
      const crate = this.crates[prodId];
      target = { x: crate.x, z: crate.z - 1.35, kind: 'crate', prodId };
    } else {
      // Choose whichever station needs restocking most and has ready produce
      const helperLimit = CRATE_MAX_STOCK - 2;
      const candidates = [];
      for (const plant of this.cornPlants) {
        if (plant.growth >= 1 && (this.state.crates.corn || 0) < helperLimit) {
          candidates.push({ x: plant.worldX, z: plant.worldZ, kind: 'corn', ref: plant, stock: this.state.crates.corn || 0 });
          break;
        }
      }
      if (this.coop && this.coop.eggs > 0 && (this.state.crates.egg || 0) < helperLimit) {
        candidates.push({ x: this.coop.basketWorldX, z: this.coop.basketWorldZ + 0.6, kind: 'egg', stock: this.state.crates.egg || 0 });
      }
      if (this.orchard && (this.state.crates.apple || 0) < helperLimit) {
        const readyTree = this.orchard.trees.find((tr) => tr.count > 0);
        if (readyTree) {
          candidates.push({ x: readyTree.worldX, z: readyTree.worldZ + 0.6, kind: 'apple', ref: readyTree, stock: this.state.crates.apple || 0 });
        }
      }
      if (this.pasture && this.pasture.milk > 0 && (this.state.crates.milk || 0) < helperLimit) {
        candidates.push({ x: this.pasture.standWorldX, z: this.pasture.standWorldZ + 0.6, kind: 'milk', stock: this.state.crates.milk || 0 });
      }

      if (candidates.length > 0) {
        candidates.sort((a, b) => a.stock - b.stock);
        target = candidates[0];
      } else if (h.carried.length > 0) {
        h.mode = 'deliver';
      }
    }

    let moving = false;
    if (target) {
      const dx = target.x - h.x;
      const dz = target.z - h.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 0.65) {
        moving = true;
        const step = Math.min(dist, 3.4 * dt);
        h.x += (dx / dist) * step;
        h.z += (dz / dist) * step;
        h.rotY = lerpAngle(h.rotY, Math.atan2(dx, dz), dt * 10);
        h.walkPhase += dt * 10;
      } else if (h.actionTimer <= 0) {
        if (target.kind === 'crate') {
          const prodId = h.carried[0].type;
          const crate = this.crates[prodId];
          if ((this.state.crates[prodId] || 0) < crate.maxStock) {
            this._removeCarriedItem(h, 0);
            this._spawnFlyingItem(
              prodId,
              new THREE.Vector3(h.x, 1.0, h.z),
              new THREE.Vector3(crate.x, 0.85, crate.z),
              () => {
                this.state.crates[prodId] = Math.min(crate.maxStock, (this.state.crates[prodId] || 0) + 1);
                this._refreshCrateVisual(prodId);
                this.onStateDirty();
              }
            );
            h.actionTimer = 0.22;
          } else {
            h.mode = 'gather';
          }
        } else if (target.kind === 'corn' && target.ref.growth >= 1) {
          target.ref.growth = 0;
          this._updateCornVisual(target.ref);
          this._addCarriedItem(h, 'corn', new THREE.Vector3(target.x, 0.8, target.z));
          h.actionTimer = 0.35;
        } else if (target.kind === 'egg' && this.coop && this.coop.eggs > 0) {
          this.coop.eggs -= 1;
          this._refreshCoopEggs();
          this._addCarriedItem(h, 'egg', new THREE.Vector3(this.coop.basketWorldX, 0.5, this.coop.basketWorldZ));
          h.actionTimer = 0.35;
        } else if (target.kind === 'apple' && target.ref.count > 0) {
          target.ref.count -= 1;
          this._refreshTreeApples(target.ref);
          this._addCarriedItem(h, 'apple', new THREE.Vector3(target.ref.worldX, 0.55, target.ref.worldZ));
          h.actionTimer = 0.35;
        } else if (target.kind === 'milk' && this.pasture && this.pasture.milk > 0) {
          this.pasture.milk -= 1;
          this._refreshPastureMilk();
          this._addCarriedItem(h, 'milk', new THREE.Vector3(this.pasture.standWorldX, 0.6, this.pasture.standWorldZ));
          h.actionTimer = 0.35;
        }
      }
    }

    h.mesh.position.set(h.x, 0, h.z);
    h.mesh.rotation.y = h.rotY;
    animateWalk(h.mesh, h.walkPhase, moving, h.carried.length);
  }

  /* ---------------- Animation Helpers ---------------- */

  _updatePopAnimations(dt) {
    for (let i = this.popAnimators.length - 1; i >= 0; i--) {
      const a = this.popAnimators[i];
      a.t += dt * 3.2;
      if (a.t >= 1) {
        a.obj.scale.setScalar(1);
        this.popAnimators.splice(i, 1);
      } else {
        // Springy ease-out overshoot
        const s = 1 - Math.pow(1 - a.t, 3) + Math.sin(a.t * Math.PI) * 0.18;
        a.obj.scale.setScalar(Math.max(0.05, s));
      }
    }
  }

  _updateFlyingItems(dt) {
    for (let i = this.flyingItems.length - 1; i >= 0; i--) {
      const f = this.flyingItems[i];
      f.t += dt / f.duration;
      if (f.t >= 1) {
        this.root.remove(f.mesh);
        if (f.onArrive) f.onArrive();
        this.flyingItems.splice(i, 1);
      } else {
        const u = f.t;
        f.mesh.position.lerpVectors(f.from, f.to, u);
        f.mesh.position.y += Math.sin(u * Math.PI) * f.arc;
        f.mesh.rotation.y += dt * 9;
      }
    }
  }

  _updateParticles(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.age += dt;
      if (pt.age >= pt.life) {
        this.root.remove(pt.mesh);
        this.particles.splice(i, 1);
      } else {
        pt.vy -= 9.5 * dt;
        pt.mesh.position.x += pt.vx * dt;
        pt.mesh.position.y = Math.max(0.08, pt.mesh.position.y + pt.vy * dt);
        pt.mesh.position.z += pt.vz * dt;
        const sc = 1 - pt.age / pt.life;
        pt.mesh.scale.setScalar(Math.max(0.01, sc));
      }
    }
  }
}
