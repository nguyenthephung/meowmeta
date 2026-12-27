import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DOCUMENT,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { MAX_HEARTS, TROPHY_GOAL } from '../../api/contract-limits';
import type { RunState } from '../../api/run-state';
import type { HeroClassDef } from '../../catalog/catalog-parser';
import { toggleFullscreen } from './fullscreen';

const FULLSCREEN_LABEL = { on: 'Thoát toàn màn hình', off: 'Toàn màn hình' } as const;

@Component({
  selector: 'mm-hud',
  imports: [RouterLink],
  templateUrl: './hud.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:fullscreenchange)': 'syncFullscreen()' },
})
export class Hud {
  readonly run = input.required<RunState>();
  readonly heroClass = input.required<HeroClassDef>();
  readonly openRecipeBook = output();

  private readonly document = inject(DOCUMENT);
  protected readonly fullscreen = signal(this.document.fullscreenElement !== null);
  protected readonly fullscreenRefusal = signal<string | undefined>(undefined);
  protected readonly fullscreenLabel = FULLSCREEN_LABEL;
  protected readonly maxHearts = MAX_HEARTS;
  protected readonly trophyGoal = TROPHY_GOAL;
  protected readonly incomeLabel = computed(() => {
    const { base, interest, streak } = this.run().economy.lastIncome;
    return `Thu nhập Round: ${base}g cơ bản, ${interest}g lãi, ${streak}g chuỗi`;
  });

  protected syncFullscreen(): void {
    this.fullscreen.set(this.document.fullscreenElement !== null);
  }

  protected async toggleFullscreen(): Promise<void> {
    const result = await toggleFullscreen(this.document);
    this.fullscreenRefusal.set(result.kind === 'REFUSED' ? result.reason : undefined);
  }
}
