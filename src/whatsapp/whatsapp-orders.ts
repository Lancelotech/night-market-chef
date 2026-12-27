import type { DishId, Locale, NightSummary, RivalBenchmark } from '../game/types.js';

export interface ParsedWhatsAppUrlContext {
  readonly seed: string | null;
  readonly rival: RivalBenchmark | null;
  readonly incomingVipOrder: {
    readonly friendName: string;
    readonly items: DishId[];
  } | null;
}

export interface WhatsAppAlertPreferences {
  optedIn: boolean;
  sentTodayCount: number;
  lastSentUtcDate: string;
}

export const MAX_PROACTIVE_WA_ALERTS_PER_DAY = 3;

export function createDefaultAlertPrefs(todayUtc: string): WhatsAppAlertPreferences {
  return {
    optedIn: false,
    sentTodayCount: 0,
    lastSentUtcDate: todayUtc,
  };
}

export function canSendRareVipAlert(prefs: WhatsAppAlertPreferences, todayUtc: string): boolean {
  if (!prefs.optedIn) return false;
  if (prefs.lastSentUtcDate !== todayUtc) return true;
  return prefs.sentTodayCount < MAX_PROACTIVE_WA_ALERTS_PER_DAY;
}

export function recordRareVipAlertSent(prefs: WhatsAppAlertPreferences, todayUtc: string): boolean {
  if (!canSendRareVipAlert(prefs, todayUtc)) return false;
  if (prefs.lastSentUtcDate !== todayUtc) {
    prefs.lastSentUtcDate = todayUtc;
    prefs.sentTodayCount = 1;
  } else {
    prefs.sentTodayCount += 1;
  }
  return true;
}

export type WhatsAppIncomingAction =
  | { readonly type: 'vip-order'; readonly friendName: string; readonly items: DishId[]; readonly rawText: string }
  | { readonly type: 'opt-in' }
  | { readonly type: 'opt-out' }
  | { readonly type: 'unknown'; readonly reply: string };

const DISH_KEYWORDS: Array<{ dish: DishId; patterns: RegExp[] }> = [
  { dish: 'spicy-ramen', patterns: [/חריף/i, /spicy/i, /מיסו/i, /miso/i] },
  { dish: 'shoyu-ramen', patterns: [/שויו/i, /ראמן/i, /ramen/i, /shoyu/i] },
  { dish: 'gyoza', patterns: [/גיוזה/i, /דאמפלינג/i, /gyoza/i, /dumpling/i] },
  { dish: 'yakitori', patterns: [/שיפוד/i, /יקיטורי/i, /yakitori/i, /skewer/i, /גריל/i] },
  { dish: 'matcha', patterns: [/מאצ.?ה/i, /בובה/i, /תה/i, /matcha/i, /boba/i, /tea/i] },
  { dish: 'takoyaki', patterns: [/טאקויאקי/i, /טקויאקי/i, /takoyaki/i] },
  { dish: 'mochi', patterns: [/מוצ.?י/i, /קינוח/i, /mochi/i, /dessert/i] },
];

export function parseWhatsAppIncomingText(text: string, locale: Locale): WhatsAppIncomingAction {
  const cleaned = text.trim();
  if (!cleaned) {
    return {
      type: 'unknown',
      reply: locale === 'he' ? 'כתוב הזמנה כמו: הזמנה מדנה: ראמן שויו + גיוזה' : 'Try: Order from Maya: shoyu ramen + gyoza',
    };
  }

  if (/^(הפעל התראות|אשר התראות|enable alerts|opt.?in)$/i.test(cleaned)) {
    return { type: 'opt-in' };
  }
  if (/^(הסר|בטל התראות|stop|unsubscribe|opt.?out)$/i.test(cleaned)) {
    return { type: 'opt-out' };
  }

  // Extract friend name from "הזמנה מ<name>:" or "Order from <name>:"
  let friendName = locale === 'he' ? 'חבר מוואטסאפ' : 'WhatsApp Friend';
  const heNameMatch = cleaned.match(/הזמנה\s+מ([^\s:.,!?]{2,18})/);
  const enNameMatch = cleaned.match(/order\s+from\s+([A-Za-z0-9_-]{2,18})/i);
  if (heNameMatch?.[1]) {
    friendName = heNameMatch[1];
  } else if (enNameMatch?.[1]) {
    friendName = enNameMatch[1];
  }

  // Extract dishes (check spicy before generic shoyu ramen)
  const items: DishId[] = [];
  const hasSpicy = DISH_KEYWORDS[0]!.patterns.some((re) => re.test(cleaned));
  if (hasSpicy) items.push('spicy-ramen');

  for (const entry of DISH_KEYWORDS.slice(1)) {
    if (entry.dish === 'shoyu-ramen' && hasSpicy && !/שויו|shoyu/i.test(cleaned)) {
      continue;
    }
    if (entry.patterns.some((re) => re.test(cleaned))) {
      items.push(entry.dish);
    }
  }

  if (items.length === 0) {
    return {
      type: 'unknown',
      reply:
        locale === 'he'
          ? 'לא זיהיתי מנה — נסה: "הזמנה מדנה: ראמן שויו + גיוזה" או "שיפודים + מאצ׳ה"'
          : 'No dish recognized — try "Order from Maya: shoyu ramen + gyoza"',
    };
  }

  return {
    type: 'vip-order',
    friendName,
    items: items.slice(0, 2),
    rawText: cleaned,
  };
}

