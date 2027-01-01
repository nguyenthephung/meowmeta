import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const normalizeUrl = (value: string | undefined, fallback: string): string => {
  const trimmed = value?.trim();
  return trimmed && trimmed.length > 0 ? trimmed.replace(/\/+$/, '') : fallback;
};

const assetExists = (relativePublicPath: string): boolean =>
  existsSync(fileURLToPath(new URL(`../../public${relativePublicPath}`, import.meta.url)));

export const SITE_URLS = {
  site: normalizeUrl(import.meta.env.PUBLIC_SITE_URL, 'https://meowmeta.thephung.io.vn'),
  play: normalizeUrl(import.meta.env.PUBLIC_PLAY_URL, 'https://meowmeta-play.thephung.io.vn'),
  api: normalizeUrl(import.meta.env.PUBLIC_API_URL, 'https://meowmeta-api.thephung.io.vn'),
  grafana: normalizeUrl(
    import.meta.env.PUBLIC_GRAFANA_URL,
    'https://meowmeta-grafana.thephung.io.vn',
  ),
  releases: normalizeUrl(
    import.meta.env.PUBLIC_RELEASES_URL,
    'https://github.com/nguyenthephung/meowmeta/releases/latest',
  ),
  repo: normalizeUrl(
    import.meta.env.PUBLIC_REPO_URL,
    'https://github.com/nguyenthephung/meowmeta',
  ),
} as const;

export const SITE_META = {
  title: 'MeowMeta — Async PvP 2D Backpack Auto-Battler',
  description:
    'Xếp balo 7×9, xoay polyomino, kích sáng sao ★, tự khám phá 30 công thức và đấu Async PvP 100ms tick trên Pure Java 21 deterministic engine.',
} as const;

export const HERO_MEDIA = {
  webm: '/assets/demo-hero.webm',
  hasWebm: assetExists('/assets/demo-hero.webm'),
  mp4: '/assets/demo-hero.mp4',
  hasMp4: assetExists('/assets/demo-hero.mp4'),
  poster: assetExists('/assets/demo-preview.gif')
    ? '/assets/demo-preview.gif'
    : '/assets/arena-bg.png',
  ogImage: assetExists('/assets/demo-preview.gif')
    ? '/assets/demo-preview.gif'
    : '/assets/title-bg.png',
} as const;

export interface FloatingHeroSprite {
  readonly name: string;
  readonly src: string;
  readonly positionClass: string;
  readonly sizeClass: string;
  readonly depth: number;
  readonly rotation: number;
  readonly delay: string;
  readonly glow: string;
}

export const HERO_FLOATING_SPRITES: readonly FloatingHeroSprite[] = [
  {
    name: 'Pop Cat Flamethrower',
    src: '/assets/items/POP_CAT_FLAMETHROWER.png',
    positionClass: 'top-[15%] left-[4%] lg:left-[6%]',
    sizeClass: 'h-16 w-16 lg:h-24 lg:w-24',
    depth: 34,
    rotation: -12,
    delay: '0s',
    glow: 'rgba(247, 118, 34, 0.42)',
  },
  {
    name: 'Sacred Flame Sandal',
    src: '/assets/items/SACRED_FLAME_SANDAL.png',
    positionClass: 'top-[58%] left-[3%] lg:left-[7%]',
    sizeClass: 'h-16 w-16 lg:h-22 lg:w-22',
    depth: 24,
    rotation: 14,
    delay: '0.9s',
    glow: 'rgba(254, 174, 52, 0.36)',
  },
  {
    name: 'Godly Gaming Gear',
    src: '/assets/items/GODLY_GAMING_GEAR.png',
    positionClass: 'top-[16%] right-[4%] lg:right-[6%]',
    sizeClass: 'h-16 w-16 lg:h-24 lg:w-24',
    depth: 38,
    rotation: 10,
    delay: '0.5s',
    glow: 'rgba(44, 232, 245, 0.42)',
  },
  {
    name: 'Turbo Grab Jacket',
    src: '/assets/items/TURBO_GRAB_JACKET.png',
    positionClass: 'top-[62%] right-[3%] lg:right-[7%]',
    sizeClass: 'h-16 w-16 lg:h-24 lg:w-24',
    depth: 28,
    rotation: -9,
    delay: '1.3s',
    glow: 'rgba(99, 199, 77, 0.38)',
  },
  {
    name: 'Vampire El Gato',
    src: '/assets/items/VAMPIRE_EL_GATO.png',
    positionClass: 'bottom-[11%] left-[18%] hidden xl:block',
    sizeClass: 'h-18 w-18',
    depth: 18,
    rotation: -6,
    delay: '1.8s',
    glow: 'rgba(181, 80, 136, 0.42)',
  },
  {
    name: 'Piggy Bank',
    src: '/assets/items/PIGGY_BANK.png',
    positionClass: 'bottom-[12%] right-[18%] hidden xl:block',
    sizeClass: 'h-18 w-18',
    depth: 22,
    rotation: 8,
    delay: '0.3s',
    glow: 'rgba(254, 174, 52, 0.4)',
  },
];

