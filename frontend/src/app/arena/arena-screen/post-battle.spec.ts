import { afterClose } from './post-battle';

describe('afterClose', () => {
  it('goes from the Combat Log to the craft overlay only when something was crafted', () => {
    expect(afterClose('COMBAT_LOG', 1)).toBe('CRAFT_OVERLAY');
    expect(afterClose('COMBAT_LOG', 0)).toBe('LEAVE_FOR_NEXT_RUN');
  });

  it('reads the next RunState after the craft overlay', () => {
    expect(afterClose('CRAFT_OVERLAY', 1)).toBe('LEAVE_FOR_NEXT_RUN');
  });
});
