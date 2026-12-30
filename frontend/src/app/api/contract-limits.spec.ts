import { parse } from 'yaml';
import commonSchema from '../../../../catalog/schema/common.schema.json';
import effectSchema from '../../../../catalog/schema/effect.schema.json';
import itemSchema from '../../../../catalog/schema/item.schema.json';
import contractYaml from '../../../../docs/API_CONTRACT.yaml' with { loader: 'text' };
import * as limits from './contract-limits';

type LimitName = keyof typeof limits;

const CONTRACT = 'docs/API_CONTRACT.yaml';
const COMMON = 'catalog/schema/common.schema.json';
const ITEM = 'catalog/schema/item.schema.json';
const EFFECT = 'catalog/schema/effect.schema.json';

const DOCUMENTS: ReadonlyMap<string, unknown> = new Map<string, unknown>([
  [CONTRACT, parse(contractYaml)],
  [COMMON, commonSchema],
  [ITEM, itemSchema],
  [EFFECT, effectSchema],
]);

const WITHOUT_SCHEMA_BOUND: readonly LimitName[] = ['TROPHY_GOAL'];

interface Located {
  readonly file: string;
  readonly node: unknown;
}

function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function sibling(file: string, relative: string): string {
  const parts = file.split('/').slice(0, -1);
  for (const part of relative.split('/')) {
    if (part === '..') parts.pop();
    else if (part !== '.') parts.push(part);
  }
  return parts.join('/');
}

function document(file: string): Located {
  const node = DOCUMENTS.get(file);
  if (node === undefined) throw new Error(`${file} is not loaded by this spec`);
  return { file, node };
}

function followRef(at: Located): Located {
  const ref = isRecord(at.node) ? at.node['$ref'] : undefined;
  if (typeof ref !== 'string') return at;
  const [relative, pointer = ''] = ref.split('#');
  const file = relative === '' ? at.file : sibling(at.file, relative);
  return followRef(
    walk(
      document(file),
      pointer.split('/').filter((key) => key !== ''),
    ),
  );
}

function walk(from: Located, keys: readonly string[]): Located {
  return keys.reduce((at, key) => {
    const parent = followRef(at);
    const node = Array.isArray(parent.node)
      ? parent.node[Number(key)]
      : isRecord(parent.node)
        ? parent.node[key]
        : undefined;
    if (node === undefined) throw new Error(`${parent.file} has no ${key} under ${keys.join('.')}`);
    return { file: parent.file, node };
  }, from);
}

function keywordValue(at: Located, keyword: string): unknown {
  const value = isRecord(at.node) ? at.node[keyword] : undefined;
  if (value !== undefined) return value;
  const target = followRef(at);
  return target === at ? undefined : keywordValue(target, keyword);
}

function bound(file: string, root: readonly string[], path: string, keyword: string): number {
  const value = keywordValue(walk(document(file), [...root, ...path.split('.')]), keyword);
  if (typeof value !== 'number') throw new Error(`${file} ${path} has no numeric ${keyword}`);
  return value;
}

const contract = (path: string, keyword: string) =>
  bound(CONTRACT, ['components', 'schemas'], path, keyword);
const common = (path: string, keyword: string) => bound(COMMON, ['$defs'], path, keyword);
const item = (path: string, keyword: string) => bound(ITEM, ['$defs', 'Item'], path, keyword);
const effect = (path: string, keyword: string) => bound(EFFECT, ['$defs'], path, keyword);
const fxVoice = (property: string, keyword: string) =>
  bound(ITEM, ['$defs', 'FxVoice'], `properties.${property}`, keyword);

