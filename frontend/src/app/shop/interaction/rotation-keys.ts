const ROTATE_KEYS: ReadonlySet<string> = new Set(['r', 'R']);

export function isRotateKey(event: KeyboardEvent): boolean {
  return (
    ROTATE_KEYS.has(event.key) && !event.repeat && !event.ctrlKey && !event.metaKey && !event.altKey
  );
}
