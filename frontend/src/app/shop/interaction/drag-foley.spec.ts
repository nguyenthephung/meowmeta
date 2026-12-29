import { realCatalog } from '../../../testing/catalog-fixture';
import { CHAOS_OFFERS, chaosRun } from '../../../testing/run-fixture';
import { dragFoley, type DragFoley } from './drag-foley';
import {
  IDLE,
  afterServerChange,
  transition,
  type DragEvent,
  type DragState,
  type PointerTarget,
} from './drag-machine';

const board = { run: chaosRun(), catalog: realCatalog };
const RELEASE: DragEvent = { type: 'RELEASE' };
const grabPopCat: DragEvent = { type: 'GRAB', source: { from: 'GRID', cell: { x: 6, y: 3 } } };
const grabOffer = (slotIndex: 0 | 1 | 2): DragEvent => ({
  type: 'GRAB',
  source: { from: 'SHOP', slotIndex },
});
const over = (target: PointerTarget): DragEvent => ({ type: 'MOVE', target });

function foleys(events: readonly DragEvent[], from: DragState = IDLE): (DragFoley | undefined)[] {
  let state = from;
  return events.map((event) => {
    const next = transition(state, event, board);
    const foley = dragFoley(state, next);
    state = next.state;
    return foley;
  });
}

describe('dragFoley', () => {
  it('picks up, then places, an item with the material of that item', () => {
    expect(foleys([grabPopCat, over({ zone: 'GRID', cell: { x: 3, y: 4 } }), RELEASE])).toEqual([
      { material: 'CAT', action: 'PICK_UP' },
      undefined,
      { material: 'CAT', action: 'PLACE' },
    ]);
  });
  it('places an item dropped back on its own spot', () => {
    expect(foleys([grabPopCat, RELEASE]).at(-1)).toEqual({ material: 'CAT', action: 'PLACE' });
  });
  it('misplaces an item dropped outside every zone', () => {
    expect(foleys([grabPopCat, over({ zone: 'NONE' }), RELEASE]).at(-1)).toEqual({
      material: 'CAT',
      action: 'MISPLACE',
    });
  });
  it('sells an owned item dropped on the sell zone', () => {
    expect(foleys([grabPopCat, over({ zone: 'SELL' }), RELEASE]).at(-1)).toEqual({
      material: 'CAT',
      action: 'SELL',
    });
  });
  it('places an offer bought by dropping it on the Storage Box', () => {
    expect(foleys([grabOffer(1), over({ zone: 'STORAGE' }), RELEASE])).toEqual([
      { material: 'WOOD', action: 'PICK_UP' },
      undefined,
      { material: 'WOOD', action: 'PLACE' },
    ]);
  });
  it('misplaces an offer dropped on the sell zone, which it cannot be sold from', () => {
    expect(foleys([grabOffer(0), over({ zone: 'SELL' }), RELEASE]).at(-1)).toEqual({
      material: 'FOOD',
      action: 'MISPLACE',
    });
  });
  it('picks up a Bag in Bag Mode with the material of the Bag', () => {
    expect(foleys([{ type: 'TOGGLE_BAG_MODE' }, grabOffer(2)])).toEqual([
      undefined,
      { material: 'LEATHER', action: 'PICK_UP' },
    ]);
  });
  it('stays silent for a lift the board refuses', () => {
    expect(foleys([grabOffer(2)])).toEqual([undefined]);
  });
  it('places the dropped item of an Auto-Swap, not the one it lifts out', () => {
    const [, , swap] = foleys([
      grabOffer(0),
      over({ zone: 'GRID', cell: { x: 6, y: 2 } }),
      RELEASE,
    ]);
    expect(swap).toEqual({ material: 'FOOD', action: 'PLACE' });
  });
  it('misplaces a held offer the server rolled away', () => {
    const held = transition(IDLE, grabOffer(0), board).state;
    const rolled = {
      run: chaosRun({ offers: [{ code: 'BIRD_EYE_CHILI', price: 4 }, ...CHAOS_OFFERS.slice(1)] }),
      catalog: realCatalog,
    };
    const next = afterServerChange(held, { kind: 'ANSWERED' }, board, rolled);
    expect(dragFoley(held, next)).toEqual({ material: 'FOOD', action: 'MISPLACE' });
  });
});
