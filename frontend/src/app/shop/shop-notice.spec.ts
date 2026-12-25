import type { DragNotice } from './shop-notice';

describe('DragNotice', () => {
  it('has no text for a rolled-back snap-back, which only the failure message explains', () => {
    expectTypeOf<Extract<DragNotice, 'ROLLED_BACK'>>().toBeNever();
  });
});
