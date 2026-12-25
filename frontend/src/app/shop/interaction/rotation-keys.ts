const ROTATE_KEYS: ReadonlySet<string> = new Set(['r', 'R']);

/** GDD 7.1: `R` rotates the held piece 90° clockwise once per press; held-key repeats and shortcuts do not. */
export function isRotateKey(event: KeyboardEvent): boolean {
  return ROTATE_KEYS.has(event.key) && !event.repeat && !event.ctrlKey && !event.metaKey && !event.altKey;
}
