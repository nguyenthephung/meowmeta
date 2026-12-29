import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { CLASS_CODES, isItemCode, type ClassCode, type ItemCode } from '../api/contract';
import { RunApi } from '../api/run-api';
import { AudioScreenDirective } from '../audio/audio-screen';
import { CLASS_SELECT_TEXT } from '../i18n/strings.vi';
import { spriteSrc } from '../shop/piece-style';

const CLASS_ICON_PX = 76;
const AUTHOR_PORTFOLIO_URL = 'https://www.thephung.io.vn/';

function itemCode(raw: string): ItemCode {
  if (!isItemCode(raw)) throw new Error(`invalid starter sprite code: ${raw}`);
  return raw;
}

interface HeroPreview {
  readonly code: ClassCode;
  readonly name: string;
  readonly bagCode: ItemCode;
  readonly bagName: string;
  readonly bagPassive: string;
  readonly starterCodes: readonly ItemCode[];
  readonly starterSummary: string;
  readonly goldNote: string;
  readonly accentClass: string;
}

const HERO_PREVIEWS: Readonly<Record<ClassCode, HeroPreview>> = {
  CHAOS: {
    code: 'CHAOS',
    name: 'Tổ Lái',
    bagCode: itemCode('CHAOS_POTTY_BAG'),
    bagName: 'Túi Bô Độ',
    bagPassive: 'Món trong túi nhanh hơn 10%; đầu trận nhận +1 Haste.',
    starterCodes: [itemCode('POP_CAT'), itemCode('HONEYCOMB_SANDAL')],
    starterSummary: 'Pop Cat, Dép Tổ Ong',
    goldNote: '7g đầu trận · Lãi tối đa 3g',
    accentClass: 'text-crimson',
  },
  RICH: {
    code: 'RICH',
    name: 'Tư Bản',
    bagCode: itemCode('RICH_CASH_SUITCASE'),
    bagName: 'Vali Tiền Mặt',
    bagPassive: 'Mở Shop nhận +1g (≥2 món trong túi); đầu trận +6 Block.',
    starterCodes: [itemCode('BELUGA'), itemCode('FOUR_LEAF_CLOVER')],
    starterSummary: 'Beluga, Cỏ Bốn Lá',
    goldNote: '7g đầu trận · Lãi tối đa 5g',
    accentClass: 'text-stamina',
  },
  EMO: {
    code: 'EMO',
    name: 'Trầm Cảm',
    bagCode: itemCode('EMO_TEAR_POUCH'),
    bagName: 'Túi Đựng Nước Mắt',
    bagPassive: 'Mỗi 4 giây gây 1 Độc lên địch và hồi 2 Máu.',
    starterCodes: [itemCode('BANANA_CAT'), itemCode('MEDICAL_MASK')],
    starterSummary: 'Mèo Chuối, Khẩu Trang Y Tế',
    goldNote: '7g đầu trận · Lãi tối đa 3g',
    accentClass: 'text-rarity-epic',
  },
  TECH: {
    code: 'TECH',
    name: 'Chế Đạo',
    bagCode: itemCode('TECH_CHARGER_BACKPACK'),
    bagName: 'Balo Cáp Sạc',
    bagPassive: 'Đầu trận +2 Empower; khuếch đại 30% ô Sao ★ trong túi.',
    starterCodes: [itemCode('HUH_CAT'), itemCode('DRIED_FISH'), itemCode('FEATHER_DUSTER')],
    starterSummary: 'Mèo Huh, Cá Khô, Chổi Lông Gà',
    goldNote: '7g đầu trận · Lãi tối đa 3g',
    accentClass: 'text-rarity-rare',
  },
};

const TITLE_LAMPS = [
  { left: 668, top: 274 },
  { left: 1126, top: 318 },
] as const;

const TITLE_MOTES = [
  { left: 320, top: 440, driftPx: 24, durationMs: 11_000, delayMs: -2_000 },
  { left: 520, top: 280, driftPx: -24, durationMs: 13_000, delayMs: -6_500 },
  { left: 790, top: 490, driftPx: 0, durationMs: 12_000, delayMs: -4_000 },
  { left: 980, top: 310, driftPx: 24, durationMs: 14_000, delayMs: -8_000 },
  { left: 1140, top: 460, driftPx: -24, durationMs: 10_500, delayMs: -1_500 },
] as const;

const HIGHLIGHT_ICONS = [
  'assets/ui/icon-crossed-swords.png',
  'assets/ui/icon-log-book.png',
  'assets/ui/icon-trophy.png',
] as const;

type CreateRunState =
  | { readonly kind: 'IDLE' }
  | { readonly kind: 'CREATING'; readonly classCode: ClassCode }
  | { readonly kind: 'FAILED'; readonly message: string };

@Component({
  selector: 'mm-class-select',
  imports: [AudioScreenDirective],
  templateUrl: './class-select.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ClassSelect {
  protected readonly text = CLASS_SELECT_TEXT;
  protected readonly portfolioUrl = AUTHOR_PORTFOLIO_URL;
  protected readonly lamps = TITLE_LAMPS;
  protected readonly motes = TITLE_MOTES;
  protected readonly highlightIcons = HIGHLIGHT_ICONS;
  private readonly runApi = inject(RunApi);
  private readonly router = inject(Router);

  protected readonly classCodes = CLASS_CODES;
  protected readonly heroes = CLASS_CODES.map((code) => HERO_PREVIEWS[code]);
  protected readonly iconPx = CLASS_ICON_PX;
  protected readonly iconSrc = spriteSrc;
  protected readonly preview = signal<ClassCode>('CHAOS');
  protected readonly active = computed(() => HERO_PREVIEWS[this.preview()]);
  protected readonly starterSlots = computed((): readonly (ItemCode | undefined)[] => {
    const hero = this.active();
    const filled = [hero.bagCode, ...hero.starterCodes];
    return [filled[0], filled[1], filled[2], filled[3]];
  });
  protected readonly state = signal<CreateRunState>({ kind: 'IDLE' });

  protected heroSprite(code: ClassCode): string {
    return `assets/sprites/heroes/${code}.png`;
  }

  protected bannerBackground(code: ClassCode): string {
    return `url('/assets/ui/title/banner-${code}.png')`;
  }

  protected pocketBackground(code: ClassCode): string {
    return `url('/assets/ui/pocket-tile-${code}.png')`;
  }

  protected nextHero(): void {
    const index = this.classCodes.indexOf(this.preview());
    const next = this.classCodes[(index + 1) % this.classCodes.length];
    if (next !== undefined) this.preview.set(next);
  }

  protected async choose(classCode: ClassCode): Promise<void> {
    this.preview.set(classCode);
    this.state.set({ kind: 'CREATING', classCode });
    try {
      const run = await this.runApi.createRun(classCode);
      await this.router.navigate(['/runs', run.runId]);
    } catch (error) {
      const message =
        error instanceof HttpErrorResponse
          ? `HTTP ${error.status}`
          : error instanceof Error
            ? error.message
            : String(error);
      this.state.set({ kind: 'FAILED', message: CLASS_SELECT_TEXT.failed(message) });
    }
  }
}
