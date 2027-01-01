import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { CLASS_CODES, type ClassCode } from '../api/contract';
import { RunApi, RunRejected } from '../api/run-api';
import { AudioScreenDirective } from '../audio/audio-screen';
import { CatalogStore } from '../catalog/catalog-store';
import { CLASS_SELECT_TEXT } from '../i18n/strings.vi';
import { spriteSrc } from '../shop/piece-style';
import { classCardView, steppedClass, type StarterPieceView } from './class-card-view';

const CLASS_ICON_PX = 76;
const AUTHOR_PORTFOLIO_URL = 'https://www.thephung.io.vn/';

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
  imports: [AudioScreenDirective, RouterLink],
  templateUrl: './class-select.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(document:keydown.arrowright)': 'stepHero(1)',
    '(document:keydown.arrowleft)': 'stepHero(-1)',
  },
})
export class ClassSelect {
  protected readonly text = CLASS_SELECT_TEXT;
  protected readonly portfolioUrl = AUTHOR_PORTFOLIO_URL;
  protected readonly lamps = TITLE_LAMPS;
  protected readonly motes = TITLE_MOTES;
  private readonly runApi = inject(RunApi);
  private readonly router = inject(Router);

  private readonly catalog = inject(CatalogStore).catalog;
  protected readonly catalogFailed = computed(() => this.catalog.error() !== undefined);
  protected readonly heroes = computed(() => {
    if (!this.catalog.hasValue()) return [];
    const catalog = this.catalog.value();
    return CLASS_CODES.map((code) => classCardView(catalog, code));
  });
  protected readonly iconPx = CLASS_ICON_PX;
  protected readonly iconSrc = spriteSrc;
  protected readonly preview = signal<ClassCode>('CHAOS');
  protected readonly active = computed(() =>
    this.heroes().find(({ code }) => code === this.preview()),
  );
  protected readonly starterKit = computed((): readonly StarterPieceView[] => {
    const hero = this.active();
    return hero === undefined ? [] : [hero.bag, ...hero.starters];
  });
  protected readonly state = signal<CreateRunState>({ kind: 'IDLE' });

  protected heroSprite(code: ClassCode): string {
    return `assets/sprites/heroes/${code}.webp`;
  }

  protected bannerBackground(code: ClassCode): string {
    return `url('/assets/ui/title/banner-${code}.webp')`;
  }

  protected stepHero(step: 1 | -1): void {
    if (this.state().kind === 'CREATING') return;
    this.preview.update((classCode) => steppedClass(classCode, step));
  }

  protected viewHero(classCode: ClassCode): void {
    this.preview.set(classCode);
  }

  protected async startRun(): Promise<void> {
    const classCode = this.preview();
    this.state.set({ kind: 'CREATING', classCode });
    try {
      const run = await this.runApi.createRun(classCode);
      await this.router.navigate(['/runs', run.runId]);
    } catch (error) {
      if (error instanceof RunRejected && error.code === 'RATE_LIMITED') {
        this.state.set({ kind: 'FAILED', message: CLASS_SELECT_TEXT.rateLimited });
        return;
      }
      if (error instanceof RunRejected && error.code === 'FORBIDDEN') {
        this.state.set({ kind: 'FAILED', message: CLASS_SELECT_TEXT.forbidden });
        return;
      }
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
