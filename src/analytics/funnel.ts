export type FunnelEventName =
  | 'page_view'
  | 'shift_started'
  | 'dish_served'
  | 'vip_whatsapp_order'
  | 'shift_completed'
  | 'upgrade_bought'
  | 'whatsapp_share_clicked'
  | 'feedback_rated';

export type FeedbackRating = 'addictive' | 'nice' | 'needs-work';

export interface UtmAttribution {
  readonly source: string;
  readonly medium: string;
  readonly campaign: string;
}

export interface FunnelSnapshot {
  readonly utm: UtmAttribution;
  readonly counts: Record<FunnelEventName, number>;
  readonly ratings: Record<FeedbackRating, number>;
  readonly bestNightCoins: number;
  readonly maxDayReached: number;
}

const STORAGE_KEY = 'nmc_viability_funnel_v1';

export function parseUtmAttribution(search: string): UtmAttribution {
  const params = new URLSearchParams(search);
  return {
    source: (params.get('utm_source') ?? (params.get('rival') ? 'whatsapp-rival' : 'direct')).slice(0, 32),
    medium: (params.get('utm_medium') ?? 'organic').slice(0, 32),
    campaign: (params.get('utm_campaign') ?? 'viability-test').slice(0, 48),
  };
}

function emptyCounts(): Record<FunnelEventName, number> {
  return {
    page_view: 0,
    shift_started: 0,
    dish_served: 0,
    vip_whatsapp_order: 0,
    shift_completed: 0,
    upgrade_bought: 0,
    whatsapp_share_clicked: 0,
    feedback_rated: 0,
  };
}

export class ViabilityFunnelTracker {
  private snapshot: FunnelSnapshot;
  private readonly gaMeasurementId: string;

  constructor(search: string, gaMeasurementId = '') {
    this.gaMeasurementId = gaMeasurementId.trim();
    const utm = parseUtmAttribution(search);
    this.snapshot = this.loadSnapshot(utm);
    if (this.gaMeasurementId && typeof document !== 'undefined') {
      this.injectGa4(this.gaMeasurementId);
    }
  }

