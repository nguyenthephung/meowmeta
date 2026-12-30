import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { StarCount } from '../backpack-grid/backpack-view';
import { RARITY_BORDER, raritySymbol } from '../piece-style';
import {
  effectSpans,
  placeAt,
  TOOLTIP_WIDTH_PX,
  type TooltipAnchor,
  type TooltipView,
} from './tooltip-view';
import { TOOLTIP_TEXT } from '../../i18n/strings.vi';

@Component({
  selector: 'mm-item-tooltip',
  templateUrl: './item-tooltip.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ItemTooltip {
  protected readonly text = TOOLTIP_TEXT;
  readonly view = input.required<TooltipView>();
  readonly anchor = input.required<TooltipAnchor>();
  readonly stars = input<StarCount>();
  protected readonly width = TOOLTIP_WIDTH_PX;
  protected readonly symbol = computed(() => raritySymbol(this.view().rarity));
  protected readonly rarityUnderline = computed(() => RARITY_BORDER[this.view().rarity]);
  protected readonly highlightedEffects = computed(() => this.view().effects.map(effectSpans));
  protected readonly placement = computed(() => placeAt(this.anchor()));
}
