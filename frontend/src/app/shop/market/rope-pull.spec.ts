import { ropePull } from './rope-pull';
describe('ropePull', () => {
  it.each([
    [0, { stretchPx: 0, fires: false }],
    [10, { stretchPx: 10, fires: false }],
    [39, { stretchPx: 39, fires: false }],
    [40, { stretchPx: 40, fires: true }],
    [45, { stretchPx: 45, fires: true }],
    [80, { stretchPx: 48, fires: true }],
  ])('pulled down %ipx → %o', (dy, pull) => {
    expect(ropePull(dy)).toEqual(pull);
  });
  it('treats an upward drag as no pull and stretches on whole pixels', () => {
    expect(ropePull(-12)).toEqual({ stretchPx: 0, fires: false });
    expect(ropePull(39.6)).toEqual({ stretchPx: 40, fires: true });
  });
});
