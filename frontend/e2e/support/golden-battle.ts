import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Schemas } from '../../src/app/api/contract';
import { HITSTOP_MS_PER_CRIT, MS_PER_TICK_AT_1X } from '../../src/app/arena/replay/playback-clock';
type GoldenEvent = Schemas['BattleEvent'];
type Started = Extract<GoldenEvent, { type: 'BattleStarted' }>;
type Ended = Extract<GoldenEvent, { type: 'BattleEnded' }>;
type Attack = Extract<GoldenEvent, { type: 'AttackResolved' }>;
export interface GoldenBattle {
  readonly events: GoldenEvent[];
  readonly summary: Ended['combatStatsSummary'];
}
export interface GoldenCrit {
  readonly tick: number;
  readonly damage: number;
  readonly targetMaxHp: number;
}
export type GoldenName =
  | 'chaos-vs-rich'
  | 'emo-vs-tech'
  | 'overclocker-vs-immortal-hat'
  | 'tech-vs-chaos'
  | 'zero-day-vs-supreme-gigachad';
const GOLDEN_DIR = join(
  __dirname,
  '..',
  '..',
  '..',
  'backend',
  'battle-engine',
  'src',
  'test',
  'resources',
  'dev',
  'meowmeta',
  'engine',
  'golden',
);
const GOLDEN = join(GOLDEN_DIR, 'chaos-vs-rich.json');
const REPLAY_START_SLACK_MS = 5_000;
function goldenEvents(name: GoldenName = 'chaos-vs-rich'): GoldenEvent[] {
  return JSON.parse(readFileSync(join(GOLDEN_DIR, `${name}.json`), 'utf8'));
}
export function goldenBattle(name: GoldenName = 'chaos-vs-rich'): GoldenBattle {
  const events = goldenEvents(name);
  const ended = events.at(-1);
  if (ended?.type !== 'BattleEnded') throw new Error(`${name} does not end in BattleEnded`);
  return { events, summary: ended.combatStatsSummary };
}
function isCrit(event: GoldenEvent): event is Attack {
  return event.type === 'AttackResolved' && event.isCrit;
}
export function goldenCrit(): GoldenCrit {
  const events = goldenEvents();
  const started = events.find((event): event is Started => event.type === 'BattleStarted');
  const crit = events.find(isCrit);
  if (started === undefined || crit === undefined) {
    throw new Error(`${GOLDEN} needs a BattleStarted and a crit AttackResolved`);
  }
  const target = crit.side === 'LEFT' ? started.rightHero : started.leftHero;
  return {
    tick: crit.tick,
    damage: crit.blockAbsorbed + crit.hpLost,
    targetMaxHp: target.maxHp,
  };
}
export function goldenReplayTimeoutMs(name: GoldenName = 'chaos-vs-rich'): number {
  const events = goldenEvents(name);
  const lastTick = events.at(-1)?.tick;
  if (lastTick === undefined) throw new Error(`${name} has no events`);
  const crits = events.filter(isCrit).length;
  return (lastTick + 1) * MS_PER_TICK_AT_1X + crits * HITSTOP_MS_PER_CRIT + REPLAY_START_SLACK_MS;
}
