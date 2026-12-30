import {
  blipPlaybackRate,
  blipsDue,
  graphemesOf,
  mayBlip,
  typedCount,
  typingMs,
} from './typewriter';
const BROKE = 'Hết tiền rồi hả con?';
const DECOMPOSED = BROKE.normalize('NFD');
describe('typewriter', () => {
  it('shows exactly 30 graphemes after 1000ms and none at 0ms', () => {
    expect(typedCount(80, 1000)).toBe(30);
    expect(typedCount(80, 0)).toBe(0);
    expect(typedCount(80, 33)).toBe(0);
    expect(typedCount(80, 34)).toBe(1);
    expect(typedCount(20, 1000)).toBe(20);
  });
  it('finishes a line of n graphemes after ceil(n × 1000 / 30) ms', () => {
    expect(typingMs(20)).toBe(667);
    expect(typedCount(20, typingMs(20))).toBe(20);
    expect(typedCount(20, typingMs(20) - 1)).toBe(19);
    expect(typingMs(0)).toBe(0);
  });
  it('counts a Vietnamese letter with its marks as 1 grapheme, composed or not', () => {
    expect(graphemesOf(BROKE)).toHaveLength(20);
    expect(DECOMPOSED.length).toBeGreaterThan(BROKE.length);
    expect(graphemesOf(DECOMPOSED)).toHaveLength(20);
    expect(graphemesOf(DECOMPOSED).map((grapheme) => grapheme.normalize('NFC'))).toEqual([
      ...BROKE,
    ]);
  });
  it('never shows half a marked letter of "Hết tiền rồi hả con?" at any millisecond', () => {
    for (const line of [BROKE, DECOMPOSED]) {
      const graphemes = graphemesOf(line);
      const whole = new Set(graphemes.map((_, count) => graphemes.slice(0, count).join('')));
      whole.add(line);
      for (let elapsedMs = 0; elapsedMs <= typingMs(graphemes.length); elapsedMs++) {
        const shown = graphemes.slice(0, typedCount(graphemes.length, elapsedMs)).join('');
        expect(whole.has(shown), `${elapsedMs}ms: "${shown}"`).toBe(true);
        expect(shown.normalize('NFC')).toBe(BROKE.slice(0, shown.normalize('NFC').length));
      }
    }
  });
  it('owes 1 blip per 3 graphemes that are not whitespace', () => {
    const graphemes = graphemesOf('Hết tiền rồi');
    expect([0, 2, 3, 4, 5, 7, 8, 12].map((typed) => blipsDue(graphemes, typed))).toEqual([
      0, 0, 1, 1, 1, 2, 2, 3,
    ]);
  });
  it('pitches blip i at (900 + 50 × (i mod 5)) / 1000', () => {
    expect([0, 1, 2, 3, 4, 5, 9].map(blipPlaybackRate)).toEqual([
      0.9, 0.95, 1, 1.05, 1.1, 0.9, 1.1,
    ]);
  });
  it('allows at most 10 blip starts within any 1000ms', () => {
    const tenStarts = Array.from({ length: 10 }, (_, index) => index * 100);
    expect(mayBlip(tenStarts.slice(0, 9), 900)).toBe(true);
    expect(mayBlip(tenStarts, 999)).toBe(false);
    expect(mayBlip(tenStarts, 1000)).toBe(true);
    expect(mayBlip([], 0)).toBe(true);
  });
});
