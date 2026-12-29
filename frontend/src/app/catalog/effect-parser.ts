import { STATUS_TYPES, TAGS, allOf, type Branded, type Schemas } from '../api/contract';
import {
  MAX_AMOUNT,
  MAX_MILLIS,
  MAX_MILLI_STAMINA,
  MAX_MODIFIER_PERMILLE,
  MAX_NTH_TRIGGER,
  MIN_MILLIS,
  MIN_NTH_TRIGGER,
  MIN_QUANTITY,
  PERMILLE,
} from '../api/contract-limits';
import { ContractViolation, type JsonReader } from '../api/json-reader';

export type Effect = Branded<Schemas['Effect']>;
export type Trigger = Effect['trigger'];
export type Condition = NonNullable<Effect['conditions']>[number];
export type Action = Effect['actions'][number];

const TRIGGER_TYPES = allOf<Trigger['type']>()([
  'PASSIVE',
  'BATTLE_START',
  'ON_COOLDOWN',
  'EVERY_MS',
  'ON_HIT',
  'ON_HIT_TAKEN',
  'ON_HP_BELOW',
  'ON_BLOCK_DEPLETED_FIRST',
  'ON_FATIGUE_START',
  'AFTER_BATTLE_START',
  'AT_MS',
  'ON_CRIT',
  'ON_OWN_ITEM_TRIGGERED',
  'ON_BLOCK_GAINED',
  'ON_ENEMY_STATUS_AT_LEAST',
  'SHOP_START',
  'SHOP_END',
  'SHOP_ROLL',
]);
const CONDITION_TYPES = allOf<Condition['type']>()([
  'HP_BELOW',
  'ENEMY_HAS_STATUS',
  'ENEMY_DEBUFF_COUNT_AT_LEAST',
  'EVERY_NTH_TRIGGER',
  'CHANCE',
  'BAG_ITEM_COUNT_AT_LEAST',
  'STAR_TARGET_COUNT_AT_LEAST',
]);
const ACTION_TYPES = allOf<Action['type']>()([
  'DAMAGE',
  'GAIN_STATUS',
  'APPLY_STATUS',
  'HEAL',
  'STAMINA',
  'DRAIN_ENEMY_STAMINA',
  'SPEED_MODIFIER',
  'CRIT_BONUS',
  'DAMAGE_BONUS',
  'STAR_EFFECT_AMPLIFY',
  'REDUCE_INCOMING_DAMAGE',
  'INCOMING_CRIT_REDUCTION',
  'NEGATE_INCOMING_STATUS',
  'REDUCE_INCOMING_STATUS',
  'DESTROY_ENEMY_BLOCK',
  'DIVINE_SHIELD',
  'FREEZE_ITEM',
  'FREEZE_STAMINA',
  'CLEANSE',
  'STEAL_STATUS',
  'RETRIGGER',
  'GOLD',
  'ON_SALE_CHANCE_BONUS',
  'REVIVE',
  'DAMAGE_AMPLIFY',
  'STATUS_GAIN_AMPLIFY',
  'EFFECT_AMPLIFY',
  'STAMINA_COST_REDUCTION',
  'FATIGUE_DAMAGE_REDUCTION',
  'ENEMY_STATUS_TICK_INTERVAL',
  'STEAL_BLOCK',
]);
const MODIFIER_TARGETS = allOf<Schemas['ModifierTarget']>()([
  'THIS_ITEM',
  'STAR_TARGETS',
  'BAG_CONTENTS',
  'OWN_ITEMS',
  'OWN_CRAFTED_ITEMS',
  'RANDOM_OWN_ITEM',
]);
const OWN_ITEM_SCOPES = allOf<Schemas['OnOwnItemTriggeredTrigger']['scope']>()([
  'STAR_TARGETS',
  'OWN_ITEMS',
]);
const RETIMED_STATUSES = allOf<Schemas['EnemyStatusTickIntervalAction']['status']>()(['POISON']);
const DELIVERIES = allOf<Schemas['DamageAction']['delivery']>()(['MELEE', 'RANGED']);
const VISUALS = allOf<NonNullable<Schemas['DamageAction']['visual']>>()(['LASER', 'LIGHTNING']);
const FREEZE_SELECTORS = allOf<Schemas['FreezeItemAction']['selector']>()([
  'MOST_EXPENSIVE_ENEMY_ITEM',
  'RANDOM_ENEMY_ITEM',
]);
const HEROES = allOf<Schemas['Hero']>()(['SELF', 'ENEMY']);
const STATUS_KINDS = allOf<Schemas['StatusKind']>()(['BUFF', 'DEBUFF']);
const STEALABLE_KINDS = allOf<Schemas['StealStatusAction']['kind']>()(['BUFF']);
const ALL = allOf<Exclude<Schemas['CleanseAction']['count'], number>>()(['ALL']);

