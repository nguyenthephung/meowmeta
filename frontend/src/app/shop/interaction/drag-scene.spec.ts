import { instanceId, realCatalog } from '../../../testing/catalog-fixture';
import { CHAOS_ITEMS, chaosRun } from '../../../testing/run-fixture';
import { backpackView } from '../backpack-grid/backpack-view';
import {
  BAG_MODE,
  IDLE,
  transition,
  type Board,
  type DragEvent,
  type DragState,
} from './drag-machine';
import { dragScene } from './drag-scene';

const linked = chaosRun({
  items: [
    { id: 'item0001', code: 'POP_CAT', x: 6, y: 2 },
    { id: 'item0002', code: 'HONEYCOMB_SANDAL', x: 7, y: 2 },
    { id: 'item0003', code: 'BIRD_EYE_CHILI', x: 5, y: 2 },
  ],
  recipeLinks: [
    {
      recipeCode: 'POP_CAT_FLAMETHROWER',
      primaryInstanceId: 'item0001',
      secondaryInstanceId: 'item0003',
      color: 'GOLD',
      locked: false,
    },
  ],
});
const board = { run: linked, catalog: realCatalog };

function after(events: readonly DragEvent[], on: Board = board): DragState {
  return events.reduce<DragState>((state, event) => transition(state, event, on).state, IDLE);
}

