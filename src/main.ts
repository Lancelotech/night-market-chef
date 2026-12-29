import {
  buildFeedbackGitHubIssueUrl,
  buildFeedbackWhatsAppUrl,
  type FeedbackRating,
  ViabilityFunnelTracker,
} from './analytics/funnel.js';
import { CozyAudioEngine } from './game/audio.js';
import {
  buyUpgrade,
  createInitialGameState,
  discardTrayItem,
  extractSavedProgress,
  getLiveStarProgress,
  getNightThemeName,
  hydrateSavedProgress,
  queueWhatsAppVipOrder,
  ramenClear,
  ramenPlateToTray,
  ramenStartBase,
  ramenToggleTopping,
  serveCustomer,
  startNightShift,
  stepGame,
  tapDrinkDispenser,
  tapGrillSlot,
  tapMochiPlatter,
  tapSteamerSlot,
  tapTakoyakiPan,
  todaySeedString,
  UPGRADE_CATALOG,
} from './game/engine.js';
import { clearSavedProgress, loadSavedProgress, saveProgress } from './game/storage.js';
import type { CustomerArchetype, DishId, FloatingFeedback, GameState, Locale, RamenTopping } from './game/types.js';
import { TRANSLATIONS } from './i18n/translations.js';
import {
  buildFriendVipOrderInviteUrl,
  buildNightShareCard,
  canSendRareVipAlert,
  createDefaultAlertPrefs,
  MAX_PROACTIVE_WA_ALERTS_PER_DAY,
  parseUrlContext,
  parseWhatsAppIncomingText,
  recordRareVipAlertSent,
} from './whatsapp/whatsapp-orders.js';

function assetUrl(relPath: string): string {
  return new URL(`./${relPath.replace(/^\/+/, '')}`, document.baseURI).href;
}

const DISH_SPRITES: Record<DishId, string> = {
  'shoyu-ramen': assetUrl('assets/dish-shoyu-ramen.png'),
  'spicy-ramen': assetUrl('assets/dish-spicy-ramen.png'),
  gyoza: assetUrl('assets/dish-gyoza.png'),
  yakitori: assetUrl('assets/dish-yakitori.png'),
  matcha: assetUrl('assets/dish-matcha.png'),
  takoyaki: assetUrl('assets/dish-takoyaki.png'),
  mochi: assetUrl('assets/dish-mochi.png'),
};

const CUSTOMER_SPRITES: Record<CustomerArchetype, string> = {
  fox: assetUrl('assets/customer-fox.png'),
  grandma: assetUrl('assets/customer-grandma.png'),
  cyclist: assetUrl('assets/customer-cyclist.png'),
  critic: assetUrl('assets/customer-critic.png'),
  shiba: assetUrl('assets/customer-shiba.png'),
  owl: assetUrl('assets/customer-owl.png'),
};

const TIP_JAR_SPRITE = assetUrl('assets/prop-tip-jar.png');
const LUCKY_CAT_SPRITE = assetUrl('assets/prop-lucky-cat.png');

// Inject subpath-safe background asset URLs into CSS custom properties
document.documentElement.style.setProperty('--bg-street', `url("${assetUrl('assets/bg-street.jpg')}")`);
document.documentElement.style.setProperty('--bg-counter', `url("${assetUrl('assets/bg-counter.jpg')}")`);

const TOPPING_ICONS: Record<RamenTopping, string> = {
  egg: '🥚',
  chashu: '🥩',
  scallions: '🌿',
};

const PORTAL_MODE = (
  (import.meta as unknown as { env?: Record<string, string | undefined> }).env?.VITE_PORTAL_MODE ?? ''
)
  .trim()
  .toLowerCase();
const IS_PORTAL_BUILD = PORTAL_MODE === 'crazygames' || PORTAL_MODE === 'poki';

let locale: Locale = IS_PORTAL_BUILD
  ? 'en'
  : typeof navigator !== 'undefined' && /^he\b/i.test(navigator.language ?? '')
    ? 'he'
    : 'en';
const audio = new CozyAudioEngine();
const funnel = new ViabilityFunnelTracker(
  window.location.search,
  IS_PORTAL_BUILD
    ? ''
    : ((import.meta as unknown as { env?: Record<string, string | undefined> }).env?.VITE_GA4_MEASUREMENT_ID ?? ''),
);
funnel.track('page_view');
let lastFeedbackGiven: FeedbackRating | null = null;

function publicAppBaseUrl(): string {
  return `${window.location.origin}${window.location.pathname}`.replace(/\/index\.html$/, '');
}

const urlCtx = parseUrlContext(window.location.search);
const initialSeed = urlCtx.seed ?? todaySeedString();
const state: GameState = createInitialGameState(initialSeed, urlCtx.rival);
hydrateSavedProgress(state, loadSavedProgress(), todaySeedString());
if (urlCtx.incomingVipOrder) {
  queueWhatsAppVipOrder(state, urlCtx.incomingVipOrder.friendName, urlCtx.incomingVipOrder.items);
}

function persistState(): void {
  saveProgress(extractSavedProgress(state, todaySeedString()));
}

let lastAnnouncedStars = 1;

const alertPrefs = createDefaultAlertPrefs(todaySeedString());
const floatingFeedbacks: FloatingFeedback[] = [];
let showShopModal = false;
let showWhatsAppModal = false;
let jarJiggleTimer = 0;

interface ChatMessage {
  sender: 'user' | 'bot';
  text: string;
}

const waMessages: ChatMessage[] = [
  {
    sender: 'bot',
    text: '🏮 שלום שף! שלח כאן הזמנת חבר מוואטסאפ (למשל "הזמנה מדנה: ראמן שויו + גיוזה") ודנה תיכנס מיד לדוכן שלך כלקוחת VIP לטיפ ×2!',
  },
];

function pushFloat(text: string, color: string, xPct: number, yPct: number): void {
  floatingFeedbacks.push({
    id: `flt-${Date.now()}-${Math.random()}`,
    text,
    color,
    xPct,
    yPct,
    createdAt: performance.now(),
  });
}

