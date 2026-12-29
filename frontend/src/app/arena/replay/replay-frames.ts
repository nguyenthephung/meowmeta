import type { Side, StatusType, Tick } from '../../api/contract';
import type { BattleEvent, PublicReplay } from '../../api/battle-replay';
import { hitGrade, traumaPermille, type HitGrade, type HpDrop } from './fx-curves';

export type ShownStatus = Exclude<StatusType, 'BLOCK'>;
export type StatusStacks = Readonly<Record<ShownStatus, number>>;

export interface HeroFrame {
  readonly hp: number;
  readonly maxHp: number;
  readonly block: number;
  readonly milliStamina: number;
  readonly statuses: StatusStacks;
}

export interface ReplayFrame {
  readonly tick: Tick;
  readonly LEFT: HeroFrame;
  readonly RIGHT: HeroFrame;
}

export interface ReplayFrames {
  readonly lastTick: Tick;
  frame(tick: Tick): ReplayFrame;
}

interface Milestone {
  readonly tick: number;
  readonly milliStamina: number;
}

type Discrete = Omit<HeroFrame, 'milliStamina'>;

const NO_STATUSES: StatusStacks = {
  HASTE: 0,
  EMPOWER: 0,
  REGEN: 0,
  LUCK: 0,
  VAMPIRISM: 0,
  THORNS: 0,
  POISON: 0,
  BURN: 0,
  BLIND: 0,
  COLD: 0,
};

const OTHER: Readonly<Record<Side, Side>> = { LEFT: 'RIGHT', RIGHT: 'LEFT' };

type Heroes = Record<Side, Discrete>;

function change(hero: Discrete, { hp = 0, block = 0 }: { hp?: number; block?: number }): Discrete {
  return { ...hero, hp: hero.hp + hp, block: hero.block + block };
}

function applyDiscrete(heroes: Heroes, event: BattleEvent): void {
  switch (event.type) {
    case 'AttackResolved': {
      const defender = OTHER[event.side];
      heroes[defender] = change(heroes[defender], {
        hp: -event.hpLost,
        block: -event.blockAbsorbed,
      });
      heroes[event.side] = change(heroes[event.side], {
        hp: event.vampirismHealed - event.thornsHpLost,
        block: -event.thornsBlockAbsorbed,
      });
      return;
    }
    case 'StatusTicked':
      heroes[event.side] = change(heroes[event.side], {
        hp: event.hpHealed - event.hpLost,
        block: -event.blockAbsorbed,
      });
      return;
    case 'HeroHealed':
      heroes[event.side] = change(heroes[event.side], { hp: event.hpHealed });
      return;
    case 'FatigueTicked':
      heroes.LEFT = change(heroes.LEFT, { hp: -event.leftDamage });
      heroes.RIGHT = change(heroes.RIGHT, { hp: -event.rightDamage });
      return;
    case 'HeroRevived':
      heroes[event.side] = { ...heroes[event.side], hp: event.restoredHp };
      return;
    case 'StatusChanged': {
      const hero = heroes[event.side];
      const { statusType, newTotal } = event;
      heroes[event.side] =
        statusType === 'BLOCK'
          ? { ...hero, block: newTotal }
          : { ...hero, statuses: { ...hero.statuses, [statusType]: newTotal } };
      return;
    }
    case 'BattleStarted':
    case 'BattleEnded':
    case 'ItemTriggered':
    case 'OutOfStamina':
    case 'StaminaChanged':
    case 'DivineShieldChanged':
    case 'ItemFrozen':
    case 'StaminaFrozen':
      return;
  }
}

function staminaMilestone(event: BattleEvent, side: Side): number | undefined {
  switch (event.type) {
    case 'ItemTriggered':
      return event.side === side ? event.milliStaminaAfter : undefined;
    case 'OutOfStamina':
      return event.side === side ? event.milliStamina : undefined;
    case 'StaminaChanged':
      return event.side === side ? event.newTotal : undefined;
    case 'BattleEnded':
      return side === 'LEFT' ? event.leftFinal.milliStamina : event.rightFinal.milliStamina;
    default:
      return undefined;
  }
}

function staminaMilestones(replay: PublicReplay, side: Side): Milestone[] {
  const initial = side === 'LEFT' ? replay.started.leftHero : replay.started.rightHero;
  const milestones: Milestone[] = [{ tick: 0, milliStamina: initial.milliStamina }];
  for (const event of replay.events) {
    const milliStamina = staminaMilestone(event, side);
    if (milliStamina === undefined) continue;
    if (milestones.at(-1)?.tick === event.tick) milestones.pop();
    milestones.push({ tick: event.tick, milliStamina });
  }
  return milestones;
}