describe('dragScene', () => {
  it('draws the run as it is when nothing is held', () => {
    expect(dragScene(board, IDLE)).toEqual({
      backpack: linked.backpack,
      bagMode: false,
      sell: { kind: 'IDLE' },
    });
    expect(dragScene(board, BAG_MODE).bagMode).toBe(true);
  });

  it('lifts a held grid item off the grid with its recipe lines and floats its rotated shape', () => {
    const scene = dragScene(
      board,
      after([{ type: 'GRAB', source: { from: 'GRID', cell: { x: 5, y: 2 } } }]),
    );
    expect(scene.backpack.items.map((item) => item.itemCode)).toEqual([
      'POP_CAT',
      'HONEYCOMB_SANDAL',
    ]);
    expect(scene.backpack.recipeLinks).toEqual([]);
    expect(scene.floating?.piece.code).toBe('BIRD_EYE_CHILI');
    expect(scene.sell).toEqual({ kind: 'REFUND', gold: 2 });
  });

  it('shows a green ghost and the star preview over open cells', () => {
    const scene = dragScene(
      board,
      after([
        { type: 'GRAB', source: { from: 'SHOP', slotIndex: 0 } },
        { type: 'MOVE', target: { zone: 'GRID', cell: { x: 5, y: 3 } } },
      ]),
    );
    expect(scene.ghost).toEqual({ cells: [{ x: 5, y: 3 }], valid: true });
    expect(scene.preview?.held.anchor).toEqual({ x: 5, y: 3 });
    expect(scene.heldSlot).toBe(0);
    expect(scene.sell).toEqual({ kind: 'NOT_OWNED' });
  });

  it('shows a red ghost of only the on-grid cells and no star preview when the drop would snap back', () => {
    const scene = dragScene(
      board,
      after([
        { type: 'GRAB', source: { from: 'SHOP', slotIndex: 4 } },
        { type: 'MOVE', target: { zone: 'GRID', cell: { x: 0, y: 6 } } },
      ]),
    );
    expect(scene.ghost).toEqual({ cells: [{ x: 0, y: 6 }], valid: false });
    expect(scene.preview).toBeUndefined();
  });

  it('drops the lines of the item an auto-swap would lift from the preview', () => {
    const scene = dragScene(
      board,
      after([
        { type: 'GRAB', source: { from: 'SHOP', slotIndex: 0 } },
        { type: 'MOVE', target: { zone: 'GRID', cell: { x: 5, y: 2 } } },
      ]),
    );
    expect(scene.preview?.displaced).toBe('item0003');
    expect(scene.backpack.recipeLinks).toEqual([]);
  });

  it('previews the catalog refund of the held piece, so Heo Đất refunds its full 4g', () => {
    const piggy = {
      run: chaosRun({ storage: [{ id: 'piggy001', code: 'PIGGY_BANK' }] }),
      catalog: realCatalog,
    };
    const scene = dragScene(
      piggy,
      after(
        [{ type: 'GRAB', source: { from: 'STORAGE', instanceId: instanceId('piggy001') } }],
        piggy,
      ),
    );
    expect(scene.sell).toEqual({ kind: 'REFUND', gold: 4 });
  });

  it('judges the held piece against the board as it is now, so a reply landing mid-drag never overlaps the preview', () => {
    const before = { run: chaosRun(), catalog: realCatalog };
    const held = after(
      [
        { type: 'GRAB', source: { from: 'SHOP', slotIndex: 0 } },
        { type: 'MOVE', target: { zone: 'GRID', cell: { x: 3, y: 3 } } },
      ],
      before,
    );
    const fishAt33 = { id: 'fish0001', code: 'DRIED_FISH', x: 3, y: 3 };
    const now = { run: chaosRun({ items: [...CHAOS_ITEMS, fishAt33] }), catalog: realCatalog };

    const scene = dragScene(now, held);

    expect(scene.preview?.displaced).toBe('fish0001');
    const focus =
      scene.preview === undefined
        ? undefined
        : { kind: 'HOLDING' as const, tags: scene.preview.held.tags, preview: scene.preview };
    expect(() => backpackView(scene.backpack, realCatalog, focus)).not.toThrow();
  });

  it('marks a held starter bag as not sellable in Bag Mode', () => {
    const plain = { run: chaosRun(), catalog: realCatalog };
    const scene = dragScene(
      plain,
      after(
        [
          { type: 'TOGGLE_BAG_MODE' },
          { type: 'GRAB', source: { from: 'GRID', cell: { x: 2, y: 4 } } },
        ],
        plain,
      ),
    );
    expect(scene.bagMode).toBe(true);
    expect(scene.sell).toEqual({ kind: 'NOT_SELLABLE' });
    expect(scene.backpack.bags.map((bag) => bag.bagCode)).toEqual(['CHAOS_POTTY_BAG']);
  });
  it('paints a red ghost over all four cells of a 2×2 that would cover two items', () => {
    const armored = {
      run: chaosRun({ storage: [{ id: 'armor001', code: 'CARDBOARD_ARMOR' }] }),
      catalog: realCatalog,
    };
    const scene = dragScene(
      armored,
      after(
        [
          { type: 'GRAB', source: { from: 'STORAGE', instanceId: instanceId('armor001') } },
          { type: 'MOVE', target: { zone: 'GRID', cell: { x: 6, y: 2 } } },
        ],
        armored,
      ),
    );
    expect(scene.ghost).toEqual({
      cells: [
        { x: 6, y: 2 },
        { x: 7, y: 2 },
        { x: 6, y: 3 },
        { x: 7, y: 3 },
      ],
      valid: false,
    });
    expect(scene.storageGhost).toBeUndefined();
  });
  it('targets the first empty Storage Box slot in green while it has room, and never the grid', () => {
    const scene = dragScene(
      board,
      after([
        { type: 'GRAB', source: { from: 'SHOP', slotIndex: 0 } },
        { type: 'MOVE', target: { zone: 'STORAGE' } },
      ]),
    );
    expect(scene.storageGhost).toEqual({ kind: 'SLOT', slot: 0, valid: true });
    expect(scene.ghost).toBeUndefined();
  });
  const fullStorage = Array.from({ length: 12 }, (_, index) => ({
    id: `fish${String(index).padStart(4, '0')}`,
    code: 'DRIED_FISH',
  }));
  it('paints the whole Storage Box red when it is full', () => {
    const full = { run: chaosRun({ storage: fullStorage }), catalog: realCatalog };
    const scene = dragScene(
      full,
      after(
        [
          { type: 'GRAB', source: { from: 'GRID', cell: { x: 6, y: 2 } } },
          { type: 'MOVE', target: { zone: 'STORAGE' } },
        ],
        full,
      ),
    );
    expect(scene.storageGhost).toEqual({ kind: 'FULL' });
  });
  it('lets an item lifted out of a full Storage Box target the slot it freed', () => {
    const full = { run: chaosRun({ storage: fullStorage }), catalog: realCatalog };
    const scene = dragScene(
      full,
      after(
        [
          { type: 'GRAB', source: { from: 'STORAGE', instanceId: instanceId('fish0003') } },
          { type: 'MOVE', target: { zone: 'STORAGE' } },
        ],
        full,
      ),
    );
    expect(scene.storageGhost).toEqual({ kind: 'SLOT', slot: 11, valid: true });
  });
  it('marks the Storage Box slot red for a bag lifted off the grid, since bags stay on the grid', () => {
    const plain = { run: chaosRun(), catalog: realCatalog };
    const scene = dragScene(
      plain,
      after(
        [
          { type: 'TOGGLE_BAG_MODE' },
          { type: 'GRAB', source: { from: 'GRID', cell: { x: 2, y: 4 } } },
          { type: 'MOVE', target: { zone: 'STORAGE' } },
        ],
        plain,
      ),
    );
    expect(scene.storageGhost).toEqual({ kind: 'SLOT', slot: 0, valid: false });
  });
  it('offers "Bán +Xg" only for an owned piece over the sell basket', () => {
    const holdChili = { type: 'GRAB', source: { from: 'GRID', cell: { x: 5, y: 2 } } } as const;
    const overBasket = { type: 'MOVE', target: { zone: 'SELL' } } as const;
    expect(dragScene(board, after([holdChili, overBasket])).selling).toBe(2);
    expect(dragScene(board, after([holdChili])).selling).toBeUndefined();
    const offer = { type: 'GRAB', source: { from: 'SHOP', slotIndex: 0 } } as const;
    expect(dragScene(board, after([offer, overBasket])).selling).toBeUndefined();
  });
});