function formatClock(sec: number): string {
  const s = Math.ceil(sec);
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

function canCustomerBeServedNow(slotIndex: number): boolean {
  const c = state.customers[slotIndex];
  if (!c || c.mood === 'delighted' || c.mood === 'leaving' || state.tray.length === 0) return false;
  return state.tray.some((t) =>
    c.items.some((o) => {
      if (o.served || o.dish !== t.dish) return false;
      if (o.requiredToppings && o.requiredToppings.length > 0) {
        const have = t.toppings ?? [];
        return o.requiredToppings.every((r) => have.includes(r));
      }
      return true;
    }),
  );
}

function escapeHtml(raw: string): string {
  return raw
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function render(): void {
  const root = document.getElementById('app');
  if (!root) return;
  const t = TRANSLATIONS[locale];
  document.documentElement.lang = locale;
  document.documentElement.dir = t.dir;

  const urgentTimer = state.phase === 'playing' && state.timeRemainingSec <= 15;
  const comboHot = state.combo >= 2;

  // Customers HTML
  const customersHtml = state.customers
    .map((c, idx) => {
      if (!c) {
        return `<div class="customer-slot empty" data-slot="${idx}"></div>`;
      }
      const canServe = canCustomerBeServedNow(idx);
      const patiencePct = Math.round(c.patience * 100);
      const patienceColor = c.patience > 0.55 ? '#10b981' : c.patience > 0.28 ? '#f59e0b' : '#ef4444';
      const vipBanner = c.isVip
        ? `<div class="vip-ribbon">${c.vipSource === 'whatsapp-friend' ? '💬 VIP מוואטסאפ ×2' : '⭐ מבקר יומי ×2'}</div>`
        : '';

      const itemsHtml = c.items
        .map((item) => {
          const tops = (item.requiredToppings ?? []).map((tp) => `<span>${TOPPING_ICONS[tp]}</span>`).join('');
          return `
            <div class="order-dish-chip ${item.served ? 'served' : ''}">
              ${item.served ? '<span class="served-check">✓</span>' : ''}
              <img src="${DISH_SPRITES[item.dish]}" alt="${escapeHtml(t.dishes[item.dish])}" />
              <span class="order-dish-name">${escapeHtml(t.dishes[item.dish])}</span>
              ${tops ? `<div class="order-toppings">${tops}</div>` : ''}
            </div>
          `;
        })
        .join('');

      const speechHtml =
        c.speechTimer > 0 && c.speechLine
          ? `<div class="customer-speech">${escapeHtml(c.speechLine)}</div>`
          : '';

      return `
        <div class="customer-slot ${canServe ? 'can-serve' : ''} ${c.isVip ? 'vip' : ''} ${c.mood}" data-serve-slot="${idx}">
          ${speechHtml}
          <div class="order-bubble">
            ${vipBanner}
            <div class="order-items-row">${itemsHtml}</div>
            <div class="patience-track">
              <div class="patience-fill" data-patience-slot="${idx}" style="width:${patiencePct}%;background:${patienceColor};"></div>
            </div>
          </div>
          <div class="customer-sprite-wrap" style="opacity:${c.mood === 'leaving' ? 0.45 : 1};">
            <img class="customer-sprite" src="${CUSTOMER_SPRITES[c.archetype]}" alt="${escapeHtml(c.name)}" />
            <span class="customer-name-tag">${escapeHtml(c.name)}</span>
          </div>
        </div>
      `;
    })
    .join('');

  // Serving Tray HTML
  const trayHtml =
    state.tray.length === 0
      ? `<span style="color:#fde68a;font-size:12px;opacity:0.85;">${escapeHtml(t.serveHint)}</span>`
      : state.tray
          .map((item) => {
            const tops = (item.toppings ?? []).map((tp) => TOPPING_ICONS[tp]).join('');
            return `
              <div class="tray-item ${state.selectedTrayId === item.id ? 'selected' : ''}" data-select-tray="${item.id}">
                <img src="${DISH_SPRITES[item.dish]}" alt="${escapeHtml(t.dishes[item.dish])}" />
                <div class="tray-item-info">
                  <span>${escapeHtml(t.dishes[item.dish])} ${item.perfectBonus ? '✨' : ''}</span>
                  ${tops ? `<span style="font-size:11px;">${tops}</span>` : ''}
                </div>
                <button class="tray-discard" data-discard-tray="${item.id}" title="Discard">×</button>
              </div>
            `;
          })
          .join('');

  // Grill Slots HTML
  const grillHtml = state.grill
    .map((g) => {
      const pct = Math.min(100, Math.round(g.progress * 100));
      const barCol = g.stage === 'perfect' ? '#fde047' : g.stage === 'burnt' ? '#78716c' : '#fb923c';
      const label =
        g.stage === 'empty'
          ? locale === 'he'
            ? '+ שים שיפוד'
            : '+ Grill'
          : g.stage === 'perfect'
            ? locale === 'he'
              ? '✨ זהוב! הוצא!'
              : '✨ Pull!'
            : g.stage === 'burnt'
              ? locale === 'he'
                ? '💨 נשרף (זרוק)'
                : '💨 Toss'
              : locale === 'he'
                ? '🔥 צולה...'
                : '🔥 Sizzling';
      const sparksHtml =
        g.stage === 'raw' || g.stage === 'perfect'
          ? '<div class="grill-sparks"><span></span><span></span><span></span></div>'
          : '';
      return `
        <button class="grill-slot ${g.stage}" data-grill="${g.index}">
          ${sparksHtml}
          ${g.stage === 'empty' ? '<span style="font-size:24px;">🍢</span>' : `<img src="${DISH_SPRITES.yakitori}" alt="Yakitori" />`}
          <span>${label}</span>
          ${g.stage !== 'empty' ? `<div class="mini-bar"><div class="mini-bar-fill" data-grill-bar="${g.index}" style="width:${pct}%;background:${barCol};"></div></div>` : ''}
        </button>
      `;
    })
    .join('');

  // Ramen Preview HTML
  const ramenImg = state.ramen.broth === 'spicy' ? DISH_SPRITES['spicy-ramen'] : DISH_SPRITES['shoyu-ramen'];
  const ramenReady = state.ramen.hasBowl && state.ramen.broth !== null && state.ramen.hasNoodles;
  const ramenToppingsIcons = state.ramen.toppings.map((tp) => TOPPING_ICONS[tp]).join(' ');

  // Steamer + Takoyaki + Matcha + Sweet Mochi (2x2 cozy grid)
  const gyozaSlot = state.steamer[0]!;
  const gyozaPct = Math.round(gyozaSlot.progress * 100);
  const gyozaLabel =
    gyozaSlot.state === 'empty'
      ? locale === 'he'
        ? '🥟 גיוזה'
        : '🥟 Gyoza'
      : gyozaSlot.state === 'ready'
        ? locale === 'he'
          ? '✨ גיוזה מוכן!'
          : '✨ Ready!'
        : `${gyozaPct}%`;

  const takoPct = Math.round(state.takoyaki.progress * 100);
  const takoLabel =
    state.takoyaki.state === 'empty'
      ? locale === 'he'
        ? '🐙 טאקויאקי'
        : '🐙 Takoyaki'
      : state.takoyaki.state === 'ready'
        ? locale === 'he'
          ? '✨ מוכן!'
          : '✨ Ready!'
        : `${takoPct}%`;

  const sidesHtml = `
    <button class="side-slot ${gyozaSlot.state}" data-steamer="0">
      ${gyozaSlot.state !== 'empty' ? '<div class="steam-wisps"><span></span><span></span><span></span></div>' : ''}
      <img src="${DISH_SPRITES.gyoza}" alt="Gyoza" style="opacity:${gyozaSlot.state === 'empty' ? 0.65 : 1};" />
      <span data-steamer-label="0">${gyozaLabel}</span>
      ${gyozaSlot.state === 'cooking' ? `<div class="mini-bar"><div class="mini-bar-fill" data-steamer-bar="0" style="width:${gyozaPct}%;background:#10b981;"></div></div>` : ''}
    </button>
    <button class="side-slot ${state.takoyaki.state}" data-takoyaki="1">
      ${state.takoyaki.state !== 'empty' ? '<div class="steam-wisps"><span></span><span></span><span></span></div>' : ''}
      <img src="${DISH_SPRITES.takoyaki}" alt="Takoyaki" style="opacity:${state.takoyaki.state === 'empty' ? 0.65 : 1};" />
      <span data-takoyaki-label="1">${takoLabel}</span>
      ${state.takoyaki.state === 'cooking' ? `<div class="mini-bar"><div class="mini-bar-fill" data-takoyaki-bar="1" style="width:${takoPct}%;background:#f59e0b;"></div></div>` : ''}
    </button>
    <button class="side-slot ${state.drink.state}" data-drink="1">
      <img src="${DISH_SPRITES.matcha}" alt="Matcha" style="opacity:${state.drink.state === 'empty' ? 0.65 : 1};" />
      <span data-drink-label="1">${
        state.drink.state === 'empty'
          ? locale === 'he'
            ? '🧋 מאצ׳ה'
            : '🧋 Matcha'
          : state.drink.state === 'ready'
            ? locale === 'he'
              ? '✨ מוכן!'
              : '✨ Ready!'
            : `${Math.round(state.drink.progress * 100)}%`
      }</span>
      ${state.drink.state === 'pouring' ? `<div class="mini-bar"><div class="mini-bar-fill" data-drink-bar="1" style="width:${Math.round(state.drink.progress * 100)}%;background:#22c55e;"></div></div>` : ''}
    </button>
    <button class="side-slot" data-mochi="1">
      <img src="${DISH_SPRITES.mochi}" alt="Mochi" />
      <span>${locale === 'he' ? '🍡 מוצ׳י (מיד)' : '🍡 Mochi'}</span>
    </button>
  `;

  // Floating feedback popups
  const now = performance.now();
  const floatsHtml = floatingFeedbacks
    .filter((f) => now - f.createdAt < 1050)
    .map(
      (f) =>
        `<div class="float-msg" style="left:${f.xPct}%;top:${f.yPct}%;color:${f.color};">${escapeHtml(f.text)}</div>`,
    )
    .join('');

  // Modal overlays
  let modalHtml = '';
  if (state.phase === 'title') {
    const rivalBox = state.rival
      ? `<div class="stat-box" style="background:#dcfce7;border-color:#16a34a;">
           <span>⚔️ ${locale === 'he' ? `אתגר מ-${escapeHtml(state.rival.name)}` : `Challenge from ${escapeHtml(state.rival.name)}`}</span>
           <strong>🪙 $${state.rival.coins} (${'⭐'.repeat(state.rival.stars)})</strong>
         </div>`
      : '';
    const themeName = getNightThemeName(state.day, locale);
    const returningBanner =
      state.day > 1 || state.coins > 0
        ? `<div class="stat-box" style="background:#fffbeb;border-color:#f59e0b;">
             <span>🔥 ${locale === 'he' ? `רצף ${state.streakDays} ימים · לילה #${state.day}: ${escapeHtml(themeName)}` : `${state.streakDays}-Day Streak · Night #${state.day}: ${escapeHtml(themeName)}`}</span>
             <strong>🪙 $${state.coins} · 🏆 $${state.bestNightCoins}</strong>
           </div>`
        : `<div class="stat-box" style="background:#fffbeb;border-color:#f59e0b;">
             <span>🏮 ${locale === 'he' ? `לילה #${state.day} — ${escapeHtml(themeName)}` : `Night #${state.day} — ${escapeHtml(themeName)}`}</span>
             <strong>${locale === 'he' ? '6 לקוחות · 7 מנות · 10 לילות' : '6 Guests · 7 Dishes · 10 Nights'}</strong>
           </div>`;
    const startLabel =
      state.day > 1
        ? locale === 'he'
          ? `🏮 המשך לילה #${state.day} (${themeName})`
          : `🏮 Continue Night #${state.day}`
        : t.startShift;
    modalHtml = `
      <div class="modal-backdrop">
        <div class="modal-card">
          <div class="hero-showcase">
            <img src="${CUSTOMER_SPRITES.shiba}" alt="Shiba" />
            <img src="${CUSTOMER_SPRITES.fox}" alt="Fox" />
            <img src="${CUSTOMER_SPRITES.owl}" alt="Owl" />
            <img src="${CUSTOMER_SPRITES.critic}" alt="Critic" />
          </div>
          <h1 class="modal-title">🏮 ${escapeHtml(t.title)}</h1>
          <p class="modal-sub">${escapeHtml(t.subtitle)}</p>
          ${rivalBox}
          ${returningBanner}
          <button class="cta-btn" data-action="start">${escapeHtml(startLabel)}</button>
          <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;">
            ${IS_PORTAL_BUILD ? '' : `<button class="hud-btn wa-btn" data-action="open-wa">${escapeHtml(t.whatsappBtn)}</button>`}
            <button class="hud-btn" data-action="toggle-lang">🌐 ${locale === 'he' ? 'English' : 'עברית'}</button>
            ${state.day > 1 || state.coins > 0 ? `<button class="hud-btn" data-action="reset-save">🔄 ${locale === 'he' ? 'איפוס' : 'Reset'}</button>` : ''}
          </div>
        </div>
      </div>
    `;
  } else if (state.phase === 'summary' && state.lastSummary) {
    const sum = state.lastSummary;
    const share = buildNightShareCard(sum, 'Chef', publicAppBaseUrl(), locale);
    const starsStr = '⭐'.repeat(sum.stars) + '☆'.repeat(5 - sum.stars);
    const rivalResult =
      sum.beatRival === true
        ? `<div class="stat-box" style="background:#dcfce7;border-color:#16a34a;"><strong>🏆 ${locale === 'he' ? 'עקפת את השיא של החבר!' : 'You beat your rival!'}</strong></div>`
        : sum.beatRival === false && state.rival
          ? `<div class="stat-box"><span>${locale === 'he' ? `היעד של ${escapeHtml(state.rival.name)}: $${state.rival.coins}` : `${escapeHtml(state.rival.name)}'s target: $${state.rival.coins}`}</span></div>`
          : '';
    const feedbackBlock = lastFeedbackGiven
      ? `<div class="feedback-pulse" style="background:#dcfce7;border-color:#16a34a;">
           <span style="font-size:13px;font-weight:800;color:#14532d;">${locale === 'he' ? '🙏 תודה על הפידבק!' : '🙏 Thanks for your rating!'}</span>
           ${
             IS_PORTAL_BUILD
               ? ''
               : `<div class="feedback-btns">
             <a class="hud-btn wa-btn" href="${buildFeedbackWhatsAppUrl(lastFeedbackGiven, sum.day, sum.coinsEarned, locale)}" target="_blank" rel="noopener noreferrer">💬 ${locale === 'he' ? 'הערה בוואטסאפ' : 'WhatsApp Note'}</a>
             <a class="hud-btn" href="${buildFeedbackGitHubIssueUrl(lastFeedbackGiven, sum.day, sum.coinsEarned, funnel.getSnapshot().utm.source)}" target="_blank" rel="noopener noreferrer">📝 ${locale === 'he' ? 'טופס פידבק מהיר' : 'Quick Feedback Form'}</a>
           </div>`
           }
         </div>`
      : `<div class="feedback-pulse">
           <span style="font-size:13px;font-weight:800;color:#713f12;">${locale === 'he' ? 'איך היה הסיבוב? דרג בשנייה אחת (עוזר לנו לבנות את הגרסה הבאה!):' : 'How was your shift? 1-tap feedback:'}</span>
           <div class="feedback-btns">
             <button class="hud-btn" data-feedback="addictive">😍 ${locale === 'he' ? 'ממכר!' : 'Addictive!'}</button>
             <button class="hud-btn" data-feedback="nice">🙂 ${locale === 'he' ? 'נחמד' : 'Fun'}</button>
             <button class="hud-btn" data-feedback="needs-work">🤔 ${locale === 'he' ? 'חסר משהו' : 'Needs work'}</button>
           </div>
         </div>`;
    modalHtml = `
      <div class="modal-backdrop">
        <div class="modal-card">
          <h2 class="modal-title">🌙 ${escapeHtml(t.summaryTitle)} #${sum.day}</h2>
          <div style="text-align:center;font-size:30px;letter-spacing:4px;">${starsStr}</div>
          ${rivalResult}
          <div class="stats-grid">
            <div class="stat-box"><span>🪙 ${locale === 'he' ? 'הכנסות הלילה' : 'Night Earnings'}</span><strong>$${sum.coinsEarned}</strong></div>
            <div class="stat-box"><span>✨ ${locale === 'he' ? 'טיפים בצנצנת' : 'Tips Jar'}</span><strong>$${sum.tipsEarned}</strong></div>
            <div class="stat-box"><span>🍜 ${locale === 'he' ? 'לקוחות מרוצים' : 'Guests Served'}</span><strong>${sum.customersServed}</strong></div>
            <div class="stat-box"><span>🔥 ${locale === 'he' ? 'קומבו שיא' : 'Max Combo'}</span><strong>×${sum.maxCombo}</strong></div>
          </div>
          ${feedbackBlock}
          ${IS_PORTAL_BUILD ? '' : `<a class="cta-btn whatsapp" data-action="share-wa" href="${share.waUrl}" target="_blank" rel="noopener noreferrer">${escapeHtml(t.shareBtn)}</a>`}
          <div style="display:flex;gap:8px;">
            <button class="cta-btn secondary" style="flex:1;" data-action="open-shop">${escapeHtml(t.openShop)} (🪙 $${state.coins})</button>
            <button class="cta-btn" style="flex:1;" data-action="next-night">${escapeHtml(t.nextNight)}</button>
          </div>
        </div>
      </div>
    `;
  } else if (showShopModal) {
    const upgradesHtml = UPGRADE_CATALOG.map((u) => {
      const owned = state.upgrades[u.id];
      const info = t.upgrades[u.id];
      const canBuy = !owned && state.coins >= u.cost;
      return `
        <div class="upgrade-row">
          <div>
            <div style="font-weight:900;font-size:14px;">${u.icon} ${escapeHtml(info.name)}</div>
            <div style="font-size:12px;color:#78350f;">${escapeHtml(info.desc)}</div>
          </div>
          <button class="hud-btn" data-buy-upgrade="${u.id}" ${owned || !canBuy ? 'disabled' : ''} style="opacity:${owned || !canBuy ? 0.6 : 1};">
            ${owned ? escapeHtml(t.owned) : `${escapeHtml(t.buy)} · $${u.cost}`}
          </button>
        </div>
      `;
    }).join('');
    modalHtml = `
      <div class="modal-backdrop" data-close-modal="1">
        <div class="modal-card">
          <h2 class="modal-title">${escapeHtml(t.shopTitle)}</h2>
          <p class="modal-sub">🪙 ${locale === 'he' ? 'יתרה בארנק:' : 'Wallet:'} <strong>$${state.coins}</strong></p>
          <div class="upgrade-list">${upgradesHtml}</div>
          <button class="cta-btn secondary" data-action="close-modals">${escapeHtml(t.close)}</button>
        </div>
      </div>
    `;
  } else if (showWhatsAppModal) {
    const inviteUrl = buildFriendVipOrderInviteUrl('Chef', publicAppBaseUrl(), locale);
    const msgsHtml = waMessages
      .map((m) => `<div class="wa-bubble ${m.sender}">${escapeHtml(m.text)}</div>`)
      .join('');
    const chipsHtml = t.whatsapp.quickExamples
      .map((ex) => `<button class="quick-chip" data-wa-example="${escapeHtml(ex)}">${escapeHtml(ex)}</button>`)
      .join('');
    modalHtml = `
      <div class="modal-backdrop" data-close-modal="1">
        <div class="modal-card">
          <h2 class="modal-title">${escapeHtml(t.whatsapp.modalTitle)}</h2>
          <p class="modal-sub">${escapeHtml(t.whatsapp.modalSubtitle)}</p>
          <div class="wa-chat-log">${msgsHtml}</div>
          <div class="quick-chips">${chipsHtml}</div>
          <form class="wa-input-row" id="waForm">
            <input id="waInput" type="text" placeholder="${escapeHtml(t.whatsapp.placeholder)}" autocomplete="off" />
            <button type="submit" class="hud-btn wa-btn">${escapeHtml(t.whatsapp.sendBtn)}</button>
          </form>
          <div class="upgrade-row" style="background:#f0fdf4;border-color:#22c55e;">
            <span style="font-size:12px;font-weight:700;">${escapeHtml(t.whatsapp.optInLabel)} (${alertPrefs.sentTodayCount}/${MAX_PROACTIVE_WA_ALERTS_PER_DAY})</span>
            <button class="hud-btn ${alertPrefs.optedIn ? 'wa-btn' : ''}" data-action="toggle-optin">
              ${alertPrefs.optedIn ? escapeHtml(t.whatsapp.optInActive) : escapeHtml(t.whatsapp.optInOff)}
            </button>
          </div>
          <a class="cta-btn whatsapp" href="${inviteUrl}" target="_blank" rel="noopener noreferrer">${escapeHtml(t.whatsapp.inviteFriendOrderBtn)}</a>
          <button class="cta-btn secondary" data-action="close-modals">${escapeHtml(t.close)}</button>
        </div>
      </div>
    `;
  }

  const starProg = getLiveStarProgress(state);
  const starText = starProg.nextTarget
    ? `⭐${starProg.stars} (${state.nightCoins}/${starProg.nextTarget})`
    : `⭐5 MAX!`;

  root.innerHTML = `
    <div class="top-hud">
      <div class="hud-group">
        <div class="hud-pill">🏮 ${escapeHtml(t.dayLabel)} ${state.day}</div>
        <div class="hud-pill ${urgentTimer ? 'timer-urgent' : ''}" id="clockPill">⏱ ${formatClock(state.timeRemainingSec)}</div>
        <div class="hud-pill">🪙 $${state.coins}</div>
        <div class="hud-pill star-pill" id="starPill" title="${escapeHtml(getNightThemeName(state.day, locale))}">
          <span id="starLabel">${starText}</span>
          <span class="star-track"><span class="star-fill" id="starFill" style="width:${starProg.pctToNext}%;"></span></span>
        </div>
        ${state.combo > 0 ? `<div class="hud-pill ${comboHot ? 'combo-hot' : ''}">🔥 ×${state.combo}</div>` : ''}
      </div>
      <div class="hud-group">
        ${
          IS_PORTAL_BUILD
            ? ''
            : `<button class="hud-btn wa-btn" data-action="open-wa" title="${escapeHtml(t.whatsappBtn)}">
          <span>💬</span><span class="hide-mobile">${escapeHtml(t.whatsappBtn.replace(/^💬\s*/, ''))}</span>
          ${state.vipQueue.length > 0 ? `<span class="vip-badge-count">${state.vipQueue.length}</span>` : ''}
        </button>`
        }
        <button class="hud-btn" data-action="open-shop" title="${escapeHtml(t.openShop)}"><span>✨</span><span class="hide-mobile">${locale === 'he' ? 'שדרוגים' : 'Shop'}</span></button>
        <button class="hud-btn" data-action="toggle-lang">🌐 <span class="hide-mobile">${locale === 'he' ? 'EN' : 'עב'}</span></button>
        <button class="hud-btn" data-action="toggle-music" title="Lo-Fi Music">${audio.musicMuted ? '🔇' : '🎵'}</button>
        <button class="hud-btn" data-action="toggle-mute" title="SFX">${audio.muted ? '🔕' : '🔊'}</button>
      </div>
    </div>

    <section class="street-scene">
      <div class="street-glow"></div>
      <div class="customers-row">${customersHtml}</div>
      ${
        state.upgrades['lucky-cat']
          ? `<div class="lucky-cat-widget"><img src="${LUCKY_CAT_SPRITE}" alt="Lucky Cat" /><span class="lucky-cat-tag">+30% טיפ</span></div>`
          : ''
      }
      <div class="tip-jar-widget ${jarJiggleTimer > 0 ? 'jiggle' : ''}">
        <img src="${TIP_JAR_SPRITE}" alt="Tip Jar" />
        <span class="tip-jar-label">+$${state.nightTips}</span>
      </div>
      <div class="floating-layer">${floatsHtml}</div>
    </section>

    <section class="counter-scene">
      <div class="tray-strip">
        <span class="tray-label">${escapeHtml(t.trayTitle)}</span>
        <div class="tray-slots">${trayHtml}</div>
      </div>

      <div class="stations-grid">
        <div class="station-card station-grill">
          <div class="station-header"><span>${escapeHtml(t.grillTitle)}</span></div>
          <div class="grill-bed">${grillHtml}</div>
        </div>

        <div class="station-card station-ramen">
          <div class="station-header">
            <span class="station-title-clip">${escapeHtml(t.ramenTitle)}</span>
            <button class="prep-btn clear-mini" data-ramen-clear="1">${escapeHtml(t.trashBtn)}</button>
          </div>
          <div class="ramen-workbench">
            <div class="ramen-preview" style="position:relative;">
              ${ramenReady ? '<div class="steam-wisps"><span></span><span></span><span></span></div>' : ''}
              ${
                state.ramen.hasBowl
                  ? `<img src="${ramenImg}" alt="Ramen" />
                     <span class="ramen-badge-line">${state.ramen.broth === 'spicy' ? '🌶️' : '🍜'} ${ramenToppingsIcons || (locale === 'he' ? 'בלי תוספת' : 'Plain')}</span>`
                  : `<span style="font-size:22px;opacity:0.55;">🥣</span><span class="ramen-badge-line">${locale === 'he' ? 'בחר שלב 1' : 'Tap Step 1'}</span>`
              }
            </div>
            <div class="ramen-steps">
              <div class="step-row step-row-2">
                <button class="prep-btn ${!ramenReady ? 'step-hint' : ''} ${state.ramen.broth === 'shoyu' ? 'active' : ''}" data-ramen-base="shoyu">${escapeHtml(t.shoyuBtn)}</button>
                <button class="prep-btn ${state.ramen.broth === 'spicy' ? 'active' : ''}" data-ramen-base="spicy" ${state.upgrades['spicy-broth'] ? '' : 'disabled'}>
                  ${escapeHtml(t.spicyBtn)} ${state.upgrades['spicy-broth'] ? '' : '🔒'}
                </button>
              </div>
              <div class="step-row step-row-3">
                <button class="prep-btn ${state.ramen.toppings.includes('egg') ? 'active' : ''}" data-ramen-top="egg" ${ramenReady ? '' : 'disabled'}>${state.ramen.toppings.includes('egg') ? '✓ ' : ''}${escapeHtml(t.toppings.egg)}</button>
                <button class="prep-btn ${state.ramen.toppings.includes('chashu') ? 'active' : ''}" data-ramen-top="chashu" ${ramenReady ? '' : 'disabled'}>${state.ramen.toppings.includes('chashu') ? '✓ ' : ''}${escapeHtml(t.toppings.chashu)}</button>
                <button class="prep-btn ${state.ramen.toppings.includes('scallions') ? 'active' : ''}" data-ramen-top="scallions" ${ramenReady ? '' : 'disabled'}>${state.ramen.toppings.includes('scallions') ? '✓ ' : ''}${escapeHtml(t.toppings.scallions)}</button>
              </div>
              <button class="prep-btn primary ${ramenReady ? 'ready-pulse' : ''}" data-ramen-plate="1" ${ramenReady ? '' : 'disabled'}>${escapeHtml(t.plateRamenBtn)}</button>
            </div>
          </div>
        </div>

        <div class="station-card station-sides">
          <div class="station-header"><span class="station-title-clip">${escapeHtml(t.steamerTitle)}</span></div>
          <div class="sides-grid">${sidesHtml}</div>
        </div>
      </div>
    </section>

    ${modalHtml}
  `;

  bindEvents(root);
}

function handleIncomingWhatsAppMessage(rawText: string): void {
  waMessages.push({ sender: 'user', text: rawText });
  const parsed = parseWhatsAppIncomingText(rawText, locale);
  if (parsed.type === 'opt-in') {
    alertPrefs.optedIn = true;
    const sent = canSendRareVipAlert(alertPrefs, todaySeedString())
      ? recordRareVipAlertSent(alertPrefs, todaySeedString())
      : false;
    waMessages.push({
      sender: 'bot',
      text:
        locale === 'he'
          ? `🔔 התראות הופעלו! (${alertPrefs.sentTodayCount}/${MAX_PROACTIVE_WA_ALERTS_PER_DAY} היום${sent ? ' — התראת אישור נרשמה' : ''}). שלח "הסר" בכל עת לביטול.`
          : `🔔 Opt-In alerts enabled (${alertPrefs.sentTodayCount}/${MAX_PROACTIVE_WA_ALERTS_PER_DAY} today). Reply "stop" anytime.`,
    });
  } else if (parsed.type === 'opt-out') {
    alertPrefs.optedIn = false;
    waMessages.push({
      sender: 'bot',
      text: locale === 'he' ? '🔕 הוסרת מהתראות וואטסאפ.' : '🔕 Unsubscribed from WhatsApp alerts.',
    });
  } else if (parsed.type === 'vip-order') {
    // Unlock spicy broth if a friend explicitly requests spicy ramen in simulator so it's always servable!
    if (parsed.items.includes('spicy-ramen') && !state.upgrades['spicy-broth']) {
      state.upgrades['spicy-broth'] = true;
    }
    queueWhatsAppVipOrder(state, parsed.friendName, parsed.items, parsed.rawText);
    funnel.track('vip_whatsapp_order', { itemsCount: parsed.items.length });
    const dishList = parsed.items.map((d) => TRANSLATIONS[locale].dishes[d]).join(' + ');
    waMessages.push({
      sender: 'bot',
      text:
        locale === 'he'
          ? `✨ ${parsed.friendName} בדרך לדוכן שלך כלקוח VIP (×2 רווח)! הזמנה: ${dishList}`
          : `✨ ${parsed.friendName} is walking up to your stall as a ×2 VIP guest! Order: ${dishList}`,
    });
    audio.playBell();
  } else {
    waMessages.push({ sender: 'bot', text: parsed.reply });
  }
  render();
}

function bindEvents(root: HTMLElement): void {
  root.querySelector('[data-action="start"]')?.addEventListener('click', () => {
    audio.startMusic();
    audio.playBell();
    lastFeedbackGiven = null;
    lastAnnouncedStars = 1;
    startNightShift(state, locale);
    persistState();
    funnel.track('shift_started', { day: state.day, locale });
    render();
  });

  root.querySelector('[data-action="next-night"]')?.addEventListener('click', () => {
    state.day += 1;
    audio.startMusic();
    audio.playBell();
    lastFeedbackGiven = null;
    lastAnnouncedStars = 1;
    startNightShift(state, locale);
    persistState();
    funnel.track('shift_started', { day: state.day, locale });
    render();
  });

  root.querySelector('[data-action="reset-save"]')?.addEventListener('click', () => {
    clearSavedProgress();
    state.day = 1;
    state.coins = 0;
    state.bestNightCoins = 0;
    state.totalServed = 0;
    state.streakDays = 1;
    state.upgrades = {
      'fast-grill': false,
      'steamer-bell': false,
      'lucky-cat': false,
      'golden-lanterns': false,
      'spicy-broth': false,
    };
    render();
  });

  root.querySelector('[data-action="share-wa"]')?.addEventListener('click', () => {
    funnel.track('whatsapp_share_clicked', { day: state.day, coins: state.nightCoins });
  });

  root.querySelectorAll<HTMLElement>('[data-feedback]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const rating = btn.dataset.feedback as FeedbackRating;
      lastFeedbackGiven = rating;
      funnel.recordFeedback(rating, state.day, state.nightCoins);
      audio.playCoinServe(4);
      render();
    });
  });

  root.querySelectorAll('[data-action="open-shop"]').forEach((btn) =>
    btn.addEventListener('click', () => {
      showWhatsAppModal = false;
      showShopModal = true;
      render();
    }),
  );

  root.querySelectorAll('[data-action="open-wa"]').forEach((btn) =>
    btn.addEventListener('click', () => {
      showShopModal = false;
      showWhatsAppModal = true;
      render();
    }),
  );

  root.querySelectorAll('[data-action="close-modals"]').forEach((btn) =>
    btn.addEventListener('click', () => {
      showShopModal = false;
      showWhatsAppModal = false;
      render();
    }),
  );

  root.querySelector('[data-close-modal="1"]')?.addEventListener('click', (e) => {
    if (e.target === e.currentTarget) {
      showShopModal = false;
      showWhatsAppModal = false;
      render();
    }
  });

  root.querySelector('[data-action="toggle-lang"]')?.addEventListener('click', () => {
    locale = locale === 'he' ? 'en' : 'he';
    render();
  });

  root.querySelector('[data-action="toggle-mute"]')?.addEventListener('click', () => {
    audio.muted = !audio.muted;
    render();
  });

  root.querySelector('[data-action="toggle-music"]')?.addEventListener('click', () => {
    audio.toggleMusic();
    render();
  });

  root.querySelector('[data-action="toggle-optin"]')?.addEventListener('click', () => {
    alertPrefs.optedIn = !alertPrefs.optedIn;
    render();
  });

  // Grill slots
  root.querySelectorAll<HTMLElement>('[data-grill]').forEach((el) => {
    el.addEventListener('click', () => {
      const idx = Number(el.dataset.grill);
      const res = tapGrillSlot(state, idx);
      if (res === 'placed') audio.playSizzle();
      else if (res === 'plated-perfect') {
        audio.playBell();
        pushFloat(TRANSLATIONS[locale].perfectLabel, '#fde047', 24 + idx * 10, 74);
      } else if (res === 'trashed-burnt') {
        audio.playBurn();
      }
      render();
    });
  });

  // Steamer slots
  root.querySelectorAll<HTMLElement>('[data-steamer]').forEach((el) => {
    el.addEventListener('click', () => {
      const idx = Number(el.dataset.steamer);
      const res = tapSteamerSlot(state, idx);
      if (res === 'started') audio.playPop(460);
      else if (res === 'plated') audio.playBell();
      render();
    });
  });

  // Takoyaki pan
  root.querySelector('[data-takoyaki]')?.addEventListener('click', () => {
    const res = tapTakoyakiPan(state);
    if (res === 'started') audio.playSizzle();
    else if (res === 'plated') audio.playBell();
    render();
  });

  // Sweet Mochi instant platter
  root.querySelector('[data-mochi]')?.addEventListener('click', () => {
    if (tapMochiPlatter(state) === 'plated') {
      audio.playPop(760);
    }
    render();
  });

  // Matcha dispenser
  root.querySelector('[data-drink]')?.addEventListener('click', () => {
    const res = tapDrinkDispenser(state);
    if (res === 'started') audio.playPop(620);
    else if (res === 'plated') audio.playBell();
    render();
  });

  // Ramen assembly (1-tap base = bowl + broth + noodles, then optional toppings, then plate!)
  root.querySelectorAll<HTMLElement>('[data-ramen-base]').forEach((el) => {
    el.addEventListener('click', () => {
      const broth = el.dataset.ramenBase as 'shoyu' | 'spicy';
      if (ramenStartBase(state, broth)) audio.playPop(480);
      render();
    });
  });

  root.querySelectorAll<HTMLElement>('[data-ramen-top]').forEach((el) => {
    el.addEventListener('click', () => {
      const top = el.dataset.ramenTop as RamenTopping;
      if (ramenToggleTopping(state, top)) audio.playPop(680);
      render();
    });
  });

  root.querySelector('[data-ramen-clear]')?.addEventListener('click', () => {
    ramenClear(state);
    audio.playBurn();
    render();
  });

  root.querySelector('[data-ramen-plate]')?.addEventListener('click', () => {
    if (ramenPlateToTray(state) === 'plated') {
      audio.playBell();
    }
    render();
  });

