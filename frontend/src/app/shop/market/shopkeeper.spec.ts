import type { RunId } from '../../api/contract';
import type { RunCommand } from '../../api/run-command';
import { instanceId, realCatalog } from '../../../testing/catalog-fixture';
import {
  CHAOS_OFFERS,
  RUN_ID,
  chaosRun,
  type RunDocumentPatch,
} from '../../../testing/run-fixture';
import { ContractViolation } from '../../api/json-reader';
import linesVi from '../../i18n/shopkeeper-lines.vi.json';
import {
  LINE_KEYS,
  commandEvent,
  greetingEvent,
  isBroke,
  shopkeeperReaction,
  type LineKey,
  type ShopkeeperEvent,
  type ShopkeeperMood,
} from './shopkeeper';
import { SHOPKEEPER_LINES, parseShopkeeperLines, shopkeeperLine } from './shopkeeper-lines';

const NOTHING_SHOWING = { showing: undefined };

type Offer = NonNullable<RunDocumentPatch['offers']>[number];

function firstOffer(offer: Offer): readonly Offer[] {
  return [offer, ...CHAOS_OFFERS.slice(1)];
}

function cue(kind: Exclude<LineKey, 'RECIPE_HINT'>): ShopkeeperEvent {
  return { kind };
}

const HINT: ShopkeeperEvent = {
  kind: 'RECIPE_HINT',
  ingredientName: 'Pop Cat',
  resultName: undefined,
};
const NAMED_HINT: ShopkeeperEvent = { ...HINT, resultName: 'Pop Cat Phun Lửa' };

function eventOf(kind: LineKey): ShopkeeperEvent {
  return kind === 'RECIPE_HINT' ? HINT : cue(kind);
}

describe('shopkeeperReaction', () => {
  it.each<[LineKey, ShopkeeperMood]>([
    ['NOT_ENOUGH_GOLD', 'angry'],
    ['ROLL_REFUSED', 'angry'],
    ['BROKE', 'sad'],
    ['BUY_RARE', 'wow'],
    ['BUY', 'happy'],
    ['ROLL', 'sweep'],
    ['ROLL_FREE', 'happy'],
    ['SELL', 'happy'],
    ['SELL_CHEAP', 'shrug'],
    ['RESERVE', 'happy'],
    ['RARE_REVEAL', 'wow'],
    ['RECIPE_HINT', 'whisper'],
    ['STREAK_LOSS', 'sad'],
    ['STREAK_WIN', 'happy'],
    ['INTEREST', 'happy'],
    ['SHOP_OPEN', 'idle'],
    ['IDLE', 'sleepy'],
  ])('%s shows %s under its own line key', (kind, mood) => {
    expect(shopkeeperReaction(eventOf(kind), NOTHING_SHOWING)).toEqual({ mood, lineKey: kind });
  });

  it('lets a higher priority event replace the one showing', () => {
    expect(shopkeeperReaction(cue('BROKE'), { showing: 'BUY' })).toEqual({
      mood: 'sad',
      lineKey: 'BROKE',
    });
    expect(shopkeeperReaction(cue('NOT_ENOUGH_GOLD'), { showing: 'BROKE' })?.mood).toBe('angry');
    expect(shopkeeperReaction(HINT, { showing: 'SHOP_OPEN' })?.mood).toBe('whisper');
  });

  it('drops a lower priority event while a higher one shows', () => {
    expect(shopkeeperReaction(cue('BUY'), { showing: 'BROKE' })).toBeUndefined();
    expect(shopkeeperReaction(HINT, { showing: 'ROLL' })).toBeUndefined();
    expect(shopkeeperReaction(cue('IDLE'), { showing: 'SHOP_OPEN' })).toBeUndefined();
  });

  it('ranks every event by the GDD 7.1.1 priority table, 1 highest', () => {
    const priority: Readonly<Record<LineKey, number>> = {
      NOT_ENOUGH_GOLD: 1,
      ROLL_REFUSED: 1,
      BROKE: 2,
      BUY_RARE: 3,
      BUY: 4,
      ROLL: 4,
      ROLL_FREE: 4,
      SELL: 4,
      SELL_CHEAP: 4,
      RESERVE: 4,
      RECIPE_HINT: 5,
      STREAK_LOSS: 6,
      LOST_LAST: 6,
      RARE_REVEAL: 7,
      STREAK_WIN: 8,
      INTEREST: 8,
      SHOP_OPEN: 8,
      IDLE: 9,
    };
    const keys = Object.keys(priority) as LineKey[];
    for (const showing of keys) {
      for (const next of keys) {
        const shown = shopkeeperReaction(eventOf(next), { showing }) !== undefined;
        expect(shown, `${next} over ${showing}`).toBe(priority[next] <= priority[showing]);
      }
    }
  });

  it('lets the newer of two equal priority events win', () => {
    expect(shopkeeperReaction(cue('ROLL'), { showing: 'BUY' })?.mood).toBe('sweep');
    expect(shopkeeperReaction(cue('ROLL_REFUSED'), { showing: 'NOT_ENOUGH_GOLD' })?.lineKey).toBe(
      'ROLL_REFUSED',
    );
  });
});

