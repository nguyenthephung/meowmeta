import { catalogItem, realCatalog } from '../../testing/catalog-fixture';
import {
  anchorOf,
  carryAttached,
  clockwise,
  isOnGrid,
  placeAttached,
  placeShape,
  rotateShape,
  type Offset,
  type Rotation,
  type Shape,
} from './polyomino';

const catalogShapes = [...realCatalog.items.values(), ...realCatalog.bags.values()];
const starredItems = [...realCatalog.items.values()].filter((item) => item.starSlots.length > 0);

function rotateQuarterTurns(shape: Shape, turns: number): Shape {
  let turned = shape;
  for (let turn = 0; turn < turns; turn++) {
    turned = rotateShape(turned, 90);
  }
  return turned;
}

function rowMajor(cells: readonly Offset[]): Offset[] {
  return [...cells].sort((a, b) => a.dy - b.dy || a.dx - b.dx);
}

const lShape: Shape = [
  { dx: 0, dy: 0 },
  { dx: 0, dy: 1 },
  { dx: 1, dy: 1 },
];

describe('rotateShape (D3)', () => {
  it('turns (dx, dy) -> (-dy, dx) clockwise, then normalizes to min dx = min dy = 0', () => {
    expect(
      rotateShape(
        [
          { dx: 0, dy: 0 },
          { dx: 0, dy: 1 },
        ],
        90,
      ),
    ).toEqual([
      { dx: 0, dy: 0 },
      { dx: 1, dy: 0 },
    ]);
    expect(rotateShape(lShape, 90)).toEqual([
      { dx: 0, dy: 0 },
      { dx: 1, dy: 0 },
      { dx: 0, dy: 1 },
    ]);
  });

  it('applies one quarter turn per 90 degrees', () => {
    expect(rotateShape(lShape, 180)).toEqual(rotateQuarterTurns(lShape, 2));
    expect(rotateShape(lShape, 270)).toEqual(rotateQuarterTurns(lShape, 3));
  });

  it('covers every catalog item and bag', () => {
    expect(catalogShapes.length).toBe(realCatalog.items.size + realCatalog.bags.size);
    expect(catalogShapes.length).toBeGreaterThan(0);
  });

  it.each(catalogShapes.map((piece) => [piece.code, piece.cells] as const))(
    'returns %s to its original cells after 4 clockwise turns',
    (_code, cells) => {
      expect(rotateQuarterTurns(cells, 4)).toEqual(rowMajor(cells));
    },
  );
});

describe('anchorOf', () => {
  it('is the cell with the smallest (y, x)', () => {
    expect(
      anchorOf([
        { dx: 0, dy: 1 },
        { dx: 1, dy: 1 },
        { dx: 1, dy: 0 },
      ]),
    ).toEqual({ dx: 1, dy: 0 });
  });
});

describe('star slots rotate with the item', () => {
  it('carries Pop Cat side stars above and below when it lies flat at 90 degrees', () => {
    const popCat = catalogItem('POP_CAT');
    expect(popCat.starSlots.map((star) => carryAttached(popCat.cells, star, 90))).toEqual([
      { dx: 1, dy: -1 },
      { dx: 1, dy: 1 },
      { dx: 0, dy: -1 },
      { dx: 0, dy: 1 },
    ]);
  });

  it('carries a star with the same normalization shift as the cells', () => {
    expect(carryAttached(lShape, { dx: 1, dy: 0 }, 90)).toEqual({ dx: 1, dy: 1 });
  });

  it.each(starredItems.map((item) => [item.code, item] as const))(
    'returns every star slot of %s to its original offset after 4 turns',
    (_code, item) => {
      let cells: Shape = item.cells;
      let stars: Offset[] = item.starSlots.map(({ dx, dy }) => ({ dx, dy }));
      for (let turn = 0; turn < 4; turn++) {
        const before = cells;
        stars = stars.map((star) => carryAttached(before, star, 90));
        cells = rotateShape(before, 90);
      }
      expect(stars).toEqual(item.starSlots.map(({ dx, dy }) => ({ dx, dy })));
    },
  );
});

describe('placeShape', () => {
  it('lands the rotated anchor cell on the grid anchor', () => {
    const notAtOrigin: Shape = [
      { dx: 1, dy: 0 },
      { dx: 0, dy: 1 },
      { dx: 1, dy: 1 },
    ];
    expect(placeShape({ cells: notAtOrigin, rotation: 0, anchor: { x: 4, y: 2 } })).toEqual([
      { x: 4, y: 2 },
      { x: 3, y: 3 },
      { x: 4, y: 3 },
    ]);
  });

  it('lays a vertical 1x2 flat at 90 degrees from the same anchor', () => {
    const upright = catalogItem('POP_CAT').cells;
    expect(placeShape({ cells: upright, rotation: 90, anchor: { x: 6, y: 2 } })).toEqual([
      { x: 6, y: 2 },
      { x: 7, y: 2 },
    ]);
  });
});

describe('placeAttached', () => {
  it('puts Pop Cat stars on both sides of it at 0 degrees', () => {
    const popCat = catalogItem('POP_CAT');
    const placement = { cells: popCat.cells, rotation: 0, anchor: { x: 6, y: 2 } } as const;
    expect(popCat.starSlots.map((star) => placeAttached(placement, star))).toEqual([
      { x: 5, y: 2 },
      { x: 7, y: 2 },
      { x: 5, y: 3 },
      { x: 7, y: 3 },
    ]);
  });

  it('puts Pop Cat stars above and below it at 90 degrees', () => {
    const popCat = catalogItem('POP_CAT');
    const placement = { cells: popCat.cells, rotation: 90, anchor: { x: 3, y: 3 } } as const;
    expect(popCat.starSlots.map((star) => placeAttached(placement, star))).toEqual([
      { x: 4, y: 2 },
      { x: 4, y: 4 },
      { x: 3, y: 2 },
      { x: 3, y: 4 },
    ]);
  });
});

describe('isOnGrid', () => {
  it('accepts x 0..8 and y 0..6 only', () => {
    expect(isOnGrid({ x: 0, y: 0 })).toBe(true);
    expect(isOnGrid({ x: 8, y: 6 })).toBe(true);
    expect(isOnGrid({ x: 9, y: 0 })).toBe(false);
    expect(isOnGrid({ x: 0, y: 7 })).toBe(false);
    expect(isOnGrid({ x: -1, y: 3 })).toBe(false);
  });
});

describe('clockwise', () => {
  it('cycles 0 -> 90 -> 180 -> 270 -> 0', () => {
    const rotations: Rotation[] = [0, 90, 180, 270];
    expect(rotations.map(clockwise)).toEqual([90, 180, 270, 0]);
  });
});
