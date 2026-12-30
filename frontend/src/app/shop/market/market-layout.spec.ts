import type { ShopSlotIndex } from '../../api/run-command';
import type { Shape } from '../../grid-geometry/polyomino';
import {
  MARKET_SLOT,
  marketLayout,
  type MarketCell,
  type MarketLayout,
  type StallOffer,
} from './market-layout';
const FOOTPRINTS: readonly (readonly [string, Shape, number])[] = [
  ['1×1', [{ dx: 0, dy: 0 }], 64],
  [
    '1×2',
    [
      { dx: 0, dy: 0 },
      { dx: 0, dy: 1 },
    ],
    64,
  ],
  [
    '2×1',
    [
      { dx: 0, dy: 0 },
      { dx: 1, dy: 0 },
    ],
    64,
  ],
  [
    '2×2',
    [
      { dx: 0, dy: 0 },
      { dx: 1, dy: 0 },
      { dx: 0, dy: 1 },
      { dx: 1, dy: 1 },
    ],
    64,
  ],
  [
    '1×3',
    [
      { dx: 0, dy: 0 },
      { dx: 0, dy: 1 },
      { dx: 0, dy: 2 },
    ],
    32,
  ],
];
const KINDS = FOOTPRINTS.flatMap(([, cells, cellPx]) =>
  [true, false].map((cat) => ({ cells, cellPx, cat })),
);
const SLOT_INDEXES: readonly ShopSlotIndex[] = [0, 1, 2, 3, 4];
function offer(slotIndex: ShopSlotIndex, cells: Shape, cat: boolean): StallOffer {
  return { kind: 'OFFER', slotIndex, cells, tags: cat ? ['CAT', 'WEAPON'] : ['FOOD'] };
}
function overlaps(a: MarketCell, b: MarketCell): boolean {
  return (
    a.left < b.left + b.width &&
    b.left < a.left + a.width &&
    a.top < b.top + b.height &&
    b.top < a.top + a.height
  );
}
function inside(
  cell: MarketCell,
  area: { left: number; top: number; width: number; height: number },
) {
  return (
    cell.left >= area.left &&
    cell.top >= area.top &&
    cell.left + cell.width <= area.left + area.width &&
    cell.top + cell.height <= area.top + area.height
  );
}
function* everyStall(): Generator<{ offers: StallOffer[]; round: number }> {
  const choices = SLOT_INDEXES.map(() => 0);
  for (let combination = 0; combination < KINDS.length ** SLOT_INDEXES.length; combination++) {
    let rest = combination;
    for (const slot of SLOT_INDEXES) {
      choices[slot] = rest % KINDS.length;
      rest = Math.floor(rest / KINDS.length);
    }
    yield {
      offers: SLOT_INDEXES.map((slot) => {
        const { cells, cat } = KINDS[choices[slot]];
        return offer(slot, cells, cat);
      }),
      round: (combination % 18) + 1,
    };
  }
}
function catOf(offers: readonly StallOffer[], slotIndex: ShopSlotIndex): boolean {
  const found = offers.find((candidate) => candidate.slotIndex === slotIndex);
  return found?.kind === 'OFFER' && found.tags.includes('CAT');
}
function stallFault(offers: readonly StallOffer[], layout: MarketLayout): string | undefined {
  if (layout.cells.length !== 5) return `${layout.cells.length} cells`;
  for (const cell of layout.cells) {
    const area = cell.area === 'CAGE' ? layout.cage : layout.mat;
    if (cell.area !== (catOf(offers, cell.slotIndex) ? 'CAGE' : 'MAT')) {
      return `slot ${cell.slotIndex} in ${cell.area}`;
    }
    if (!inside(cell, area)) return `slot ${cell.slotIndex} leaves its ${cell.area}`;
    if (cell.top < 512 || cell.top + cell.height > 712) return `slot ${cell.slotIndex} y`;
    if (cell.left < 0 || cell.left + cell.width > 1280) return `slot ${cell.slotIndex} x`;
    if (!Number.isInteger(cell.left) || !Number.isInteger(cell.top)) return 'fractional pixel';
    const shape = offers[cell.slotIndex];
    const cellPx = FOOTPRINTS.find(([, cells]) => shape.kind === 'OFFER' && cells === shape.cells);
    if (cell.kind !== 'OFFER' || cell.cellPx !== cellPx?.[2]) return `slot ${cell.slotIndex} scale`;
  }
  for (const area of ['MAT', 'CAGE'] as const) {
    const row = layout.cells.filter((cell) => cell.area === area);
    for (let next = 1; next < row.length; next++) {
      if (row[next].slotIndex < row[next - 1].slotIndex) return `${area} out of slotIndex order`;
      if (row[next].left <= row[next - 1].left) return `${area} not left to right`;
    }
  }
  for (let a = 0; a < layout.cells.length; a++) {
    for (let b = a + 1; b < layout.cells.length; b++) {
      if (overlaps(layout.cells[a], layout.cells[b])) return `cells ${a} and ${b} overlap`;
    }
  }
  if (layout.mat.left + layout.mat.width > layout.cage.left) return 'mat runs into the cage';
  return undefined;
}
describe('marketLayout', () => {
  it('lays out every mix of 5 offers over 5 footprints with or without CAT', () => {
    const faults: string[] = [];
    let stalls = 0;
    for (const { offers, round } of everyStall()) {
      stalls++;
      const layout = marketLayout(offers, round);
      const fault = stallFault(offers, layout);
      const again = marketLayout(offers, round).cells;
      const steady = layout.cells.every(
        (cell, order) => cell.left === again[order].left && cell.top === again[order].top,
      );
      if (fault !== undefined) faults.push(`round ${round}: ${fault}`);
      if (!steady) faults.push(`round ${round}: the same stall moved between two layouts`);
      if (faults.length > 0) break;
    }
    expect(faults).toEqual([]);
    expect(stalls).toBe(100_000);
  });
  it('shifts each item by at most ±4px, the same way for the same round and slot', () => {
    const offers = SLOT_INDEXES.map((slot) => offer(slot, FOOTPRINTS[0][1], false));
    const shifts = new Set<string>();
    for (let round = 1; round <= 18; round++) {
      const steady = marketLayout(offers, round).cells;
      const base = marketLayout(offers, round).cells.map(({ left, top }) => ({ left, top }));
      expect(steady.map(({ left, top }) => ({ left, top }))).toEqual(base);
      const reference = marketLayout(offers, 0).cells;
      steady.forEach((cell, order) => {
        const dx = cell.left - reference[order].left;
        const dy = cell.top - reference[order].top;
        expect(Math.abs(dx)).toBeLessThanOrEqual(8);
        expect(Math.abs(dy)).toBeLessThanOrEqual(8);
        shifts.add(`${dx},${dy}`);
      });
    }
    expect(shifts.size).toBeGreaterThan(1);
  });
  it('shrinks the cage to its cats and keeps one empty cell when no offer is a cat', () => {
    const goods = SLOT_INDEXES.map((slot) => offer(slot, FOOTPRINTS[0][1], false));
    const empty = marketLayout(goods, 1);
    expect(empty.cage.width).toBe(marketLayout([offer(0, FOOTPRINTS[0][1], true)], 1).cage.width);
    expect(empty.cage.width).toBeGreaterThanOrEqual(MARKET_SLOT.width);
    const twoCats = marketLayout(
      SLOT_INDEXES.map((slot) => offer(slot, FOOTPRINTS[0][1], slot >= 3)),
      1,
    );
    expect(twoCats.cage.width).toBeGreaterThan(empty.cage.width);
    expect(twoCats.cage.width).toBeLessThan(twoCats.mat.width);
  });
  it('keeps a sold slot in the area its offer stood in', () => {
    const offers: StallOffer[] = [
      offer(0, FOOTPRINTS[0][1], false),
      { kind: 'SOLD', slotIndex: 1, area: 'CAGE' },
      offer(2, FOOTPRINTS[0][1], true),
      { kind: 'SOLD', slotIndex: 3, area: 'MAT' },
      offer(4, FOOTPRINTS[0][1], false),
    ];
    const cells = marketLayout(offers, 3).cells;
    expect(cells.map(({ slotIndex, area, kind }) => `${slotIndex}:${area}:${kind}`)).toEqual([
      '0:MAT:OFFER',
      '3:MAT:SOLD',
      '4:MAT:OFFER',
      '1:CAGE:SOLD',
      '2:CAGE:OFFER',
    ]);
  });
});