describe('greetingEvent', () => {
  const economy = (winStreak: number, lossStreak: number, interest: number) =>
    chaosRun({ economy: { winStreak, lossStreak, lastIncome: { base: 7, interest, streak: 0 } } })
      .economy;

  it('picks STREAK_LOSS, then LOST_LAST, then STREAK_WIN, then INTEREST, then SHOP_OPEN', () => {
    expect(greetingEvent(economy(0, 2, 1))).toEqual(cue('STREAK_LOSS'));
    expect(greetingEvent(economy(0, 1, 1))).toEqual(cue('LOST_LAST'));
    expect(greetingEvent(economy(3, 0, 1))).toEqual(cue('STREAK_WIN'));
    expect(greetingEvent(economy(1, 0, 1))).toEqual(cue('INTEREST'));
    expect(greetingEvent(economy(1, 0, 0))).toEqual(cue('SHOP_OPEN'));
    expect(greetingEvent(economy(0, 0, 0))).toEqual(cue('SHOP_OPEN'));
  });
});

describe('isBroke', () => {
  const broke = (patch: RunDocumentPatch) => isBroke(chaosRun(patch));

  it('is broke below rollCost with no free roll and every offer above the gold', () => {
    expect(broke({ gold: 1 })).toBe(true);
    expect(
      broke({ gold: 0, offers: [undefined, undefined, undefined, undefined, undefined] }),
    ).toBe(true);
  });

  it('is not broke with a free roll, enough for a Roll, or an offer it can pay', () => {
    expect(broke({ gold: 1, freeRolls: 1 })).toBe(false);
    expect(broke({ gold: 2 })).toBe(false);
    expect(
      broke({ gold: 1, offers: firstOffer({ code: 'RUBY_GEM', price: 1, onSale: true }) }),
    ).toBe(false);
  });
});

describe('commandEvent', () => {
  const board = (patch: RunDocumentPatch = {}) => ({ run: chaosRun(patch), catalog: realCatalog });
  const buy: RunCommand = { kind: 'BUY', body: { slotIndex: 0, destination: { type: 'STORAGE' } } };
  const sell = (id: string): RunCommand => ({
    kind: 'SELL',
    body: { instanceId: instanceId(id) },
  });

  it('tells a COMMON or RARE buy from an EPIC+ one by the offer rarity', () => {
    expect(commandEvent(buy, board())).toEqual(cue('BUY'));
    expect(
      commandEvent(
        buy,
        board({ offers: firstOffer({ code: 'DRIED_FISH', price: 3, rarity: 'RARE' }) }),
      ),
    ).toEqual(cue('BUY'));
    for (const rarity of ['EPIC', 'LEGENDARY', 'GODLY', 'UNIQUE']) {
      expect(
        commandEvent(buy, board({ offers: firstOffer({ code: 'DRIED_FISH', price: 3, rarity }) })),
      ).toEqual(cue('BUY_RARE'));
    }
  });

  it('calls a sale refunding 2g or less cheap and one above 2g a plain sale', () => {
    expect(commandEvent(sell('item0001'), board())).toEqual(cue('SELL_CHEAP'));
    const piggy = board({ storage: [{ id: 'stor0001', code: 'PIGGY_BANK' }] });
    expect(commandEvent(sell('stor0001'), piggy)).toEqual(cue('SELL'));
  });

  it('tells a paid Roll from a free one and reacts to turning Reserve on only', () => {
    expect(commandEvent({ kind: 'ROLL' }, board())).toEqual(cue('ROLL'));
    expect(commandEvent({ kind: 'ROLL' }, board({ freeRolls: 1 }))).toEqual(cue('ROLL_FREE'));
    const reserve = (reserved: boolean): RunCommand => ({
      kind: 'RESERVE',
      body: { slotIndex: 1, reserved },
    });
    expect(commandEvent(reserve(true), board())).toEqual(cue('RESERVE'));
    expect(commandEvent(reserve(false), board())).toBeUndefined();
  });

  it('has nothing to say about moving owned pieces', () => {
    const store: RunCommand = {
      kind: 'STORE_ITEM',
      body: { itemInstanceId: instanceId('item0001') },
    };
    expect(commandEvent(store, board())).toBeUndefined();
  });
});

