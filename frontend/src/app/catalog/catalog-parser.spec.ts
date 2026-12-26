import { ContractViolation } from '../api/json-reader';
import { catalogDocument, itemCode } from '../../testing/catalog-fixture';
import { parseCatalog, sellRefund } from './catalog-parser';

function withFirstItem(patch: Record<string, unknown>): unknown {
  const [first, ...rest] = catalogDocument.items;
  return { ...catalogDocument, items: [{ ...first, ...patch }, ...rest] };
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
    });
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

  it('rejects a tag outside the contract enum with the JSON path', () => {
    expect(() => parseCatalog(withFirstItem({ tags: ['CAT', 'LASER'] }))).toThrowError(
      new ContractViolation(
        '$.items[0].tags[1]',
        'one of CAT, WEAPON, FOOD, ARMOR, GEM, ACCESSORY, BAG',
        'LASER',
      ),
    );
  });

  it('rejects an item with no cells', () => {
    expect(() => parseCatalog(withFirstItem({ cells: [] }))).toThrowError(ContractViolation);
  });

  it('rejects a code that is not UPPER_SNAKE_CASE', () => {
    expect(() => parseCatalog(withFirstItem({ code: 'pop-cat' }))).toThrowError(ContractViolation);
  });

  it('rejects a document that is not an object', () => {
    expect(() => parseCatalog([])).toThrowError(ContractViolation);
  });
});
