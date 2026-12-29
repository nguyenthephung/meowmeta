export const MEOW_GAP_SECONDS = 0.6;

/** Times are `AudioContext.currentTime` seconds; one cage compartment meows at most once per gap. */
export function isMeowDue(lastAt: number | undefined, now: number): boolean {
  return lastAt === undefined || now - lastAt >= MEOW_GAP_SECONDS;
}
