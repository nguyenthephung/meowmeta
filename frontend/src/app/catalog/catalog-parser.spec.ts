import { ContractViolation } from '../api/json-reader';
import { catalogDocument, catalogItem, itemCode } from '../../testing/catalog-fixture';
import { damageDelivery, damageVisual, parseCatalog, sellRefund } from './catalog-parser';

function withFirstItem(patch: Record<string, unknown>): unknown {
  const [first, ...rest] = catalogDocument.items;
  return { ...catalogDocument, items: [{ ...first, ...patch }, ...rest] };
}
function withFirstRecipe(patch: Record<string, unknown>): unknown {
  const [first, ...rest] = catalogDocument.recipes;
  return { ...catalogDocument, recipes: [{ ...first, ...patch }, ...rest] };
}

describe('parseCatalog', () => {
  const catalog = parseCatalog(catalogDocument);

  it('indexes every item and bag of GET /api/catalog by ItemCode', () => {
    expect(catalog.items.size).toBe(catalogDocument.items.length);
    expect(catalog.bags.size).toBe(catalogDocument.bags.length);
  });

  it('keeps the shape, tags, rarity, name, price and star slots of an item', () => {
    expect(catalog.items.get(itemCode('POP_CAT'))).toEqual({
      kind: 'ITEM',
      code: 'POP_CAT',
      name: { vi: 'Pop Cat', en: 'Pop Cat' },
      tags: ['CAT', 'WEAPON'],
      material: 'CAT',
      rarity: 'COMMON',
      price: 4,
      sellRefundPermille: 500,
      cells: [
        { dx: 0, dy: 0 },
        { dx: 0, dy: 1 },
      ],
      starSlots: [
        { dx: -1, dy: 0, accepts: ['FOOD'] },
        { dx: 1, dy: 0, accepts: ['FOOD'] },
        { dx: -1, dy: 1, accepts: ['FOOD'] },
        { dx: 1, dy: 1, accepts: ['FOOD'] },
      ],
      cooldownMs: 2000,
      staminaCostMilli: 800,
      effects: [
        {
          trigger: { type: 'ON_COOLDOWN' },
          actions: [{ type: 'DAMAGE', min: 3, max: 5, delivery: 'RANGED' }],
        },
        {
          trigger: { type: 'PASSIVE' },
          actions: [
            { type: 'SPEED_MODIFIER', target: 'THIS_ITEM', permille: 100, perStarMatch: true },
          ],
        },
      ],
      fx: {
        style: 'BUBBLE',
        color: '#ead4aa',
        size: 'SMALL',
        voice: { wave: 'SINE', pitchHz: 880, durationMs: 60 },
      },
    });
  });
  it('reads the fx of every catalog item (GDD Phụ lục D)', () => {
    const missing = [...catalog.items.values()].filter(({ fx }) => fx === undefined);
    expect(missing.map(({ code }) => code)).toEqual([]);
  });
  it('reads an item without fx as having none, as the schema allows', () => {
    const [first, ...rest] = catalogDocument.items;
    const bare = Object.fromEntries(Object.entries(first ?? {}).filter(([key]) => key !== 'fx'));
    const parsed = parseCatalog({ ...catalogDocument, items: [bare, ...rest] });
    expect(parsed.items.get(itemCode('POP_CAT'))?.fx).toBeUndefined();
  });
  it('rejects an fx colour outside Endesga 32 and a pitch outside 40–2000 Hz with the JSON path', () => {
    const fx = catalogDocument.items[0]?.fx;
    expect(() => parseCatalog(withFirstItem({ fx: { ...fx, color: '#123456' } }))).toThrowError(
      /^\$\.items\[0\]\.fx\.color: /,
    );
    const voice = { wave: 'SINE', pitchHz: 2001, durationMs: 60 };
    expect(() => parseCatalog(withFirstItem({ fx: { ...fx, voice } }))).toThrowError(
      /^\$\.items\[0\]\.fx\.voice\.pitchHz: /,
    );
  });
  it('keeps the trigger, conditions, star tag and actions of every effect', () => {
    expect(catalog.items.get(itemCode('RUBY_GEM'))?.effects[1]).toEqual({
      starTag: 'ARMOR',
      trigger: { type: 'EVERY_MS', intervalMs: 4000 },
      actions: [{ type: 'HEAL', amount: 3 }],
    });
    expect(catalog.items.get(itemCode('HONEYCOMB_SANDAL'))?.effects[1]?.conditions).toEqual([
      { type: 'CHANCE', permille: 200 },
    ]);
    expect(catalog.bags.get(itemCode('STARTER_BACKPACK'))?.effects).toEqual([]);
  });
  it('rejects an action type outside the effect schema', () => {
    const effects = [{ trigger: { type: 'PASSIVE' }, actions: [{ type: 'LASER' }] }];
    expect(() => parseCatalog(withFirstItem({ effects }))).toThrowError(
      /^\$\.items\[0\]\.effects\[0\]\.actions\[0\]\.type: expected one of DAMAGE, .*, got "LASER"$/,
    );
  });
  it('rejects a DAMAGE action whose min exceeds max', () => {
    const effects = [
      {
        trigger: { type: 'ON_COOLDOWN' },
        actions: [{ type: 'DAMAGE', min: 5, max: 3, delivery: 'MELEE' }],
      },
    ];
    expect(() => parseCatalog(withFirstItem({ effects }))).toThrowError(ContractViolation);
  });
  it('reads the MELEE or RANGED delivery of every DAMAGE action in the catalog', () => {
    const documented: readonly {
      readonly code: string;
      readonly effects: readonly { readonly actions: readonly Record<string, unknown>[] }[];
    }[] = catalogDocument.items;
    const deliveries = documented.flatMap(({ code, effects }) =>
      effects
        .flatMap(({ actions }) => actions)
        .filter((action) => action['type'] === 'DAMAGE')
        .map((action) => [code, action['delivery']] as const),
    );
    expect(deliveries.length).toBeGreaterThan(0);
    for (const [code, delivery] of deliveries) {
      expect(damageDelivery(catalogItem(code)), code).toBe(delivery);
    }
    expect(damageDelivery(catalogItem('POP_CAT'))).toBe('RANGED');
    expect(damageDelivery(catalogItem('HONEYCOMB_SANDAL'))).toBe('MELEE');
    expect(damageDelivery(catalogItem('BANANA_CAT'))).toBeUndefined();
  });
  it('rejects an item whose DAMAGE actions disagree on delivery', () => {
    const effects = [
      {
        trigger: { type: 'ON_COOLDOWN' },
        actions: [{ type: 'DAMAGE', min: 3, max: 5, delivery: 'MELEE' }],
      },
      {
        trigger: { type: 'ON_COOLDOWN' },
        actions: [{ type: 'DAMAGE', min: 1, max: 2, delivery: 'RANGED' }],
      },
    ];
    expect(() => parseCatalog(withFirstItem({ effects }))).toThrowError(
      new ContractViolation('$.items[0].effects', 'DAMAGE actions sharing one delivery', [
        'MELEE',
        'RANGED',
      ]),
    );
  });
  it('reads the LASER or LIGHTNING beam of the declared beam items and none elsewhere (GDD 7.1 "Canvas VFX")', () => {
    const beams = new Map([
      ['NYAN_CAT', 'LASER'],
      ['GALAXY_NYAN_CAT', 'LASER'],
      ['OVERCLOCKER', 'LASER'],
      ['SCOOTER_EXHAUST_L', 'LASER'],
      ['NITRO_EXHAUST_BAZOOKA_L', 'LASER'],
      ['ELECTRIC_FEATHER_DUSTER', 'LIGHTNING'],
      ['MECHANICAL_KEYBOARD', 'LIGHTNING'],
      ['GODLY_GAMING_GEAR', 'LIGHTNING'],
      ['DRIFT_KING', 'LIGHTNING'],
    ]);
    for (const [code, item] of catalog.items) {
      expect(damageVisual(item), code).toBe(beams.get(code));
    }
  });
  it('rejects a DAMAGE visual outside LASER and LIGHTNING', () => {
    const effects = [
      {
        trigger: { type: 'ON_COOLDOWN' },
        actions: [{ type: 'DAMAGE', min: 3, max: 5, delivery: 'RANGED', visual: 'PLASMA' }],
      },
    ];
    expect(() => parseCatalog(withFirstItem({ effects }))).toThrowError(
      /^\$\.items\[0\]\.effects\[0\]\.actions\[0\]\.visual: /,
    );
  });
  it('rejects a DAMAGE action without a delivery', () => {
    const effects = [
      { trigger: { type: 'ON_COOLDOWN' }, actions: [{ type: 'DAMAGE', min: 3, max: 5 }] },
    ];
    expect(() => parseCatalog(withFirstItem({ effects }))).toThrowError(
      /^\$\.items\[0\]\.effects\[0\]\.actions\[0\]\.delivery: /,
    );
  });
  it('links every recipe of catalog/recipes.json to its catalog items, in file order', () => {
    expect(catalog.recipes.map((recipe) => recipe.code)).toEqual(
      catalogDocument.recipes.map((recipe) => recipe.code),
    );
    const [first] = catalog.recipes;
    expect(first?.primary.code).toBe('POP_CAT');
    expect(first?.secondary.name.vi).toBe('Ớt Chỉ Thiên');
    expect(first?.result.code).toBe('POP_CAT_FLAMETHROWER');
  });
  it.each(['primary', 'secondary', 'result'])(
    'rejects a recipe whose %s is not an item of the catalog',
    (field) => {
      expect(() => parseCatalog(withFirstRecipe({ [field]: 'NOT_IN_CATALOG' }))).toThrowError(
        new ContractViolation(`$.recipes[0].${field}`, 'an item code of $.items', 'NOT_IN_CATALOG'),
      );
    },
  );
  it('rejects a recipe ingredient that is a bag', () => {
    expect(() => parseCatalog(withFirstRecipe({ secondary: 'LEATHER_POUCH' }))).toThrowError(
      ContractViolation,
    );
  });
  it('reads an item without cooldownMs as having no cooldown', () => {
    expect(catalog.items.get(itemCode('MOTORBIKE_HELMET'))).not.toHaveProperty('cooldownMs');
  });

  it('reads an item without starSlots as having none', () => {
    expect(catalog.items.get(itemCode('BELUGA'))?.starSlots).toEqual([]);
  });

  it('keeps the shape, rarity, name and Bag Mode flags of a bag', () => {
    expect(catalog.bags.get(itemCode('STARTER_BACKPACK'))).toMatchObject({
      kind: 'BAG',
      code: 'STARTER_BACKPACK',
      rarity: 'COMMON',
      price: 0,
      sellable: false,
      movable: true,
    });
    expect(catalog.bags.get(itemCode('STARTER_BACKPACK'))?.cells).toHaveLength(12);
  });

  it('refunds floor(price × sellRefundPermille / 1000), 50% by default and for bags (GDD 2.5)', () => {
    const refundOf = (code: string) => {
      const piece = catalog.piece(itemCode(code));
      if (piece === undefined) throw new Error(code);
      return sellRefund(piece);
    };
    expect(refundOf('BELUGA')).toBe(2);
    expect(refundOf('PIGGY_BANK')).toBe(4);
    expect(refundOf('LEATHER_POUCH')).toBe(2);
    expect(refundOf('BELT_POUCH')).toBe(1);
  });

  it('looks up a shop or storage code among items and bags', () => {
    expect(catalog.piece(itemCode('LEATHER_POUCH'))?.kind).toBe('BAG');
    expect(catalog.piece(itemCode('DRIED_FISH'))?.kind).toBe('ITEM');
    expect(catalog.piece(itemCode('NOT_IN_CATALOG'))).toBeUndefined();
  });

  it('names every class', () => {
    expect(catalog.classes.get('CHAOS')?.name.vi).toBe('Tổ Lái');
    expect(catalog.classes.size).toBe(4);
  });

  it('resolves the starter Bag and starter items of a class, and reads the rules the class screen shows', () => {
    const tech = catalog.classes.get('TECH');
    expect(tech?.starterBag).toBe(catalog.bags.get(itemCode('TECH_CHARGER_BACKPACK')));
    expect(tech?.starterItems.map(({ code }) => code)).toEqual([
      'HUH_CAT',
      'DRIED_FISH',
      'FEATHER_DUSTER',
    ]);
    expect(catalog.rules).toEqual({
      heroHp: { base: 90 },
      roundGold: { base: 6, roundCap: 4 },
      interest: { cap: 0, classCap: new Map([['RICH', 3]]) },
      rollCost: { base: 2, step: 1, cap: 6 },
    });
  });

  it('rejects a class whose starter Bag or starter item is not in the catalog, and a classCap for an unknown class', () => {
    const [first, ...rest] = catalogDocument.classes;
    const withFirstClass = (patch: object) => ({
      ...catalogDocument,
      classes: [{ ...first, ...patch }, ...rest],
    });
    expect(() => parseCatalog(withFirstClass({ starterBag: 'POP_CAT' }))).toThrowError(
      new ContractViolation('$.classes[0].starterBag', 'a bag code of $.bags', 'POP_CAT'),
    );
    expect(() => parseCatalog(withFirstClass({ starterItems: ['NOT_AN_ITEM'] }))).toThrowError(
      new ContractViolation(
        '$.classes[0].starterItems[0]',
        'an item code of $.items',
        'NOT_AN_ITEM',
      ),
    );
    const { rules } = catalogDocument;
    const interest = { ...rules.economy.interest, classCap: { BOSS: 9 } };
    expect(() =>
      parseCatalog({
        ...catalogDocument,
        rules: { ...rules, economy: { ...rules.economy, interest } },
      }),
    ).toThrowError(ContractViolation);
  });

  it('rejects a tag outside the contract enum with the JSON path', () => {
    expect(() => parseCatalog(withFirstItem({ tags: ['CAT', 'LASER'] }))).toThrowError(
      new ContractViolation(
        '$.items[0].tags[1]',
        'one of CAT, WEAPON, FOOD, ARMOR, GEM, ACCESSORY, BAG',
        'LASER',
      ),
    );
  });

  it('reads the material of every item and bag (GDD Phụ lục D)', () => {
    for (const { code, material } of [...catalogDocument.items, ...catalogDocument.bags]) {
      expect(catalog.piece(itemCode(code))?.material, code).toBe(material);
    }
    expect(catalog.items.get(itemCode('DRIED_FISH'))?.material).toBe('FOOD');
    expect(catalog.bags.get(itemCode('STARTER_BACKPACK'))?.material).toBe('CLOTH');
  });
  it('rejects an item without a material and one outside the contract enum', () => {
    expect(() => parseCatalog(withFirstItem({ material: undefined }))).toThrowError(
      ContractViolation,
    );
    expect(() => parseCatalog(withFirstItem({ material: 'PLASTIC' }))).toThrowError(
      new ContractViolation(
        '$.items[0].material',
        'one of METAL, CLOTH, LEATHER, PAPER, WOOD, GLASS, CERAMIC, FOOD, CAT',
        'PLASTIC',
      ),
    );
  });
  it('rejects a bag made of anything but CLOTH or LEATHER', () => {
    const [first, ...rest] = catalogDocument.bags;
    const metalBag = { ...catalogDocument, bags: [{ ...first, material: 'METAL' }, ...rest] };
    expect(() => parseCatalog(metalBag)).toThrowError(
      new ContractViolation('$.bags[0].material', 'one of CLOTH, LEATHER', 'METAL'),
    );
  });
  it('rejects an item with no cells', () => {
    expect(() => parseCatalog(withFirstItem({ cells: [] }))).toThrowError(ContractViolation);
  });

  it('rejects a code that is not UPPER_SNAKE_CASE', () => {
    expect(() => parseCatalog(withFirstItem({ code: 'pop-cat' }))).toThrowError(ContractViolation);
  });

  it('parses the Subclass relic DSL: new triggers, own-item targets, tag filters and status scaling', () => {
    expect(catalog.items.get(itemCode('PYRO_CAT'))?.effects).toEqual([
      {
        trigger: { type: 'ON_CRIT' },
        actions: [{ type: 'APPLY_STATUS', status: 'BURN', stacks: 2 }],
      },
      {
        trigger: { type: 'PASSIVE' },
        actions: [
          {
            type: 'DAMAGE_AMPLIFY',
            target: 'OWN_ITEMS',
            targetTags: ['WEAPON', 'CAT'],
            permille: 180,
            perStatusStacks: { hero: 'ENEMY', status: 'BURN', stacks: 5 },
          },
        ],
      },
    ]);
    expect(catalog.items.get(itemCode('SHARK_TYCOON'))?.effects[0]?.actions).toEqual([
      { type: 'GAIN_STATUS', status: 'BLOCK', stacks: 3, perGoldHeld: 2, maxStacks: 45 },
    ]);
    expect(catalog.items.get(itemCode('OVERCLOCKER'))?.effects[1]?.trigger).toEqual({
      type: 'ON_OWN_ITEM_TRIGGERED',
      scope: 'OWN_ITEMS',
    });
  });
  it('rejects maxStacks on a GAIN_STATUS without perGoldHeld', () => {
    const effects = [
      {
        trigger: { type: 'BATTLE_START' },
        actions: [{ type: 'GAIN_STATUS', status: 'BLOCK', stacks: 3, maxStacks: 45 }],
      },
    ];
    expect(() => parseCatalog(withFirstItem({ effects }))).toThrowError(
      /^\$\.items\[0\]\.effects\[0\]\.actions\[0\]\.maxStacks: expected maxStacks only with perGoldHeld/,
    );
  });
  it('rejects ENEMY_STATUS_TICK_INTERVAL for a status other than POISON', () => {
    const effects = [
      {
        trigger: { type: 'PASSIVE' },
        actions: [{ type: 'ENEMY_STATUS_TICK_INTERVAL', status: 'BURN', intervalMs: 1500 }],
      },
    ];
    expect(() => parseCatalog(withFirstItem({ effects }))).toThrowError(
      /^\$\.items\[0\]\.effects\[0\]\.actions\[0\]\.status: expected one of POISON/,
    );
  });
  it('rejects a document that is not an object', () => {
    expect(() => parseCatalog([])).toThrowError(ContractViolation);
  });
});