const amount = (json: JsonReader) => json.int({ min: MIN_QUANTITY, max: MAX_AMOUNT });
const chance = (json: JsonReader) => json.int({ min: MIN_QUANTITY, max: PERMILLE });
const permille = (json: JsonReader) => json.int({ min: MIN_QUANTITY, max: MAX_MODIFIER_PERMILLE });
const millis = (json: JsonReader) => json.int({ min: MIN_MILLIS, max: MAX_MILLIS });
const milliStamina = (json: JsonReader) => json.int({ min: MIN_QUANTITY, max: MAX_MILLI_STAMINA });
const statuses = (json: JsonReader) => json.nonEmptyArray((status) => status.oneOf(STATUS_TYPES));
const target = (json: JsonReader) => json.field('target').oneOf(MODIFIER_TARGETS);
const targetTags = (json: JsonReader) => {
  const tags = json.optional('targetTags', (field) =>
    field.nonEmptyArray((tag) => tag.oneOf(TAGS)),
  );
  return tags === undefined ? {} : { targetTags: tags };
};
const perStatusStacks = (json: JsonReader) => {
  const scaling = json.optional('perStatusStacks', (field) => ({
    hero: field.field('hero').oneOf(HEROES),
    status: field.field('status').oneOf(STATUS_TYPES),
    stacks: amount(field.field('stacks')),
  }));
  return scaling === undefined ? {} : { perStatusStacks: scaling };
};
const perStarMatch = (json: JsonReader) => {
  const value = json.optional('perStarMatch', (field) => field.boolean());
  return value === undefined ? {} : { perStarMatch: value };
};

function trigger(json: JsonReader): Trigger {
  const type = json.field('type').oneOf(TRIGGER_TYPES);
  switch (type) {
    case 'EVERY_MS':
      return { type, intervalMs: millis(json.field('intervalMs')) };
    case 'ON_HIT_TAKEN': {
      const meleeOnly = json.optional('meleeOnly', (field) => field.boolean());
      return meleeOnly === undefined ? { type } : { type, meleeOnly };
    }
    case 'ON_HP_BELOW':
      return { type, permille: chance(json.field('permille')) };
    case 'AT_MS':
      return { type, atMs: millis(json.field('atMs')) };
    case 'ON_OWN_ITEM_TRIGGERED':
      return { type, scope: json.field('scope').oneOf(OWN_ITEM_SCOPES) };
    case 'ON_BLOCK_GAINED':
      return { type, per: amount(json.field('per')) };
    case 'ON_ENEMY_STATUS_AT_LEAST':
      return {
        type,
        status: json.field('status').oneOf(STATUS_TYPES),
        atLeast: amount(json.field('atLeast')),
      };
    case 'AFTER_BATTLE_START':
    case 'ON_CRIT':
    case 'PASSIVE':
    case 'BATTLE_START':
    case 'ON_COOLDOWN':
    case 'ON_HIT':
    case 'ON_BLOCK_DEPLETED_FIRST':
    case 'ON_FATIGUE_START':
    case 'SHOP_START':
    case 'SHOP_END':
    case 'SHOP_ROLL':
      return { type };
  }
}

function condition(json: JsonReader): Condition {
  const type = json.field('type').oneOf(CONDITION_TYPES);
  switch (type) {
    case 'HP_BELOW':
    case 'CHANCE':
      return { type, permille: chance(json.field('permille')) };
    case 'ENEMY_HAS_STATUS':
      return {
        type,
        status: json.field('status').oneOf(STATUS_TYPES),
        atLeast: amount(json.field('atLeast')),
      };
    case 'EVERY_NTH_TRIGGER':
      return { type, n: json.field('n').int({ min: MIN_NTH_TRIGGER, max: MAX_NTH_TRIGGER }) };
    case 'ENEMY_DEBUFF_COUNT_AT_LEAST':
    case 'BAG_ITEM_COUNT_AT_LEAST':
    case 'STAR_TARGET_COUNT_AT_LEAST':
      return { type, count: amount(json.field('count')) };
  }
}

function damage(json: JsonReader): Action {
  const min = amount(json.field('min'));
  const max = amount(json.field('max'));
  if (max < min)
    throw new ContractViolation(json.field('max').path, `an integer >= min ${min}`, max);
  const ignoreBlockPermille = json.optional('ignoreBlockPermille', chance);
  const cannotMiss = json.optional('cannotMiss', (field) => field.boolean());
  const visual = json.optional('visual', (field) => field.oneOf(VISUALS));
  return {
    type: 'DAMAGE',
    min,
    max,
    delivery: json.field('delivery').oneOf(DELIVERIES),
    ...(ignoreBlockPermille === undefined ? {} : { ignoreBlockPermille }),
    ...(cannotMiss === undefined ? {} : { cannotMiss }),
    ...(visual === undefined ? {} : { visual }),
  };
}

function gainStatus(json: JsonReader): Action {
  const perGoldHeld = json.optional('perGoldHeld', amount);
  const maxStacks = json.optional('maxStacks', amount);
  if (maxStacks !== undefined && perGoldHeld === undefined)
    throw new ContractViolation(
      json.field('maxStacks').path,
      'maxStacks only with perGoldHeld',
      maxStacks,
    );
  return {
    type: 'GAIN_STATUS',
    status: json.field('status').oneOf(STATUS_TYPES),
    stacks: amount(json.field('stacks')),
    ...(perGoldHeld === undefined ? {} : { perGoldHeld }),
    ...(maxStacks === undefined ? {} : { maxStacks }),
  };
}

