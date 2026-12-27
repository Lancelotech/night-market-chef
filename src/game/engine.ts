import { TRANSLATIONS } from '../i18n/translations.js';
import { computeUpdatedStreak, type SavedProgress } from './storage.js';
import type {
  CustomerArchetype,
  CustomerSlot,
  DishId,
  GameState,
  Locale,
  NightSummary,
  OrderItem,
  RamenBroth,
  RamenTopping,
  ReadyTrayItem,
  RivalBenchmark,
  UpgradeDef,
  UpgradeId,
} from './types.js';

export const UPGRADE_CATALOG: readonly UpgradeDef[] = [
  { id: 'fast-grill', cost: 160, icon: '🔥' },
  { id: 'steamer-bell', cost: 180, icon: '🥟' },
  { id: 'lucky-cat', cost: 240, icon: '🐱' },
  { id: 'golden-lanterns', cost: 220, icon: '🏮' },
  { id: 'spicy-broth', cost: 260, icon: '🌶️' },
];

export const DISH_PRICES: Record<DishId, number> = {
  'shoyu-ramen': 48,
  'spicy-ramen': 68,
  gyoza: 34,
  yakitori: 38,
  matcha: 26,
  takoyaki: 42,
  mochi: 28,
};

export function todaySeedString(now: Date = new Date()): string {
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, '0');
  const d = String(now.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function hashSeed(input: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0 || 1337;
}

export function nextRand(state: GameState): number {
  let t = (state.rngState += 0x6d2b79f5);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function createInitialGameState(
  seed: string = todaySeedString(),
  rival: RivalBenchmark | null = null,
): GameState {
  return {
    phase: 'title',
    day: 1,
    seed,
    timeRemainingSec: 90,
    shiftDurationSec: 90,
    coins: 0,
    bestNightCoins: 0,
    totalServed: 0,
    streakDays: 1,
    lastPlayedDate: seed,
    nightCoins: 0,
    nightTips: 0,
    combo: 0,
    maxCombo: 0,
    comboTimerSec: 0,
    customersServed: 0,
    customersMissed: 0,
    perfectGrills: 0,
    customers: [null, null, null],
    grill: [
      { index: 0, stage: 'empty', progress: 0 },
      { index: 1, stage: 'empty', progress: 0 },
      { index: 2, stage: 'empty', progress: 0 },
    ],
    steamer: [
      { index: 0, state: 'empty', progress: 0 },
      { index: 1, state: 'empty', progress: 0 },
    ],
    takoyaki: { index: 0, state: 'empty', progress: 0 },
    drink: { state: 'empty', progress: 0 },
    ramen: {
      hasBowl: false,
      broth: null,
      hasNoodles: false,
      toppings: [],
    },
    tray: [],
    selectedTrayId: null,
    upgrades: {
      'fast-grill': false,
      'steamer-bell': false,
      'lucky-cat': false,
      'golden-lanterns': false,
      'spicy-broth': false,
    },
    vipQueue: [],
    rival,
    lastSummary: null,
    spawnCooldownSec: 0.6,
    nextEntityId: 1,
    rngState: hashSeed(`${seed}:day1`),
    dailyCriticSpawned: false,
  };
}

export function hydrateSavedProgress(state: GameState, saved: SavedProgress | null, todayUtc: string): void {
  if (!saved) return;
  state.day = saved.day;
  state.coins = saved.coins;
  state.upgrades = { ...saved.upgrades };
  state.bestNightCoins = saved.bestNightCoins;
  state.totalServed = saved.totalServed;
  state.streakDays = computeUpdatedStreak(saved.lastPlayedDate, saved.streakDays, todayUtc);
  state.lastPlayedDate = todayUtc;
}

export function extractSavedProgress(state: GameState, todayUtc: string): SavedProgress {
  return {
    version: 1,
    day: state.day,
    coins: state.coins,
    upgrades: { ...state.upgrades },
    bestNightCoins: Math.max(state.bestNightCoins, state.nightCoins),
    totalServed: state.totalServed,
    streakDays: computeUpdatedStreak(state.lastPlayedDate || null, state.streakDays, todayUtc),
    lastPlayedDate: todayUtc,
  };
}

export function getNightStarThresholds(day: number): readonly [number, number, number, number] {
  // Scales gently from Night 1 -> Night 10 so upgrades feel impactful and 5★ stays exciting
  const scale = 1 + Math.min(day - 1, 9) * 0.12;
  return [
    Math.round(140 * scale),
    Math.round(280 * scale),
    Math.round(440 * scale),
    Math.round(620 * scale),
  ];
}

export function getLiveStarProgress(state: GameState): {
  stars: 1 | 2 | 3 | 4 | 5;
  nextTarget: number | null;
  pctToNext: number;
} {
  const [t2, t3, t4, t5] = getNightStarThresholds(state.day);
  const c = state.nightCoins;
  if (c >= t5) return { stars: 5, nextTarget: null, pctToNext: 100 };
  if (c >= t4) return { stars: 4, nextTarget: t5, pctToNext: Math.round(((c - t4) / (t5 - t4)) * 100) };
  if (c >= t3) return { stars: 3, nextTarget: t4, pctToNext: Math.round(((c - t3) / (t4 - t3)) * 100) };
  if (c >= t2) return { stars: 2, nextTarget: t3, pctToNext: Math.round(((c - t2) / (t3 - t2)) * 100) };
  return { stars: 1, nextTarget: t2, pctToNext: Math.min(100, Math.round((c / t2) * 100)) };
}

export function getNightThemeName(day: number, locale: Locale): string {
  const list = TRANSLATIONS[locale].nightThemes;
  return list[(Math.max(1, day) - 1) % list.length] ?? list[0]!;
}

export function startNightShift(state: GameState, locale: Locale): void {
  state.phase = 'playing';
  state.timeRemainingSec = state.shiftDurationSec;
  state.nightCoins = 0;
  state.nightTips = 0;
  state.combo = 0;
  state.maxCombo = 0;
  state.comboTimerSec = 0;
  state.customersServed = 0;
  state.customersMissed = 0;
  state.perfectGrills = 0;
  state.customers = [null, null, null];
  state.grill.forEach((g) => {
    g.stage = 'empty';
    g.progress = 0;
  });
  state.steamer.forEach((s) => {
    s.state = 'empty';
    s.progress = 0;
  });
  state.takoyaki = { index: 0, state: 'empty', progress: 0 };
  state.drink = { state: 'empty', progress: 0 };
  state.ramen = { hasBowl: false, broth: null, hasNoodles: false, toppings: [] };
  state.tray = [];
  state.selectedTrayId = null;
  state.lastSummary = null;
  state.spawnCooldownSec = 0.35;
  state.dailyCriticSpawned = false;
  state.rngState = hashSeed(`${state.seed}:day${state.day}`);

  // Immediately welcome the first guest so the stall feels alive from second 1
  spawnCustomerIntoSlot(state, 0, locale);
}

export function queueWhatsAppVipOrder(
  state: GameState,
  name: string,
  items: DishId[],
  greeting?: string,
): void {
  const safeItems: DishId[] = items.length > 0 ? items.slice(0, 2) : ['shoyu-ramen', 'gyoza'];
  state.vipQueue.push({
    name,
    archetype: 'critic',
    items: safeItems,
    greeting,
    source: 'whatsapp-friend',
  });
}

function buildOrderItem(state: GameState, dish: DishId): OrderItem {
  const id = `ord-${state.nextEntityId++}`;
  if (dish === 'shoyu-ramen' || dish === 'spicy-ramen') {
    const toppingsPool: RamenTopping[] = ['egg', 'chashu', 'scallions'];
    const count = state.day >= 2 ? 2 : 1;
    const picked: RamenTopping[] = [];
    for (let i = 0; i < count; i++) {
      const idx = Math.floor(nextRand(state) * toppingsPool.length);
      const t = toppingsPool[idx];
      if (t && !picked.includes(t)) picked.push(t);
    }
    return { id, dish, requiredToppings: picked, served: false };
  }
  return { id, dish, served: false };
}

export function spawnCustomerIntoSlot(state: GameState, slotIndex: number, locale: Locale): CustomerSlot | null {
  if (slotIndex < 0 || slotIndex >= state.customers.length) return null;
  if (state.customers[slotIndex] !== null) return null;

  const pack = TRANSLATIONS[locale];
  const patienceBoost = state.upgrades['golden-lanterns'] ? 1.25 : 1.0;

  // Priority 1: Queued VIP (WhatsApp Friend or Daily Critic)
  const queuedVip = state.vipQueue.shift();
  if (queuedVip) {
    const items = queuedVip.items.map((d) => buildOrderItem(state, d));
    const customer: CustomerSlot = {
      slotIndex,
      id: `cust-${state.nextEntityId++}`,
      archetype: queuedVip.archetype,
      name: queuedVip.name,
      isVip: true,
      vipSource: queuedVip.source,
      customGreeting: queuedVip.greeting,
      speechLine: queuedVip.greeting ?? pack.customers[queuedVip.archetype].greeting,
      speechTimer: 3.4,
      items,
      patience: 1,
      maxPatienceSec: 46 * patienceBoost,
      mood: 'happy',
      enterProgress: 0,
      reactionTimer: 0,
    };
    state.customers[slotIndex] = customer;
    return customer;
  }

  // Priority 2: Deterministic Daily Food Critic at mid-shift
  if (!state.dailyCriticSpawned && state.timeRemainingSec <= state.shiftDurationSec * 0.58) {
    state.dailyCriticSpawned = true;
    const criticDish: DishId = state.upgrades['spicy-broth'] ? 'spicy-ramen' : 'shoyu-ramen';
    const customer: CustomerSlot = {
      slotIndex,
      id: `cust-${state.nextEntityId++}`,
      archetype: 'critic',
      name: pack.customers.critic.name,
      isVip: true,
      vipSource: 'daily-critic',
      speechLine: pack.customers.critic.greeting,
      speechTimer: 3.6,
      items: [buildOrderItem(state, criticDish), buildOrderItem(state, 'yakitori')],
      patience: 1,
      maxPatienceSec: 44 * patienceBoost,
      mood: 'happy',
      enterProgress: 0,
      reactionTimer: 0,
    };
    state.customers[slotIndex] = customer;
    return customer;
  }

  // Regular quirky Night Market guest (Shiba unlocks Night 2+, Owl unlocks Night 3+, or all in rotation)
  const regulars: CustomerArchetype[] =
    state.day >= 3
      ? ['fox', 'grandma', 'cyclist', 'shiba', 'owl']
      : state.day >= 2
        ? ['fox', 'grandma', 'cyclist', 'shiba']
        : ['fox', 'grandma', 'cyclist', 'shiba', 'owl'];
  const archetype = regulars[Math.floor(nextRand(state) * regulars.length)] ?? 'fox';
  const menu: DishId[] = state.upgrades['spicy-broth']
    ? ['shoyu-ramen', 'spicy-ramen', 'gyoza', 'yakitori', 'matcha', 'takoyaki', 'mochi']
    : ['shoyu-ramen', 'gyoza', 'yakitori', 'matcha', 'takoyaki', 'mochi'];

  const itemCount = nextRand(state) < (state.day >= 2 ? 0.62 : 0.42) ? 2 : 1;
  const items: OrderItem[] = [];
  for (let i = 0; i < itemCount; i++) {
    const chosen = menu[Math.floor(nextRand(state) * menu.length)] ?? 'shoyu-ramen';
    items.push(buildOrderItem(state, chosen));
  }

  const basePatience = archetype === 'grandma' ? 46 : archetype === 'fox' ? 42 : 36;
  const customer: CustomerSlot = {
    slotIndex,
    id: `cust-${state.nextEntityId++}`,
    archetype,
    name: pack.customers[archetype].name,
    isVip: false,
    speechLine: pack.customers[archetype].greeting,
    speechTimer: 3.0,
    items,
    patience: 1,
    maxPatienceSec: basePatience * patienceBoost,
    mood: 'happy',
    enterProgress: 0,
    reactionTimer: 0,
  };
  state.customers[slotIndex] = customer;
  return customer;
}

export interface TickEvents {
  grillReady: number[];
  grillBurnt: number[];
  steamerReady: number[];
  takoyakiReady: boolean;
  drinkReady: boolean;
  customerLeft: number[];
  shiftEnded: boolean;
}

export function stepGame(state: GameState, dtSec: number, locale: Locale): TickEvents {
  const events: TickEvents = {
    grillReady: [],
    grillBurnt: [],
    steamerReady: [],
    takoyakiReady: false,
    drinkReady: false,
    customerLeft: [],
    shiftEnded: false,
  };

  if (state.phase !== 'playing') return events;
  const dt = Math.min(Math.max(dtSec, 0), 0.15);

  // Shift clock
  state.timeRemainingSec = Math.max(0, state.timeRemainingSec - dt);
  if (state.comboTimerSec > 0) {
    state.comboTimerSec = Math.max(0, state.comboTimerSec - dt);
    if (state.comboTimerSec === 0) state.combo = 0;
  }

  // Charcoal grill progression
  const grillSpeed = state.upgrades['fast-grill'] ? 0.25 : 0.19;
  const perfectStart = state.upgrades['fast-grill'] ? 0.58 : 0.65;
  const burnThreshold = state.upgrades['fast-grill'] ? 1.18 : 1.05;
  for (const slot of state.grill) {
    if (slot.stage === 'empty' || slot.stage === 'burnt') continue;
    const prevStage = slot.stage;
    slot.progress += dt * grillSpeed;
    if (slot.progress >= burnThreshold) {
      slot.stage = 'burnt';
      events.grillBurnt.push(slot.index);
    } else if (slot.progress >= perfectStart && prevStage === 'raw') {
      slot.stage = 'perfect';
      events.grillReady.push(slot.index);
    }
  }

  // Bamboo steamer & Takoyaki pan progression
  const steamSpeed = state.upgrades['steamer-bell'] ? 0.48 : 0.34;
  for (const slot of state.steamer) {
    if (slot.state !== 'cooking') continue;
    slot.progress = Math.min(1, slot.progress + dt * steamSpeed);
    if (slot.progress >= 1) {
      slot.state = 'ready';
      events.steamerReady.push(slot.index);
    }
  }

  if (state.takoyaki.state === 'cooking') {
    const takoSpeed = state.upgrades['fast-grill'] ? 0.46 : 0.32;
    state.takoyaki.progress = Math.min(1, state.takoyaki.progress + dt * takoSpeed);
    if (state.takoyaki.progress >= 1) {
      state.takoyaki.state = 'ready';
      events.takoyakiReady = true;
    }
  }

  // Matcha boba dispenser
  if (state.drink.state === 'pouring') {
    const drinkSpeed = state.upgrades['steamer-bell'] ? 0.9 : 0.62;
    state.drink.progress = Math.min(1, state.drink.progress + dt * drinkSpeed);
    if (state.drink.progress >= 1) {
      state.drink.state = 'ready';
      events.drinkReady = true;
    }
  }

  // Customer patience & reactions
  for (let i = 0; i < state.customers.length; i++) {
    const cust = state.customers[i];
    if (!cust) continue;

    if (cust.enterProgress < 1) {
      cust.enterProgress = Math.min(1, cust.enterProgress + dt * 3.2);
    }
    if (cust.speechTimer > 0) {
      cust.speechTimer = Math.max(0, cust.speechTimer - dt);
    }

    if (cust.mood === 'delighted' || cust.mood === 'leaving') {
      cust.reactionTimer -= dt;
      if (cust.reactionTimer <= 0) {
        state.customers[i] = null;
      }
      continue;
    }

    cust.patience = Math.max(0, cust.patience - dt / cust.maxPatienceSec);
    if (cust.patience <= 0) {
      cust.mood = 'leaving';
      cust.reactionTimer = 0.65;
      state.customersMissed++;
      state.combo = 0;
      events.customerLeft.push(i);
    } else if (cust.patience < 0.28) {
      cust.mood = 'impatient';
    } else if (cust.patience < 0.62) {
      cust.mood = 'waiting';
    }
  }

  // Spawn new guests into empty slots
  const emptyIndices = state.customers
    .map((c, idx) => (c === null ? idx : -1))
    .filter((idx) => idx >= 0);

  if (emptyIndices.length > 0 && state.timeRemainingSec > 4) {
    // Immediate VIP spawn if queued
    if (state.vipQueue.length > 0) {
      const targetSlot = emptyIndices[0]!;
      spawnCustomerIntoSlot(state, targetSlot, locale);
    } else {
      state.spawnCooldownSec -= dt;
      if (state.spawnCooldownSec <= 0) {
        const targetSlot = emptyIndices[Math.floor(nextRand(state) * emptyIndices.length)] ?? emptyIndices[0]!;
        spawnCustomerIntoSlot(state, targetSlot, locale);
        state.spawnCooldownSec = Math.max(2.6, 5.2 - state.day * 0.45);
      }
    }
  }

  // End of shift
  if (state.timeRemainingSec <= 0) {
    state.lastSummary = buildNightSummary(state);
    state.phase = 'summary';
    events.shiftEnded = true;
  }

  return events;
}

// ---------- Cooking Actions ----------

export function tapGrillSlot(state: GameState, index: number): 'placed' | 'plated-perfect' | 'trashed-burnt' | 'tray-full' | 'raw-wait' {
  const slot = state.grill[index];
  if (!slot) return 'raw-wait';

  if (slot.stage === 'empty') {
    slot.stage = 'raw';
    slot.progress = 0;
    return 'placed';
  }
  if (slot.stage === 'burnt') {
    slot.stage = 'empty';
    slot.progress = 0;
    return 'trashed-burnt';
  }
  if (slot.stage === 'perfect') {
    if (state.tray.length >= 4) return 'tray-full';
    const item: ReadyTrayItem = {
      id: `tray-${state.nextEntityId++}`,
      dish: 'yakitori',
      perfectBonus: true,
    };
    state.tray.push(item);
    state.selectedTrayId = item.id;
    state.perfectGrills++;
    slot.stage = 'empty';
    slot.progress = 0;
    return 'plated-perfect';
  }
  return 'raw-wait';
}

export function tapSteamerSlot(state: GameState, index: number): 'started' | 'plated' | 'tray-full' | 'cooking' {
  const slot = state.steamer[index];
  if (!slot) return 'cooking';

  if (slot.state === 'empty') {
    slot.state = 'cooking';
    slot.progress = 0;
    return 'started';
  }
  if (slot.state === 'ready') {
    if (state.tray.length >= 4) return 'tray-full';
    const item: ReadyTrayItem = {
      id: `tray-${state.nextEntityId++}`,
      dish: 'gyoza',
      perfectBonus: false,
    };
    state.tray.push(item);
    state.selectedTrayId = item.id;
    slot.state = 'empty';
    slot.progress = 0;
    return 'plated';
  }
  return 'cooking';
}

export function tapTakoyakiPan(state: GameState): 'started' | 'plated' | 'tray-full' | 'cooking' {
  if (state.takoyaki.state === 'empty') {
    state.takoyaki.state = 'cooking';
    state.takoyaki.progress = 0;
    return 'started';
  }
  if (state.takoyaki.state === 'ready') {
    if (state.tray.length >= 4) return 'tray-full';
    const item: ReadyTrayItem = {
      id: `tray-${state.nextEntityId++}`,
      dish: 'takoyaki',
      perfectBonus: false,
    };
    state.tray.push(item);
    state.selectedTrayId = item.id;
    state.takoyaki.state = 'empty';
    state.takoyaki.progress = 0;
    return 'plated';
  }
  return 'cooking';
}

export function tapMochiPlatter(state: GameState): 'plated' | 'tray-full' {
  if (state.tray.length >= 4) return 'tray-full';
  const item: ReadyTrayItem = {
    id: `tray-${state.nextEntityId++}`,
    dish: 'mochi',
    perfectBonus: false,
  };
  state.tray.push(item);
  state.selectedTrayId = item.id;
  return 'plated';
}

export function tapDrinkDispenser(state: GameState): 'started' | 'plated' | 'tray-full' | 'pouring' {
  if (state.drink.state === 'empty') {
    state.drink.state = 'pouring';
    state.drink.progress = 0;
    return 'started';
  }
  if (state.drink.state === 'ready') {
    if (state.tray.length >= 4) return 'tray-full';
    const item: ReadyTrayItem = {
      id: `tray-${state.nextEntityId++}`,
      dish: 'matcha',
      perfectBonus: false,
    };
    state.tray.push(item);
    state.selectedTrayId = item.id;
    state.drink.state = 'empty';
    state.drink.progress = 0;
    return 'plated';
  }
  return 'pouring';
}

export function ramenStartBowl(state: GameState): boolean {
  if (state.ramen.hasBowl) return false;
  state.ramen.hasBowl = true;
  return true;
}

export function ramenStartBase(state: GameState, broth: RamenBroth): boolean {
  if (broth === 'spicy' && !state.upgrades['spicy-broth']) return false;
  state.ramen.hasBowl = true;
  state.ramen.broth = broth;
  state.ramen.hasNoodles = true;
  return true;
}

export function ramenSetBroth(state: GameState, broth: RamenBroth): boolean {
  if (broth === 'spicy' && !state.upgrades['spicy-broth']) return false;
  if (!state.ramen.hasBowl) state.ramen.hasBowl = true;
  state.ramen.broth = broth;
  return true;
}

export function ramenAddNoodles(state: GameState): boolean {
  if (!state.ramen.hasBowl) state.ramen.hasBowl = true;
  if (state.ramen.hasNoodles) return false;
  state.ramen.hasNoodles = true;
  return true;
}

export function ramenToggleTopping(state: GameState, topping: RamenTopping): boolean {
  if (!state.ramen.hasBowl) state.ramen.hasBowl = true;
  if (state.ramen.toppings.includes(topping)) return false;
  state.ramen.toppings.push(topping);
  return true;
}

export function ramenClear(state: GameState): void {
  state.ramen = { hasBowl: false, broth: null, hasNoodles: false, toppings: [] };
}

export function ramenPlateToTray(state: GameState): 'plated' | 'incomplete' | 'tray-full' {
  if (!state.ramen.hasBowl || !state.ramen.broth || !state.ramen.hasNoodles) {
    return 'incomplete';
  }
  if (state.tray.length >= 4) return 'tray-full';
  const dish: DishId = state.ramen.broth === 'spicy' ? 'spicy-ramen' : 'shoyu-ramen';
  const item: ReadyTrayItem = {
    id: `tray-${state.nextEntityId++}`,
    dish,
    toppings: [...state.ramen.toppings],
    perfectBonus: false,
  };
  state.tray.push(item);
  state.selectedTrayId = item.id;
  ramenClear(state);
  return 'plated';
}

function dishMatchesOrder(trayItem: ReadyTrayItem, orderItem: OrderItem): boolean {
  if (orderItem.served || trayItem.dish !== orderItem.dish) return false;
  if (orderItem.requiredToppings && orderItem.requiredToppings.length > 0) {
    const have = trayItem.toppings ?? [];
    for (const req of orderItem.requiredToppings) {
      if (!have.includes(req)) return false;
    }
  }
  return true;
}

export interface ServeResult {
  served: boolean;
  completedOrder: boolean;
  coinsAwarded: number;
  tipAwarded: number;
  combo: number;
  isVip: boolean;
  perfectBonus: boolean;
}

export function serveCustomer(state: GameState, slotIndex: number, locale: Locale = 'he'): ServeResult {
  const empty: ServeResult = {
    served: false,
    completedOrder: false,
    coinsAwarded: 0,
    tipAwarded: 0,
    combo: state.combo,
    isVip: false,
    perfectBonus: false,
  };
  const customer = state.customers[slotIndex];
  if (!customer || customer.mood === 'delighted' || customer.mood === 'leaving') return empty;

  // Try selected tray item first, then auto-match any matching dish on the tray for smooth 1-tap play!
  const candidates: ReadyTrayItem[] = [];
  if (state.selectedTrayId) {
    const sel = state.tray.find((t) => t.id === state.selectedTrayId);
    if (sel) candidates.push(sel);
  }
  for (const item of state.tray) {
    if (item.id !== state.selectedTrayId) candidates.push(item);
  }

  for (const trayItem of candidates) {
    const orderMatch = customer.items.find((o) => dishMatchesOrder(trayItem, o));
    if (!orderMatch) continue;

    orderMatch.served = true;
    state.tray = state.tray.filter((t) => t.id !== trayItem.id);
    state.selectedTrayId = state.tray[0]?.id ?? null;

    // Refresh guest patience a touch when receiving part of their meal
    customer.patience = Math.min(1, customer.patience + 0.25);

    const basePrice = DISH_PRICES[trayItem.dish];
    state.combo += 1;
    state.maxCombo = Math.max(state.maxCombo, state.combo);
    state.comboTimerSec = 9;

    const comboMult = Math.min(2.4, 1 + (state.combo - 1) * 0.15);
    const luckyMult = state.upgrades['lucky-cat'] ? 1.3 : 1.0;
    const vipMult = customer.isVip ? 2.0 : 1.0;
    const perfectMult = trayItem.perfectBonus ? 1.25 : 1.0;

    const baseEarned = Math.round(basePrice * vipMult);
    const rawTip = Math.round(basePrice * (0.25 + customer.patience * 0.45) * comboMult * luckyMult * perfectMult - basePrice * 0.15);
    const tipEarned = Math.max(6, rawTip);
    const total = baseEarned + tipEarned;

    state.coins += total;
    state.nightCoins += total;
    state.nightTips += tipEarned;

    const allServed = customer.items.every((o) => o.served);
    if (allServed) {
      customer.mood = 'delighted';
      customer.reactionTimer = 1.25;
      customer.speechLine = TRANSLATIONS[locale].customers[customer.archetype].happy;
      customer.speechTimer = 1.25;
      state.customersServed += 1;
      state.totalServed += 1;
    }

    return {
      served: true,
      completedOrder: allServed,
      coinsAwarded: total,
      tipAwarded: tipEarned,
      combo: state.combo,
      isVip: customer.isVip,
      perfectBonus: trayItem.perfectBonus,
    };
  }

  return empty;
}

export function discardTrayItem(state: GameState, id: string): void {
  state.tray = state.tray.filter((t) => t.id !== id);
  if (state.selectedTrayId === id) {
    state.selectedTrayId = state.tray[0]?.id ?? null;
  }
}

export function buyUpgrade(state: GameState, id: UpgradeId): boolean {
  if (state.upgrades[id]) return false;
  const def = UPGRADE_CATALOG.find((u) => u.id === id);
  if (!def || state.coins < def.cost) return false;
  state.coins -= def.cost;
  state.upgrades[id] = true;
  return true;
}

export function buildNightSummary(state: GameState): NightSummary {
  const { stars } = getLiveStarProgress(state);
  state.bestNightCoins = Math.max(state.bestNightCoins, state.nightCoins);
  const beatRival = state.rival ? state.nightCoins > state.rival.coins : null;

  return {
    day: state.day,
    seed: state.seed,
    coinsEarned: state.nightCoins,
    tipsEarned: state.nightTips,
    customersServed: state.customersServed,
    customersMissed: state.customersMissed,
    maxCombo: state.maxCombo,
    perfectGrills: state.perfectGrills,
    stars,
    beatRival,
  };
}