const SCHEMA_BOUNDS: Readonly<Record<Exclude<LimitName, 'TROPHY_GOAL'>, () => readonly number[]>> =
  {
    GRID_COLUMNS: () => [contract('GridPoint.properties.x', 'maximum') + 1],
    GRID_ROWS: () => [contract('GridPoint.properties.y', 'maximum') + 1],
    SHOP_SLOTS: () => [
      contract('ShopState.properties.slots', 'minItems'),
      contract('ShopState.properties.slots', 'maxItems'),
      contract('ShopSlotIndex', 'maximum') + 1,
    ],
    STORAGE_CAPACITY: () => [contract('Backpack.properties.storage', 'maxItems')],
    MAX_HEARTS: () => [
      contract('RunState.properties.hearts', 'maximum'),
      contract('BattleReplay.properties.heartsRemaining', 'maximum'),
    ],
    MAX_TROPHIES: () => [contract('RunState.properties.trophies', 'maximum')],
    MAX_ROUND: () => [
      contract('Round', 'maximum'),
      contract('RunEconomy.properties.winStreak', 'maximum'),
      contract('RunEconomy.properties.lossStreak', 'maximum'),
    ],
    MAX_GOLD: () => [contract('Gold', 'maximum')],
    MAX_FREE_ROLLS: () => [contract('ShopState.properties.freeRolls', 'maximum')],
    SUBCLASS_OFFER_SIZE: () => [
      contract('RunState.properties.subclassOffer', 'minItems'),
      contract('RunState.properties.subclassOffer', 'maxItems'),
    ],
    MAX_CELL_DX: () => [common('Cell.properties.dx', 'maximum')],
    MAX_CELL_DY: () => [common('Cell.properties.dy', 'maximum')],
    MAX_STAR_DX: () => [
      common('StarSlot.properties.dx', 'maximum'),
      -common('StarSlot.properties.dx', 'minimum'),
    ],
    MAX_STAR_DY: () => [
      common('StarSlot.properties.dy', 'maximum'),
      -common('StarSlot.properties.dy', 'minimum'),
    ],
    MAX_STAR_SLOTS: () => [common('StarSlots', 'maxItems')],
    PERMILLE: () => [item('properties.sellRefundPermille', 'maximum'), common('Chance', 'maximum')],
    DEFAULT_SELL_REFUND_PERMILLE: () => [item('properties.sellRefundPermille', 'default')],
    MIN_FX_PITCH_HZ: () => [fxVoice('pitchHz', 'minimum')],
    MAX_FX_PITCH_HZ: () => [fxVoice('pitchHz', 'maximum')],
    MIN_FX_DURATION_MS: () => [fxVoice('durationMs', 'minimum')],
    MAX_FX_DURATION_MS: () => [fxVoice('durationMs', 'maximum')],
    MIN_MILLIS: () => [item('properties.cooldownMs', 'minimum'), common('Millis', 'minimum')],
    MAX_MILLIS: () => [item('properties.cooldownMs', 'maximum'), common('Millis', 'maximum')],
    MIN_QUANTITY: () => [
      common('Amount', 'minimum'),
      common('Chance', 'minimum'),
      common('Permille', 'minimum'),
      common('MilliStamina', 'minimum'),
    ],
    MAX_AMOUNT: () => [common('Amount', 'maximum')],
    MAX_MODIFIER_PERMILLE: () => [common('Permille', 'maximum')],
    MIN_NTH_TRIGGER: () => [effect('Condition.oneOf.3.properties.n', 'minimum')],
    MAX_NTH_TRIGGER: () => [effect('Condition.oneOf.3.properties.n', 'maximum')],
    MAX_TICK: () => [
      contract('Tick', 'maximum'),
      contract('FatigueTicked.properties.tick', 'maximum'),
    ],
    MAX_UNTIL_TICK: () => [
      contract('ItemFrozen.properties.untilTick', 'maximum'),
      contract('StaminaFrozen.properties.untilTick', 'maximum'),
    ],
    FATIGUE_START_TICK: () => [contract('FatigueTicked.properties.tick', 'minimum')],
    MAX_HP: () => [contract('Hp', 'maximum')],
    MAX_MILLI_STAMINA: () => [
      contract('MilliStamina', 'maximum'),
      contract('HeroInit.properties.milliStamina', 'const'),
      common('MilliStamina', 'maximum'),
      item('properties.staminaCostMilli', 'maximum'),
    ],
    MAX_TRIGGERED_STARS: () => [contract('ItemTriggered.properties.triggeredStarCount', 'maximum')],
    MAX_DISPLAY_NAME_LENGTH: () => [contract('Opponent.properties.displayName', 'maxLength')],
  };

describe('contract limits', () => {
  const values = new Map<string, number>(Object.entries(limits));

  it.each(Object.entries(SCHEMA_BOUNDS))('%s equals its schema bounds', (name, schemaBounds) => {
    const bounds = schemaBounds();
    expect(bounds).toEqual(bounds.map(() => values.get(name)));
  });

  it('checks every constant except the ones the schemas do not bound', () => {
    expect([...Object.keys(SCHEMA_BOUNDS), ...WITHOUT_SCHEMA_BOUND].sort()).toEqual(
      Object.keys(limits).sort(),
    );
  });
});
