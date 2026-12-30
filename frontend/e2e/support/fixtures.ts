import { expect, type Locator, type Page } from '@playwright/test';
import type { FixtureRun } from './run-flow';

export interface PinnedOffer {
  readonly slotIndex: number;
  readonly itemCode: string;
}

export const CHAOS_ROUND_1: FixtureRun = { classCode: 'CHAOS', round: 1, trophies: 0, hearts: 5 };
export const CHAOS_ROUND_1_SHOP = {
  rareArmorOnSale: { slotIndex: 0, itemCode: 'CARDBOARD_ARMOR' },
  driedFish: { slotIndex: 2, itemCode: 'DRIED_FISH' },
} as const satisfies Record<string, PinnedOffer>;
export const CHAOS_ROUND_1_FIRST_ROLL = {
  driedFish: { slotIndex: 4, itemCode: 'DRIED_FISH' },
} as const satisfies Record<string, PinnedOffer>;

export const RICH_GODFATHER_ROUND_6: FixtureRun = {
  classCode: 'RICH',
  round: 6,
  trophies: 2,
  hearts: 5,
  subclassCode: 'GODFATHER',
};
export const CHAOS_VICTORY_CHOICE_ROUND_10: FixtureRun = {
  classCode: 'CHAOS',
  round: 10,
  trophies: 10,
  hearts: 5,
  subclassCode: 'DRIFT_KING',
};
export const NINE_TROPHIES_ROUND_10: FixtureRun = { ...CHAOS_VICTORY_CHOICE_ROUND_10, trophies: 9 };
export const LAST_ROUND: FixtureRun = {
  classCode: 'CHAOS',
  round: 18,
  trophies: 0,
  hearts: 5,
  subclassCode: 'DRIFT_KING',
};
export const TECH_ROUND_1: FixtureRun = { classCode: 'TECH', round: 1, trophies: 0, hearts: 5 };
export const TECH_ROUND_1_SHOP = {
  driedFish: { slotIndex: 1, itemCode: 'DRIED_FISH' },
} as const satisfies Record<string, PinnedOffer>;
export const TECH_ROUND_1_FIRST_ROLL = {
  driedFish: { slotIndex: 4, itemCode: 'DRIED_FISH' },
  huhCat: { slotIndex: 2, itemCode: 'HUH_CAT' },
} as const satisfies Record<string, PinnedOffer>;

export async function pinnedSlot(
  page: Page,
  { slotIndex, itemCode }: PinnedOffer,
): Promise<Locator> {
  const slot = page.getByTestId(`shop-slot-${slotIndex}`);
  await expect(slot).toHaveAttribute('data-item-code', itemCode);
  return slot;
}