export function parseUrlContext(search: string): ParsedWhatsAppUrlContext {
  const params = new URLSearchParams(search);
  const seed = params.get('seed');
  const rivalName = params.get('rival');
  const rivalCoinsRaw = params.get('rivalCoins');
  const rivalStarsRaw = params.get('rivalStars');

  let rival: RivalBenchmark | null = null;
  if (rivalName && rivalCoinsRaw && Number.isFinite(Number(rivalCoinsRaw))) {
    rival = {
      name: rivalName.slice(0, 24),
      coins: Math.max(0, Math.round(Number(rivalCoinsRaw))),
      stars: Math.min(5, Math.max(1, Math.round(Number(rivalStarsRaw ?? 3)))),
    };
  }

  const vipFriend = params.get('vipName');
  const vipDishesRaw = params.get('vipDishes');
  let incomingVipOrder: ParsedWhatsAppUrlContext['incomingVipOrder'] = null;
  if (vipFriend && vipDishesRaw) {
    const allowed: DishId[] = ['shoyu-ramen', 'spicy-ramen', 'gyoza', 'yakitori', 'matcha', 'takoyaki', 'mochi'];
    const parsed = vipDishesRaw
      .split(',')
      .map((s) => s.trim() as DishId)
      .filter((d) => allowed.includes(d))
      .slice(0, 2);
    if (parsed.length > 0) {
      incomingVipOrder = {
        friendName: vipFriend.slice(0, 20),
        items: parsed,
      };
    }
  }

  return { seed, rival, incomingVipOrder };
}

export function buildNightShareCard(
  summary: NightSummary,
  playerName: string,
  baseUrl: string,
  locale: Locale,
): { text: string; waUrl: string; challengeUrl: string } {
  const cleanBase = baseUrl.replace(/\/+$/, '');
  const challengeUrl = `${cleanBase}/?seed=${encodeURIComponent(summary.seed)}&rival=${encodeURIComponent(playerName)}&rivalCoins=${summary.coinsEarned}&rivalStars=${summary.stars}`;
  const starsEmoji = '⭐'.repeat(summary.stars) + '☆'.repeat(5 - summary.stars);

  const text =
    locale === 'he'
      ? [
          `🏮 NIGHT MARKET CHEF · שוק הלילה (${summary.seed})`,
          `${starsEmoji} לילה #${summary.day}`,
          `🪙 הכנסות: $${summary.coinsEarned} (טיפים: $${summary.tipsEarned})`,
          `🍜 שירותים: ${summary.customersServed} | 🔥 קומבו שיא: ×${summary.maxCombo} | ✨ צליות מושלמות: ${summary.perfectGrills}`,
          `נראה אותך עוקף את המשמרת שלי 👇`,
          challengeUrl,
        ].join('\n')
      : [
          `🏮 NIGHT MARKET CHEF · Daily Shift (${summary.seed})`,
          `${starsEmoji} Night #${summary.day}`,
          `🪙 Earned: $${summary.coinsEarned} (Tips: $${summary.tipsEarned})`,
          `🍜 Served: ${summary.customersServed} | 🔥 Max Combo: ×${summary.maxCombo} | ✨ Perfect Grills: ${summary.perfectGrills}`,
          `Think you can beat my Night Market shift? 👇`,
          challengeUrl,
        ].join('\n');

  return {
    text,
    challengeUrl,
    waUrl: `https://wa.me/?text=${encodeURIComponent(text)}`,
  };
}

export function buildFriendVipOrderInviteUrl(
  chefName: string,
  baseUrl: string,
  locale: Locale,
): string {
  const cleanBase = baseUrl.replace(/\/+$/, '');
  const vipLink = `${cleanBase}/?vipName=${encodeURIComponent(chefName)}&vipDishes=shoyu-ramen,gyoza`;
  const msg =
    locale === 'he'
      ? `🏮 פתחתי דוכן ראמן ושיפודים ב-NIGHT MARKET CHEF! שלח לי הזמנה (ראמן / גיוזה / שיפודים / מאצ׳ה) ותיכנס לדוכן שלי כלקוח VIP 🍜🔥\n${vipLink}`
      : `🏮 I just opened my stall in NIGHT MARKET CHEF! Send me an order (ramen / gyoza / yakitori / matcha) and walk into my stall as a VIP guest 🍜🔥\n${vipLink}`;
  return `https://wa.me/?text=${encodeURIComponent(msg)}`;
}
