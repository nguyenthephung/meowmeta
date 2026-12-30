import { ContractViolation } from './json-reader';
import { parseRunState, rollPrice } from './run-state';

function chaosRoundOne() {
  return {
    runId: '7f9a3c52-1d4e-4b8a-9c3f-2e6d8b1a0c47',
    classCode: 'CHAOS',
    round: 1,
    hearts: 5,
    trophies: 0,
    gold: 11,
    economy: { winStreak: 0, lossStreak: 3, lastIncome: { base: 10, interest: 2, streak: 1 } },
    status: 'IN_PROGRESS',
    phase: 'SHOP',
    backpack: {
      bags: [
        {
          bagInstanceId: 'bag00001',
          bagCode: 'STARTER_BACKPACK',
          anchor: { x: 2, y: 2 },
          rotation: 0,
        },
        {
          bagInstanceId: 'bag00002',
          bagCode: 'CHAOS_POTTY_BAG',
          anchor: { x: 6, y: 2 },
          rotation: 0,
        },
      ],
      items: [
        { itemInstanceId: 'item0001', itemCode: 'POP_CAT', anchor: { x: 6, y: 2 }, rotation: 0 },
        {
          itemInstanceId: 'item0002',
          itemCode: 'HONEYCOMB_SANDAL',
          anchor: { x: 7, y: 2 },
          rotation: 0,
        },
      ],
      storage: [{ instanceId: 'item0003', itemCode: 'DRIED_FISH' }],
      recipeLinks: [
        {
          recipeCode: 'POP_CAT_FLAMETHROWER',
          primaryInstanceId: 'item0001',
          secondaryInstanceId: 'item0004',
          color: 'GOLD',
          locked: false,
        },
      ],
    },
    shop: {
      slots: [
        {
          slotIndex: 0,
          reserved: false,
          offer: { itemCode: 'BIRD_EYE_CHILI', rarity: 'COMMON', price: 4, onSale: false },
        },
        {
          slotIndex: 1,
          reserved: true,
          offer: { itemCode: 'RUBY_GEM', rarity: 'RARE', price: 2, onSale: true },
        },
        { slotIndex: 2, reserved: false },
        {
          slotIndex: 3,
          reserved: false,
          offer: { itemCode: 'LEATHER_POUCH', rarity: 'COMMON', price: 4, onSale: false },
        },
        {
          slotIndex: 4,
          reserved: false,
          offer: { itemCode: 'DRIED_FISH', rarity: 'COMMON', price: 3, onSale: false },
        },
      ],
      rollCost: 2,
      freeRolls: 1,
    },
    buildStats: { dpsMilli: 2000, staminaUseMilliPerSec: 500, staminaRegenMilliPerSec: 1000 },
  };
}

function expectViolationAt(json: unknown, path: string): void {
  let thrown: unknown;
  try {
    parseRunState(json);
  } catch (error) {
    thrown = error;
  }
  expect(thrown).toBeInstanceOf(ContractViolation);
  expect(thrown).toMatchObject({ path });
}