function action(json: JsonReader): Action {
  const type = json.field('type').oneOf(ACTION_TYPES);
  switch (type) {
    case 'DAMAGE':
      return damage(json);
    case 'GAIN_STATUS':
      return gainStatus(json);
    case 'APPLY_STATUS':
      return {
        type,
        status: json.field('status').oneOf(STATUS_TYPES),
        stacks: amount(json.field('stacks')),
      };
    case 'HEAL':
    case 'REDUCE_INCOMING_DAMAGE':
    case 'DESTROY_ENEMY_BLOCK':
    case 'GOLD':
      return { type, amount: amount(json.field('amount')) };
    case 'STAMINA':
    case 'DRAIN_ENEMY_STAMINA':
      return { type, milliStamina: milliStamina(json.field('milliStamina')) };
    case 'SPEED_MODIFIER': {
      const durationMs = json.optional('durationMs', millis);
      return {
        type,
        target: target(json),
        ...targetTags(json),
        permille: permille(json.field('permille')),
        ...perStarMatch(json),
        ...(durationMs === undefined ? {} : { durationMs }),
      };
    }
    case 'CRIT_BONUS':
      return {
        type,
        target: json.field('target').oneOf(MODIFIER_TARGETS),
        permille: chance(json.field('permille')),
        ...perStarMatch(json),
      };
    case 'DAMAGE_BONUS': {
      const perGoldHeld = json.optional('perGoldHeld', amount);
      return {
        type,
        target: target(json),
        ...targetTags(json),
        amount: amount(json.field('amount')),
        ...perStarMatch(json),
        ...(perGoldHeld === undefined ? {} : { perGoldHeld }),
        ...perStatusStacks(json),
      };
    }
    case 'STAR_EFFECT_AMPLIFY':
      return {
        type,
        target: json.field('target').oneOf(MODIFIER_TARGETS),
        permille: permille(json.field('permille')),
      };
    case 'INCOMING_CRIT_REDUCTION':
      return { type, permille: chance(json.field('permille')) };
    case 'NEGATE_INCOMING_STATUS':
      return {
        type,
        statuses: statuses(json.field('statuses')),
        stacks: amount(json.field('stacks')),
      };
    case 'REDUCE_INCOMING_STATUS':
      return {
        type,
        statuses: statuses(json.field('statuses')),
        permille: chance(json.field('permille')),
      };
    case 'DIVINE_SHIELD':
      return {
        type,
        charges: amount(json.field('charges')),
        minDamage: amount(json.field('minDamage')),
      };
    case 'FREEZE_ITEM':
      return {
        type,
        selector: json.field('selector').oneOf(FREEZE_SELECTORS),
        durationMs: millis(json.field('durationMs')),
      };
    case 'FREEZE_STAMINA':
      return { type, durationMs: millis(json.field('durationMs')) };
    case 'CLEANSE': {
      const count = json.field('count');
      return {
        type,
        from: json.field('from').oneOf(HEROES),
        kind: json.field('kind').oneOf(STATUS_KINDS),
        count: count.isString() ? count.oneOf(ALL) : amount(count),
      };
    }
    case 'STEAL_STATUS':
      return {
        type,
        kind: json.field('kind').oneOf(STEALABLE_KINDS),
        stacks: amount(json.field('stacks')),
      };
    case 'RETRIGGER':
      return { type, count: amount(json.field('count')) };
    case 'ON_SALE_CHANCE_BONUS':
      return { type, permille: chance(json.field('permille')) };
    case 'REVIVE':
      return { type, hpPermille: chance(json.field('hpPermille')) };
    case 'DAMAGE_AMPLIFY':
      return {
        type,
        target: target(json),
        ...targetTags(json),
        permille: permille(json.field('permille')),
        ...perStatusStacks(json),
      };
    case 'STATUS_GAIN_AMPLIFY':
      return {
        type,
        target: target(json),
        statuses: statuses(json.field('statuses')),
        permille: permille(json.field('permille')),
      };
    case 'EFFECT_AMPLIFY':
      return { type, target: target(json), permille: permille(json.field('permille')) };
    case 'STAMINA_COST_REDUCTION':
      return { type, target: target(json), permille: chance(json.field('permille')) };
    case 'FATIGUE_DAMAGE_REDUCTION':
    case 'STEAL_BLOCK':
      return { type, permille: chance(json.field('permille')) };
    case 'ENEMY_STATUS_TICK_INTERVAL':
      return {
        type,
        status: json.field('status').oneOf(RETIMED_STATUSES),
        intervalMs: millis(json.field('intervalMs')),
      };
  }
}

export function effect(json: JsonReader): Effect {
  const conditions = json.optional('conditions', (field) => field.array(condition));
  const starTag = json.optional('starTag', (field) => field.oneOf(TAGS));
  return {
    trigger: trigger(json.field('trigger')),
    ...(conditions === undefined ? {} : { conditions }),
    ...(starTag === undefined ? {} : { starTag }),
    actions: json.field('actions').array(action, { min: 1 }),
  };
}
