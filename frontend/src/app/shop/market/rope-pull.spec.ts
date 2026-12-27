import { ropePull } from './rope-pull';
describe('ropePull', () => {
  it.each([
    [0, { stretchPx: 0, fires: true }],
    [10, { stretchPx: 10, fires: false }],
    [23, { stretchPx: 23, fires: false }],
    [24, { stretchPx: 24, fires: true }],
    [30, { stretchPx: 30, fires: true }],
    [80, { stretchPx: 32, fires: true }],
  ])('pulled down %ipx → %o', (dy, pull) => {
    expect(ropePull(dy)).toEqual(pull);
  });
  it('treats an upward drag as no pull and stretches on whole pixels', () => {
    expect(ropePull(-12)).toEqual({ stretchPx: 0, fires: true });
    expect(ropePull(12.6)).toEqual({ stretchPx: 13, fires: false });
  });
});
