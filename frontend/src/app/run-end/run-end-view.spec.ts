import { realCatalog } from '../../testing/catalog-fixture';
import { chaosRun, type RunDocumentPatch } from '../../testing/run-fixture';
import { gameOverReason, runCheck, runEndView } from './run-end-view';
function ended(patch: Pick<RunDocumentPatch, 'round' | 'hearts' | 'trophies' | 'status'>) {
  return chaosRun({ phase: 'ENDED', ...patch });
}
describe('runCheck (STATECHART 5 RunCheck)', () => {
  it('keeps a run in phase SHOP in the Shop', () => {
    expect(runCheck(chaosRun())).toEqual({ kind: 'SHOP' });
  });

  it('opens the Subclass pick with the offer of phase SUBCLASS_SELECT', () => {
    const run = chaosRun({
      round: 5,
      phase: 'SUBCLASS_SELECT',
      subclassOffer: ['DRIFT_KING', 'PYRO_CAT', 'NITRO_CHAOS'],
    });
    expect(runCheck(run)).toEqual({
      kind: 'SUBCLASS_SELECT',
      offer: ['DRIFT_KING', 'PYRO_CAT', 'NITRO_CHAOS'],
    });
  });

  it('opens the Victory choice in phase VICTORY_CHOICE', () => {
    expect(runCheck(chaosRun({ round: 10, trophies: 10, phase: 'VICTORY_CHOICE' }))).toEqual({
      kind: 'VICTORY_CHOICE',
    });
  });

  it('opens the screen of the status of an ended run', () => {
    expect(runCheck(ended({ status: 'VICTORY' }))).toEqual({ kind: 'VICTORY' });
    expect(runCheck(ended({ status: 'GAME_OVER' }))).toEqual({ kind: 'GAME_OVER' });
  });

  it('refuses an ended run that is still in progress', () => {
    expect(() => runCheck(ended({ status: 'IN_PROGRESS' }))).toThrow(/IN_PROGRESS/);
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