function interpolatedStamina(milestones: readonly Milestone[], lastTick: number): number[] {
  const stamina: number[] = [];
  milestones.forEach((to, index) => {
    const from = milestones[index - 1];
    if (from === undefined) {
      stamina[to.tick] = to.milliStamina;
      return;
    }
    const span = to.tick - from.tick;
    for (let tick = from.tick + 1; tick <= to.tick; tick++) {
      const progress = (to.milliStamina - from.milliStamina) * (tick - from.tick);
      stamina[tick] = from.milliStamina + Math.floor(progress / span);
    }
  });
  if (stamina.length !== lastTick + 1) {
    throw new Error(`stamina milestones end at tick ${stamina.length - 1}, not ${lastTick}`);
  }
  return stamina;
}

export interface HpReplay {
  readonly started: Pick<PublicReplay['started'], 'leftHero' | 'rightHero'>;
  readonly events: readonly BattleEvent[];
}
function startingHeroes({ started }: HpReplay): Heroes {
  const start = (maxHp: number): Discrete => ({
    hp: maxHp,
    maxHp,
    block: 0,
    statuses: NO_STATUSES,
  });
  return { LEFT: start(started.leftHero.maxHp), RIGHT: start(started.rightHero.maxHp) };
}
export type HpBySide = Readonly<Record<Side, number>>;
/** Máu of both Heroes right after each event, by event index. */
export function hpAfterEachEvent(replay: HpReplay): readonly HpBySide[] {
  const heroes = startingHeroes(replay);
  return replay.events.map((event) => {
    applyDiscrete(heroes, event);
    return { LEFT: heroes.LEFT.hp, RIGHT: heroes.RIGHT.hp };
  });
}
export interface HeroHpDrop extends HpDrop {
  readonly index: number;
  readonly side: Side;
  readonly hitGrade?: HitGrade;
}
function lossesOf(
  event: BattleEvent,
  maxHp: HpBySide,
): { side: Side; lost: number; hitGrade?: HitGrade }[] {
  switch (event.type) {
    case 'AttackResolved': {
      const defender = OTHER[event.side];
      const grade = hitGrade(
        traumaPermille(event.blockAbsorbed + event.hpLost, maxHp[defender]),
        event.isCrit,
      );
      return [
        { side: defender, lost: event.hpLost, hitGrade: grade },
        { side: event.side, lost: event.thornsHpLost },
      ];
    }
    case 'StatusTicked':
      return [{ side: event.side, lost: event.hpLost }];
    case 'FatigueTicked':
      return [
        { side: 'LEFT', lost: event.leftDamage },
        { side: 'RIGHT', lost: event.rightDamage },
      ];
    default:
      return [];
  }
}
/** Every event that lowers a Hero's Máu by L > 0, in event order (GDD 7.1 "Mất Máu"). */
export function hpDrops(replay: HpReplay): readonly HeroHpDrop[] {
  const after = hpAfterEachEvent(replay);
  const maxHp = { LEFT: replay.started.leftHero.maxHp, RIGHT: replay.started.rightHero.maxHp };
  return replay.events.flatMap((event, index) =>
    lossesOf(event, maxHp)
      .filter(({ lost }) => lost > 0)
      .map((loss): HeroHpDrop => ({
        ...loss,
        index,
        tick: event.tick,
        hpAfter: after[index][loss.side],
      })),
  );
}
function discreteFrames(replay: PublicReplay, lastTick: number): Heroes[] {
  const heroes = startingHeroes(replay);
  const frames: Heroes[] = [];
  let next = 0;
  for (let tick = 0; tick <= lastTick; tick++) {
    for (let event = replay.events[next]; event?.tick === tick; event = replay.events[++next]) {
      applyDiscrete(heroes, event);
    }
    frames.push({ ...heroes });
  }
  return frames;
}

export function replayFrames(replay: PublicReplay): ReplayFrames {
  const lastTick = replay.ended.tick;
  const discrete = discreteFrames(replay, lastTick);
  const stamina = {
    LEFT: interpolatedStamina(staminaMilestones(replay, 'LEFT'), lastTick),
    RIGHT: interpolatedStamina(staminaMilestones(replay, 'RIGHT'), lastTick),
  };
  const frames = discrete.map((heroes, tick): Omit<ReplayFrame, 'tick'> => ({
    LEFT: { ...heroes.LEFT, milliStamina: stamina.LEFT[tick] },
    RIGHT: { ...heroes.RIGHT, milliStamina: stamina.RIGHT[tick] },
  }));
  return {
    lastTick,
    frame(tick: Tick): ReplayFrame {
      const heroes = frames[tick];
      if (heroes === undefined) {
        throw new RangeError(`tick ${tick} is past the last tick ${lastTick} of this replay`);
      }
      return { tick, ...heroes };
    },
  };
}