describe('shopkeeperLine', () => {
  const seed = (actionCount: number, runId: RunId = RUN_ID) => ({ runId, round: 3, actionCount });
  const keys = LINE_KEYS;
  it('holds exactly the keys of ShopkeeperEvent in shopkeeper-lines.vi.json', () => {
    expect(Object.keys(linesVi).sort()).toEqual([...LINE_KEYS].sort());
    expect(parseShopkeeperLines(linesVi)).toEqual(SHOPKEEPER_LINES);
  });
  it('rejects a lines file with a key missing, a key too many, or fewer than 2 lines for a key', () => {
    const { LOST_LAST, ...missing } = linesVi;
    expect(() => parseShopkeeperLines(missing)).toThrowError(ContractViolation);
    expect(() => parseShopkeeperLines({ ...linesVi, BATTLE_WON: LOST_LAST })).toThrowError(
      new ContractViolation('$.BATTLE_WON', 'no such key', LOST_LAST),
    );
    expect(() =>
      parseShopkeeperLines({ ...linesVi, LOST_LAST: LOST_LAST.slice(0, 1) }),
    ).toThrowError(new ContractViolation('$.LOST_LAST', 'at least 2 lines', 1));
  });
  it('rejects a recipe hint without its placeholders', () => {
    const [hint] = linesVi.RECIPE_HINT;
    const broken = (patch: object) => ({
      ...linesVi,
      RECIPE_HINT: [{ ...hint, ...patch }, ...linesVi.RECIPE_HINT.slice(1)],
    });
    expect(() => parseShopkeeperLines(broken({ named: 'Ghép với {ingredient} đi' }))).toThrowError(
      ContractViolation,
    );
    expect(() => parseShopkeeperLines(broken({ unnamed: 'Ghép ra {result} đi' }))).toThrowError(
      ContractViolation,
    );
    expect(() =>
      parseShopkeeperLines(broken({ unnamed: 'Ghép với {ingredient} đi' })),
    ).toThrowError(ContractViolation);
  });

  it('gives the same line for the same run, round and action count', () => {
    for (const kind of keys) {
      expect(shopkeeperLine(eventOf(kind), seed(4))).toBe(shopkeeperLine(eventOf(kind), seed(4)));
    }
  });

  it('has at least 2 lines per key and varies them over the action count', () => {
    for (const kind of keys) {
      expect(SHOPKEEPER_LINES[kind].length, kind).toBeGreaterThanOrEqual(2);
      const said = new Set(
        Array.from({ length: 32 }, (_, count) => shopkeeperLine(eventOf(kind), seed(count))),
      );
      expect(said.size, kind).toBeGreaterThan(1);
    }
  });

  it.each<[LineKey, string]>([
    ['NOT_ENOUGH_GOLD', 'Ê, chưa trả tiền nha!'],
    ['BROKE', 'Hết tiền rồi hả con?'],
    ['SELL_CHEAP', 'Đồ này dì mua cho vui thôi'],
    ['SHOP_OPEN', 'Hàng mới về nè!'],
    ['STREAK_LOSS', 'Hàng mới về nè!'],
    ['LOST_LAST', 'Hàng mới về nè!'],
    ['STREAK_WIN', 'Hàng mới về nè!'],
    ['INTEREST', 'Hàng mới về nè!'],
  ])('every %s line says "%s"', (kind, phrase) => {
    for (let count = 0; count < 32; count++) {
      expect(shopkeeperLine(eventOf(kind), seed(count))).toContain(phrase);
    }
  });

  it('hints at crafting without naming the ingredient or result when undiscovered', () => {
    const said = Array.from({ length: 32 }, (_, count) => shopkeeperLine(HINT, seed(count)));
    for (const line of said) {
      expect(line).not.toContain('Pop Cat');
      expect(line).not.toContain('Phun Lửa');
    }
  });
  it('names the result in every hint line once the recipe is discovered', () => {
    const said = Array.from({ length: 32 }, (_, count) => shopkeeperLine(NAMED_HINT, seed(count)));
    for (const line of said) expect(line).toContain('Pop Cat Phun Lửa');
    expect(said).toContain('Món này ghép với Pop Cat ra Pop Cat Phun Lửa đó nghen');
  });
  it('ranks RARE_REVEAL below the Roll moods and STREAK_LOSS, above the other greetings', () => {
    expect(shopkeeperReaction(cue('RARE_REVEAL'), { showing: 'ROLL' })).toBeUndefined();
    expect(shopkeeperReaction(cue('RARE_REVEAL'), { showing: 'BUY_RARE' })).toBeUndefined();
    expect(shopkeeperReaction(cue('RARE_REVEAL'), { showing: 'SHOP_OPEN' })?.mood).toBe('wow');
  });
  it('keeps the sad loss-streak greeting over a RARE_REVEAL at Shop open', () => {
    const greeting = greetingEvent(
      chaosRun({
        economy: { winStreak: 0, lossStreak: 2, lastIncome: { base: 7, interest: 0, streak: 0 } },
      }).economy,
    );
    expect(greeting).toEqual(cue('STREAK_LOSS'));
    expect(shopkeeperReaction(cue('RARE_REVEAL'), { showing: 'STREAK_LOSS' })).toBeUndefined();
    expect(shopkeeperReaction(greeting, { showing: 'RARE_REVEAL' })).toEqual({
      mood: 'sad',
      lineKey: 'STREAK_LOSS',
    });
  });
});
