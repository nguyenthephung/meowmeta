import {
  CLASS_CODES,
  RUN_STATUSES,
  SIDES,
  STATUS_TYPES,
  allOf,
  isRunId,
  isTick,
  isUuid,
  type Branded,
  type ClassCode,
  type InstanceId,
  type Schemas,
  type Tick,
} from './contract';
import {
  FATIGUE_START_TICK,
  MAX_DISPLAY_NAME_LENGTH,
  MAX_HEARTS,
  MAX_HP,
  MAX_MILLI_STAMINA,
  MAX_ROUND,
  MAX_TICK,
  MAX_TRIGGERED_STARS,
  MAX_UNTIL_TICK,
} from './contract-limits';
import { ContractViolation, JsonReader } from './json-reader';
import { bagPlacement, instanceId, itemCode, itemPlacement, subclassCode } from './run-state';

export type BattleEvent = Branded<Schemas['BattleEvent']>;
export type BattleEventType = BattleEvent['type'];
export type EventOf<Type extends BattleEventType> = Extract<BattleEvent, { readonly type: Type }>;
export type BattleStarted = EventOf<'BattleStarted'>;
export type BattleEnded = EventOf<'BattleEnded'>;
export type GridSnapshot = BattleStarted['leftGrid'];
export type HeroInit = BattleStarted['leftHero'];
export type HeroFinalState = BattleEnded['leftFinal'];
export type CombatStatsSummary = BattleEnded['combatStatsSummary'];
export type ItemCombatStats = CombatStatsSummary['left'][number];

export type MidBattleEvent = Exclude<BattleEvent, BattleStarted | BattleEnded>;
export type ReplayEvents = readonly [BattleStarted, ...MidBattleEvent[], BattleEnded];

interface Timeline {
  readonly events: ReplayEvents;
  readonly started: BattleStarted;
  readonly ended: BattleEnded;
}

export type PublicReplay = Omit<Branded<Schemas['PublicReplay']>, 'events'> & Timeline;
export type BattleReplay = Omit<Branded<Schemas['BattleReplay']>, 'events'> & Timeline;
export type Opponent = BattleReplay['opponent'];
export type BattleOutcome = BattleReplay['outcome'];

type RunOnlyField = Exclude<keyof Schemas['BattleReplay'], keyof Schemas['PublicReplay']>;
const RUN_ONLY_FIELDS = allOf<RunOnlyField>()([
  'runId',
  'crafted',
  'outcome',
  'trophyDelta',
  'heartsRemaining',
  'runStatus',
]);
const OUTCOME_OF_WINNER: Readonly<Record<BattleEnded['winner'], BattleOutcome>> = {
  LEFT: 'WIN',
  RIGHT: 'LOSS',
  DRAW: 'DRAW',
};

const EVENT_TYPES = allOf<BattleEventType>()([
  'BattleStarted',
  'ItemTriggered',
  'AttackResolved',
  'OutOfStamina',
  'StatusChanged',
  'StatusTicked',
  'HeroHealed',
  'StaminaChanged',
  'FatigueTicked',
  'HeroRevived',
  'BattleEnded',
  'DivineShieldChanged',
  'ItemFrozen',
  'StaminaFrozen',
]);
const OUTCOMES = allOf<BattleOutcome>()(['WIN', 'LOSS', 'DRAW']);
const WINNERS = allOf<BattleEnded['winner']>()(['LEFT', 'RIGHT', 'DRAW']);
const OPPONENT_KINDS = allOf<Opponent['kind']>()(['GHOST', 'BOT']);
const PLACED_IN = allOf<BattleReplay['crafted'][number]['placedIn']>()(['GRID', 'STORAGE']);
const TICKED_STATUSES = allOf<EventOf<'StatusTicked'>['statusType']>()(['BURN', 'POISON', 'REGEN']);
const TROPHY_DELTAS = allOf<BattleReplay['trophyDelta']>()([0, 1]);
const FULL_STAMINA = [MAX_MILLI_STAMINA] as const;
const NON_NEGATIVE = { min: 0 };
const HP = { min: 0, max: MAX_HP };
const STAMINA = { min: 0, max: MAX_MILLI_STAMINA };
const SEED = /^-?[0-9]{1,20}$/;

