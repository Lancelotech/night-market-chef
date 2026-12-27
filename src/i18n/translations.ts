import type { CustomerArchetype, DishId, Locale, RamenTopping, UpgradeId } from '../game/types.js';

export interface TranslationPack {
  readonly dir: 'rtl' | 'ltr';
  readonly title: string;
  readonly subtitle: string;
  readonly startShift: string;
  readonly nextNight: string;
  readonly openShop: string;
  readonly dayLabel: string;
  readonly tipsLabel: string;
  readonly comboLabel: string;
  readonly perfectLabel: string;
  readonly burntLabel: string;
  readonly serveHint: string;
  readonly trashBtn: string;
  readonly bowlBtn: string;
  readonly shoyuBtn: string;
  readonly spicyBtn: string;
  readonly noodlesBtn: string;
  readonly plateRamenBtn: string;
  readonly grillTitle: string;
  readonly ramenTitle: string;
  readonly steamerTitle: string;
  readonly drinkTitle: string;
  readonly trayTitle: string;
  readonly whatsappBtn: string;
  readonly shareBtn: string;
  readonly shopTitle: string;
  readonly owned: string;
  readonly buy: string;
  readonly close: string;
  readonly summaryTitle: string;
  readonly dishes: Record<DishId, string>;
  readonly toppings: Record<RamenTopping, string>;
  readonly customers: Record<CustomerArchetype, { name: string; greeting: string; happy: string }>;
  readonly nightThemes: readonly string[];
  readonly upgrades: Record<UpgradeId, { name: string; desc: string }>;
  readonly whatsapp: {
    modalTitle: string;
    modalSubtitle: string;
    placeholder: string;
    sendBtn: string;
    optInLabel: string;
    optInActive: string;
    optInOff: string;
    inviteFriendOrderBtn: string;
    quickExamples: readonly string[];
  };
}

