import type { Material, RunId } from '../api/contract';
import { foleyCueId, type FoleyCueId, type FoleyGroup, type NamedCueId } from './audio-manifest';

export const SHOP_FOLEY_ACTIONS = ['PICK_UP', 'PLACE', 'MISPLACE', 'SELL'] as const;
export type ShopFoleyAction = (typeof SHOP_FOLEY_ACTIONS)[number];
export type FoleyAction = ShopFoleyAction | 'HIT';
export type FoleyCompanion = Extract<NamedCueId, 'sfx.coin' | 'sfx.misplace'>;

interface FoleyShape {
  readonly group: FoleyGroup;
  readonly playbackRate: number;
  readonly gain: number;
  readonly companion: FoleyCompanion | undefined;
}

export const FOLEY_TABLE: Readonly<Record<FoleyAction, FoleyShape>> = {
  PICK_UP: { group: 'HANDLE', playbackRate: 1.12, gain: 0.7, companion: undefined },
  PLACE: { group: 'HANDLE', playbackRate: 0.94, gain: 1, companion: undefined },
  MISPLACE: { group: 'HANDLE', playbackRate: 0.8, gain: 0.8, companion: 'sfx.misplace' },
  SELL: { group: 'HANDLE', playbackRate: 1, gain: 0.9, companion: 'sfx.coin' },
  HIT: { group: 'IMPACT', playbackRate: 1, gain: 1, companion: undefined },
};

export interface FoleyPlay {
  readonly cueId: FoleyCueId;
  readonly playbackRate: number;
  readonly gain: number;
  readonly companion: FoleyCompanion | undefined;
}

export type FoleyVariants = (material: Material, group: FoleyGroup) => number;

/** Variant is `index mod n`, never random: the same actions, or the same replay, give the same files. */
export function foleyCue(
  material: Material,
  action: FoleyAction,
  index: number,
  variants: FoleyVariants,
): FoleyPlay {
  const { group, playbackRate, gain, companion } = FOLEY_TABLE[action];
  return {
    cueId: foleyCueId({ material, group, variant: index % variants(material, group) }),
    playbackRate,
    gain,
    companion,
  };
}

export interface ShopRound {
  readonly runId: RunId;
  readonly round: number;
}

/** Counts the Shop foley actions of one Round in this page session, from 0. */
export class ShopFoleyIndex {
  private round: ShopRound | undefined;
  private played = 0;

  next(round: ShopRound): number {
    const sameRound = this.round?.runId === round.runId && this.round.round === round.round;
    const index = sameRound ? this.played : 0;
    this.round = round;
    this.played = index + 1;
    return index;
  }
}