function isSeed(value: string): value is string {
  return SEED.test(value);
}

function tick(json: JsonReader): Tick {
  return json.brandedInt(isTick, `a Tick in 0..${MAX_TICK}`);
}

function untilTick(json: JsonReader): number {
  return json.int({ min: 1, max: MAX_UNTIL_TICK });
}

function isNonZeroInteger(value: number): value is number {
  return Number.isSafeInteger(value) && value !== 0;
}

function nonZero(json: JsonReader): number {
  return json.brandedInt(isNonZeroInteger, 'a non-zero integer');
}

function isFirstTick(value: number): value is Tick {
  return value === 0;
}

function isFatigueTick(value: number): value is Tick {
  return isTick(value) && value >= FATIGUE_START_TICK;
}

function sourceItemId(json: JsonReader): InstanceId {
  return instanceId(json.field('sourceItemId'));
}

function side(json: JsonReader) {
  return json.field('side').oneOf(SIDES);
}

function classCode(json: JsonReader): ClassCode {
  return json.oneOf(CLASS_CODES);
}

function heroInit(json: JsonReader): HeroInit {
  const subclass = json.optional('subclassCode', subclassCode);
  return {
    classCode: classCode(json.field('classCode')),
    ...(subclass === undefined ? {} : { subclassCode: subclass }),
    maxHp: json.field('maxHp').int(HP),
    milliStamina: json.field('milliStamina').oneOf(FULL_STAMINA),
  };
}

function gridSnapshot(json: JsonReader): GridSnapshot {
  return {
    bags: json.field('bags').array(bagPlacement),
    items: json.field('items').array(itemPlacement),
  };
}

function heroFinalState(json: JsonReader): HeroFinalState {
  return {
    hp: json.field('hp').int(HP),
    block: json.field('block').int(NON_NEGATIVE),
    milliStamina: json.field('milliStamina').int(STAMINA),
  };
}

function itemCombatStats(json: JsonReader): ItemCombatStats {
  return {
    itemInstanceId: instanceId(json.field('itemInstanceId')),
    itemCode: itemCode(json.field('itemCode')),
    triggers: json.field('triggers').int(NON_NEGATIVE),
    damageDealt: json.field('damageDealt').int(NON_NEGATIVE),
    blockGained: json.field('blockGained').int(NON_NEGATIVE),
    hpHealed: json.field('hpHealed').int(NON_NEGATIVE),
  };
}

function combatStatsSummary(json: JsonReader): CombatStatsSummary {
  return {
    left: json.field('left').array(itemCombatStats),
    right: json.field('right').array(itemCombatStats),
  };
}

function battleStarted(json: JsonReader): BattleStarted {
  return {
    type: 'BattleStarted',
    tick: json.field('tick').brandedInt(isFirstTick, 'tick 0'),
    seed: json.field('seed').branded(isSeed, 'a decimal Seed'),
    firstSide: json.field('firstSide').oneOf(SIDES),
    leftHero: heroInit(json.field('leftHero')),
    rightHero: heroInit(json.field('rightHero')),
    leftGrid: gridSnapshot(json.field('leftGrid')),
    rightGrid: gridSnapshot(json.field('rightGrid')),
  };
}

function battleEnded(json: JsonReader): BattleEnded {
  return {
    type: 'BattleEnded',
    tick: tick(json.field('tick')),
    winner: json.field('winner').oneOf(WINNERS),
    totalTicks: tick(json.field('totalTicks')),
    leftFinal: heroFinalState(json.field('leftFinal')),
    rightFinal: heroFinalState(json.field('rightFinal')),
    combatStatsSummary: combatStatsSummary(json.field('combatStatsSummary')),
  };
}