export const TRANSLATIONS: Record<Locale, TranslationPack> = {
  he: {
    dir: 'rtl',
    title: 'שף שוק הלילה',
    subtitle: 'צולים שיפודים, מרכיבים ראמן חם, ומארחים חברים מוואטסאפ מתחת לפנסים',
    startShift: '🏮 פתח את הדוכן!',
    nextNight: '🌙 ללילה הבא',
    openShop: '✨ שדרוגי דוכן',
    dayLabel: 'לילה',
    tipsLabel: 'טיפים',
    comboLabel: 'קומבו',
    perfectLabel: '✨ צלייה מושלמת!',
    burntLabel: '💨 נשרף!',
    serveHint: 'לחץ על לקוח כדי להגיש לו את המנה המסומנת',
    trashBtn: '🗑️ נקה',
    bowlBtn: '🥣 קערה',
    shoyuBtn: '1. 🍜 שויו',
    spicyBtn: '1. 🌶️ חריף',
    noodlesBtn: '🍜 אטריות',
    plateRamenBtn: '3. ✅ העבר למגש!',
    grillTitle: '🔥 גריל (הוצא בזהוב)',
    ramenTitle: '🍜 הכנת ראמן (1←בסיס 2←תוספת 3←למגש)',
    steamerTitle: '🥟 תוספות וקינוחים',
    drinkTitle: '🧋',
    trayTitle: '🍽️ מגש הגשה (לחץ על מנה ואז על לקוח — או ישר על לקוח)',
    whatsappBtn: '💬 הזמנות וואטסאפ',
    shareBtn: '📲 שתף לוואטסאפ',
    shopTitle: '🏮 חנות שדרוגי שוק הלילה',
    owned: '✓ מותקן',
    buy: 'קנה',
    close: 'סגור',
    summaryTitle: 'סיכום משמרת הלילה',
    dishes: {
      'shoyu-ramen': 'ראמן שויו',
      'spicy-ramen': 'ראמן חריף',
      gyoza: 'גיוזה מאודה',
      yakitori: 'שיפודי יקיטורי',
      matcha: 'מאצ׳ה בובה',
      takoyaki: 'טאקויאקי',
      mochi: 'מוצ׳י מתוק',
    },
    toppings: {
      egg: '🥚 ביצה',
      chashu: '🥩 צ׳אשו',
      scallions: '🌿 בצל ירוק',
    },
    customers: {
      fox: {
        name: 'קיקו השועל',
        greeting: 'איזה ריח מטורף בשוק הלילה...',
        happy: 'מושלם! חיממת לי את הלב 🧡',
      },
      grandma: {
        name: 'סבתא חנה',
        greeting: 'ערב טוב מתוק, מה חם הערב?',
        happy: 'טעים כמו בבית! קח טיפ יפה ✨',
      },
      cyclist: {
        name: 'עידו הרוכב',
        greeting: 'עצרתי מהרכיבה — רעב אש!',
        happy: 'בוסט אנרגיה מטורף! ⚡',
      },
      critic: {
        name: 'המבקר מוצ׳י (VIP)',
        greeting: 'באתי לדרג את הדוכן שלך הערב...',
        happy: 'חמישה כוכבים! יצירת מופת ⭐⭐⭐⭐⭐',
      },
      shiba: {
        name: 'הארו השיבה',
        greeting: 'וואו! איזה ריח של יקיטורי וטאקויאקי!',
        happy: 'הכי טעים בשוק! חוזר מחר 🐕✨',
      },
      owl: {
        name: 'פרופ׳ ינשוף',
        greeting: 'משמרת לילה דורשת ראמן חם ומאצ׳ה...',
        happy: 'איזון טעמים גאוני! 🦉🍵',
      },
    },
    nightThemes: [
      'פתיחה חגיגית',
      'ערב הפנסים',
      'חגיגת הטאקויאקי',
      'עומס חצות',
      'פסטיבל הדובדבן',
      'שוק הכוכבים',
      'ליל הדרקון',
      'תחרות השפים',
      'פסטיבל הזהב',
      'גמר שוק הלילה',
    ],
    upgrades: {
      'fast-grill': {
        name: 'גחלי בינצ׳וטן פרימיום',
        desc: 'השיפודים נצלים 30% מהר יותר וחלון הזהוב רחב יותר',
      },
      'steamer-bell': {
        name: 'סלסלת במבוק כפולה',
        desc: 'גיוזה ומאצ׳ה מוכנים 35% מהר יותר',
      },
      'lucky-cat': {
        name: 'חתול מזל מנקי-נקו',
        desc: '+30% טיפים מכל לקוח מרוצה בדוכן',
      },
      'golden-lanterns': {
        name: 'פנסי משי זוהרים',
        desc: 'הלקוחות רגועים יותר — +25% סבלנות בתור',
      },
      'spicy-broth': {
        name: 'מרק מיסו חריף סודי',
        desc: 'מוסיף ראמן חריף יוקרתי (+40% מחיר למנה)',
      },
    },
    whatsapp: {
      modalTitle: '💬 הזמנות חברים מוואטסאפ (VIP Live)',
      modalSubtitle: 'חברים שולחים הזמנה בוואטסאפ ונכנסים פיזית לדוכן שלך עם השם שלהם לטיפ ×2!',
      placeholder: 'לדוגמה: הזמנה מדנה: ראמן חריף + גיוזה + מאצ׳ה',
      sendBtn: 'שלח הזמנה לדוכן',
      optInLabel: 'התראות וואטסאפ כשמבקר VIP נדיר מגיע (עד 3 ביום)',
      optInActive: '🔔 התראות פעילות (Opt-In)',
      optInOff: '🔕 התראות כבויות',
      inviteFriendOrderBtn: '📲 שלח לחבר בוואטסאפ שיזמין ממך',
      quickExamples: [
        'הזמנה מדנה: ראמן שויו + גיוזה',
        'הזמנה מעומר: שיפודים + מאצ׳ה',
        'הזמנה מנועה: ראמן חריף + מאצ׳ה',
        'הפעל התראות',
      ],
    },
  },
  en: {
    dir: 'ltr',
    title: 'Night Market Chef',
    subtitle: 'Sizzle yakitori skewers, craft steaming ramen & serve WhatsApp VIP friends under the lanterns',
    startShift: '🏮 Open the Stall!',
    nextNight: '🌙 Next Night',
    openShop: '✨ Stall Upgrades',
    dayLabel: 'Night',
    tipsLabel: 'Tips',
    comboLabel: 'Combo',
    perfectLabel: '✨ Perfect Sizzle!',
    burntLabel: '💨 Burnt!',
    serveHint: 'Tap a customer to serve the highlighted dish',
    trashBtn: '🗑️ Clear',
    bowlBtn: '🥣 Bowl',
    shoyuBtn: '1. 🍜 Shoyu',
    spicyBtn: '1. 🌶️ Spicy',
    noodlesBtn: '🍜 Noodles',
    plateRamenBtn: '3. ✅ To Tray!',
    grillTitle: '🔥 Grill (Pull Golden)',
    ramenTitle: '🍜 Ramen (1:Base → 2:Top → 3:Tray)',
    steamerTitle: '🥟 Sides & Tea',
    drinkTitle: '🧋',
    trayTitle: '🍽️ Serving Tray (Tap customer to serve matching dish)',
    whatsappBtn: '💬 WhatsApp Orders',
    shareBtn: '📲 Share to WhatsApp',
    shopTitle: '🏮 Night Market Upgrade Shop',
    owned: '✓ Owned',
    buy: 'Buy',
    close: 'Close',
    summaryTitle: 'Night Shift Summary',
    dishes: {
      'shoyu-ramen': 'Shoyu Ramen',
      'spicy-ramen': 'Spicy Ramen',
      gyoza: 'Steamed Gyoza',
      yakitori: 'Yakitori Skewers',
      matcha: 'Matcha Boba',
      takoyaki: 'Takoyaki',
      mochi: 'Sweet Mochi',
    },
    toppings: {
      egg: '🥚 Egg',
      chashu: '🥩 Chashu',
      scallions: '🌿 Scallions',
    },
    customers: {
      fox: {
        name: 'Kiko the Fox',
        greeting: 'Smells heavenly down this lantern alley...',
        happy: 'Pure comfort in a bowl! 🧡',
      },
      grandma: {
        name: 'Grandma Hana',
        greeting: 'Good evening dear, what is sizzling?',
        happy: 'Tastes just like home! Here is a tip ✨',
      },
      cyclist: {
        name: 'Kai the Cyclist',
        greeting: 'Quick pit-stop — starving after that ride!',
        happy: 'Instant turbo fuel! ⚡',
      },
      critic: {
        name: 'Critic Mochi (VIP)',
        greeting: 'Let us inspect tonight’s culinary craft...',
        happy: 'Five stars! Magnificent work ⭐⭐⭐⭐⭐',
      },
      shiba: {
        name: 'Haru the Shiba',
        greeting: 'Whoa! That yakitori & takoyaki smells unreal!',
        happy: 'Best stall in town! See you tomorrow 🐕✨',
      },
      owl: {
        name: 'Prof. Hoot',
        greeting: 'Late-night study calls for ramen & matcha...',
        happy: 'Exquisite balance of flavors! 🦉🍵',
      },
    },
    nightThemes: [
      'Grand Opening',
      'Lantern Alley',
      'Takoyaki Fiesta',
      'Midnight Rush',
      'Sakura Festival',
      'Starlight Market',
      'Dragon Night',
      'Chef Showdown',
      'Golden Harvest',
      'Grand Finale',
    ],
    upgrades: {
      'fast-grill': {
        name: 'Binchotan Charcoal',
        desc: 'Skewers grill 30% faster with a wider golden window',
      },
      'steamer-bell': {
        name: 'Twin Bamboo Steamer',
        desc: 'Gyoza & Matcha prepare 35% faster',
      },
      'lucky-cat': {
        name: 'Maneki-Neko Lucky Cat',
        desc: '+30% extra tips from every delighted guest',
      },
      'golden-lanterns': {
        name: 'Silk Festival Lanterns',
        desc: 'Guests relax under warm lights — +25% patience',
      },
      'spicy-broth': {
        name: 'Secret Chili Miso Broth',
        desc: 'Unlocks premium Spicy Ramen (+40% dish payout)',
      },
    },
    whatsapp: {
      modalTitle: '💬 Live WhatsApp Friend Orders (VIP)',
      modalSubtitle: 'Friends text an order via WhatsApp and walk right up to your stall as ×2 Tip VIP guests!',
      placeholder: 'Example: Order from Maya: spicy ramen + gyoza + matcha',
      sendBtn: 'Send VIP Order to Stall',
      optInLabel: 'WhatsApp alerts when a rare VIP critic visits (max 3/day)',
      optInActive: '🔔 Alerts ON (Opt-In)',
      optInOff: '🔕 Alerts OFF',
      inviteFriendOrderBtn: '📲 Invite Friend on WhatsApp to Order',
      quickExamples: [
        'Order from Maya: shoyu ramen + gyoza',
        'Order from Alex: yakitori + matcha',
        'Order from Dan: spicy ramen + matcha',
        'enable alerts',
      ],
    },
  },
};
