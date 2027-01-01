import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const normalizeUrl = (value: string | undefined, fallback: string): string => {
  const trimmed = value?.trim();
  return trimmed && trimmed.length > 0 ? trimmed.replace(/\/+$/, '') : fallback;
};

export const SITE_URLS = {
  site: normalizeUrl(import.meta.env.PUBLIC_SITE_URL, 'https://meowmeta.thephung.io.vn'),
  play: normalizeUrl(import.meta.env.PUBLIC_PLAY_URL, 'https://play.meowmeta.thephung.io.vn'),
  grafana: normalizeUrl(
    import.meta.env.PUBLIC_GRAFANA_URL,
    'https://grafana.meowmeta.thephung.io.vn',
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

const demoAssetPath = fileURLToPath(new URL('../../public/assets/demo-preview.gif', import.meta.url));
export const HAS_DEMO_GIF = existsSync(demoAssetPath);
export const DEMO_GIF_SRC = '/assets/demo-preview.gif';
export const OG_IMAGE_PATH = HAS_DEMO_GIF ? DEMO_GIF_SRC : '/assets/CHAOS.png';

export interface GameplayStep {
  readonly number: string;
  readonly badge: string;
  readonly title: string;
  readonly description: string;
  readonly highlights: readonly string[];
  readonly accent: string;
}

export const GAMEPLAY_STEPS: readonly GameplayStep[] = [
  {
    number: '01',
    badge: '7×9 POLYOMINO',
    title: 'Xếp Balo 7×9 & Xoay Polyomino',
    description:
      'Mở rộng ô túi, kéo thả vũ khí và vật phẩm meme-cat lên lưới 7×9, nhấn R xoay 4 hướng 90° để tối ưu từng ô trống.',
    highlights: ['Lưới 7×9 chuẩn xác từng ô', 'Xoay 4 góc 90° tức thì'],
    accent: '#feae34',
  },
  {
    number: '02',
    badge: '★ STAR & 30 RECIPES',
    title: 'Sáng Sao ★ & Tự khám phá 30 Công thức',
    description:
      'Đặt vật phẩm đúng tọa độ sao ★ để cộng hưởng tốc đánh và hiệu ứng; ghép cặp liền kề để mở khóa 30 công thức bí ẩn.',
    highlights: ['Xem trước sao ★ theo thời gian thực', '30 công thức nâng cấp vũ khí'],
    accent: '#2ce8f5',
  },
  {
    number: '03',
    badge: '100MS TICK · ASYNC PVP',
    title: 'Auto-Battle 100ms Tick & Async PvP',
    description:
      'Giao tranh mô phỏng tất định 100ms/tick với replay tốc độ 1x/2x, đối đầu đội hình Ghost của người chơi khác theo đúng vòng đấu.',
    highlights: ['Tối đa 600 tick, byte-identical', 'Đấu Ghost Async PvP không chờ ghép trận'],
    accent: '#63c74d',
  },
];

export interface CatClassCard {
  readonly id: 'CHAOS' | 'RICH' | 'EMO' | 'TECH';
  readonly name: string;
  readonly role: string;
  readonly sprite: string;
  readonly accent: string;
  readonly summary: string;
  readonly subclasses: readonly string[];
}

export const CAT_CLASSES: readonly CatClassCard[] = [
  {
    id: 'CHAOS',
    name: 'CHAOS',
    role: 'Bùng nổ & Thiêu đốt',
    sprite: '/assets/CHAOS.png',
    accent: '#f77622',
    summary:
      'Lối chơi dồn sát thương hỗn loạn, tích tốc đánh và kích hoạt chuỗi đốt máu áp đảo ngay đầu trận.',
    subclasses: ['Pyro Cat', 'Nitro Chaos', 'Drift King'],
  },
  {
    id: 'RICH',
    name: 'RICH',
    role: 'Kinh tế & Ngọc quý',
    sprite: '/assets/RICH.png',
    accent: '#feae34',
    summary:
      'Khai thác vàng mỗi vòng, lăn cầu tuyết shop để gom trang bị hiếm và khuếch đại chỉ số bằng đá quý.',
    subclasses: ['Godfather', 'Shark Tycoon', 'Gem Mogul'],
  },
  {
    id: 'EMO',
    name: 'EMO',
    role: 'Độc tố & Hút máu',
    sprite: '/assets/EMO.png',
    accent: '#b55088',
    summary:
      'Bào mòn đối thủ qua thời gian bằng cộng dồn trạng thái, hồi phục bền bỉ và bứt phá mạnh ở cuối trận.',
    subclasses: ['Abyssal Cry', 'Fatigue Monarch', 'Night Owl'],
  },
  {
    id: 'TECH',
    name: 'TECH',
    role: 'Ép xung & Khiên năng lượng',
    sprite: '/assets/TECH.png',
    accent: '#2ce8f5',
    summary:
      'Tối ưu mạch sao ★ để ép xung cooldown, dựng giáp dày và liên tục tung kỹ năng chính xác như máy.',
    subclasses: ['Overclocker', 'Mecha Forger', 'Keyboard Warrior'],
  },
];

export interface EngineeringMetric {
  readonly label: string;
  readonly value: string;
  readonly detail: string;
  readonly accent: string;
}

export const ENGINEERING_METRICS: readonly EngineeringMetric[] = [
  {
    label: 'Deterministic Core',
    value: 'Pure Java 21',
    detail: 'Fixed-point 100ms/tick · 0 float/double · SeededRng · 6 jqwik invariants',
    accent: '#feae34',
  },
  {
    label: 'Data-Driven Catalog',
    value: '92 / 30 / 12',
    detail: '92 món · 30 công thức · 12 Subclass · JSON Schema & OpenAPI Contract-First',
    accent: '#2ce8f5',
  },
  {
    label: 'Distributed Backend',
    value: 'Redisson · Kafka',
    detail: 'Distributed Lock · Idempotency-Key · Transactional Outbox → Prometheus/Grafana',
    accent: '#63c74d',
  },
  {
    label: 'Async PvP Fallback',
    value: '72 Bot Ghosts',
    detail: '72 Seeded Bot Ghosts theo Quality Gate & balance_version chống thiếu đối thủ',
    accent: '#f77622',
  },
];
