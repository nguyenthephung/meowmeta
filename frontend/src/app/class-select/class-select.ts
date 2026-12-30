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

interface StarterPiece {
  readonly code: ItemCode;
  readonly name: string;
}

function piece(code: string, name: string): StarterPiece {
  return { code: itemCode(code), name };
}

interface HeroPreview {
  readonly code: ClassCode;
  readonly name: string;
  readonly bag: StarterPiece;
  readonly bagPassive: string;
  readonly starters: readonly StarterPiece[];
  readonly goldNote: string;
}

const HERO_PREVIEWS: Readonly<Record<ClassCode, HeroPreview>> = {
  CHAOS: {
    code: 'CHAOS',
    name: 'Tổ Lái',
    bag: piece('CHAOS_POTTY_BAG', 'Túi Bô Độ'),
    bagPassive: 'Món trong túi nhanh hơn 10%; đầu trận nhận +1 Haste.',
    starters: [piece('POP_CAT', 'Pop Cat'), piece('HONEYCOMB_SANDAL', 'Dép Tổ Ong')],
    goldNote: '7g đầu trận · Lãi tối đa 3g',
  },
  RICH: {
    code: 'RICH',
    name: 'Tư Bản',
    bag: piece('RICH_CASH_SUITCASE', 'Vali Tiền Mặt'),
    bagPassive: 'Mở Shop nhận +1g (≥2 món trong túi); đầu trận +6 Block.',
    starters: [piece('BELUGA', 'Beluga'), piece('FOUR_LEAF_CLOVER', 'Cỏ 4 Lá')],
    goldNote: '7g đầu trận · Lãi tối đa 5g',
  },
  EMO: {
    code: 'EMO',
    name: 'Trầm Cảm',
    bag: piece('EMO_TEAR_POUCH', 'Túi Đựng Nước Mắt'),
    bagPassive: 'Mỗi 4 giây gây 1 Độc lên địch và hồi 2 Máu.',
    starters: [piece('BANANA_CAT', 'Banana Cat'), piece('MEDICAL_MASK', 'Khẩu Trang Y Tế')],
    goldNote: '7g đầu trận · Lãi tối đa 3g',
  },
  TECH: {
    code: 'TECH',
    name: 'Chế Đạo',
    bag: piece('TECH_CHARGER_BACKPACK', 'Balo Cáp Sạc'),
    bagPassive: 'Đầu trận +2 Empower; khuếch đại 30% ô Sao ★ trong túi.',
    starters: [
      piece('HUH_CAT', 'Huh Cat'),
      piece('DRIED_FISH', 'Cá Khô'),
      piece('FEATHER_DUSTER', 'Chổi Lông Gà'),
    ],
    goldNote: '7g đầu trận · Lãi tối đa 3g',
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
  private readonly runApi = inject(RunApi);
  private readonly router = inject(Router);

  protected readonly classCodes = CLASS_CODES;
  protected readonly heroes = CLASS_CODES.map((code) => HERO_PREVIEWS[code]);
  protected readonly iconPx = CLASS_ICON_PX;
  protected readonly iconSrc = spriteSrc;
  protected readonly preview = signal<ClassCode>('CHAOS');
  protected readonly active = computed(() => HERO_PREVIEWS[this.preview()]);
  protected readonly starterKit = computed((): readonly StarterPiece[] => {
    const { bag, starters } = this.active();
    return [bag, ...starters];
  });
  protected readonly state = signal<CreateRunState>({ kind: 'IDLE' });

  protected heroSprite(code: ClassCode): string {
    return `assets/sprites/heroes/${code}.png`;
  }

  protected bannerBackground(code: ClassCode): string {
    return `url('/assets/ui/title/banner-${code}.png')`;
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
