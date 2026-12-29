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
import { Router } from '@angular/router';
import { MAX_HEARTS } from '../../api/contract-limits';
import type { RunState } from '../../api/run-state';
import type { HeroClassDef } from '../../catalog/catalog-parser';
import { AudioSettingsPanel } from '../../audio/audio-settings/audio-settings';
import { SfxToggle } from '../../audio/sfx-toggle/sfx-toggle';
import { COMMON_TEXT, HUD_TEXT } from '../../i18n/strings.vi';
import { toggleFullscreen } from './fullscreen';
import { trophySlot } from './hud-view';
import { NewRunConfirm } from './new-run-confirm/new-run-confirm';

@Component({
  selector: 'mm-hud',
  imports: [AudioSettingsPanel, NewRunConfirm, SfxToggle],
  templateUrl: './hud.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:fullscreenchange)': 'syncFullscreen()' },
})
export class Hud {
  readonly run = input.required<RunState>();
  readonly heroClass = input.required<HeroClassDef>();
  readonly subclassName = input<string>();
  readonly locked = input(false);
  readonly openRecipeBook = output();

  private readonly document = inject(DOCUMENT);
  private readonly router = inject(Router);
  protected readonly confirmingNewRun = signal(false);
  protected readonly fullscreen = signal(this.document.fullscreenElement !== null);
  protected readonly fullscreenRefusal = signal<string | undefined>(undefined);
  protected readonly text = HUD_TEXT;
  protected readonly common = COMMON_TEXT;
  protected readonly fullscreenLabel = computed(() =>
    this.fullscreen() ? HUD_TEXT.fullscreenOn : HUD_TEXT.fullscreenOff,
  );
  protected readonly maxHearts = MAX_HEARTS;
  protected readonly trophies = computed(() => trophySlot(this.run()));
  protected readonly incomeLabel = computed(() => {
    const { base, interest, streak } = this.run().economy.lastIncome;
    return HUD_TEXT.income(base, interest, streak);
  });

  protected abandonRun(): void {
    this.confirmingNewRun.set(false);
    void this.router.navigateByUrl('/');
  }
  protected syncFullscreen(): void {
    this.fullscreen.set(this.document.fullscreenElement !== null);
  }

  protected async toggleFullscreen(): Promise<void> {
    const result = await toggleFullscreen(this.document);
    this.fullscreenRefusal.set(result.kind === 'REFUSED' ? result.reason : undefined);
  }
}
