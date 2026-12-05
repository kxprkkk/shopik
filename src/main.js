import * as THREE from 'three';
import { DAY_DURATION_SEC, UPGRADES } from './config.js';
import { SoundEngine } from './audio.js';
import { clearState, createDefaultState, loadState, saveState } from './storage.js';
import { buildWorld } from './world.js';
import { GameSimulation } from './entities.js';
import { UIController } from './ui.js';

const params = new URLSearchParams(window.location.search);
const dayDurationSec = params.get('fastDay') === '1' ? 14 : DAY_DURATION_SEC;

const state = loadState();
const audio = new SoundEngine();
audio.setMuted(state.muted);

/* ---------------- Three.js Renderer & Orthographic Isometric Camera ---------------- */
const canvas = document.getElementById('game-canvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;

const scene = new THREE.Scene();
const bgColor = new THREE.Color(0xcdeaf8);
scene.background = bgColor;

const camera = new THREE.OrthographicCamera(-10, 10, 10, -10, 0.1, 160);
const camOffset = new THREE.Vector3(24, 24.5, 24);
const camTarget = new THREE.Vector3(1.5, 0, 3.2);

function updateCameraFrustum() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const aspect = w / Math.max(1, h);
  // Keep farm scale comfortable on both portrait phones and desktop screens
  const viewHeight = aspect < 0.85 ? 17.4 : 15.4;
  camera.left = (-viewHeight * aspect) / 2;
  camera.right = (viewHeight * aspect) / 2;
  camera.top = viewHeight / 2;
  camera.bottom = -viewHeight / 2;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
}
updateCameraFrustum();
window.addEventListener('resize', updateCameraFrustum);

/* ---------------- Lighting (Day -> Golden Hour -> Cozy Night) ---------------- */
const hemiLight = new THREE.HemisphereLight(0xdff3ff, 0x8dc96b, 0.88);
scene.add(hemiLight);

const sunLight = new THREE.DirectionalLight(0xfff5de, 1.38);
sunLight.position.set(16, 28, 12);
sunLight.castShadow = true;
sunLight.shadow.mapSize.width = 2048;
sunLight.shadow.mapSize.height = 2048;
sunLight.shadow.camera.near = 2;
sunLight.shadow.camera.far = 75;
const d = 22;
sunLight.shadow.camera.left = -d;
sunLight.shadow.camera.right = d;
sunLight.shadow.camera.top = d;
sunLight.shadow.camera.bottom = -d;
sunLight.shadow.bias = -0.0005;
scene.add(sunLight);

// Lighting palettes
const SKY_DAY = new THREE.Color(0xcdeaf8);
const SKY_EVE = new THREE.Color(0xf4be96);
const SKY_NIGHT = new THREE.Color(0x23335c);

const SUN_DAY = new THREE.Color(0xfff5de);
const SUN_EVE = new THREE.Color(0xffb570);
const SUN_NIGHT = new THREE.Color(0x90b2f0);

const HEMI_SKY_DAY = new THREE.Color(0xdff3ff);
const HEMI_SKY_EVE = new THREE.Color(0xffd7b5);
const HEMI_SKY_NIGHT = new THREE.Color(0x4e6bb3);

const HEMI_GND_DAY = new THREE.Color(0x8dc96b);
const HEMI_GND_EVE = new THREE.Color(0x7ca25a);
const HEMI_GND_NIGHT = new THREE.Color(0x2d3f66);

/* ---------------- Build World, Simulation & UI ---------------- */
const worldData = buildWorld(scene);

let gameStarted = false;
let sleepingSequence = false;
let dayElapsed = 0;
let isNight = false;
let nightFactor = 0;
let saveDebounce = null;

function scheduleSave() {
  if (saveDebounce) return;
  saveDebounce = setTimeout(() => {
    saveDebounce = null;
    saveState(state);
  }, 400);
}

const ui = new UIController({
  state,
  audio,
  onStartGame: () => {
    gameStarted = true;
    ui.updateHUD(sim, dayElapsed / dayDurationSec, isNight);
  },
  onBuyUpgrade: (upgradeId) => {
    const cfg = UPGRADES.find((u) => u.id === upgradeId);
    if (!cfg) return;
    const lv = state.upgrades[upgradeId] || 0;
    if (lv >= cfg.maxLevel) return;
    const cost = cfg.costs[lv];
    if (state.coins < cost) return;
    state.coins -= cost;
    state.upgrades[upgradeId] = lv + 1;
    audio.playUpgrade();
    scheduleSave();
    ui.updateHUD(sim, dayElapsed / dayDurationSec, isNight);
  },
  onRequestSleep: () => startSleepTransition(),
  onConfirmNextDay: () => wakeUpForNewDay(),
  onToggleMute: () => {
    state.muted = !state.muted;
    audio.setMuted(state.muted);
    scheduleSave();
    ui.updateHUD(sim, dayElapsed / dayDurationSec, isNight);
  },
  onResetSave: () => {
    clearState();
    window.location.reload();
  },
});

