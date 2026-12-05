const STORAGE_KEY = 'sklepik_save_v1';

export function createDefaultState() {
  return {
    version: 1,
    coins: 0,
    day: 1,
    dayEarned: 0,
    dayClients: 0,
    totalClients: 0,
    muted: false,
    unlocked: {
      corn: true,
      coop: false,
      orchard: false,
      pasture: false,
      cashier: false,
      helper: false,
    },
    padPaid: {
      coop: 0,
      orchard: 0,
      cashier: 0,
      pasture: 0,
      helper: 0,
    },
    upgrades: {
      speed: 0,
      capacity: 0,
      harvest: 0,
      prices: 0,
    },
    crates: {
      corn: 0,
      egg: 0,
      apple: 0,
      milk: 0,
    },
    hintStage: 0, // 0: harvest corn, 1: stock or register, 2: serve client, 3: done
  };
}

export function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultState();
    const parsed = JSON.parse(raw);
    const base = createDefaultState();
    return {
      ...base,
      ...parsed,
      unlocked: { ...base.unlocked, ...(parsed.unlocked || {}) },
      padPaid: { ...base.padPaid, ...(parsed.padPaid || {}) },
      upgrades: { ...base.upgrades, ...(parsed.upgrades || {}) },
      crates: { ...base.crates, ...(parsed.crates || {}) },
    };
  } catch {
    return createDefaultState();
  }
}

export function saveState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors in private browsing
  }
}

export function clearState() {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore
  }
}
