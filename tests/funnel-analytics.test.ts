import { describe, expect, it } from 'vitest';
import {
  buildFeedbackWhatsAppUrl,
  parseUtmAttribution,
  ViabilityFunnelTracker,
} from '../src/analytics/funnel.js';

describe('Viability Funnel Telemetry', () => {
  it('parses UTM attribution and defaults rival links cleanly', () => {
    const utm = parseUtmAttribution('?utm_source=tiktok&utm_medium=video&utm_campaign=launch1');
    expect(utm).toEqual({ source: 'tiktok', medium: 'video', campaign: 'launch1' });

    const rivalUtm = parseUtmAttribution('?rival=Dana&rivalCoins=420');
    expect(rivalUtm.source).toBe('whatsapp-rival');
  });

  it('tracks funnel events, best night score, and micro-feedback ratings', () => {
    const tracker = new ViabilityFunnelTracker('?utm_source=whatsapp');
    tracker.track('page_view');
    tracker.track('shift_started', { day: 1 });
    tracker.track('shift_completed', { day: 1, coins: 510 });
    tracker.recordFeedback('addictive', 1, 510);

    const snap = tracker.getSnapshot();
    expect(snap.counts.page_view).toBeGreaterThanOrEqual(1);
    expect(snap.counts.shift_completed).toBeGreaterThanOrEqual(1);
    expect(snap.bestNightCoins).toBeGreaterThanOrEqual(510);
    expect(snap.ratings.addictive).toBeGreaterThanOrEqual(1);

    const waFeedback = buildFeedbackWhatsAppUrl('addictive', 1, 510, 'he');
    expect(waFeedback).toContain('https://wa.me/?text=');
  });
});
