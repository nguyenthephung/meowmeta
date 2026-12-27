import type { RunState } from '../api/run-state';
import { realCatalog } from '../../testing/catalog-fixture';
import { chaosRun } from '../../testing/run-fixture';
import { gameOverReason, runEndView, runEnding } from './run-end-view';
function ended(patch: Partial<Pick<RunState, 'round' | 'hearts' | 'trophies' | 'status'>>) {
  return { ...chaosRun(), phase: 'ENDED', ...patch } satisfies RunState;
}
describe('runEnding', () => {
  it('keeps a run in phase SHOP going', () => {
    expect(runEnding(chaosRun())).toBeUndefined();
  });
  it('opens the screen of the status of an ended run', () => {
    expect(runEnding(ended({ status: 'VICTORY' }))).toBe('VICTORY');
    expect(runEnding(ended({ status: 'GAME_OVER' }))).toBe('GAME_OVER');
  });
  it('refuses an ended run that is still in progress', () => {
    expect(() => runEnding(ended({ status: 'IN_PROGRESS' }))).toThrow(/IN_PROGRESS/);
  });
});
describe('runEndView', () => {
  it('shows Round, trophies and hearts out of their caps and the class name with its code', () => {
    const chaos = realCatalog.classes.get('CHAOS');
    if (chaos === undefined) throw new Error('CHAOS is not in the catalog');
    const view = runEndView(
      ended({ status: 'VICTORY', round: 12, hearts: 3, trophies: 10 }),
      chaos,
    );
    expect(view.className).toBe('Tổ Lái · CHAOS');
    expect(view.icon).toBe('assets/sprites/CHAOS.png');
    expect(view.stats.map(({ key, value, text }) => [key, value, text])).toEqual([
      ['round', 12, '12'],
      ['trophies', 10, '10/10'],
      ['hearts', 3, '3/5'],
    ]);
    expect(view.stats.map(({ key, icon }) => [key, icon])).toEqual([
      ['round', undefined],
      ['trophies', 'assets/ui/icon-trophy.png'],
      ['hearts', 'assets/ui/icon-heart.png'],
    ]);
  });
});
describe('gameOverReason', () => {
  it('names lost hearts before the Round cap', () => {
    expect(gameOverReason(ended({ status: 'GAME_OVER', hearts: 0, round: 9 }))).toBe('Hết Tim');
    expect(gameOverReason(ended({ status: 'GAME_OVER', hearts: 2, round: 18 }))).toBe(
      'Hết Round 18',
    );
  });
});
