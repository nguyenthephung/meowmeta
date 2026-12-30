import type { Painter } from '../arena/replay/battle-replay-scheduler';
import { frameCues, type SfxSource } from './sfx-cues';
import type { Sfx } from './sfx';

const NOTHING_PLAYED = -1;

export function battleSfxPainter(sfx: Sfx, sources: () => readonly SfxSource[]): Painter {
  let playedThrough = NOTHING_PLAYED;
  return (frame) => {
    const next = frameCues(sources(), playedThrough, frame);
    playedThrough = next.playedThrough;
    sfx.battle(next.cues);
  };
}