function tryServeSlot(idx: number): void {
  const res = serveCustomer(state, idx, locale);
  if (res.served) {
    audio.playCoinServe(res.combo);
    funnel.track('dish_served', { day: state.day, combo: res.combo, vip: res.isVip });
    jarJiggleTimer = 0.45;
    const xPct = 20 + idx * 30;
    pushFloat(
      `+$${res.coinsAwarded} ${res.isVip ? '⭐VIP!' : ''}${res.combo >= 2 ? ` 🔥×${res.combo}` : ''}`,
      '#fde047',
      xPct,
      36,
    );
    const liveStars = getLiveStarProgress(state).stars;
    if (liveStars > lastAnnouncedStars) {
      lastAnnouncedStars = liveStars;
      audio.playBell();
      pushFloat(`${'⭐'.repeat(liveStars)}!`, '#fef08a', 50, 22);
    }
    render();
  }
}

  // Serving tray: 1-tap select + smooth Pointer Drag-and-Drop directly onto any customer!
  root.querySelectorAll<HTMLElement>('[data-select-tray]').forEach((el) => {
    el.addEventListener('pointerdown', (e) => {
      if ((e.target as HTMLElement).closest('[data-discard-tray]')) return;
      const trayId = el.dataset.selectTray ?? null;
      if (!trayId) return;
      const trayItem = state.tray.find((item) => item.id === trayId);
      if (!trayItem) return;

      state.selectedTrayId = trayId;
      const startX = e.clientX;
      const startY = e.clientY;
      let dragging = false;
      let ghost: HTMLDivElement | null = null;
      let hoveredSlot: HTMLElement | null = null;

      const clearHover = (): void => {
        if (hoveredSlot) {
          hoveredSlot.classList.remove('drop-hover');
          hoveredSlot = null;
        }
      };

      const onMove = (ev: PointerEvent): void => {
        const dx = ev.clientX - startX;
        const dy = ev.clientY - startY;
        if (!dragging && Math.hypot(dx, dy) > 10) {
          dragging = true;
          ghost = document.createElement('div');
          ghost.className = 'drag-ghost';
          ghost.innerHTML = `<img src="${DISH_SPRITES[trayItem.dish]}" alt="" />`;
          document.body.appendChild(ghost);
        }
        if (dragging && ghost) {
          ghost.style.left = `${ev.clientX}px`;
          ghost.style.top = `${ev.clientY}px`;
          clearHover();
          const under = document.elementFromPoint(ev.clientX, ev.clientY)?.closest<HTMLElement>('[data-serve-slot]') ?? null;
          if (under) {
            hoveredSlot = under;
            hoveredSlot.classList.add('drop-hover');
          }
        }
      };

      const onUp = (ev: PointerEvent): void => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('pointercancel', onUp);
        clearHover();
        if (ghost) {
          ghost.remove();
          ghost = null;
        }
        if (dragging) {
          const under = document.elementFromPoint(ev.clientX, ev.clientY)?.closest<HTMLElement>('[data-serve-slot]');
          if (under && under.dataset.serveSlot !== undefined) {
            tryServeSlot(Number(under.dataset.serveSlot));
            return;
          }
        } else {
          audio.playPop(600);
          render();
        }
      };

      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointercancel', onUp);
    });
  });

  root.querySelectorAll<HTMLElement>('[data-discard-tray]').forEach((el) => {
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      const id = el.dataset.discardTray;
      if (id) discardTrayItem(state, id);
      audio.playBurn();
      render();
    });
  });

  // Serve customers via 1-tap
  root.querySelectorAll<HTMLElement>('[data-serve-slot]').forEach((el) => {
    el.addEventListener('click', () => {
      tryServeSlot(Number(el.dataset.serveSlot));
    });
  });

  // Upgrade shop purchase
  root.querySelectorAll<HTMLElement>('[data-buy-upgrade]').forEach((el) => {
    el.addEventListener('click', () => {
      const id = el.dataset.buyUpgrade as keyof GameState['upgrades'];
      if (buyUpgrade(state, id)) {
        audio.playCoinServe(5);
        persistState();
        funnel.track('upgrade_bought', { upgrade: id, day: state.day });
        render();
      }
    });
  });

  // WhatsApp simulator form & quick chips
  root.querySelector('#waForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const input = root.querySelector<HTMLInputElement>('#waInput');
    if (input && input.value.trim()) {
      handleIncomingWhatsAppMessage(input.value.trim());
    }
  });

  root.querySelectorAll<HTMLElement>('[data-wa-example]').forEach((el) => {
    el.addEventListener('click', () => {
      const txt = el.dataset.waExample;
      if (txt) handleIncomingWhatsAppMessage(txt);
    });
  });
}

