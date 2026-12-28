import type { ItemCode, Rarity } from '../../api/contract';
import type { ShopSlotIndex } from '../../api/run-command';
import type { ShopState } from '../../api/run-state';
const CRATE_RARITIES = ['EPIC', 'LEGENDARY', 'GODLY'] as const satisfies readonly Rarity[];
export type CrateRarity = (typeof CRATE_RARITIES)[number];
export type CrateLidSrc = `assets/ui/market/crate-lid-${Lowercase<CrateRarity>}.png`;
export type CrateReveal = 'OPEN' | 'SWEEP';
export interface CrateLid {
  readonly slotIndex: ShopSlotIndex;
  readonly itemCode: ItemCode;
  readonly rarity: CrateRarity;
  readonly src: CrateLidSrc;
}
const LID_SRC: Readonly<Record<CrateRarity, CrateLidSrc>> = {
  EPIC: 'assets/ui/market/crate-lid-epic.png',
  LEGENDARY: 'assets/ui/market/crate-lid-legendary.png',
  GODLY: 'assets/ui/market/crate-lid-godly.png',
};
/** The lid opens as the tarp starts its pull-away: at once on opening the stall, 140ms into a Roll sweep. */
export const LID_OPEN_DELAY_MS: Readonly<Record<CrateReveal, number>> = { OPEN: 0, SWEEP: 140 };
export const LID_OPEN_MS = 320;
function isCrateRarity(rarity: Rarity): rarity is CrateRarity {
  return CRATE_RARITIES.some((crate) => crate === rarity);
}
/** GDD 7.1.1 "Thùng hàng hiếm": the lids over fresh EPIC, LEGENDARY and GODLY offers; Reserve slots are not fresh. */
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