describe('parseRunState', () => {
  it('reads a RunState of GET /api/runs/{runId}', () => {
    const json = chaosRoundOne();
    expect(parseRunState(json)).toEqual(json);
  });

  it('keeps a bought shop slot without an offer', () => {
    expect(parseRunState(chaosRoundOne()).shop.slots[2]).toEqual({ slotIndex: 2, reserved: false });
  });

  it('keeps the optional subclass fields when present', () => {
    const json = { ...chaosRoundOne(), subclassCode: 'PYRO_POP' };
    expect(parseRunState(json).subclassCode).toBe('PYRO_POP');
  });

  it('reads the 3 offered subclasses while the phase is SUBCLASS_SELECT', () => {
    const offer = ['ABYSSAL_CRY', 'NIGHT_OWL', 'FATIGUE_MONARCH'];
    const json = { ...chaosRoundOne(), round: 5, phase: 'SUBCLASS_SELECT', subclassOffer: offer };
    const run = parseRunState(json);
    expect(run.phase === 'SUBCLASS_SELECT' ? run.subclassOffer : undefined).toEqual(offer);
  });
  it('rejects SUBCLASS_SELECT without a subclassOffer of exactly 3 codes', () => {
    expectViolationAt({ ...chaosRoundOne(), phase: 'SUBCLASS_SELECT' }, '$.subclassOffer');
    expectViolationAt(
      { ...chaosRoundOne(), phase: 'SUBCLASS_SELECT', subclassOffer: ['NIGHT_OWL'] },
      '$.subclassOffer',
    );
    expectViolationAt(
      { ...chaosRoundOne(), phase: 'SUBCLASS_SELECT', subclassOffer: ['A', 'B', 'night_owl'] },
      '$.subclassOffer[2]',
    );
  });
  it('rejects a subclassOffer outside SUBCLASS_SELECT', () => {
    const subclassOffer = ['ABYSSAL_CRY', 'NIGHT_OWL', 'FATIGUE_MONARCH'];
    expectViolationAt({ ...chaosRoundOne(), subclassOffer }, '$.subclassOffer');
  });
  it('rejects a subclassCode outside the SubclassCode pattern', () => {
    expectViolationAt({ ...chaosRoundOne(), subclassCode: 'pyro-pop' }, '$.subclassCode');
  });
  it('reads the Victory choice and Survival phases', () => {
    const choosing = { ...chaosRoundOne(), round: 10, trophies: 10, phase: 'VICTORY_CHOICE' };
    expect(parseRunState(choosing).phase).toBe('VICTORY_CHOICE');
    const survival = { ...chaosRoundOne(), round: 11, trophies: 10, status: 'SURVIVAL' };
    expect(parseRunState(survival).status).toBe('SURVIVAL');
  });
  it('rejects a rotation that is not a quarter turn', () => {
    const json = chaosRoundOne();
    json.backpack.items[0].rotation = 45;
    expectViolationAt(json, '$.backpack.items[0].rotation');
  });

  it('rejects an anchor outside the 7x9 grid', () => {
    const json = chaosRoundOne();
    json.backpack.bags[1].anchor.x = 9;
    expectViolationAt(json, '$.backpack.bags[1].anchor.x');
  });

  it('rejects an instance id outside the contract pattern', () => {
    const json = chaosRoundOne();
    json.backpack.items[1].itemInstanceId = 'ITEM-2';
    expectViolationAt(json, '$.backpack.items[1].itemInstanceId');
  });

  it('rejects a runId that is not a UUID', () => {
    expectViolationAt({ ...chaosRoundOne(), runId: 'run-1' }, '$.runId');
  });

  it('rejects hearts above 5', () => {
    expectViolationAt({ ...chaosRoundOne(), hearts: 6 }, '$.hearts');
  });

  it('rejects an unknown run phase', () => {
    expectViolationAt({ ...chaosRoundOne(), phase: 'BATTLE' }, '$.phase');
  });

  it('rejects a missing buildStats', () => {
    const json: Partial<ReturnType<typeof chaosRoundOne>> = chaosRoundOne();
    delete json.buildStats;
    expectViolationAt(json, '$.buildStats');
  });

  it('rejects a shop that does not have exactly 5 slots', () => {
    const json = chaosRoundOne();
    json.shop.slots.pop();
    expectViolationAt(json, '$.shop.slots');
  });

  it('rejects a storage box above 12 entries', () => {
    const json = chaosRoundOne();
    json.backpack.storage = Array.from({ length: 13 }, (_, index) => ({
      instanceId: `stored${String(index).padStart(4, '0')}`,
      itemCode: 'DRIED_FISH',
    }));
    expectViolationAt(json, '$.backpack.storage');
  });

  it('rejects a missing economy', () => {
    const json: Partial<ReturnType<typeof chaosRoundOne>> = chaosRoundOne();
    delete json.economy;
    expectViolationAt(json, '$.economy');
  });
  it('rejects a negative streak income', () => {
    const json = chaosRoundOne();
    json.economy.lastIncome.streak = -1;
    expectViolationAt(json, '$.economy.lastIncome.streak');
  });
  it('rejects more than 1 free roll', () => {
    const json = chaosRoundOne();
    json.shop.freeRolls = 2;
    expectViolationAt(json, '$.shop.freeRolls');
  });
  it('rejects a non-integer gold amount', () => {
    expectViolationAt({ ...chaosRoundOne(), gold: 11.5 }, '$.gold');
  });
});
describe('rollPrice', () => {
  it('is 0 while a free roll is left, otherwise rollCost', () => {
    const shop = parseRunState(chaosRoundOne()).shop;
    expect(rollPrice(shop)).toBe(0);
    expect(rollPrice({ ...shop, freeRolls: 0 })).toBe(2);
  });
});
