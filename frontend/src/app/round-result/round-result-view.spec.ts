import type { BattleOutcome } from '../api/battle-replay';
import { goldenReplay } from '../../testing/replay-fixture';
import { chaosRun, type RunDocumentPatch } from '../../testing/run-fixture';
import { roundResultView, tallyRows } from './round-result-view';
const INCOME = { winStreak: 2, lossStreak: 0, lastIncome: { base: 11, interest: 3, streak: 1 } };
const { ended } = goldenReplay('chaos-vs-rich');
function reply(outcome: BattleOutcome, heartsRemaining: number) {
  return {
    outcome,
    trophyDelta: outcome === 'WIN' ? (1 as const) : (0 as const),
    heartsRemaining,
    ended,
  };
}
function after(patch: RunDocumentPatch) {
  return chaosRun({ economy: INCOME, ...patch });
}
describe('roundResultView (GDD 7.1 Màn kết quả Round)', () => {
  const cases: readonly {
    readonly name: string;
    readonly outcome: BattleOutcome;
    readonly run: RunDocumentPatch;
    readonly trophies: readonly [number, number];
    readonly hearts: readonly [number, number];
    readonly incomeGold: number | undefined;
  }[] = [
    {
      name: 'WIN, IN_PROGRESS, next Shop',
      outcome: 'WIN',
      run: { round: 4, trophies: 3, hearts: 4 },
      trophies: [2, 3],
      hearts: [4, 4],
      incomeGold: 15,
    },
    {
      name: 'LOSS, IN_PROGRESS, next Shop',
      outcome: 'LOSS',
      run: { round: 4, trophies: 2, hearts: 3 },
      trophies: [2, 2],
      hearts: [4, 3],
      incomeGold: 15,
    },
    {
      name: 'DRAW, IN_PROGRESS, next Shop',
      outcome: 'DRAW',
      run: { round: 4, trophies: 2, hearts: 4 },
      trophies: [2, 2],
      hearts: [4, 4],
      incomeGold: 15,
    },
    {
      name: 'WIN, IN_PROGRESS, Subclass pick',
      outcome: 'WIN',
      run: {
        round: 5,
        trophies: 4,
        hearts: 5,
        phase: 'SUBCLASS_SELECT',
        subclassOffer: ['DRIFT_KING', 'PYRO_CAT', 'NITRO_CHAOS'],
      },
      trophies: [3, 4],
      hearts: [5, 5],
      incomeGold: 15,
    },
    {
      name: 'WIN, IN_PROGRESS, tenth trophy before Round 18',
      outcome: 'WIN',
      run: { round: 10, trophies: 10, hearts: 5, phase: 'VICTORY_CHOICE' },
      trophies: [9, 10],
      hearts: [5, 5],
      incomeGold: undefined,
    },
    {
      name: 'WIN, SURVIVAL, next Shop',
      outcome: 'WIN',
      run: { round: 12, trophies: 12, hearts: 5, status: 'SURVIVAL' },
      trophies: [11, 12],
      hearts: [5, 5],
      incomeGold: 15,
    },
    {
      name: 'LOSS, SURVIVAL, next Shop',
      outcome: 'LOSS',
      run: { round: 12, trophies: 11, hearts: 2, status: 'SURVIVAL' },
      trophies: [11, 11],
      hearts: [3, 2],
      incomeGold: 15,
    },
    {
      name: 'DRAW, SURVIVAL, next Shop',
      outcome: 'DRAW',
      run: { round: 12, trophies: 11, hearts: 3, status: 'SURVIVAL' },
      trophies: [11, 11],
      hearts: [3, 3],
      incomeGold: 15,
    },
    {
      name: 'LOSS, ENDED as GAME_OVER',
      outcome: 'LOSS',
      run: { round: 7, trophies: 2, hearts: 0, status: 'GAME_OVER', phase: 'ENDED' },
      trophies: [2, 2],
      hearts: [1, 0],
      incomeGold: undefined,
    },
    {
      name: 'WIN, ENDED as VICTORY in Round 18',
      outcome: 'WIN',
      run: { round: 18, trophies: 10, hearts: 2, status: 'VICTORY', phase: 'ENDED' },
      trophies: [9, 10],
      hearts: [2, 2],
      incomeGold: undefined,
    },
    {
      name: 'DRAW, ENDED as GAME_OVER after Round 18',
      outcome: 'DRAW',
      run: { round: 18, trophies: 8, hearts: 1, status: 'GAME_OVER', phase: 'ENDED' },
      trophies: [8, 8],
      hearts: [1, 1],
      incomeGold: undefined,
    },
  ];
  it.each(cases)('$name', ({ outcome, run, trophies, hearts, incomeGold }) => {
    const view = roundResultView(reply(outcome, run.hearts ?? 5), after(run));
    expect(view).toEqual({
      outcome,
      trophies: { before: trophies[0], after: trophies[1] },
      hearts: { before: hearts[0], after: hearts[1] },
      remainingHp: { left: ended.leftFinal.hp, right: ended.rightFinal.hp },
      incomeGold,
    });
  });
  it('reads the HP both heroes kept from leftFinal and rightFinal of BattleEnded (W-23)', () => {
    const finals = {
      ...ended,
      leftFinal: { ...ended.leftFinal, hp: 37 },
      rightFinal: { ...ended.rightFinal, hp: 0 },
    };
    const view = roundResultView({ ...reply('WIN', 5), ended: finals }, after({ trophies: 1 }));
    expect(view.remainingHp).toEqual({ left: 37, right: 0 });
  });
});
describe('tallyRows', () => {
  it('fills one trophy slot per trophy and one heart slot per heart left', () => {
    expect(tallyRows(3, 4)).toEqual({
      trophySlots: ['FULL', 'FULL', 'FULL', ...Array<string>(7).fill('EMPTY')],
      trophyExtra: undefined,
      heartSlots: ['FULL', 'FULL', 'FULL', 'FULL', 'BROKEN'],
    });
  });
  it('keeps ten full trophy slots in Survival and counts the rest as +{trophies - 10}', () => {
    const rows = tallyRows(13, 0);
    expect(rows.trophySlots).toEqual(Array<string>(10).fill('FULL'));
    expect(rows.trophyExtra).toBe(3);
    expect(rows.heartSlots).toEqual(Array<string>(5).fill('BROKEN'));
    expect(tallyRows(10, 5).trophyExtra).toBeUndefined();
  });
});
