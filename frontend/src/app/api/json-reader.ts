export class ContractViolation extends Error {
  constructor(
    readonly path: string,
    readonly expected: string,
    readonly actual: unknown,
  ) {
    super(`${path}: expected ${expected}, got ${JSON.stringify(actual) ?? String(actual)}`);
    this.name = 'ContractViolation';
  }
}

export interface IntRange {
  readonly min: number;
  readonly max?: number;
}

export interface LengthRange {
  readonly min?: number;
  readonly max?: number;
}

function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export class JsonReader {
  constructor(
    private readonly value: unknown,
    readonly path = '$',
  ) {}

  field(key: string): JsonReader {
    const record = this.record();
    return new JsonReader(
      Object.hasOwn(record, key) ? record[key] : undefined,
      `${this.path}.${key}`,
    );
  }

  optional<T>(key: string, read: (field: JsonReader) => T): T | undefined {
    const field = this.field(key);
    return field.value === undefined ? undefined : read(field);
  }

  absent(): void {
    if (this.value !== undefined) this.fail('no value');
  }

  onlyKeys(known: readonly string[]): void {
    const record = this.record();
    const unknown = Object.keys(record).find((key) => !known.includes(key));
    if (unknown !== undefined) {
      throw new ContractViolation(`${this.path}.${unknown}`, 'no such key', record[unknown]);
    }
  }

  string(): string {
    if (typeof this.value !== 'string') this.fail('a string');
    return this.value;
  }

  nonEmptyString(): string {
    const value = this.string();
    if (value === '') this.fail('a non-empty string');
    return value;
  }

  matching(pattern: RegExp): string {
    const value = this.string();
    if (!pattern.test(value)) this.fail(`a string matching ${pattern.source}`);
    return value;
  }

  isString(): boolean {
    return typeof this.value === 'string';
  }
  boolean(): boolean {
    if (typeof this.value !== 'boolean') this.fail('a boolean');
    return this.value;
  }

  int({ min, max }: IntRange): number {
    const value = this.value;
    const inRange =
      typeof value === 'number' &&
      Number.isInteger(value) &&
      value >= min &&
      (max === undefined || value <= max);
    if (!inRange)
      this.fail(max === undefined ? `an integer >= ${min}` : `an integer in ${min}..${max}`);
    return value;
  }

  array<T>(read: (item: JsonReader) => T, { min = 0, max }: LengthRange = {}): T[] {
    const value = this.value;
    const sized =
      Array.isArray(value) && value.length >= min && (max === undefined || value.length <= max);
    if (!sized)
      this.fail(max === undefined ? `an array of at least ${min}` : `an array of ${min}..${max}`);
    return value.map((item, index) => read(new JsonReader(item, `${this.path}[${index}]`)));
  }

  nonEmptyArray<T>(read: (item: JsonReader) => T): [T, ...T[]] {
    const [first, ...rest] = this.array(read, { min: 1 });
    if (first === undefined) this.fail('a non-empty array');
    return [first, ...rest];
  }

  entries<T>(read: (key: string, field: JsonReader) => T): T[] {
    return Object.keys(this.record()).map((key) => read(key, this.field(key)));
  }
  oneOf<const T extends string | number>(members: readonly T[]): T {
    const value = this.value;
    const member = members.find((candidate) => candidate === value);
    if (member === undefined) this.fail(`one of ${members.join(', ')}`);
    return member;
  }

  branded<T extends string>(isBranded: (value: string) => value is T, expected: string): T {
    const value = this.string();
    if (!isBranded(value)) this.fail(expected);
    return value;
  }

  brandedInt<T extends number>(isBranded: (value: number) => value is T, expected: string): T {
    const value = this.value;
    if (typeof value !== 'number' || !isBranded(value)) this.fail(expected);
    return value;
  }
  private record(): Readonly<Record<string, unknown>> {
    if (!isRecord(this.value)) this.fail('an object');
    return this.value;
  }

  private fail(expected: string): never {
    throw new ContractViolation(this.path, expected, this.value);
  }
}
