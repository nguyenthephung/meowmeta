import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { MAX_HEARTS, TROPHY_GOAL } from '../../api/contract-limits';
import { COMMON_TEXT, ROUND_RESULT_TEXT } from '../../i18n/strings.vi';
import { tallyRows, type HeartSlot, type TrophySlot } from '../round-result-view';
export const TROPHY_SRC: Readonly<Record<TrophySlot, string>> = {
  FULL: 'assets/ui/round/trophy-full.webp',
  EMPTY: 'assets/ui/round/trophy-empty.webp',
};
export const HEART_SRC: Readonly<Record<HeartSlot, string>> = {
  FULL: 'assets/ui/round/heart-full.webp',
  BROKEN: 'assets/ui/round/heart-broken.webp',
};
@Component({
  selector: 'mm-round-tally',
  templateUrl: './round-tally.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RoundTally {
  protected readonly text = ROUND_RESULT_TEXT;
  protected readonly trophySrc = TROPHY_SRC;
  protected readonly heartSrc = HEART_SRC;
  readonly trophies = input.required<number>();
  readonly hearts = input.required<number>();
  protected readonly rows = computed(() => tallyRows(this.trophies(), this.hearts()));
  protected readonly trophyLabel = computed(() =>
    COMMON_TEXT.trophies(`${this.trophies()}/${TROPHY_GOAL}`),
  );
  protected readonly heartLabel = computed(() => COMMON_TEXT.hearts(this.hearts(), MAX_HEARTS));
}
