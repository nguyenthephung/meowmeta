import { instanceId, itemCode, realCatalog } from '../../../testing/catalog-fixture';
import type { Backpack } from '../../api/run-state';
import { craftPartners, projectedCraftLines } from './craft-hint';

function backpackOf(
  items: { id: string; code: string; x: number; y: number }[],
  storage: { id: string; code: string }[] = [],
): Pick<Backpack, 'items' | 'storage'> {
  return {
    items: items.map(({ id, code, x, y }) => ({
      itemInstanceId: instanceId(id),
      itemCode: itemCode(code),
      anchor: { x, y },
      rotation: 0,
    })),
    storage: storage.map(({ id, code }) => ({
      instanceId: instanceId(id),
      itemCode: itemCode(code),
    })),
  };
}

describe('craftPartners', () => {
  it('flags grid and storage partners as undiscovered or discovered for the held item', () => {
    const backpack = backpackOf(
      [
        { id: 'item0001', code: 'POP_CAT', x: 6, y: 2 },
        { id: 'item0002', code: 'HONEYCOMB_SANDAL', x: 7, y: 2 },
      ],
      [{ id: 'stor0001', code: 'SIZZLING_BANH_MI' }],
    );
    const partners = craftPartners(
      itemCode('BIRD_EYE_CHILI'),
      backpack,
      realCatalog.recipes,
      new Set(['POP_CAT_FLAMETHROWER']),
    );
    expect([...partners.grid.entries()]).toEqual([[instanceId('item0001'), 'discovered']]);
    expect([...partners.storage.entries()]).toEqual([[instanceId('stor0001'), 'undiscovered']]);
  });

  it('returns empty maps when the held item has no recipe with any owned partner', () => {
    const backpack = backpackOf([{ id: 'item0001', code: 'HONEYCOMB_SANDAL', x: 7, y: 2 }]);
    const partners = craftPartners(
      itemCode('DRIED_FISH'),
      backpack,
      realCatalog.recipes,
      new Set(),
    );
    expect(partners.grid.size).toBe(0);
    expect(partners.storage.size).toBe(0);
  });
});

describe('projectedCraftLines', () => {
  const items = [
    {
      id: instanceId('item0001'),
      cells: [
        { x: 6, y: 2 },
        { x: 6, y: 3 },
      ],
      box: { x: 6, y: 2, width: 1, height: 2 },
    },
  ];
  const partners = new Map([[instanceId('item0001'), 'undiscovered' as const]]);

  it('draws a projected line when the valid ghost is orthogonally adjacent to a partner', () => {
    const lines = projectedCraftLines([{ x: 5, y: 2 }], items, partners);
    expect(lines).toEqual([
      {
        key: 'ghost>item0001',
        targetId: instanceId('item0001'),
        from: { x: 5.5, y: 2.5 },
        to: { x: 6.5, y: 3 },
        kind: 'undiscovered',
      },
    ]);
  });

  it('draws no line when the ghost is only diagonal or separated from the partner', () => {
    expect(projectedCraftLines([{ x: 5, y: 1 }], items, partners)).toEqual([]);
    expect(projectedCraftLines([{ x: 4, y: 2 }], items, partners)).toEqual([]);
  });

  it('draws no line to a partner that the ghost would swap out', () => {
    expect(projectedCraftLines([{ x: 6, y: 2 }], items, partners, instanceId('item0001'))).toEqual(
      [],
    );
  });
});