function updateLiveMeters(): void {
  const clockEl = document.getElementById('clockPill');
  if (clockEl) {
    clockEl.textContent = `⏱ ${formatClock(state.timeRemainingSec)}`;
    clockEl.classList.toggle('timer-urgent', state.timeRemainingSec <= 15);
  }

  for (let i = 0; i < state.customers.length; i++) {
    const c = state.customers[i];
    if (!c) continue;
    const fill = document.querySelector<HTMLElement>(`[data-patience-slot="${i}"]`);
    if (fill) {
      fill.style.width = `${Math.round(c.patience * 100)}%`;
      fill.style.background = c.patience > 0.55 ? '#10b981' : c.patience > 0.28 ? '#f59e0b' : '#ef4444';
    }
  }

  for (const g of state.grill) {
    if (g.stage === 'empty') continue;
    const bar = document.querySelector<HTMLElement>(`[data-grill-bar="${g.index}"]`);
    if (bar) {
      bar.style.width = `${Math.min(100, Math.round(g.progress * 100))}%`;
    }
  }

  for (const s of state.steamer) {
    if (s.state !== 'cooking') continue;
    const pct = Math.round(s.progress * 100);
    const bar = document.querySelector<HTMLElement>(`[data-steamer-bar="${s.index}"]`);
    const lbl = document.querySelector<HTMLElement>(`[data-steamer-label="${s.index}"]`);
    if (bar) bar.style.width = `${pct}%`;
    if (lbl) lbl.textContent = `${pct}%`;
  }

  if (state.takoyaki.state === 'cooking') {
    const pct = Math.round(state.takoyaki.progress * 100);
    const bar = document.querySelector<HTMLElement>('[data-takoyaki-bar="1"]');
    const lbl = document.querySelector<HTMLElement>('[data-takoyaki-label="1"]');
    if (bar) bar.style.width = `${pct}%`;
    if (lbl) lbl.textContent = `${pct}%`;
  }

  if (state.drink.state === 'pouring') {
    const pct = Math.round(state.drink.progress * 100);
    const bar = document.querySelector<HTMLElement>('[data-drink-bar="1"]');
    const lbl = document.querySelector<HTMLElement>('[data-drink-label="1"]');
    if (bar) bar.style.width = `${pct}%`;
    if (lbl) lbl.textContent = `${pct}%`;
  }
}

