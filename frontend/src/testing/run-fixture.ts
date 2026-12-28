import { isRunId, type RunId } from '../app/api/contract';
import { parseRunState, type RunState } from '../app/api/run-state';

function runId(value: string): RunId {
  if (!isRunId(value)) throw new Error(`not a RunId: ${value}`);
  return value;
}

export const RUN_ID = runId('7f9a3c52-1d4e-4b8a-9c3f-2e6d8b1a0c47');

interface PieceAt {
  readonly id: string;
  readonly code: string;
  readonly x: number;
  readonly y: number;
  readonly rotation?: number;
}

interface Stored {
  readonly id: string;
  readonly code: string;
}

interface Offer {
  readonly code: string;
  readonly price: number;
  readonly rarity?: string;
  readonly onSale?: boolean;
  readonly reserved?: boolean;
}

export interface RunDocumentPatch {
  readonly classCode?: string;
  readonly round?: number;
  readonly hearts?: number;
  readonly trophies?: number;
  readonly status?: string;
  readonly phase?: string;
  readonly subclassCode?: string;
  readonly subclassOffer?: readonly string[];
  readonly gold?: number;
  readonly freeRolls?: number;
  readonly economy?: object;
  readonly bags?: readonly PieceAt[];
  readonly items?: readonly PieceAt[];
  readonly storage?: readonly Stored[];
  readonly recipeLinks?: readonly object[];
  readonly offers?: readonly (Offer | undefined)[];
  readonly buildStats?: object;
}

export const CHAOS_BAGS: readonly PieceAt[] = [
  { id: 'bag00001', code: 'STARTER_BACKPACK', x: 2, y: 2 },
  { id: 'bag00002', code: 'CHAOS_POTTY_BAG', x: 6, y: 2 },
];

export const CHAOS_ITEMS: readonly PieceAt[] = [
  { id: 'item0001', code: 'POP_CAT', x: 6, y: 2 },
  { id: 'item0002', code: 'HONEYCOMB_SANDAL', x: 7, y: 2 },
];

export const CHAOS_OFFERS: readonly Offer[] = [
  { code: 'DRIED_FISH', price: 3 },
  { code: 'MOTORBIKE_HELMET', price: 5 },
  { code: 'LEATHER_POUCH', price: 4 },
  { code: 'BIRD_EYE_CHILI', price: 4 },
  { code: 'POP_CAT', price: 4 },
];

export function chaosRunDocument(patch: RunDocumentPatch = {}): object {
  const offers = patch.offers ?? CHAOS_OFFERS;
  return {
    runId: RUN_ID,
    classCode: patch.classCode ?? 'CHAOS',
    ...(patch.subclassCode === undefined ? {} : { subclassCode: patch.subclassCode }),
    round: patch.round ?? 1,
    hearts: patch.hearts ?? 5,
    trophies: patch.trophies ?? 0,
    gold: patch.gold ?? 11,
    economy: patch.economy ?? {
      winStreak: 0,
      lossStreak: 0,
      lastIncome: { base: 7, interest: 0, streak: 0 },
    },
    status: patch.status ?? 'IN_PROGRESS',
    phase: patch.phase ?? 'SHOP',
    ...(patch.subclassOffer === undefined ? {} : { subclassOffer: patch.subclassOffer }),
    backpack: {
      bags: (patch.bags ?? CHAOS_BAGS).map(({ id, code, x, y, rotation }) => ({
        bagInstanceId: id,
        bagCode: code,
        anchor: { x, y },
        rotation: rotation ?? 0,
      })),
      items: (patch.items ?? CHAOS_ITEMS).map(({ id, code, x, y, rotation }) => ({
        itemInstanceId: id,
        itemCode: code,
        anchor: { x, y },
        rotation: rotation ?? 0,
      })),
      storage: (patch.storage ?? []).map(({ id, code }) => ({ instanceId: id, itemCode: code })),
      recipeLinks: patch.recipeLinks ?? [],
    },
    shop: {
      slots: offers.map((offer, slotIndex) =>
        offer === undefined
          ? { slotIndex, reserved: false }
          : {
              slotIndex,
              reserved: offer.reserved ?? false,
              offer: {
                itemCode: offer.code,
                rarity: offer.rarity ?? 'COMMON',
                price: offer.price,
                onSale: offer.onSale ?? false,
              },
            },
      ),
      rollCost: 2,
      freeRolls: patch.freeRolls ?? 0,
    },
    buildStats: patch.buildStats ?? {
      dpsMilli: 4105,
      staminaUseMilliPerSec: 873,
      staminaRegenMilliPerSec: 1000,
    },
  };
}

export function chaosRun(patch: RunDocumentPatch = {}): RunState {
  return parseRunState(chaosRunDocument(patch));
}

export function storageOf(count: number, code = 'DRIED_FISH'): Stored[] {
  return Array.from({ length: count }, (_, index) => ({
    id: `stor${String(index).padStart(4, '0')}`,
    code,
  }));
}
