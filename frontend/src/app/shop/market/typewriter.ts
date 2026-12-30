export const GRAPHEMES_PER_SECOND = 30;
export const MAX_BLIPS_PER_SECOND = 10;
export const BLIP_HEAD_SECONDS = 0.08;
const VOICED_GRAPHEMES_PER_BLIP = 3;
const BLIP_RATE_BASE_PERMILLE = 900;
const BLIP_RATE_STEP_PERMILLE = 50;
const BLIP_RATE_STEPS = 5;
const SECOND_MS = 1000;
const SEGMENTER = new Intl.Segmenter('vi', { granularity: 'grapheme' });
export function graphemesOf(text: string): readonly string[] {
  return Array.from(SEGMENTER.segment(text), ({ segment }) => segment);
}
export function typingMs(graphemeCount: number): number {
  return Math.ceil((graphemeCount * SECOND_MS) / GRAPHEMES_PER_SECOND);
}
export function typedCount(graphemeCount: number, elapsedMs: number): number {
  return Math.min(graphemeCount, Math.floor((elapsedMs * GRAPHEMES_PER_SECOND) / SECOND_MS));
}
export function blipsDue(graphemes: readonly string[], typed: number): number {
  const voiced = graphemes.slice(0, typed).filter((grapheme) => grapheme.trim() !== '').length;
  return Math.floor(voiced / VOICED_GRAPHEMES_PER_BLIP);
}
export function blipPlaybackRate(blipIndex: number): number {
  return (BLIP_RATE_BASE_PERMILLE + BLIP_RATE_STEP_PERMILLE * (blipIndex % BLIP_RATE_STEPS)) / 1000;
}
export function blipsInLastSecond(startedAtMs: readonly number[], nowMs: number): number[] {
  return startedAtMs.filter((at) => nowMs - at < SECOND_MS);
}
export function mayBlip(startedAtMs: readonly number[], nowMs: number): boolean {
  return blipsInLastSecond(startedAtMs, nowMs).length < MAX_BLIPS_PER_SECOND;
}
