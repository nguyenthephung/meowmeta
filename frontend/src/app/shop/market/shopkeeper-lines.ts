import type { RunId } from '../../api/contract';
import { ContractViolation, JsonReader } from '../../api/json-reader';
import linesVi from '../../i18n/shopkeeper-lines.vi.json';
import { LINE_KEYS, type ShopkeeperEvent } from './shopkeeper';
type Lines<Line> = readonly [Line, Line, ...Line[]];
type SpokenKey = Exclude<ShopkeeperEvent['kind'], 'RECIPE_HINT'>;
export interface HintLine {
  readonly unnamed: string;
  readonly named: string;
}
export type ShopkeeperLines = Readonly<Record<SpokenKey, Lines<string>>> & {
  readonly RECIPE_HINT: Lines<HintLine>;
};
export interface LineSeed {
  readonly runId: RunId;
  readonly round: number;
  readonly actionCount: number;
}
const INGREDIENT = '{ingredient}';
const RESULT = '{result}';
function atLeastTwo<Line>(field: JsonReader, read: (line: JsonReader) => Line): Lines<Line> {
  const lines = field.array(read);
  const [first, second, ...rest] = lines;
  if (first === undefined || second === undefined) {
    throw new ContractViolation(field.path, 'at least 2 lines', lines.length);
  }
  return [first, second, ...rest];
}
function hintLine(json: JsonReader): HintLine {
  json.onlyKeys(['unnamed', 'named']);
  return {
    unnamed: json.field('unnamed').matching(/^(?!.*\{result\}).*\{ingredient\}/),
    named: json.field('named').matching(/\{ingredient\}.*\{result\}/),
  };
}
export function parseShopkeeperLines(value: unknown): ShopkeeperLines {
  const json = new JsonReader(value);
  json.onlyKeys(LINE_KEYS);
  const spoken = (key: SpokenKey) => atLeastTwo(json.field(key), (line) => line.nonEmptyString());
  return {
    NOT_ENOUGH_GOLD: spoken('NOT_ENOUGH_GOLD'),
    ROLL_REFUSED: spoken('ROLL_REFUSED'),
    BROKE: spoken('BROKE'),
    BUY_RARE: spoken('BUY_RARE'),
    BUY: spoken('BUY'),
    ROLL: spoken('ROLL'),
    ROLL_FREE: spoken('ROLL_FREE'),
    SELL: spoken('SELL'),
    SELL_CHEAP: spoken('SELL_CHEAP'),
    RESERVE: spoken('RESERVE'),
    RARE_REVEAL: spoken('RARE_REVEAL'),
    RECIPE_HINT: atLeastTwo(json.field('RECIPE_HINT'), hintLine),
    STREAK_LOSS: spoken('STREAK_LOSS'),
    LOST_LAST: spoken('LOST_LAST'),
    STREAK_WIN: spoken('STREAK_WIN'),
    INTEREST: spoken('INTEREST'),
    SHOP_OPEN: spoken('SHOP_OPEN'),
    IDLE: spoken('IDLE'),
  };
}
export const SHOPKEEPER_LINES = parseShopkeeperLines(linesVi);
const FNV_OFFSET = 0x811c9dc5;
const FNV_PRIME = 0x01000193;
function fnv1a(text: string): number {
  let hash = FNV_OFFSET;
  for (let index = 0; index < text.length; index++) {
    hash = Math.imul(hash ^ text.charCodeAt(index), FNV_PRIME);
  }
  return hash >>> 0;
}
function pick<Line>(lines: Lines<Line>, { runId, round, actionCount }: LineSeed): Line {
  const line = lines[fnv1a(`${runId}:${round}:${actionCount}`) % lines.length];
  if (line === undefined) throw new Error('a line index past the end of its lines');
  return line;
}
export function shopkeeperLine(event: ShopkeeperEvent, seed: LineSeed): string {
  if (event.kind !== 'RECIPE_HINT') return pick(SHOPKEEPER_LINES[event.kind], seed);
  const { ingredientName, resultName } = event;
  const hint = pick(SHOPKEEPER_LINES.RECIPE_HINT, seed);
  return resultName === undefined
    ? hint.unnamed.replace(INGREDIENT, () => ingredientName)
    : hint.named.replace(INGREDIENT, () => ingredientName).replace(RESULT, () => resultName);
}
