import { staminaText } from './hero-panel';

describe('staminaText', () => {
  it('shows milli-stamina in stamina units, rounded down to one decimal', () => {
    expect([5000, 4999, 3810, 95, 0].map(staminaText)).toEqual(['5.0', '4.9', '3.8', '0.0', '0.0']);
  });
});
