import { catalogBag, catalogItem, instanceId } from '../../testing/catalog-fixture';
import { buildGridLayout, type LayoutItem } from './placement';
import type { GridPoint, Placement, Rotation, Shape } from './polyomino';
import { solveStars, type StarCell } from './star-solver';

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

function starsOf(cells: readonly StarCell[], source: LayoutItem): Omit<StarCell, 'source'>[] {
  return cells
    .filter((cell) => cell.source === source.id)
    .map(({ position, state }) => ({ position, state }));
}

const starterBags = [
  bag('STARTER_BACKPACK', { x: 2, y: 2 }),
  bag('CHAOS_POTTY_BAG', { x: 6, y: 2 }),
];

describe('solveStars', () => {
  it('leaves Pop Cat stars grey when nothing matching FOOD touches them (A1)', () => {
    const popCat = item('popcat01', 'POP_CAT', { x: 6, y: 2 });
    const sandal = item('sandal01', 'HONEYCOMB_SANDAL', { x: 7, y: 2 });
    const solution = solveStars(buildGridLayout({ bags: starterBags, items: [popCat, sandal] }));

    expect(starsOf(solution.cells, popCat)).toEqual([
      { position: { x: 5, y: 2 }, state: { kind: 'IDLE' } },
      { position: { x: 7, y: 2 }, state: { kind: 'IDLE' } },
      { position: { x: 5, y: 3 }, state: { kind: 'IDLE' } },
      { position: { x: 7, y: 3 }, state: { kind: 'IDLE' } },
    ]);
    expect(solution.links).toEqual([]);
  });

  it('lights the star a FOOD item sits on and links Pop Cat to it once', () => {
    const popCat = item('popcat01', 'POP_CAT', { x: 6, y: 2 });
    const fish = item('driedfish1', 'DRIED_FISH', { x: 5, y: 2 });
    const solution = solveStars(buildGridLayout({ bags: starterBags, items: [popCat, fish] }));

    expect(starsOf(solution.cells, popCat)[0]).toEqual({
      position: { x: 5, y: 2 },
      state: { kind: 'LIT', target: fish.id },
    });
    expect(solution.links).toEqual([{ source: popCat.id, target: fish.id, matchedTags: ['FOOD'] }]);
  });

  it('matches a star by any accepted tag the neighbour carries (A1)', () => {
    const bongo = item('bongocat1', 'BONGO_CAT', { x: 2, y: 3 });
    const huhCat = item('huhcat001', 'HUH_CAT', { x: 2, y: 2 });
    const fish = item('driedfish1', 'DRIED_FISH', { x: 3, y: 4 });
    const solution = solveStars(
      buildGridLayout({ bags: starterBags, items: [bongo, huhCat, fish] }),
    );

    expect(starsOf(solution.cells, bongo)).toEqual([
      { position: { x: 2, y: 2 }, state: { kind: 'LIT', target: huhCat.id } },
      { position: { x: 3, y: 2 }, state: { kind: 'IDLE' } },
      { position: { x: 2, y: 4 }, state: { kind: 'IDLE' } },
      { position: { x: 3, y: 4 }, state: { kind: 'IDLE' } },
    ]);
    expect(solution.links).toEqual([{ source: bongo.id, target: huhCat.id, matchedTags: ['CAT'] }]);
  });

  it('counts a 2x2 touching 2 stars of the same item as 1 link and marks the second star DEDUPED', () => {
    const piggy = item('piggybank1', 'PIGGY_BANK', { x: 2, y: 2 });
    const helmet = item('helmet0001', 'MOTORBIKE_HELMET', { x: 2, y: 3 });
    const solution = solveStars(buildGridLayout({ bags: starterBags, items: [piggy, helmet] }));

    const lit = starsOf(solution.cells, piggy).filter((star) => star.state.kind === 'LIT');
    const deduped = starsOf(solution.cells, piggy).filter((star) => star.state.kind === 'DEDUPED');
    expect(lit).toEqual([{ position: { x: 2, y: 3 }, state: { kind: 'LIT', target: helmet.id } }]);
    expect(deduped).toEqual([
      { position: { x: 3, y: 3 }, state: { kind: 'DEDUPED', target: helmet.id } },
    ]);
    expect(solution.links).toEqual([
      { source: piggy.id, target: helmet.id, matchedTags: ['ARMOR'] },
    ]);
  });

  it('keeps star cells on locked cells dark', () => {
    const piggy = item('piggybank1', 'PIGGY_BANK', { x: 2, y: 2 });
    const solution = solveStars(buildGridLayout({ bags: starterBags, items: [piggy] }));

    expect(starsOf(solution.cells, piggy).slice(0, 2)).toEqual([
      { position: { x: 2, y: 1 }, state: { kind: 'IGNORED', reason: 'LOCKED' } },
      { position: { x: 3, y: 1 }, state: { kind: 'IGNORED', reason: 'LOCKED' } },
    ]);
  });

  it('keeps star cells off the grid dark', () => {
    const cornerBags = [bag('LEATHER_POUCH', { x: 0, y: 0 })];
    const popCat = item('popcat01', 'POP_CAT', { x: 0, y: 0 });
    const solution = solveStars(buildGridLayout({ bags: cornerBags, items: [popCat] }));

    expect(starsOf(solution.cells, popCat)).toEqual([
      { position: { x: -1, y: 0 }, state: { kind: 'IGNORED', reason: 'OFF_GRID' } },
      { position: { x: 1, y: 0 }, state: { kind: 'IDLE' } },
      { position: { x: -1, y: 1 }, state: { kind: 'IGNORED', reason: 'OFF_GRID' } },
      { position: { x: 1, y: 1 }, state: { kind: 'IDLE' } },
    ]);
  });

  it('moves the stars with a rotated item', () => {
    const popCat = item('popcat01', 'POP_CAT', { x: 3, y: 3 }, 90);
    const fish = item('driedfish1', 'DRIED_FISH', { x: 4, y: 2 });
    const solution = solveStars(buildGridLayout({ bags: starterBags, items: [popCat, fish] }));

    expect(starsOf(solution.cells, popCat)[0]).toEqual({
      position: { x: 4, y: 2 },
      state: { kind: 'LIT', target: fish.id },
    });
  });

  it('gives a gem one link per target with each matched tag once (A2)', () => {
    const ruby = item('rubygem01', 'RUBY_GEM', { x: 3, y: 3 });
    const hookShape: Shape = [
      { dx: 0, dy: 0 },
      { dx: 1, dy: 0 },
      { dx: 1, dy: 1 },
    ];
    const spikedHook: LayoutItem = {
      id: instanceId('spikedhook'),
      cells: hookShape,
      rotation: 0,
      anchor: { x: 3, y: 2 },
      tags: ['WEAPON', 'ARMOR'],
      starSlots: [],
    };
    const solution = solveStars(buildGridLayout({ bags: starterBags, items: [ruby, spikedHook] }));

    expect(starsOf(solution.cells, ruby).filter((star) => star.state.kind === 'LIT')).toHaveLength(
      1,
    );
    expect(
      starsOf(solution.cells, ruby).filter((star) => star.state.kind === 'DEDUPED'),
    ).toHaveLength(1);
    expect(solution.links).toEqual([
      { source: ruby.id, target: spikedHook.id, matchedTags: ['WEAPON', 'ARMOR'] },
    ]);
  });

  it('unions the tags matched through different stars of one source on the same target', () => {
    const source: LayoutItem = {
      id: instanceId('splitstars'),
      cells: [{ dx: 0, dy: 0 }],
      rotation: 0,
      anchor: { x: 3, y: 3 },
      tags: ['ACCESSORY'],
      starSlots: [
        { dx: 0, dy: -1, accepts: ['ARMOR'] },
        { dx: 1, dy: 0, accepts: ['WEAPON'] },
      ],
    };
    const target: LayoutItem = {
      id: instanceId('spikedhook'),
      cells: [
        { dx: 0, dy: 0 },
        { dx: 1, dy: 0 },
        { dx: 1, dy: 1 },
      ],
      rotation: 0,
      anchor: { x: 3, y: 2 },
      tags: ['WEAPON', 'ARMOR'],
      starSlots: [],
    };
    const solution = solveStars(buildGridLayout({ bags: starterBags, items: [source, target] }));

    expect(solution.links).toEqual([
      { source: source.id, target: target.id, matchedTags: ['WEAPON', 'ARMOR'] },
    ]);
  });

  it('orders links by source anchor (y, x), then target anchor (y, x)', () => {
    const lowerCat = item('popcat02', 'POP_CAT', { x: 4, y: 3 });
    const upperCat = item('popcat01', 'POP_CAT', { x: 2, y: 2 });
    const fishRight = item('driedfish2', 'DRIED_FISH', { x: 5, y: 4 });
    const fishShared = item('driedfish1', 'DRIED_FISH', { x: 3, y: 3 });
    const solution = solveStars(
      buildGridLayout({ bags: starterBags, items: [lowerCat, fishRight, upperCat, fishShared] }),
    );

    expect(solution.links.map((link) => [link.source, link.target])).toEqual([
      [upperCat.id, fishShared.id],
      [lowerCat.id, fishShared.id],
      [lowerCat.id, fishRight.id],
    ]);
  });
});