function getStructuralSignature(): string {
  const custSig = state.customers
    .map((c) =>
      c
        ? `${c.id}:${c.mood}:${c.speechTimer > 0 ? 'S' : '0'}:${c.items.map((o) => (o.served ? '1' : '0')).join('')}`
        : '-',
    )
    .join('|');
  const grillSig = state.grill.map((g) => g.stage).join(',');
  const steamSig = state.steamer.map((s) => s.state).join(',');
  return `${state.phase}|${custSig}|${grillSig}|${steamSig}|${state.takoyaki.state}|${state.drink.state}|${state.combo}|${state.vipQueue.length}`;
}

// Main game loop: 60fps in-place meter updates + full DOM render ONLY when structure changes
let lastFrameTime = performance.now();
let prevSig = '';

function tick(now: number): void {
  const dtSec = Math.min((now - lastFrameTime) / 1000, 0.1);
  lastFrameTime = now;

  if (jarJiggleTimer > 0) {
    jarJiggleTimer = Math.max(0, jarJiggleTimer - dtSec);
  }

  if (state.phase === 'playing' && !showShopModal && !showWhatsAppModal) {
    const ev = stepGame(state, dtSec, locale);
    if (ev.grillReady.length > 0 || ev.steamerReady.length > 0 || ev.takoyakiReady || ev.drinkReady) {
      audio.playBell();
    }
    if (ev.grillBurnt.length > 0) {
      audio.playBurn();
      pushFloat(TRANSLATIONS[locale].burntLabel, '#f87171', 28, 74);
    }
    if (ev.shiftEnded) {
      audio.playCoinServe(6);
      persistState();
      funnel.track('shift_completed', {
        day: state.day,
        coins: state.nightCoins,
        stars: state.lastSummary?.stars ?? 1,
      });
      prevSig = getStructuralSignature();
      render();
    } else {
      const sig = getStructuralSignature();
      if (sig !== prevSig) {
        prevSig = sig;
        render();
      } else {
        updateLiveMeters();
      }
    }
  }

  requestAnimationFrame(tick);
}

prevSig = getStructuralSignature();
render();
requestAnimationFrame(tick);