export interface DiveBeat {
  readonly number: string;
  readonly badge: string;
  readonly title: string;
  readonly description: string;
  readonly highlights: readonly string[];
  readonly accent: string;
}

export const DIVE_BEATS: readonly DiveBeat[] = [
  {
    number: '01',
    badge: '7×9 POLYOMINO',
    title: 'Xếp Balo 7×9 & Xoay Polyomino 90°',
    description:
      'Mở rộng ô túi, kéo thả vũ khí lên lưới 7×9 và nhấn R xoay 4 hướng 90° để tận dụng từng ô trống.',
    highlights: ['63 ô lưới chuẩn xác', 'Xoay 4×90° giữ tâm'],
    accent: '#feae34',
  },
  {
    number: '02',
    badge: '★ STAR & 30 RECIPES',
    title: 'Bừng Sáng Sao ★ & 30 Công Thức Bí Ẩn',
    description:
      'Đặt vật phẩm đúng tọa độ sao ★ để cộng hưởng tốc đánh; ghép Pop Cat + Ớt Hiểm để rèn vũ khí bậc cao.',
    highlights: ['Preview sao ★ tức thì', '30 công thức liền kề'],
    accent: '#2ce8f5',
  },
  {
    number: '03',
    badge: '100MS TICK · ASYNC PVP',
    title: 'Bùng Nổ Giao Tranh 100ms Tick & Async PvP',
    description:
      'Mô phỏng tất định 100ms/tick với replay 1x–4x, đối đầu trực diện Ghost của người chơi cùng vòng đấu.',
    highlights: ['≤ 600 tick byte-identical', '72 Bot Ghost dự phòng'],
    accent: '#63c74d',
  },
];

export interface BackpackDivePiece {
  readonly id: string;
  readonly label: string;
  readonly src: string;
  readonly gridColumn: string;
  readonly gridRow: string;
  readonly fromX: number;
  readonly fromY: number;
  readonly fromRotate: number;
  readonly accent: string;
}

export const BACKPACK_DIVE_PIECES: readonly BackpackDivePiece[] = [
  {
    id: 'pop-cat',
    label: 'Pop Cat',
    src: '/assets/items/POP_CAT.png',
    gridColumn: '3 / span 1',
    gridRow: '2 / span 2',
    fromX: -140,
    fromY: -90,
    fromRotate: -24,
    accent: '#feae34',
  },
  {
    id: 'chili',
    label: 'Ớt Chỉ Thiên',
    src: '/assets/items/BIRD_EYE_CHILI.png',
    gridColumn: '4 / span 1',
    gridRow: '2 / span 1',
    fromX: 40,
    fromY: -150,
    fromRotate: 90,
    accent: '#e43b44',
  },
  {
    id: 'grab-jacket',
    label: 'Áo Grab Turbo',
    src: '/assets/items/TURBO_GRAB_JACKET.png',
    gridColumn: '6 / span 2',
    gridRow: '2 / span 2',
    fromX: 165,
    fromY: -70,
    fromRotate: 18,
    accent: '#63c74d',
  },
  {
    id: 'banh-mi',
    label: 'Bánh Mì Siêu Cay',
    src: '/assets/items/SPICY_BANH_MI.png',
    gridColumn: '2 / span 2',
    gridRow: '4 / span 1',
    fromX: -155,
    fromY: 110,
    fromRotate: -90,
    accent: '#f77622',
  },
  {
    id: 'keyboard',
    label: 'Bàn Phím Cơ',
    src: '/assets/items/MECHANICAL_KEYBOARD.png',
    gridColumn: '3 / span 3',
    gridRow: '5 / span 1',
    fromX: 150,
    fromY: 120,
    fromRotate: 22,
    accent: '#2ce8f5',
  },
];