function battleEvent(json: JsonReader): BattleEvent {
  const type = json.field('type').oneOf(EVENT_TYPES);
  switch (type) {
    case 'BattleStarted':
      return battleStarted(json);
    case 'BattleEnded':
      return battleEnded(json);
    case 'ItemTriggered':
      return {
        type,
        tick: tick(json.field('tick')),
        side: side(json),
        itemInstanceId: instanceId(json.field('itemInstanceId')),
        itemCode: itemCode(json.field('itemCode')),
        targetSide: json.field('targetSide').oneOf(SIDES),
        triggeredStarCount: json
          .field('triggeredStarCount')
          .int({ min: 0, max: MAX_TRIGGERED_STARS }),
        milliStaminaAfter: json.field('milliStaminaAfter').int(STAMINA),
      };
    case 'AttackResolved':
      return {
        type,
        tick: tick(json.field('tick')),
        side: side(json),
        itemInstanceId: instanceId(json.field('itemInstanceId')),
        rawDamage: json.field('rawDamage').int(NON_NEGATIVE),
        isCrit: json.field('isCrit').boolean(),
        isMissed: json.field('isMissed').boolean(),
        divineShieldBroken: json.field('divineShieldBroken').boolean(),
        blockAbsorbed: json.field('blockAbsorbed').int(NON_NEGATIVE),
        hpLost: json.field('hpLost').int(NON_NEGATIVE),
        vampirismHealed: json.field('vampirismHealed').int(NON_NEGATIVE),
        thornsReflected: json.field('thornsReflected').int(NON_NEGATIVE),
        thornsBlockAbsorbed: json.field('thornsBlockAbsorbed').int(NON_NEGATIVE),
        thornsHpLost: json.field('thornsHpLost').int(NON_NEGATIVE),
      };
    case 'OutOfStamina':
      return {
        type,
        tick: tick(json.field('tick')),
        side: side(json),
        itemInstanceId: instanceId(json.field('itemInstanceId')),
        milliStamina: json.field('milliStamina').int(STAMINA),
      };
    case 'StatusChanged': {
      const source = json.optional('sourceItemId', instanceId);
      return {
        type,
        tick: tick(json.field('tick')),
        side: side(json),
        statusType: json.field('statusType').oneOf(STATUS_TYPES),
        delta: nonZero(json.field('delta')),
        newTotal: json.field('newTotal').int(NON_NEGATIVE),
        ...(source === undefined ? {} : { sourceItemId: source }),
      };
    }
    case 'StatusTicked':
      return {
        type,
        tick: tick(json.field('tick')),
        side: side(json),
        statusType: json.field('statusType').oneOf(TICKED_STATUSES),
        amount: json.field('amount').int(NON_NEGATIVE),
        blockAbsorbed: json.field('blockAbsorbed').int(NON_NEGATIVE),
        hpLost: json.field('hpLost').int(NON_NEGATIVE),
        hpHealed: json.field('hpHealed').int(NON_NEGATIVE),
      };
    case 'HeroHealed':
      return {
        type,
        tick: tick(json.field('tick')),
        side: side(json),
        sourceItemId: sourceItemId(json),
        amount: json.field('amount').int(NON_NEGATIVE),
        hpHealed: json.field('hpHealed').int(NON_NEGATIVE),
      };
    case 'StaminaChanged':
      return {
        type,
        tick: tick(json.field('tick')),
        side: side(json),
        delta: nonZero(json.field('delta')),
        newTotal: json.field('newTotal').int(STAMINA),
        sourceItemId: sourceItemId(json),
      };
    case 'FatigueTicked':
      return {
        type,
        tick: json
          .field('tick')
          .brandedInt(isFatigueTick, `a Tick in ${FATIGUE_START_TICK}..${MAX_TICK}`),
        leftDamage: json.field('leftDamage').int(NON_NEGATIVE),
        rightDamage: json.field('rightDamage').int(NON_NEGATIVE),
      };
    case 'HeroRevived':
      return {
        type,
        tick: tick(json.field('tick')),
        side: side(json),
        sourceItemId: sourceItemId(json),
        restoredHp: json.field('restoredHp').int(HP),
      };
    case 'DivineShieldChanged':
      return {
        type,
        tick: tick(json.field('tick')),
        side: side(json),
        delta: nonZero(json.field('delta')),
        newTotal: json.field('newTotal').int(NON_NEGATIVE),
      };
    case 'ItemFrozen':
      return {
        type,
        tick: tick(json.field('tick')),
        side: side(json),
        itemInstanceId: instanceId(json.field('itemInstanceId')),
        untilTick: untilTick(json.field('untilTick')),
      };
    case 'StaminaFrozen':
      return {
        type,
        tick: tick(json.field('tick')),
        side: side(json),
        untilTick: untilTick(json.field('untilTick')),
      };
  }
}

