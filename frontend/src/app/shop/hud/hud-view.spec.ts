import { chaosRun } from '../../../testing/run-fixture';
import { trophySlot } from './hud-view';

describe('trophySlot', () => {
  it('counts trophies toward 10 in a standard run', () => {
    expect(trophySlot(chaosRun({ trophies: 4, round: 7 }))).toEqual({
      text: '4/10',
      label: 'Cúp 4/10',
    });
  });

  it('counts the Round toward 18 during Survival', () => {
    expect(trophySlot(chaosRun({ status: 'SURVIVAL', trophies: 11, round: 12 }))).toEqual({
      text: 'Survival 12/18',
      label: 'Survival 12/18',
    });
  });
});