const sim = new GameSimulation({
  scene,
  worldData,
  state,
  audio,
  onStateDirty: () => {
    scheduleSave();
    ui.updateHUD(sim, dayElapsed / dayDurationSec, isNight);
  },
  onFloatPop: (x, y, z, text, cls) => ui.spawnFloatPop(x, y, z, text, cls),
  onUnlock: (_id, label) => {
    ui.spawnFloatPop(sim.player.x, 2.2, sim.player.z, label, 'pop-coin');
  },
  onSleepRequested: () => startSleepTransition(),
});

function startSleepTransition() {
  if (sleepingSequence || !isNight) return;
  sleepingSequence = true;
  audio.playSleep();
  ui.setSleepVeil(true);
  setTimeout(() => {
    ui.showDaySummary(state.day, state.dayClients, state.dayEarned, state.coins);
  }, 520);
}

function wakeUpForNewDay() {
  state.day += 1;
  state.dayEarned = 0;
  state.dayClients = 0;
  dayElapsed = 0;
  isNight = false;
  nightFactor = 0;
  sim.prepareNewMorning();
  saveState(state);
  audio.playMorning();
  ui.setSleepVeil(false);
  sleepingSequence = false;
  ui.updateHUD(sim, 0, false);
}

function updateLighting(progress, dt) {
  let targetNight = 0;
  if (progress < 0.72) {
    // Bright pastel day
    bgColor.copy(SKY_DAY);
    sunLight.color.copy(SUN_DAY);
    sunLight.intensity = 1.38;
    hemiLight.color.copy(HEMI_SKY_DAY);
    hemiLight.groundColor.copy(HEMI_GND_DAY);
    hemiLight.intensity = 0.88;
    sunLight.position.set(16 - progress * 8, 28 - progress * 4, 12 + progress * 4);
    targetNight = 0;
  } else if (progress < 0.96) {
    // Warm golden evening
    const u = (progress - 0.72) / 0.24;
    bgColor.copy(SKY_DAY).lerp(SKY_EVE, u);
    sunLight.color.copy(SUN_DAY).lerp(SUN_EVE, u);
    sunLight.intensity = 1.38 - u * 0.34;
    hemiLight.color.copy(HEMI_SKY_DAY).lerp(HEMI_SKY_EVE, u);
    hemiLight.groundColor.copy(HEMI_GND_DAY).lerp(HEMI_GND_EVE, u);
    hemiLight.intensity = 0.88 - u * 0.16;
    sunLight.position.set(10 - u * 10, 24 - u * 9, 15 - u * 4);
    targetNight = u * 0.45;
  } else {
    // Serene cozy indigo night
    const u = Math.min(1, (progress - 0.96) / 0.04);
    bgColor.copy(SKY_EVE).lerp(SKY_NIGHT, u);
    sunLight.color.copy(SUN_EVE).lerp(SUN_NIGHT, u);
    sunLight.intensity = 1.04 - u * 0.44;
    hemiLight.color.copy(HEMI_SKY_EVE).lerp(HEMI_SKY_NIGHT, u);
    hemiLight.groundColor.copy(HEMI_GND_EVE).lerp(HEMI_GND_NIGHT, u);
    hemiLight.intensity = 0.76;
    sunLight.position.set(-6, 22, 10);
    targetNight = 0.45 + u * 0.55;
  }

  nightFactor += (targetNight - nightFactor) * Math.min(1, dt * 3.5);
  scene.background = bgColor;
}

/* ---------------- Main Animation Loop ---------------- */
const clock = new THREE.Clock();
let hudSyncTimer = 0;

function tick() {
  requestAnimationFrame(tick);
  const dt = Math.min(clock.getDelta(), 0.05);
  const time = clock.elapsedTime;

  const isPaused = !gameStarted || ui.modalOpen || sleepingSequence;

  if (!isPaused && !isNight) {
    dayElapsed = Math.min(dayDurationSec, dayElapsed + dt);
    if (dayElapsed >= dayDurationSec) {
      isNight = true;
      ui.updateHUD(sim, 1, true);
    }
  }

  const dayProgress = Math.min(1, dayElapsed / dayDurationSec);
  updateLighting(isNight ? 1 : dayProgress, dt);
  worldData.updateEnvironment(time, nightFactor);

  const input = ui.getInputVector();
  sim.update(dt, time, input, isNight, isPaused);

  // Smooth isometric camera tracking
  const focusX = gameStarted ? sim.player.x * 0.78 + 0.6 : 0.8 + Math.sin(time * 0.25) * 1.4;
  const focusZ = gameStarted ? sim.player.z * 0.78 + 1.4 : 2.8 + Math.cos(time * 0.22) * 1.1;
  camTarget.x += (focusX - camTarget.x) * Math.min(1, dt * 5);
  camTarget.z += (focusZ - camTarget.z) * Math.min(1, dt * 5);
  camera.position.set(camTarget.x + camOffset.x, camOffset.y, camTarget.z + camOffset.z);
  camera.lookAt(camTarget);

  renderer.render(scene, camera);
  ui.updateWorldOverlays(sim, camera, dt, isNight);

  hudSyncTimer += dt;
  if (hudSyncTimer >= 0.2) {
    hudSyncTimer = 0;
    if (gameStarted) {
      ui.updateHUD(sim, dayProgress, isNight);
    }
  }
}

// Initial paint
ui.updateHUD(sim, 0, false);
tick();
