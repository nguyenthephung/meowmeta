export const MEOW_GAP_SECONDS = 0.6;

export function isMeowDue(lastMeowContextTime: number | undefined, contextTime: number): boolean {
  return lastMeowContextTime === undefined || contextTime - lastMeowContextTime >= MEOW_GAP_SECONDS;
}
