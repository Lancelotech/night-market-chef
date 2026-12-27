export type Locale = 'he' | 'en';

export type CustomerArchetype = 'fox' | 'grandma' | 'cyclist' | 'critic' | 'shiba' | 'owl';

export type DishId = 'shoyu-ramen' | 'spicy-ramen' | 'gyoza' | 'yakitori' | 'matcha' | 'takoyaki' | 'mochi';

export type RamenBroth = 'shoyu' | 'spicy';
export type RamenTopping = 'egg' | 'chashu' | 'scallions';

export interface OrderItem {
  readonly id: string;
  readonly dish: DishId;
  readonly requiredToppings?: readonly RamenTopping[];
  served: boolean;
}

export interface CustomerSlot {
  readonly slotIndex: number; // 0, 1, 2
  readonly id: string;
  readonly archetype: CustomerArchetype;
  readonly name: string;
  readonly isVip: boolean;
  readonly vipSource?: 'daily-critic' | 'whatsapp-friend';
  readonly customGreeting?: string;
  speechLine: string;
  speechTimer: number;
  readonly items: OrderItem[];
  patience: number; // 0..1
  readonly maxPatienceSec: number;
  mood: 'happy' | 'waiting' | 'impatient' | 'delighted' | 'leaving';
  enterProgress: number; // 0..1 animation
  reactionTimer: number;
}

export type GrillStage = 'empty' | 'raw' | 'perfect' | 'burnt';

export interface GrillSlot {
  readonly index: number;
  stage: GrillStage;
  progress: number; // 0..1.35 (0.62..1.0 is perfect, >1.0 burnt)
}

export interface SteamerSlot {
  readonly index: number;
  state: 'empty' | 'cooking' | 'ready';
  progress: number; // 0..1
}

export interface DrinkSlot {
  state: 'empty' | 'pouring' | 'ready';
  progress: number; // 0..1
}

export interface RamenWorkstation {
  hasBowl: boolean;
  broth: RamenBroth | null;
  hasNoodles: boolean;
  toppings: RamenTopping[];
}

export interface ReadyTrayItem {
  readonly id: string;
  readonly dish: DishId;
  readonly toppings?: readonly RamenTopping[];
  readonly perfectBonus: boolean;
}

export type UpgradeId = 'fast-grill' | 'steamer-bell' | 'lucky-cat' | 'golden-lanterns' | 'spicy-broth';

export interface UpgradeDef {
  readonly id: UpgradeId;
  readonly cost: number;
  readonly icon: string;
}

export interface RivalBenchmark {
  readonly name: string;
  readonly coins: number;
  readonly stars: number;
}

export interface NightSummary {
  readonly day: number;
  readonly seed: string;
  readonly coinsEarned: number;
  readonly tipsEarned: number;
  readonly customersServed: number;
  readonly customersMissed: number;
  readonly maxCombo: number;
  readonly perfectGrills: number;
  readonly stars: 1 | 2 | 3 | 4 | 5;
  readonly beatRival: boolean | null;
}

export interface FloatingFeedback {
  readonly id: string;
  readonly text: string;
  readonly color: string;
  readonly xPct: number;
  readonly yPct: number;
  readonly createdAt: number;
}

export interface GameState {
  phase: 'title' | 'playing' | 'summary' | 'shop';
  day: number;
  seed: string;
  timeRemainingSec: number;
  readonly shiftDurationSec: number;
  coins: number; // persistent wallet across nights
  bestNightCoins: number;
  totalServed: number;
  streakDays: number;
  lastPlayedDate: string;
  nightCoins: number;
  nightTips: number;
  combo: number;
  maxCombo: number;
  comboTimerSec: number;
  customersServed: number;
  customersMissed: number;
  perfectGrills: number;
  customers: Array<CustomerSlot | null>; // 3 counter positions
  grill: GrillSlot[]; // 3 yakitori slots
  steamer: SteamerSlot[]; // 2 bamboo steamer slots
  takoyaki: SteamerSlot; // golden takoyaki pan
  drink: DrinkSlot;
  ramen: RamenWorkstation;
  tray: ReadyTrayItem[]; // up to 4 plated ready dishes
  selectedTrayId: string | null;
  upgrades: Record<UpgradeId, boolean>;
  vipQueue: Array<{
    name: string;
    archetype: CustomerArchetype;
    items: DishId[];
    greeting?: string;
    source: 'daily-critic' | 'whatsapp-friend';
  }>;
  rival: RivalBenchmark | null;
  lastSummary: NightSummary | null;
  spawnCooldownSec: number;
  nextEntityId: number;
  rngState: number;
  dailyCriticSpawned: boolean;
}