  private loadSnapshot(utm: UtmAttribution): FunnelSnapshot {
    try {
      if (typeof localStorage !== 'undefined') {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as Partial<FunnelSnapshot>;
          return {
            utm: parsed.utm ?? utm,
            counts: { ...emptyCounts(), ...(parsed.counts ?? {}) },
            ratings: {
              addictive: parsed.ratings?.addictive ?? 0,
              nice: parsed.ratings?.nice ?? 0,
              'needs-work': parsed.ratings?.['needs-work'] ?? 0,
            },
            bestNightCoins: typeof parsed.bestNightCoins === 'number' ? parsed.bestNightCoins : 0,
            maxDayReached: typeof parsed.maxDayReached === 'number' ? parsed.maxDayReached : 1,
          };
        }
      }
    } catch {
      // Ignore unavailable/corrupted storage
    }
    return {
      utm,
      counts: emptyCounts(),
      ratings: { addictive: 0, nice: 0, 'needs-work': 0 },
      bestNightCoins: 0,
      maxDayReached: 1,
    };
  }

  private saveSnapshot(): void {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(this.snapshot));
      }
    } catch {
      // Ignore storage quota errors
    }
  }

  private isPortalSandbox(): boolean {
    const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env;
    const mode = (env?.VITE_PORTAL_MODE ?? '').trim().toLowerCase();
    return mode === 'crazygames' || mode === 'poki';
  }

  private injectGa4(measurementId: string): void {
    if (this.isPortalSandbox()) return;
    if (!/^G-[A-Z0-9]+$/i.test(measurementId)) return;
    if (document.querySelector(`script[data-ga-id="${measurementId}"]`)) return;
    const s = document.createElement('script');
    s.async = true;
    s.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(measurementId)}`;
    s.dataset.gaId = measurementId;
    document.head.appendChild(s);

    const w = window as unknown as { dataLayer?: unknown[]; gtag?: (...args: unknown[]) => void };
    w.dataLayer = w.dataLayer ?? [];
    w.gtag = function gtag(...args: unknown[]) {
      w.dataLayer?.push(args);
    };
    w.gtag('js', new Date());
    w.gtag('config', measurementId, { anonymize_ip: true });
  }

  public track(
    event: FunnelEventName,
    params: Record<string, string | number | boolean> = {},
  ): void {
    this.snapshot = {
      ...this.snapshot,
      counts: {
        ...this.snapshot.counts,
        [event]: (this.snapshot.counts[event] ?? 0) + 1,
      },
      bestNightCoins:
        event === 'shift_completed' && typeof params.coins === 'number'
          ? Math.max(this.snapshot.bestNightCoins, params.coins)
          : this.snapshot.bestNightCoins,
      maxDayReached:
        typeof params.day === 'number'
          ? Math.max(this.snapshot.maxDayReached, params.day)
          : this.snapshot.maxDayReached,
    };
    this.saveSnapshot();

    if (typeof window !== 'undefined') {
      const w = window as unknown as { gtag?: (...args: unknown[]) => void };
      if (typeof w.gtag === 'function') {
        w.gtag('event', event, {
          utm_source: this.snapshot.utm.source,
          utm_campaign: this.snapshot.utm.campaign,
          ...params,
        });
      }
      const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env;
      const endpoint = this.isPortalSandbox()
        ? ''
        : env?.VITE_TELEMETRY_ENDPOINT?.trim() ||
          (window.location.hostname === '127.0.0.1' || window.location.hostname === 'localhost'
            ? 'http://127.0.0.1:4173/api/telemetry/ingest'
            : '');
      if (endpoint && typeof fetch === 'function') {
        void fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          keepalive: true,
          body: JSON.stringify({
            gameId: 'night-market-chef',
            event,
            sessionId: this.snapshot.utm.campaign || 'nmc-session',
            utmSource: this.snapshot.utm.source,
            day: typeof params.day === 'number' ? params.day : undefined,
            coins: typeof params.coins === 'number' ? params.coins : undefined,
            rating:
              params.rating === 'addictive' || params.rating === 'nice' || params.rating === 'needs-work'
                ? params.rating
                : undefined,
          }),
        }).catch(() => undefined);
      }
    }
  }

  public recordFeedback(rating: FeedbackRating, day: number, coins: number): void {
    this.snapshot = {
      ...this.snapshot,
      ratings: {
        ...this.snapshot.ratings,
        [rating]: (this.snapshot.ratings[rating] ?? 0) + 1,
      },
    };
    this.track('feedback_rated', { rating, day, coins });
  }

  public getSnapshot(): FunnelSnapshot {
    return this.snapshot;
  }
}

export function buildFeedbackWhatsAppUrl(
  rating: FeedbackRating,
  day: number,
  coins: number,
  locale: 'he' | 'en',
): string {
  const label =
    locale === 'he'
      ? rating === 'addictive'
        ? '😍 ממכר!'
        : rating === 'nice'
          ? '🙂 נחמד'
          : '🤔 חסר משהו'
      : rating === 'addictive'
        ? '😍 Addictive!'
        : rating === 'nice'
          ? '🙂 Fun'
          : '🤔 Needs work';
  const msg =
    locale === 'he'
      ? `🏮 פידבק על Night Market Chef: ${label} (לילה #${day}, $${coins}). הערה שלי: `
      : `🏮 Night Market Chef feedback: ${label} (Night #${day}, $${coins}). My note: `;
  return `https://wa.me/?text=${encodeURIComponent(msg)}`;
}

export function buildFeedbackGitHubIssueUrl(
  rating: FeedbackRating,
  day: number,
  coins: number,
  utmSource: string,
): string {
  const title = `[Playtest] ${rating} — Night #${day} ($${coins})`;
  const body = [
    `### Playtest Pulse`,
    `- **Rating:** ${rating}`,
    `- **Night Reached:** ${day}`,
    `- **Night Earnings:** $${coins}`,
    `- **Source (UTM):** ${utmSource}`,
    ``,
    `### What did you love or what felt missing?`,
    `(Write 1-2 lines here!)`,
  ].join('\n');
  return `https://github.com/Lancelotech/night-market-chef/issues/new?labels=playtest-feedback&title=${encodeURIComponent(title)}&body=${encodeURIComponent(body)}`;
}
