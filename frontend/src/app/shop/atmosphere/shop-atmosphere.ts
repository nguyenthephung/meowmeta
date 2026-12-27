import { ChangeDetectionStrategy, Component } from '@angular/core';

interface Spot {
  readonly left: number;
  readonly top: number;
}

interface Mote extends Spot {
  readonly driftPx: -24 | 0 | 24;
  readonly durationMs: number;
  readonly delayMs: number;
}

const LANTERN_GLOWS: readonly Spot[] = [
  { left: 2, top: 60 },
  { left: 1116, top: 60 },
];

const DUST_MOTES: readonly Mote[] = [
  { left: 640, top: 420, driftPx: 24, durationMs: 11_000, delayMs: -2_000 },
  { left: 676, top: 300, driftPx: -24, durationMs: 13_000, delayMs: -7_000 },
  { left: 700, top: 180, driftPx: 0, durationMs: 12_000, delayMs: -4_500 },
  { left: 1180, top: 400, driftPx: -24, durationMs: 14_000, delayMs: -9_000 },
  { left: 1214, top: 260, driftPx: 24, durationMs: 12_500, delayMs: -1_000 },
  { left: 1246, top: 470, driftPx: 0, durationMs: 10_500, delayMs: -6_000 },
  { left: 900, top: 540, driftPx: 24, durationMs: 13_500, delayMs: -3_500 },
];

@Component({
  selector: 'mm-shop-atmosphere',
  templateUrl: './shop-atmosphere.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'pointer-events-none absolute inset-0 -z-10 overflow-hidden',
    'aria-hidden': 'true',
  },
})
export class ShopAtmosphere {
  protected readonly glows = LANTERN_GLOWS;
  protected readonly motes = DUST_MOTES;
}
