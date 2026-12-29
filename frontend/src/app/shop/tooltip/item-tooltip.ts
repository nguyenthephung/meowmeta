import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { Rarity } from '../../api/contract';
import type { StarCount } from '../backpack-grid/backpack-view';
import { raritySymbol } from '../piece-style';
import {
  effectSpans,
  placeTooltip,
  TOOLTIP_WIDTH_PX,
  type TooltipAnchor,
  type TooltipView,
} from './tooltip-view';
import { TOOLTIP_TEXT } from '../../i18n/strings.vi';

const RARITY_TONE: Readonly<Record<Rarity, string>> = {
  COMMON: 'text-rarity-common',
  RARE: 'text-rarity-unique',
  EPIC: 'text-blush',
  LEGENDARY: 'text-ember',
  GODLY: 'text-danger',
  UNIQUE: 'text-rarity-unique',
};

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
  protected readonly rarityTone = computed(() => RARITY_TONE[this.view().rarity]);
  protected readonly highlightedEffects = computed(() => this.view().effects.map(effectSpans));
  protected readonly placement = computed(() => {
    const { rect, viewport } = this.anchor();
    return placeTooltip(rect, viewport);
  });
}
