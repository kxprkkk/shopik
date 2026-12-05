import * as THREE from 'three';
import { PRODUCTS, PRODUCT_ORDER, UNLOCK_PADS, UPGRADES, ZONES } from './config.js';

export class UIController {
  constructor({
    state,
    audio,
    onStartGame,
    onBuyUpgrade,
    onRequestSleep,
    onConfirmNextDay,
    onToggleMute,
    onResetSave,
  }) {
    this.state = state;
    this.audio = audio;
    this.onStartGame = onStartGame;
    this.onBuyUpgrade = onBuyUpgrade;
    this.onRequestSleep = onRequestSleep;
    this.onConfirmNextDay = onConfirmNextDay;
    this.onToggleMute = onToggleMute;
    this.onResetSave = onResetSave;

    this.el = {
      hudTop: document.getElementById('hud-top'),
      coins: document.getElementById('hud-coins'),
      dayPill: document.getElementById('hud-day-pill'),
      timeIcon: document.getElementById('hud-time-icon'),
      dayText: document.getElementById('hud-day-text'),
      dayBar: document.getElementById('hud-day-bar'),
      carryPill: document.getElementById('hud-carry-pill'),
      carry: document.getElementById('hud-carry'),
      btnUpgrades: document.getElementById('btn-upgrades'),
      upgradesDot: document.getElementById('upgrades-dot'),
      btnSound: document.getElementById('btn-sound'),
      soundIcon: document.getElementById('sound-icon'),
      btnMenu: document.getElementById('btn-menu'),
      hintBanner: document.getElementById('hint-banner'),
      nightAction: document.getElementById('night-action'),
      btnSleep: document.getElementById('btn-sleep'),
      joystick: document.getElementById('joystick'),
      joystickKnob: document.getElementById('joystick-knob'),
      titleScreen: document.getElementById('title-screen'),
      btnPlay: document.getElementById('btn-play'),
      modalUpgrades: document.getElementById('modal-upgrades'),
      upgradesList: document.getElementById('upgrades-list'),
      modalDay: document.getElementById('modal-day'),
      daySummaryTitle: document.getElementById('day-summary-title'),
      sumClients: document.getElementById('sum-clients'),
      sumEarned: document.getElementById('sum-earned'),
      sumTotal: document.getElementById('sum-total'),
      btnNextDay: document.getElementById('btn-next-day'),
      modalMenu: document.getElementById('modal-menu'),
      btnResume: document.getElementById('btn-resume'),
      btnToggleSoundMenu: document.getElementById('btn-toggle-sound-menu'),
      btnResetSave: document.getElementById('btn-reset-save'),
      sleepVeil: document.getElementById('sleep-veil'),
      worldLayer: document.getElementById('world-layer'),
      canvas: document.getElementById('game-canvas'),
    };

    // Input state
    this.keys = new Set();
    this.joyActive = false;
    this.joyPointerId = null;
    this.joyOrigin = { x: 0, y: 0 };
    this.joyVec = { x: 0, y: 0 };

    // World-space DOM caches
    this.customerTags = new Map();
    this.padTags = new Map();
    this.crateTags = new Map();
    this.sleepTag = null;
    this.floatPops = [];
    this.projVec = new THREE.Vector3();

    this.modalOpen = false;
    this.resetArmed = false;

    this._bindEvents();
    this._setupStartButtonLabel();
  }

  _setupStartButtonLabel() {
    if (this.state.totalClients > 0 || this.state.coins > 0 || this.state.day > 1) {
      this.el.btnPlay.textContent = 'Kontynuuj';
    } else {
      this.el.btnPlay.textContent = 'Graj';
    }
  }

