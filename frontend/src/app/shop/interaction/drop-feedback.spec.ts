import { realCatalog } from '../../../testing/catalog-fixture';
import { chaosRun } from '../../../testing/run-fixture';
import type { GridPoint } from '../../grid-geometry/polyomino';
import { IDLE, transition, type DragEvent, type DragState, type Transition } from './drag-machine';
import { dropFeedback } from './drop-feedback';
const board = { run: chaosRun(), catalog: realCatalog };
const RELEASE: DragEvent = { type: 'RELEASE' };
function hold(events: readonly DragEvent[], on = board): DragState {
  return events.reduce<Transition>((last, event) => transition(last.state, event, on), {
    state: IDLE,
  }).state;
}
function release(held: DragState, on = board) {
  return dropFeedback(held, transition(held, RELEASE, on).effect);
}
const grabPopCat: DragEvent = { type: 'GRAB', source: { from: 'GRID', cell: { x: 6, y: 3 } } };
const overCell = (cell: GridPoint): DragEvent => ({ type: 'MOVE', target: { zone: 'GRID', cell } });
const offAllZones: DragEvent = { type: 'MOVE', target: { zone: 'NONE' } };
describe('dropFeedback', () => {
  it('lands a valid grid drop on the anchor it was placed at', () => {
    const held = hold([grabPopCat, overCell({ x: 3, y: 4 })]);
    if (held.kind !== 'HOLDING_ITEM' || held.hover.zone !== 'GRID') throw new Error('not over');
    expect(release(held)).toEqual({ kind: 'LANDED', anchor: held.hover.anchor });
  });
  it('lands a drop back on the same grid spot', () => {
    expect(release(hold([grabPopCat]))).toEqual({ kind: 'LANDED', anchor: { x: 6, y: 2 } });
  });
  it('returns an item dropped outside every zone to its grid origin', () => {
    expect(release(hold([grabPopCat, offAllZones]))).toEqual({
      kind: 'RETURNED',
      origin: { from: 'GRID', instanceId: 'item0001', anchor: { x: 6, y: 2 }, rotation: 0 },
      reason: 'NO_DROP_ZONE',
    });
  });
  it('returns an unbought offer dropped outside every zone to its Shop slot', () => {
    const held = hold([{ type: 'GRAB', source: { from: 'SHOP', slotIndex: 0 } }, offAllZones]);
    expect(release(held)).toMatchObject({
      kind: 'RETURNED',
      origin: { from: 'SHOP', slotIndex: 0 },
    });
  });
  it('returns an offer dropped on open cells with too little gold as NOT_ENOUGH_GOLD', () => {
    const broke = { run: chaosRun({ gold: 1 }), catalog: realCatalog };
    const held = hold(
      [{ type: 'GRAB', source: { from: 'SHOP', slotIndex: 0 } }, overCell({ x: 3, y: 3 })],
      broke,
    );
    expect(release(held, broke)).toMatchObject({
      kind: 'RETURNED',
      origin: { from: 'SHOP', slotIndex: 0 },
      reason: 'NOT_ENOUGH_GOLD',
    });
  });
  it('gives no feedback when nothing was held', () => {
    expect(dropFeedback(IDLE, undefined)).toBeUndefined();
  });
});
