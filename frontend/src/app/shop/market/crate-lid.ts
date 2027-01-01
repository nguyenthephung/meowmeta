import type { ItemCode, Rarity } from '../../api/contract';
import type { ShopSlotIndex } from '../../api/run-command';
import type { ShopState } from '../../api/run-state';
const CRATE_RARITIES = ['EPIC', 'LEGENDARY', 'GODLY'] as const satisfies readonly Rarity[];
export type CrateRarity = (typeof CRATE_RARITIES)[number];
export type CrateLidSrc = `assets/ui/market/crate-lid-${Lowercase<CrateRarity>}.webp`;
export type CrateReveal = 'OPEN' | 'SWEEP';
export interface CrateLid {
  readonly slotIndex: ShopSlotIndex;
  readonly itemCode: ItemCode;
  readonly rarity: CrateRarity;
  readonly src: CrateLidSrc;
}
const LID_SRC: Readonly<Record<CrateRarity, CrateLidSrc>> = {
  EPIC: 'assets/ui/market/crate-lid-epic.webp',
  LEGENDARY: 'assets/ui/market/crate-lid-legendary.webp',
  GODLY: 'assets/ui/market/crate-lid-godly.webp',
};
export const LID_OPEN_DELAY_MS: Readonly<Record<CrateReveal, number>> = { OPEN: 0, SWEEP: 140 };
export const LID_OPEN_MS = 320;
function isCrateRarity(rarity: Rarity): rarity is CrateRarity {
  return CRATE_RARITIES.some((crate) => crate === rarity);
}
export function crateLids({ slots }: ShopState): CrateLid[] {
  return slots.flatMap(({ slotIndex, reserved, offer }) =>
    offer === undefined || reserved || !isCrateRarity(offer.rarity)
      ? []
      : [{ slotIndex, itemCode: offer.itemCode, rarity: offer.rarity, src: LID_SRC[offer.rarity] }],
  );
}
export function keptLids(lids: readonly CrateLid[], { slots }: ShopState): CrateLid[] {
  return lids.filter(
    (lid) =>
      slots.find(({ slotIndex }) => slotIndex === lid.slotIndex)?.offer?.itemCode === lid.itemCode,
  );
}
