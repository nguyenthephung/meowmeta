import { ERROR_CODES, type Schemas } from './contract';
import { JsonReader } from './json-reader';

export type Problem = Readonly<Schemas['Problem']>;

const MIN_ERROR_STATUS = 400;
const MAX_ERROR_STATUS = 599;

/** RFC 9457 body of an `application/problem+json` error response. */
export function parseProblem(value: unknown): Problem {
  const json = new JsonReader(value);
  const detail = json.optional('detail', (field) => field.string());
  const instance = json.optional('instance', (field) => field.string());
  return {
    type: json.field('type').string(),
    title: json.field('title').string(),
    status: json.field('status').int({ min: MIN_ERROR_STATUS, max: MAX_ERROR_STATUS }),
    code: json.field('code').oneOf(ERROR_CODES),
    ...(detail === undefined ? {} : { detail }),
    ...(instance === undefined ? {} : { instance }),
  };
}
