import type { InstanceId, ItemCode, Rarity } from '../../api/contract';
import type { RunCommand } from '../../api/run-command';
import { rollPrice, type Backpack, type RunEconomy, type RunState } from '../../api/run-state';
import { sellRefund } from '../../catalog/catalog-parser';
import { pieceDef, type Board } from '../board';

export const SHOPKEEPER_MOODS = [
  'idle',
  'happy',
  'wow',
  'sweep',
  'whisper',
  'sad',
  'angry',
  'sleepy',
  'shrug',
] as const;
export type ShopkeeperMood = (typeof SHOPKEEPER_MOODS)[number];

export const LINE_KEYS = [
  'NOT_ENOUGH_GOLD',
  'ROLL_REFUSED',
  'BROKE',
  'BUY_RARE',
  'BUY',
  'ROLL',
  'ROLL_FREE',
  'SELL',
  'SELL_CHEAP',
  'RESERVE',
  'RARE_REVEAL',
  'RECIPE_HINT',
  'STREAK_LOSS',
  'LOST_LAST',
  'STREAK_WIN',
  'INTEREST',
  'SHOP_OPEN',
  'IDLE',
] as const;
export type LineKey = (typeof LINE_KEYS)[number];
export type ShopkeeperEvent =
  | { readonly kind: Exclude<LineKey, 'RECIPE_HINT'> }
  | {
      readonly kind: 'RECIPE_HINT';
      readonly ingredientName: string;
      readonly resultName: string | undefined;
    };

export interface ShopkeeperReaction {
  readonly mood: ShopkeeperMood;
  readonly lineKey: LineKey;
}

export interface ShopkeeperContext {
  readonly showing: LineKey | undefined;
}

type Priority = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;

const REACTIONS: Readonly<
  Record<LineKey, { readonly mood: ShopkeeperMood; readonly priority: Priority }>
> = {
  NOT_ENOUGH_GOLD: { mood: 'angry', priority: 1 },
  ROLL_REFUSED: { mood: 'angry', priority: 1 },
  BROKE: { mood: 'sad', priority: 2 },
  BUY_RARE: { mood: 'wow', priority: 3 },
  BUY: { mood: 'happy', priority: 4 },
  ROLL: { mood: 'sweep', priority: 4 },
  ROLL_FREE: { mood: 'happy', priority: 4 },
  SELL: { mood: 'happy', priority: 4 },
  SELL_CHEAP: { mood: 'shrug', priority: 4 },
  RESERVE: { mood: 'happy', priority: 4 },
  RECIPE_HINT: { mood: 'whisper', priority: 5 },
  STREAK_LOSS: { mood: 'sad', priority: 6 },
  LOST_LAST: { mood: 'sad', priority: 6 },
  RARE_REVEAL: { mood: 'wow', priority: 7 },
  STREAK_WIN: { mood: 'happy', priority: 8 },
  INTEREST: { mood: 'happy', priority: 8 },
  SHOP_OPEN: { mood: 'idle', priority: 8 },
  IDLE: { mood: 'sleepy', priority: 9 },
};

const RARE_BUYS: ReadonlySet<Rarity> = new Set(['EPIC', 'LEGENDARY', 'GODLY', 'UNIQUE']);
const CHEAP_REFUND_GOLD = 2;
const STREAK_TO_MENTION = 2;

export function shopkeeperReaction(
  event: ShopkeeperEvent,
  { showing }: ShopkeeperContext,
): ShopkeeperReaction | undefined {
  const next = REACTIONS[event.kind];
  if (showing !== undefined && next.priority > REACTIONS[showing].priority) return undefined;
  return { mood: next.mood, lineKey: event.kind };
}

export function greetingEvent({ winStreak, lossStreak, lastIncome }: RunEconomy): ShopkeeperEvent {
  if (lossStreak >= STREAK_TO_MENTION) return { kind: 'STREAK_LOSS' };
  if (lossStreak === 1) return { kind: 'LOST_LAST' };
  if (winStreak >= STREAK_TO_MENTION) return { kind: 'STREAK_WIN' };
  if (lastIncome.interest > 0) return { kind: 'INTEREST' };
  return { kind: 'SHOP_OPEN' };
}

export function isBroke({ gold, shop }: RunState): boolean {
  return (
    gold < rollPrice(shop) &&
    shop.slots.every(({ offer }) => offer === undefined || gold < offer.price)
  );
}

function ownedCode(backpack: Backpack, id: InstanceId): ItemCode {
  const code =
    backpack.items.find(({ itemInstanceId }) => itemInstanceId === id)?.itemCode ??
    backpack.bags.find(({ bagInstanceId }) => bagInstanceId === id)?.bagCode ??
    backpack.storage.find(({ instanceId }) => instanceId === id)?.itemCode;
  if (code === undefined) throw new Error(`a SELL names ${id}, which the backpack lacks`);
  return code;
}

export function commandEvent(
  command: RunCommand,
  { run, catalog }: Board,
): ShopkeeperEvent | undefined {
  switch (command.kind) {
    case 'BUY': {
      const offer = run.shop.slots.find(
        ({ slotIndex }) => slotIndex === command.body.slotIndex,
      )?.offer;
      if (offer === undefined)
        throw new Error(`a BUY names slot ${command.body.slotIndex}, which is empty`);
      return { kind: RARE_BUYS.has(offer.rarity) ? 'BUY_RARE' : 'BUY' };
    }
    case 'SELL': {
      const refund = sellRefund(
        pieceDef(catalog, ownedCode(run.backpack, command.body.instanceId)),
      );
      return { kind: refund <= CHEAP_REFUND_GOLD ? 'SELL_CHEAP' : 'SELL' };
    }
    case 'ROLL':
      return { kind: run.shop.freeRolls > 0 ? 'ROLL_FREE' : 'ROLL' };
    case 'RESERVE':
      return command.body.reserved ? { kind: 'RESERVE' } : undefined;
    case 'PLACE_ITEM':
    case 'STORE_ITEM':
    case 'PLACE_BAG':
    case 'SET_LOCK':
      return undefined;
  }
}