function opponent(json: JsonReader): Opponent {
  const subclass = json.optional('subclassCode', subclassCode);
  const displayName = json.optional('displayName', (field) =>
    field.branded(
      (value): value is string => value.length <= MAX_DISPLAY_NAME_LENGTH,
      `a string of at most ${MAX_DISPLAY_NAME_LENGTH} characters`,
    ),
  );
  return {
    kind: json.field('kind').oneOf(OPPONENT_KINDS),
    classCode: classCode(json.field('classCode')),
    ...(subclass === undefined ? {} : { subclassCode: subclass }),
    ...(displayName === undefined ? {} : { displayName }),
  };
}

function craftResult(json: JsonReader): BattleReplay['crafted'][number] {
  return {
    recipeCode: json.field('recipeCode').string(),
    resultInstanceId: instanceId(json.field('resultInstanceId')),
    resultItemCode: itemCode(json.field('resultItemCode')),
    placedIn: json.field('placedIn').oneOf(PLACED_IN),
  };
}

function isMidBattle(event: BattleEvent): event is MidBattleEvent {
  return event.type !== 'BattleStarted' && event.type !== 'BattleEnded';
}

function timeline(json: JsonReader): Timeline {
  const parsed = json.array(battleEvent, { min: 2 });
  const started = parsed[0];
  const ended = parsed.at(-1);
  const violation = (index: number, expected: string) =>
    new ContractViolation(`${json.path}[${index}]`, expected, parsed[index]?.type);
  if (started?.type !== 'BattleStarted') throw violation(0, 'BattleStarted first');
  if (ended?.type !== 'BattleEnded') throw violation(parsed.length - 1, 'BattleEnded last');
  const midBattle = parsed.slice(1, -1).map((event, offset) => {
    if (!isMidBattle(event)) {
      throw violation(offset + 1, 'BattleStarted only first and BattleEnded only last');
    }
    return event;
  });
  const events: ReplayEvents = [started, ...midBattle, ended];
  events.forEach((event, index) => {
    const previous = events[index - 1];
    if (previous !== undefined && event.tick < previous.tick) {
      throw violation(index, `a tick >= ${previous.tick}`);
    }
  });
  if (ended.totalTicks !== ended.tick) {
    throw new ContractViolation(
      `${json.path}[${events.length - 1}].totalTicks`,
      `${ended.tick}`,
      ended.totalTicks,
    );
  }
  return { events, started, ended };
}

function publicReplay(json: JsonReader): PublicReplay {
  const { events, started, ended } = timeline(json.field('events'));
  return {
    battleId: json.field('battleId').branded(isUuid, 'a UUID BattleId'),
    round: json.field('round').int({ min: 1, max: MAX_ROUND }),
    seed: json.field('seed').branded(isSeed, 'a decimal Seed'),
    opponent: opponent(json.field('opponent')),
    events,
    summary: combatStatsSummary(json.field('summary')),
    started,
    ended,
  };
}

export function parseBattleReplay(value: unknown): BattleReplay {
  const json = new JsonReader(value);
  return {
    ...publicReplay(json),
    runId: json.field('runId').branded(isRunId, 'a UUID RunId'),
    crafted: json.field('crafted').array(craftResult),
    outcome: json.field('outcome').oneOf(OUTCOMES),
    trophyDelta: json.field('trophyDelta').oneOf(TROPHY_DELTAS),
    heartsRemaining: json.field('heartsRemaining').int({ min: 0, max: MAX_HEARTS }),
    runStatus: json.field('runStatus').oneOf(RUN_STATUSES),
  };
}

export function parsePublicReplay(value: unknown): PublicReplay {
  const json = new JsonReader(value);
  const replay = publicReplay(json);
  for (const field of RUN_ONLY_FIELDS) json.field(field).absent();
  return replay;
}

export function replayOutcome(replay: PublicReplay): BattleOutcome {
  return OUTCOME_OF_WINNER[replay.ended.winner];
}
