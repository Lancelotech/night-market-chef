import { describe, expect, it } from 'vitest';
import {
  buildNightShareCard,
  canSendRareVipAlert,
  createDefaultAlertPrefs,
  parseUrlContext,
  parseWhatsAppIncomingText,
  recordRareVipAlertSent,
} from '../src/whatsapp/whatsapp-orders.js';

describe('WhatsApp VIP Orders & Viral Receipts', () => {
  it('parses Hebrew and English friend VIP orders accurately', () => {
    const he = parseWhatsAppIncomingText('הזמנה מדנה: ראמן חריף + גיוזה', 'he');
    expect(he.type).toBe('vip-order');
    if (he.type === 'vip-order') {
      expect(he.friendName).toBe('דנה');
      expect(he.items).toEqual(['spicy-ramen', 'gyoza']);
    }

    const en = parseWhatsAppIncomingText('Order from Alex: yakitori + matcha', 'en');
    expect(en.type).toBe('vip-order');
    if (en.type === 'vip-order') {
      expect(en.friendName).toBe('Alex');
      expect(en.items).toEqual(['yakitori', 'matcha']);
    }
  });

  it('enforces explicit Opt-In and strict 3/day cap for proactive WhatsApp alerts', () => {
    const prefs = createDefaultAlertPrefs('2026-12-27');
    expect(canSendRareVipAlert(prefs, '2026-12-27')).toBe(false);

    prefs.optedIn = true;
    expect(recordRareVipAlertSent(prefs, '2026-12-27')).toBe(true);
    expect(recordRareVipAlertSent(prefs, '2026-12-27')).toBe(true);
    expect(recordRareVipAlertSent(prefs, '2026-12-27')).toBe(true);
    expect(recordRareVipAlertSent(prefs, '2026-12-27')).toBe(false);

    // Next day resets cap
    expect(canSendRareVipAlert(prefs, '2026-12-28')).toBe(true);
  });

  it('builds shareable Rival Benchmark card and parses deep-link URLs', () => {
    const card = buildNightShareCard(
      {
        day: 2,
        seed: '2026-12-27',
        coinsEarned: 680,
        tipsEarned: 210,
        customersServed: 11,
        customersMissed: 0,
        maxCombo: 7,
        perfectGrills: 5,
        stars: 5,
        beatRival: null,
      },
      'Shahar',
      'https://nightmarketchef.app',
      'he',
    );
    expect(card.waUrl).toContain('https://wa.me/?text=');
    const parsed = parseUrlContext(new URL(card.challengeUrl).search);
    expect(parsed.seed).toBe('2026-12-27');
    expect(parsed.rival?.name).toBe('Shahar');
    expect(parsed.rival?.coins).toBe(680);
  });
});