  _bindEvents() {
    this.el.btnPlay.addEventListener('click', () => {
      this.audio.unlock();
      this.audio.playPop();
      this.el.titleScreen.classList.add('fade-out');
      setTimeout(() => this.el.titleScreen.classList.add('hidden'), 340);
      this.el.hudTop.classList.remove('hud-hidden');
      this.onStartGame();
    });

    this.el.btnUpgrades.addEventListener('click', () => {
      this.audio.unlock();
      this.openModal(this.el.modalUpgrades);
      this.renderUpgrades();
    });

    this.el.btnMenu.addEventListener('click', () => {
      this.audio.unlock();
      this.resetArmed = false;
      this.el.btnResetSave.textContent = 'Zacznij od nowa';
      this.openModal(this.el.modalMenu);
    });

    this.el.btnResume.addEventListener('click', () => this.closeAllModals());

    this.el.btnSound.addEventListener('click', () => {
      this.audio.unlock();
      this.onToggleMute();
    });

    this.el.btnToggleSoundMenu.addEventListener('click', () => {
      this.audio.unlock();
      this.onToggleMute();
    });

    this.el.btnResetSave.addEventListener('click', () => {
      if (!this.resetArmed) {
        this.resetArmed = true;
        this.el.btnResetSave.textContent = 'Kliknij ponownie, aby wyzerować';
        return;
      }
      this.onResetSave();
    });

    this.el.btnSleep.addEventListener('click', () => {
      this.audio.unlock();
      this.onRequestSleep();
    });

    this.el.btnNextDay.addEventListener('click', () => {
      this.audio.unlock();
      this.closeAllModals();
      this.onConfirmNextDay();
    });

    // Modal close buttons & backdrop clicks
    document.querySelectorAll('[data-close]').forEach((btn) => {
      btn.addEventListener('click', () => this.closeAllModals());
    });

    [this.el.modalUpgrades, this.el.modalMenu].forEach((backdrop) => {
      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) this.closeAllModals();
      });
    });

    // Keyboard controls
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.modalOpen && this.el.modalDay.classList.contains('hidden')) {
        this.closeAllModals();
        return;
      }
      this.keys.add(e.code);
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });

    window.addEventListener('blur', () => {
      this.keys.clear();
      this._endJoystick();
    });

    // Touch & pointer virtual joystick directly on canvas
    const canvas = this.el.canvas;
    canvas.addEventListener('pointerdown', (e) => {
      if (this.modalOpen || !this.el.titleScreen.classList.contains('hidden')) return;
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      this.audio.unlock();
      this.joyActive = true;
      this.joyPointerId = e.pointerId;
      this.joyOrigin.x = e.clientX;
      this.joyOrigin.y = e.clientY;
      this.joyVec.x = 0;
      this.joyVec.y = 0;
      this.el.joystick.style.left = `${e.clientX}px`;
      this.el.joystick.style.top = `${e.clientY}px`;
      this.el.joystickKnob.style.transform = 'translate(0px, 0px)';
      this.el.joystick.classList.remove('hidden');
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {
        // Ignore
      }
    });

    canvas.addEventListener('pointermove', (e) => {
      if (!this.joyActive || e.pointerId !== this.joyPointerId) return;
      const dx = e.clientX - this.joyOrigin.x;
      const dy = e.clientY - this.joyOrigin.y;
      const maxR = 40;
      const dist = Math.hypot(dx, dy);
      const clamped = Math.min(dist, maxR);
      const nx = dist > 0.01 ? dx / dist : 0;
      const ny = dist > 0.01 ? dy / dist : 0;
      this.joyVec.x = (nx * clamped) / maxR;
      this.joyVec.y = (ny * clamped) / maxR;
      this.el.joystickKnob.style.transform = `translate(${nx * clamped}px, ${ny * clamped}px)`;
    });

    const stopJoy = (e) => {
      if (this.joyActive && e.pointerId === this.joyPointerId) {
        this._endJoystick();
      }
    };
    canvas.addEventListener('pointerup', stopJoy);
    canvas.addEventListener('pointercancel', stopJoy);
  }

  _endJoystick() {
    this.joyActive = false;
    this.joyPointerId = null;
    this.joyVec.x = 0;
    this.joyVec.y = 0;
    this.el.joystick.classList.add('hidden');
  }

  getInputVector() {
    if (this.modalOpen) return { x: 0, y: 0 };
    let x = 0;
    let y = 0;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) x -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) x += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) y -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) y += 1;

    if (x !== 0 || y !== 0) {
      const len = Math.hypot(x, y);
      return { x: x / len, y: y / len };
    }
    if (this.joyActive) {
      return { x: this.joyVec.x, y: this.joyVec.y };
    }
    return { x: 0, y: 0 };
  }

  openModal(el) {
    this.closeAllModals();
    el.classList.remove('hidden');
    this.modalOpen = true;
    this._endJoystick();
  }

  closeAllModals() {
    this.el.modalUpgrades.classList.add('hidden');
    this.el.modalMenu.classList.add('hidden');
    this.el.modalDay.classList.add('hidden');
    this.modalOpen = false;
  }

  setSleepVeil(active) {
    this.el.sleepVeil.classList.toggle('active', active);
  }

  showDaySummary(day, clients, earned, total) {
    this.el.daySummaryTitle.textContent = `Koniec dnia ${day}`;
    this.el.sumClients.textContent = String(clients);
    this.el.sumEarned.textContent = `+${earned}`;
    this.el.sumTotal.textContent = String(total);
    this.openModal(this.el.modalDay);
  }

  updateHUD(sim, dayProgress, isNight) {
    this.el.coins.textContent = String(this.state.coins);

    const carried = sim.player.carried.length;
    const cap = sim.getCarryCapacity();
    this.el.carry.textContent = `${carried}/${cap}`;
    this.el.carryPill.classList.toggle('is-full', carried >= cap);

    // Day / phase display
    this.el.dayPill.classList.toggle('is-night', isNight);
    const dayNum = `<span class="day-num">${this.state.day}</span>`;
    if (isNight) {
      this.el.dayText.innerHTML = `Dzień ${dayNum} · Noc`;
      this.el.timeIcon.className = 'px-icon icon-moon';
      this.el.dayBar.style.width = '100%';
    } else if (dayProgress > 0.72) {
      this.el.dayText.innerHTML = `Dzień ${dayNum} · Wieczór`;
      this.el.timeIcon.className = 'px-icon icon-sunset';
      this.el.dayBar.style.width = `${Math.round(dayProgress * 100)}%`;
    } else {
      this.el.dayText.innerHTML = `Dzień ${dayNum}`;
      this.el.timeIcon.className = 'px-icon icon-sun';
      this.el.dayBar.style.width = `${Math.round(dayProgress * 100)}%`;
    }

    // Night sleep CTA button
    const showNightCta = isNight && !this.modalOpen && this.el.titleScreen.classList.contains('hidden');
    this.el.nightAction.classList.toggle('hidden', !showNightCta);

    // Upgrade affordable dot
    const canAffordAny = UPGRADES.some((u) => {
      const lv = this.state.upgrades[u.id] || 0;
      return lv < u.maxLevel && this.state.coins >= u.costs[lv];
    });
    this.el.upgradesDot.classList.toggle('hidden', !canAffordAny);

    // Sound icons
    this.el.soundIcon.textContent = this.state.muted ? '×' : '♪';
    this.el.btnToggleSoundMenu.textContent = this.state.muted ? 'Dźwięk: wyłączony' : 'Dźwięk: włączony';

    // Contextual gentle hint
    let hint = '';
    if (this.el.titleScreen.classList.contains('hidden') && !this.modalOpen) {
      if (isNight) {
        hint = 'Noc — podejdź do domku, żeby się przespać';
      } else if (this.state.hintStage === 0) {
        hint = 'Podejdź do pola kukurydzy, żeby zebrać plon';
      } else if (this.state.hintStage === 1) {
        hint = 'Odłóż towar do skrzynki lub stań przy kasie';
      } else if (this.state.hintStage === 2) {
        hint = 'Stań za kasą, żeby obsłużyć kolejkę';
      }
    }
    if (hint) {
      this.el.hintBanner.textContent = hint;
      this.el.hintBanner.classList.remove('hidden');
    } else {
      this.el.hintBanner.classList.add('hidden');
    }
  }

  renderUpgrades() {
    this.el.upgradesList.innerHTML = '';
    for (const u of UPGRADES) {
      const level = this.state.upgrades[u.id] || 0;
      const isMax = level >= u.maxLevel;
      const cost = isMax ? 0 : u.costs[level];
      const canAfford = !isMax && this.state.coins >= cost;

      const row = document.createElement('div');
      row.className = 'upgrade-row';

      const info = document.createElement('div');
      info.className = 'upgrade-info';

      const name = document.createElement('div');
      name.className = 'upgrade-name';
      name.textContent = u.name;

      const desc = document.createElement('div');
      desc.className = 'upgrade-desc';
      desc.textContent = u.desc;

      const pips = document.createElement('div');
      pips.className = 'level-pips';
      for (let i = 0; i < u.maxLevel; i++) {
        const pip = document.createElement('span');
        pip.className = `level-pip${i < level ? ' filled' : ''}`;
        pips.appendChild(pip);
      }

      info.append(name, desc, pips);

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `px-btn upgrade-buy${canAfford ? ' btn-primary' : ''}`;
      if (isMax) {
        btn.disabled = true;
        btn.textContent = 'Maks';
      } else {
        btn.disabled = !canAfford;
        btn.innerHTML = `<span class="px-icon icon-coin"></span><span>${cost}</span>`;
        btn.addEventListener('click', () => {
          this.onBuyUpgrade(u.id);
          this.renderUpgrades();
        });
      }

      row.append(info, btn);
      this.el.upgradesList.appendChild(row);
    }
  }

  spawnFloatPop(worldX, worldY, worldZ, text, extraClass = '') {
    const el = document.createElement('div');
    el.className = `float-pop ${extraClass}`;
    el.textContent = text;
    this.el.worldLayer.appendChild(el);
    this.floatPops.push({
      el,
      x: worldX,
      y: worldY,
      z: worldZ,
      age: 0,
      life: 1.05,
    });
  }

  _project(x, y, z, camera, width, height) {
    this.projVec.set(x, y, z);
    this.projVec.project(camera);
    return {
      sx: (this.projVec.x * 0.5 + 0.5) * width,
      sy: (-this.projVec.y * 0.5 + 0.5) * height,
      visible: this.projVec.z < 1,
    };
  }

  updateWorldOverlays(sim, camera, dt, isNight) {
    const width = window.innerWidth;
    const height = window.innerHeight;
    const hideAll = !this.el.titleScreen.classList.contains('hidden');

    // 1. Customer order bubbles
    const activeIds = new Set();
    if (!hideAll) {
      for (const c of sim.customers) {
        if (c.state === 'leaving' || c.queueIndex > 3) continue;
        activeIds.add(c.id);
        let tag = this.customerTags.get(c.id);
        if (!tag) {
          tag = document.createElement('div');
          tag.className = 'world-tag order-bubble';
          this.el.worldLayer.appendChild(tag);
          this.customerTags.set(c.id, tag);
        }

        // Build crisp icon + count order HTML only when remaining changes
        const key = PRODUCT_ORDER.map((id) => `${id}:${c.remaining[id] || 0}`).join(',');
        if (tag.dataset.orderKey !== key) {
          tag.dataset.orderKey = key;
          let html = '';
          for (const prodId of PRODUCT_ORDER) {
            const qty = c.remaining[prodId] || 0;
            if (qty <= 0) continue;
            html += `<span class="order-item"><span class="item-dot ${PRODUCTS[prodId].cssClass}"></span><span>×${qty}</span></span>`;
          }
          tag.innerHTML = html;
        }

        // Check if front customer order can currently be served
        const canServe = PRODUCT_ORDER.some((prodId) => {
          const need = c.remaining[prodId] || 0;
          if (need <= 0) return false;
          const inCrate = (this.state.crates[prodId] || 0) > 0;
          const inHand = sim.player.carried.some((it) => it.type === prodId);
          return inCrate || inHand;
        });
        tag.classList.toggle('order-ready', c.queueIndex === 0 && canServe);

        const p = this._project(c.x, 2.0, c.z, camera, width, height);
        tag.style.transform = `translate(${p.sx}px, ${p.sy}px) translate(-50%, -100%)`;
        tag.style.opacity = p.visible ? '1' : '0';
      }
    }

    for (const [id, tag] of this.customerTags.entries()) {
      if (!activeIds.has(id)) {
        tag.remove();
        this.customerTags.delete(id);
      }
    }

    // 2. Unlock pad tags
    const activePads = new Set();
    if (!hideAll) {
      for (const cfg of UNLOCK_PADS) {
        const pad = sim.pads[cfg.id];
        if (!pad || !pad.visible) continue;
        activePads.add(cfg.id);
        let tag = this.padTags.get(cfg.id);
        if (!tag) {
          tag = document.createElement('div');
          tag.className = 'world-tag pad-tag';
          this.el.worldLayer.appendChild(tag);
          this.padTags.set(cfg.id, tag);
        }
        const rem = Math.max(0, cfg.cost - (this.state.padPaid[cfg.id] || 0));
        if (tag.dataset.rem !== String(rem)) {
          tag.dataset.rem = String(rem);
          tag.innerHTML = `<span class="pad-tag-name">${cfg.label}</span><span class="pad-tag-cost"><span class="px-icon icon-coin"></span>${rem}</span>`;
        }
        tag.classList.toggle('can-afford', this.state.coins >= rem && rem > 0);
        const p = this._project(cfg.x, 0.7, cfg.z, camera, width, height);
        tag.style.transform = `translate(${p.sx}px, ${p.sy}px) translate(-50%, -100%)`;
        tag.style.opacity = p.visible ? '1' : '0';
      }
    }

    for (const [id, tag] of this.padTags.entries()) {
      if (!activePads.has(id)) {
        tag.remove();
        this.padTags.delete(id);
      }
    }

    // 3. Compact crate stock badges (visible when stocked or player nearby)
    const activeCrates = new Set();
    if (!hideAll) {
      for (const id of PRODUCT_ORDER) {
        const crate = sim.crates[id];
        if (!crate || !crate.mesh.visible) continue;
        const count = this.state.crates[id] || 0;
        const near = Math.hypot(sim.player.x - crate.x, sim.player.z - crate.z) < 3.4;
        if (count === 0 && !near) continue;
        activeCrates.add(id);
        let tag = this.crateTags.get(id);
        if (!tag) {
          tag = document.createElement('div');
          tag.className = 'world-tag crate-tag';
          this.el.worldLayer.appendChild(tag);
          this.crateTags.set(id, tag);
        }
        const label = `${count}/${crate.maxStock}`;
        if (tag.textContent !== label) tag.textContent = label;
        tag.classList.toggle('is-full', count >= crate.maxStock);
        const p = this._project(crate.x, 0.25, crate.z + 0.65, camera, width, height);
        tag.style.transform = `translate(${p.sx}px, ${p.sy}px) translate(-50%, 0%)`;
        tag.style.opacity = p.visible ? '1' : '0';
      }
    }

    for (const [id, tag] of this.crateTags.entries()) {
      if (!activeCrates.has(id)) {
        tag.remove();
        this.crateTags.delete(id);
      }
    }

    // 4. Cottage sleep tag at night (only when cottage porch is cleanly inside viewport)
    if (!hideAll && isNight && !this.modalOpen) {
      const p = this._project(ZONES.sleepZone.x, 1.55, ZONES.sleepZone.z, camera, width, height);
      const inFrame = p.visible && p.sx > 92 && p.sx < width - 92 && p.sy > 84 && p.sy < height - 50;
      if (inFrame) {
        if (!this.sleepTag) {
          this.sleepTag = document.createElement('div');
          this.sleepTag.className = 'world-tag sleep-tag';
          this.sleepTag.textContent = 'Prześpij noc';
          this.el.worldLayer.appendChild(this.sleepTag);
        }
        this.sleepTag.style.transform = `translate(${p.sx}px, ${p.sy}px) translate(-50%, -100%)`;
        this.sleepTag.style.opacity = '1';
      } else if (this.sleepTag) {
        this.sleepTag.style.opacity = '0';
      }
    } else if (this.sleepTag) {
      this.sleepTag.remove();
      this.sleepTag = null;
    }

    // 4. Floating feedback pops
    for (let i = this.floatPops.length - 1; i >= 0; i--) {
      const fp = this.floatPops[i];
      fp.age += dt;
      if (fp.age >= fp.life) {
        fp.el.remove();
        this.floatPops.splice(i, 1);
      } else {
        const u = fp.age / fp.life;
        const p = this._project(fp.x, fp.y + u * 1.35, fp.z, camera, width, height);
        fp.el.style.transform = `translate(${p.sx}px, ${p.sy}px) translate(-50%, -50%)`;
        fp.el.style.opacity = String(Math.max(0, 1 - Math.pow(u, 2.2)));
      }
    }
  }
}
