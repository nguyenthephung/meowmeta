import { GOLDEN_EVENTS, goldenReplay, replayDocument } from '../../testing/replay-fixture';
import { parseBattleReplay } from './battle-replay';
import { ContractViolation } from './json-reader';

const events = GOLDEN_EVENTS['chaos-vs-rich'];

function violationOf(document: object): ContractViolation {
  try {
    parseBattleReplay(document);
  } catch (error) {
    if (error instanceof ContractViolation) return error;
    throw error;
  }
  throw new Error('the replay parsed');
}

describe('parseBattleReplay', () => {
  it('parses every golden replay into its BattleStarted and BattleEnded', () => {
    for (const name of Object.keys(GOLDEN_EVENTS) as (keyof typeof GOLDEN_EVENTS)[]) {
      const replay = goldenReplay(name);
      expect(replay.events).toHaveLength(GOLDEN_EVENTS[name].length);
      expect(replay.started).toBe(replay.events[0]);
      expect(replay.ended).toBe(replay.events.at(-1));
    }
  });

  it('keeps the opponent and the run outcome of the reply', () => {
    const replay = goldenReplay('chaos-vs-rich');
    expect(replay.opponent).toEqual({ kind: 'GHOST', classCode: 'RICH', displayName: 'MèoGhost' });
    expect([replay.outcome, replay.trophyDelta, replay.heartsRemaining]).toEqual(['WIN', 1, 5]);
    expect(replay.ended.leftFinal).toEqual({ hp: 25, block: 0, milliStamina: 3810 });
  });

  it('rejects a replay that does not open with BattleStarted', () => {
    expect(violationOf(replayDocument(events.slice(1))).path).toBe('$.events[0]');
  });

  it('rejects a replay that does not close with BattleEnded', () => {
    expect(violationOf(replayDocument(events.slice(0, -1))).path).toBe(
      `$.events[${events.length - 2}]`,
    );
  });

  it('rejects events that go back in tick', () => {
    const shuffled = [events[0], events[events.length - 2], events[1], ...events.slice(-1)];
    expect(violationOf(replayDocument(shuffled.filter((event) => event !== undefined))).path).toBe(
      '$.events[2]',
    );
  });

  it('rejects an unknown event type and a field outside its range', () => {
    const [started, ...rest] = events;
    expect(violationOf(replayDocument([started ?? {}, { type: 'Teleported' }, ...rest])).path).toBe(
      '$.events[1].type',
    );
    expect(violationOf(replayDocument(events, { heartsRemaining: 9 })).path).toBe(
      '$.heartsRemaining',
    );
    expect(violationOf(replayDocument(events, { opponent: { kind: 'HUMAN' } })).path).toBe(
      '$.opponent.kind',
    );
  });
});
