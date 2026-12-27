import { describe, expect, it } from 'vitest';
import {
  buyUpgrade,
  createInitialGameState,
  queueWhatsAppVipOrder,
  ramenAddNoodles,
  ramenPlateToTray,
  ramenSetBroth,
  ramenStartBase,
  ramenStartBowl,
  ramenToggleTopping,
  serveCustomer,
  startNightShift,
  stepGame,
  tapDrinkDispenser,
  tapGrillSlot,
  tapMochiPlatter,
  tapSteamerSlot,
  tapTakoyakiPan,
} from '../src/game/engine.js';

describe('Night Market Chef core engine', () => {
  it('cooks yakitori to golden perfect window and burns if ignored', () => {
    const state = createInitialGameState('2026-12-27');
    startNightShift(state, 'he');

    expect(tapGrillSlot(state, 0)).toBe('placed');
    // Step ~3.6 seconds -> should reach perfect window
    for (let i = 0; i < 36; i++) stepGame(state, 0.1, 'he');
    expect(state.grill[0]?.stage).toBe('perfect');

    // Pull slot 0 at perfect -> plated with bonus
    expect(tapGrillSlot(state, 0)).toBe('plated-perfect');
    expect(state.perfectGrills).toBe(1);
    expect(state.tray[0]?.dish).toBe('yakitori');
    expect(state.tray[0]?.perfectBonus).toBe(true);

    // Slot 1 left unattended -> burns
    expect(tapGrillSlot(state, 1)).toBe('placed');
    for (let i = 0; i < 70; i++) stepGame(state, 0.1, 'he');
    expect(state.grill[1]?.stage).toBe('burnt');
    expect(tapGrillSlot(state, 1)).toBe('trashed-burnt');
    expect(state.grill[1]?.stage).toBe('empty');
  });

  it('assembles ramen with required toppings and serves VIP WhatsApp customer for 2x payout', () => {
    const state = createInitialGameState('2026-12-27');
    queueWhatsAppVipOrder(state, 'דנה', ['shoyu-ramen', 'matcha']);
    startNightShift(state, 'he');

    const vip = state.customers[0];
    expect(vip?.isVip).toBe(true);
    expect(vip?.name).toBe('דנה');

    // Assemble matching shoyu ramen via 1-tap ramenStartBase + required toppings
    const required = vip?.items[0]?.requiredToppings ?? [];
    expect(ramenStartBase(state, 'shoyu')).toBe(true);
    for (const top of required) ramenToggleTopping(state, top);
    expect(ramenPlateToTray(state)).toBe('plated');

    // Pour matcha
    expect(tapDrinkDispenser(state)).toBe('started');
    for (let i = 0; i < 20; i++) stepGame(state, 0.1, 'he');
    expect(tapDrinkDispenser(state)).toBe('plated');

    // Serve both dishes
    const r1 = serveCustomer(state, 0);
    expect(r1.served).toBe(true);
    expect(r1.isVip).toBe(true);
    expect(r1.completedOrder).toBe(false);

    const r2 = serveCustomer(state, 0);
    expect(r2.served).toBe(true);
    expect(r2.completedOrder).toBe(true);
    expect(state.customersServed).toBe(1);
    expect(state.coins).toBeGreaterThan(150);

    // Purchase upgrade with earned coins
    expect(buyUpgrade(state, 'fast-grill')).toBe(true);
    expect(state.upgrades['fast-grill']).toBe(true);
  });

  it('steams gyoza to ready state and ends shift with a valid NightSummary', () => {
    const state = createInitialGameState('2026-12-27');
    startNightShift(state, 'en');

    expect(tapSteamerSlot(state, 0)).toBe('started');
    for (let i = 0; i < 35; i++) stepGame(state, 0.1, 'en');
    expect(state.steamer[0]?.state).toBe('ready');
    expect(tapSteamerSlot(state, 0)).toBe('plated');

    // Fast-forward to end of shift
    state.timeRemainingSec = 0.05;
    const ev = stepGame(state, 0.1, 'en');
    expect(ev.shiftEnded).toBe(true);
    expect(state.phase).toBe('summary');
    expect(state.lastSummary?.seed).toBe('2026-12-27');
  });

  it('cooks takoyaki pan, serves instant mochi platter, and updates customer speech lines', () => {
    const state = createInitialGameState('2026-12-27');
    queueWhatsAppVipOrder(state, 'עומר', ['takoyaki', 'mochi']);
    startNightShift(state, 'he');

    const guest = state.customers[0];
    expect(guest?.speechLine.length).toBeGreaterThan(0);

    expect(tapTakoyakiPan(state)).toBe('started');
    for (let i = 0; i < 36; i++) stepGame(state, 0.1, 'he');
    expect(state.takoyaki.state).toBe('ready');
    expect(tapTakoyakiPan(state)).toBe('plated');

    expect(tapMochiPlatter(state)).toBe('plated');
    const r1 = serveCustomer(state, 0, 'he');
    const r2 = serveCustomer(state, 0, 'he');
    expect(r1.served).toBe(true);
    expect(r2.completedOrder).toBe(true);
    expect(guest?.mood).toBe('delighted');
    expect(guest?.speechTimer).toBeGreaterThan(0);
  });
});
