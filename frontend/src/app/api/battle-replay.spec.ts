import {
  GOLDEN_EVENTS,
  RUN_ONLY_FIELDS,
  goldenReplay,
  publicReplayDocument,
  replayDocument,
} from '../../testing/replay-fixture';
import { parseBattleReplay, parsePublicReplay, replayOutcome } from './battle-replay';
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
    expect(replay.ended.leftFinal).toEqual({ hp: 48, block: 0, milliStamina: 4700 });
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
describe('parsePublicReplay', () => {
  function publicViolationOf(document: object): ContractViolation {
    try {
      parsePublicReplay(document);
    } catch (error) {
      if (error instanceof ContractViolation) return error;
      throw error;
    }
    throw new Error('the public replay parsed');
  }
  it('parses the same timeline, summary and opponent as the run reply', () => {
    const shared = parsePublicReplay(publicReplayDocument(events));
    const run = goldenReplay('chaos-vs-rich');
    expect(shared.battleId).toBe(run.battleId);
    expect(shared.round).toBe(run.round);
    expect(shared.opponent).toEqual(run.opponent);
    expect(shared.events).toEqual(run.events);
    expect(shared.ended).toBe(shared.events.at(-1));
    expect(shared.summary).toEqual(run.summary);
    expect(Object.keys(shared)).not.toContain('runId');
  });
  it('rejects a reply that names its run or its run progress', () => {
    for (const [field, leaked] of Object.entries(RUN_ONLY_FIELDS)) {
      expect(publicViolationOf(publicReplayDocument(events, { [field]: leaked })).path).toBe(
        `$.${field}`,
      );
    }
  });
});
describe('replayOutcome', () => {
  it('reads the result of the player on the LEFT from BattleEnded.winner', () => {
    expect(replayOutcome(goldenReplay('chaos-vs-rich'))).toBe('WIN');
    const ended = (winner: string) =>
      parsePublicReplay(
        publicReplayDocument([...events.slice(0, -1), { ...(events.at(-1) ?? {}), winner }]),
      );
    expect(replayOutcome(ended('RIGHT'))).toBe('LOSS');
    expect(replayOutcome(ended('DRAW'))).toBe('DRAW');
  });
});
