import { catalogBag, catalogItem, instanceId } from '../../testing/catalog-fixture';
import {
  buildGridLayout,
  classifyBagDrop,
  classifyDrop,
  isBagEmpty,
  type LayoutItem,
} from './placement';
import type { GridPoint, Placement, Rotation } from './polyomino';

function bag(code: string, anchor: GridPoint): Placement {
  return { cells: catalogBag(code).cells, rotation: 0, anchor };
}

function item(id: string, code: string, anchor: GridPoint, rotation: Rotation = 0): LayoutItem {
  const def = catalogItem(code);
  return {
    id: instanceId(id),
    cells: def.cells,
    rotation,
    anchor,
    tags: def.tags,
    starSlots: def.starSlots,
  };
}

function held(code: string, anchor: GridPoint, rotation: Rotation = 0): Placement {
  return { cells: catalogItem(code).cells, rotation, anchor };
}

const starterBags = [
  bag('STARTER_BACKPACK', { x: 2, y: 2 }),
  bag('CHAOS_POTTY_BAG', { x: 6, y: 2 }),
];
const popCat = item('popcat01', 'POP_CAT', { x: 6, y: 2 });
const sandal = item('sandal01', 'HONEYCOMB_SANDAL', { x: 7, y: 2 });
const chaosStart = buildGridLayout({ bags: starterBags, items: [popCat, sandal] });

describe('buildGridLayout', () => {
  it('opens exactly the cells the bags cover', () => {
    expect(chaosStart.openCells.size).toBe(12 + 4);
    expect(chaosStart.openCells.has('2,2')).toBe(true);
    expect(chaosStart.openCells.has('7,3')).toBe(true);
    expect(chaosStart.openCells.has('1,2')).toBe(false);
  });

  it('maps every item cell to its occupant', () => {
    expect(chaosStart.occupants.get('6,3')).toBe(popCat);
    expect(chaosStart.occupants.get('7,3')).toBe(sandal);
    expect(chaosStart.occupants.has('5,2')).toBe(false);
  });

  it('rejects two items on one cell, which no RunState or star preview may hold', () => {
    const helmet = item('helmet01', 'MOTORBIKE_HELMET', { x: 6, y: 2 });
    expect(() => buildGridLayout({ bags: starterBags, items: [popCat, helmet] })).toThrow(
      'helmet01 overlaps popcat01 at cell 6,2',
    );
  });
});

describe('classifyDrop (STATECHART 2)', () => {
  it('places an item that covers 0 items on open cells', () => {
    expect(classifyDrop(chaosStart, held('BELUGA', { x: 3, y: 2 }))).toEqual({ kind: 'PLACE' });
  });

  it('auto-swaps when the item covers exactly 1 item', () => {
    expect(classifyDrop(chaosStart, held('BELUGA', { x: 6, y: 3 }))).toEqual({
      kind: 'SWAP',
      displaced: popCat.id,
    });
  });

  it('auto-swaps when a 2x2 covers two cells of the same single item', () => {
    expect(classifyDrop(chaosStart, held('MOTORBIKE_HELMET', { x: 5, y: 2 }))).toEqual({
      kind: 'SWAP',
      displaced: popCat.id,
    });
  });

  it('snaps back when the item covers 2 or more items', () => {
    expect(classifyDrop(chaosStart, held('MOTORBIKE_HELMET', { x: 6, y: 2 }))).toEqual({
      kind: 'SNAP_BACK',
      reason: 'PLACEMENT_OVERLAPS_MULTIPLE',
    });
  });

  it('snaps back when any cell is locked', () => {
    expect(classifyDrop(chaosStart, held('BELUGA', { x: 0, y: 0 }))).toEqual({
      kind: 'SNAP_BACK',
      reason: 'PLACEMENT_ON_LOCKED_CELL',
    });
    expect(classifyDrop(chaosStart, held('MOTORBIKE_HELMET', { x: 1, y: 2 }))).toEqual({
      kind: 'SNAP_BACK',
      reason: 'PLACEMENT_ON_LOCKED_CELL',
    });
  });

  it('snaps back off the grid before checking locked cells', () => {
    expect(classifyDrop(chaosStart, held('PIXEL_PIG_SPEAR', { x: 8, y: 5 }))).toEqual({
      kind: 'SNAP_BACK',
      reason: 'PLACEMENT_OUT_OF_BOUNDS',
    });
  });

  it('checks the rotated cells of a held item', () => {
    const withoutPopCat = buildGridLayout({ bags: starterBags, items: [sandal] });
    expect(classifyDrop(withoutPopCat, held('POP_CAT', { x: 6, y: 2 }, 90))).toEqual({
      kind: 'SWAP',
      displaced: sandal.id,
    });
    expect(classifyDrop(withoutPopCat, held('POP_CAT', { x: 4, y: 4 }, 90))).toEqual({
      kind: 'PLACE',
    });
    expect(classifyDrop(withoutPopCat, held('POP_CAT', { x: 5, y: 4 }, 0))).toEqual({
      kind: 'SNAP_BACK',
      reason: 'PLACEMENT_ON_LOCKED_CELL',
    });
  });
});

describe('classifyBagDrop (D3 Bag Mode)', () => {
  const [starter, classBag] = starterBags;

  it('places a bag fully on the grid that covers no other bag, reusing its own old cells', () => {
    expect(
      classifyBagDrop([classBag], { ...starter, rotation: 90, anchor: { x: 2, y: 1 } }),
    ).toEqual({
      kind: 'PLACE',
    });
    expect(classifyBagDrop([classBag], starter)).toEqual({ kind: 'PLACE' });
  });

  it('snaps back off the grid before checking other bags', () => {
    expect(classifyBagDrop([classBag], { ...starter, anchor: { x: 6, y: 5 } })).toEqual({
      kind: 'SNAP_BACK',
      reason: 'PLACEMENT_OUT_OF_BOUNDS',
    });
  });

  it('snaps back over another bag', () => {
    expect(classifyBagDrop([classBag], { ...starter, anchor: { x: 4, y: 2 } })).toEqual({
      kind: 'SNAP_BACK',
      reason: 'PLACEMENT_OVERLAPS_BAG',
    });
  });
});

describe('isBagEmpty', () => {
  it('is true only when no item covers a cell of the bag', () => {
    const [starter, classBag] = starterBags;
    expect(isBagEmpty(chaosStart, starter)).toBe(true);
    expect(isBagEmpty(chaosStart, classBag)).toBe(false);
  });
});