export interface ClassSignatureItem {
  readonly name: string;
  readonly src: string;
  readonly offsetClass: string;
}

export interface SubclassEntry {
  readonly code: string;
  readonly viName: string;
  readonly enName: string;
  readonly trait: string;
}

export interface CatClassSpotlight {
  readonly id: 'CHAOS' | 'RICH' | 'EMO' | 'TECH';
  readonly name: string;
  readonly title: string;
  readonly role: string;
  readonly badgeSprite: string;
  readonly heroSprite: string;
  readonly accent: string;
  readonly auraBg: string;
  readonly summary: string;
  readonly signatureHook: string;
  readonly subclasses: readonly SubclassEntry[];
  readonly items: readonly ClassSignatureItem[];
  readonly stats: readonly { readonly label: string; readonly value: number }[];
}

export const CAT_CLASSES: readonly CatClassSpotlight[] = [
  {
    id: 'CHAOS',
    name: 'CHAOS',
    title: 'Mèo Hỗn Loạn',
    role: 'Bùng nổ & Thiêu đốt',
    badgeSprite: '/assets/CHAOS.png',
    heroSprite: '/assets/heroes/CHAOS.png',
    accent: '#f77622',
    auraBg:
      'radial-gradient(circle at 50% 40%, rgba(247, 118, 34, 0.28), rgba(228, 59, 68, 0.12) 45%, transparent 72%)',
    summary:
      'Dồn sát thương hỗn loạn cực sớm, đốt cháy hàng thủ đối phương bằng chuỗi Burn cộng dồn và nhịp kích hoạt vũ khí điên cuồng.',
    signatureHook: 'Càng nhiều ô lửa liền kề, tốc độ thiêu đốt càng mất kiểm soát.',
    subclasses: [
      {
        code: 'DRIFT_KING',
        viName: 'Vua Bão Đêm',
        enName: 'Drift King',
        trait: 'Tăng tốc đánh & né đòn chớp nhoáng',
      },
      {
        code: 'PYRO_CAT',
        viName: 'Pháo Thủ Đường Phố',
        enName: 'Pyro Cat',
        trait: 'Cộng dồn tầng Burn & bùng nổ nhiệt',
      },
      {
        code: 'NITRO_CHAOS',
        viName: 'Xăng Pha Nhớt',
        enName: 'Nitro Chaos',
        trait: 'Kích nhịp hỗn loạn ép tốc toàn balo',
      },
    ],
    items: [
      {
        name: 'Pop Cat Flamethrower',
        src: '/assets/items/POP_CAT_FLAMETHROWER.png',
        offsetClass: 'top-14 left-1.5 sm:top-16 sm:left-2.5',
      },
      {
        name: 'Sacred Flame Sandal',
        src: '/assets/items/SACRED_FLAME_SANDAL.png',
        offsetClass: 'top-14 right-1.5 sm:top-16 sm:right-2.5',
      },
      {
        name: 'Spicy Banh Mi',
        src: '/assets/items/SPICY_BANH_MI.png',
        offsetClass: 'bottom-16 left-1.5 sm:bottom-20 sm:left-2.5',
      },
    ],
    stats: [
      { label: 'Sát thương dồn', value: 94 },
      { label: 'Tốc đánh', value: 88 },
      { label: 'Khả năng thủ', value: 48 },
    ],
  },
  {
    id: 'RICH',
    name: 'RICH',
    title: 'Mèo Đại Gia',
    role: 'Kinh tế & Ngọc quý',
    badgeSprite: '/assets/RICH.png',
    heroSprite: '/assets/heroes/RICH.png',
    accent: '#feae34',
    auraBg:
      'radial-gradient(circle at 50% 40%, rgba(254, 174, 52, 0.3), rgba(247, 118, 34, 0.1) 45%, transparent 72%)',
    summary:
      'In vàng mỗi vòng shop, xoay cửa hàng liên tục để gom đồ Legendary và gắn đá quý khuếch đại sức mạnh vượt cấp.',
    signatureHook: 'Chênh lệch kinh tế ở vòng 5 biến thành đội hình toàn đồ Godly ở vòng 12.',
    subclasses: [
      {
        code: 'SHARK_TYCOON',
        viName: 'Cá Mập Phố Wall',
        enName: 'Shark Tycoon',
        trait: 'Sinh lãi vàng liên tục qua từng vòng chợ',
      },
      {
        code: 'GODFATHER',
        viName: 'Ông Trùm Bảo Kê',
        enName: 'Godfather',
        trait: 'Dựng bảo kê giáp dày & chỉ huy đàn em',
      },
      {
        code: 'GEM_MOGUL',
        viName: 'Tỉ Phú Kim Cương',
        enName: 'Gem Mogul',
        trait: 'Khuếch đại ngọc quý trên toàn bộ ô sao ★',
      },
    ],
    items: [
      {
        name: 'Godfather Mafia Cat',
        src: '/assets/items/GODFATHER_MAFIA_CAT.png',
        offsetClass: 'top-14 left-1.5 sm:top-16 sm:left-2.5',
      },
      {
        name: 'Piggy Bank',
        src: '/assets/items/PIGGY_BANK.png',
        offsetClass: 'top-14 right-1.5 sm:top-16 sm:right-2.5',
      },
      {
        name: 'Ruby Gem',
        src: '/assets/items/RUBY_GEM.png',
        offsetClass: 'bottom-16 left-1.5 sm:bottom-20 sm:left-2.5',
      },
    ],
    stats: [
      { label: 'Kinh tế Shop', value: 96 },
      { label: 'Bùng nổ Late', value: 92 },
      { label: 'Áp lực Đầu trận', value: 56 },
    ],
  },
  {
    id: 'EMO',
    name: 'EMO',
    title: 'Mèo Suy Tư',
    role: 'Độc tố & Hút máu',
    badgeSprite: '/assets/EMO.png',
    heroSprite: '/assets/heroes/EMO.png',
    accent: '#b55088',
    auraBg:
      'radial-gradient(circle at 50% 40%, rgba(181, 80, 136, 0.32), rgba(104, 56, 108, 0.14) 45%, transparent 72%)',
    summary:
      'Kéo dài trận đấu bằng lớp hồi phục và hút máu dày đặc, tích độc tố và bào mòn đối thủ bất lực trong giai đoạn Fatigue.',
    signatureHook: 'Trận càng kéo dài tới ngưỡng Fatigue, Emo càng bất tử.',
    subclasses: [
      {
        code: 'ABYSSAL_CRY',
        viName: 'Chúa Tể Ưu Tư',
        enName: 'Abyssal Cry',
        trait: 'Phát tán độc tố & làm suy yếu đối thủ',
      },
      {
        code: 'NIGHT_OWL',
        viName: 'Ma Cà Rồng Khuya',
        enName: 'Night Owl',
        trait: 'Hút máu & hồi phục bền bỉ theo từng tick',
      },
      {
        code: 'FATIGUE_MONARCH',
        viName: 'Bất Tử Trầm Luân',
        enName: 'Fatigue Monarch',
        trait: 'Càng sâu ngưỡng Fatigue càng áp đảo',
      },
    ],
    items: [
      {
        name: 'Vampire El Gato',
        src: '/assets/items/VAMPIRE_EL_GATO.png',
        offsetClass: 'top-14 left-1.5 sm:top-16 sm:left-2.5',
      },
      {
        name: 'Venom King Banana Cat',
        src: '/assets/items/VENOM_KING_BANANA_CAT.png',
        offsetClass: 'top-14 right-1.5 sm:top-16 sm:right-2.5',
      },
      {
        name: 'Iced Milk Coffee',
        src: '/assets/items/ICED_MILK_COFFEE.png',
        offsetClass: 'bottom-16 left-1.5 sm:bottom-20 sm:left-2.5',
      },
    ],
    stats: [
      { label: 'Bền bỉ & Hồi máu', value: 95 },
      { label: 'Độc tố theo Tick', value: 90 },
      { label: 'Tốc đánh gốc', value: 60 },
    ],
  },
  {
    id: 'TECH',
    name: 'TECH',
    title: 'Mèo Công Nghệ',
    role: 'Ép xung & Khiên năng lượng',
    badgeSprite: '/assets/TECH.png',
    heroSprite: '/assets/heroes/TECH.png',
    accent: '#2ce8f5',
    auraBg:
      'radial-gradient(circle at 50% 40%, rgba(44, 232, 245, 0.28), rgba(0, 149, 233, 0.12) 45%, transparent 72%)',
    summary:
      'Đấu dây mạch sao ★ chuẩn xác để ép xung cooldown, dựng giáp năng lượng liên hoàn và xuyên thủng phòng tuyến bằng thuật toán.',
    signatureHook: 'Mạch túi xếp đúng chuẩn biến cả balo thành cỗ máy xả kỹ năng không nghỉ.',
    subclasses: [
      {
        code: 'OVERCLOCKER',
        viName: 'Kiến Trúc Sư Quá Xung',
        enName: 'Overclocker',
        trait: 'Ép xung Haste & rút ngắn cooldown liên hoàn',
      },
      {
        code: 'ZERO_DAY_CAT',
        viName: 'Hacker Mũ Mèo',
        enName: 'Zero-Day Cat',
        trait: 'Khai thác lỗ hổng xuyên giáp & ngắt nhịp đối thủ',
      },
      {
        code: 'MECHA_FORGER',
        viName: 'Kỹ Sư Cơ Khí',
        enName: 'Mecha Forger',
        trait: 'Rèn giáp cơ khí & tích Shield dày như pháo đài',
      },
    ],
    items: [
      {
        name: 'Godly Gaming Gear',
        src: '/assets/items/GODLY_GAMING_GEAR.png',
        offsetClass: 'top-14 left-1.5 sm:top-16 sm:left-2.5',
      },
      {
        name: 'Mechanical Keyboard',
        src: '/assets/items/MECHANICAL_KEYBOARD.png',
        offsetClass: 'top-14 right-1.5 sm:top-16 sm:right-2.5',
      },
      {
        name: 'Turbo Grab Jacket',
        src: '/assets/items/TURBO_GRAB_JACKET.png',
        offsetClass: 'bottom-16 left-1.5 sm:bottom-20 sm:left-2.5',
      },
    ],
    stats: [
      { label: 'Cộng hưởng Sao ★', value: 96 },
      { label: 'Giáp & Khiên', value: 86 },
      { label: 'Độ khó xếp túi', value: 84 },
    ],
  },
];

export interface CountMetric {
  readonly target: number;
  readonly suffix: string;
  readonly label: string;
  readonly sub: string;
  readonly accent: string;
}

export const KINETIC_COUNTERS: readonly CountMetric[] = [
  {
    target: 92,
    suffix: '',
    label: 'Món Catalog',
    sub: 'Vũ khí, túi, ngọc & đồ ăn JSON Schema',
    accent: '#feae34',
  },
  {
    target: 30,
    suffix: '',
    label: 'Công Thức',
    sub: 'Tự khám phá bằng ghép ô liền kề',
    accent: '#2ce8f5',
  },
  {
    target: 12,
    suffix: '',
    label: 'Subclass',
    sub: '4 Class × 3 nhánh rẽ chiến thuật',
    accent: '#b55088',
  },
  {
    target: 72,
    suffix: '',
    label: 'Bot Ghosts',
    sub: 'Seeded army theo Quality Gate',
    accent: '#63c74d',
  },
  {
    target: 100,
    suffix: 'ms',
    label: 'Fixed Tick',
    sub: 'Pure Java 21 · 0 float/double',
    accent: '#f77622',
  },
];
