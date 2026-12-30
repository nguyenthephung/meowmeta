import { realCatalog } from '../../../testing/catalog-fixture';
import { FX_SIZES, FX_STYLES, asTick } from '../../api/contract';
import type { Fx } from '../../catalog/catalog-parser';
import { previewReplay, previewStage } from '../../dev/fx-preview/fx-preview-replay';
import { ENDESGA_32 } from './endesga32';
import { FX_SIZE, FX_TICKS } from './fx-presets';
import type { Particle } from './particle';
import { eventSeed } from './split-mix';
import { vfxEvents, type PresetEvent } from './vfx-events';
import { MAX_PARTICLES, particleRects, particlesAt } from './vfx-frame';

const PALETTE: ReadonlySet<string> = new Set(ENDESGA_32);
const VOICE: Fx['voice'] = { wave: 'SINE', pitchHz: 440, durationMs: 100 };

function preset(fx: Fx, index = 0, tick = 10): PresetEvent {
  return {
    kind: 'PRESET',
    index,
    tick,
    seed: eventSeed('6006', index),
    fx,
    from: { x: 200, y: 500 },
    over: { x: 900, y: 120, width: 200, height: 140 },
  };
}
function isWholePixel(particle: Particle): boolean {
  return particleRects(particle).every((rect) => Object.values(rect).every(Number.isInteger));
}

describe('fx presets', () => {
  for (const style of FX_STYLES) {
    for (const size of FX_SIZES) {
      it(`${style} ${size}: whole-pixel particles in Endesga 32, within the size budget, for ${FX_TICKS[style]} ticks`, () => {
        const event = preset({ style, color: '#b55088', size, voice: VOICE });
        let drawn = 0;
        for (let age = 0; age < FX_TICKS[style]; age++) {
          for (const ms of [0, 50]) {
            const particles = particlesAt([event], asTick(event.tick + age), ms);
            drawn += particles.length;
            expect(particles.length).toBeLessThanOrEqual(FX_SIZE[size].particles);
            for (const particle of particles) {
              expect(particle.shape !== 'SHARD' && PALETTE.has(particle.color)).toBe(true);
              expect(isWholePixel(particle), JSON.stringify(particle)).toBe(true);
            }
          }
        }
        expect(particlesAt([event], asTick(event.tick), 0).length).toBeGreaterThanOrEqual(1);
        expect(drawn).toBeGreaterThan(0);
        expect(particlesAt([event], asTick(event.tick + FX_TICKS[style]), 0)).toEqual([]);
        expect(particlesAt([event], asTick(event.tick - 1), 99)).toEqual([]);
      });
    }
  }
  it('grows each preset particle to particlePx: a SMALL SWING dash is 16×8, a LARGE one 20×10', () => {
    for (const [size, width, height] of [
      ['SMALL', 16, 8],
      ['LARGE', 20, 10],
    ] as const) {
      const event = preset({ style: 'SWING', color: '#f6757a', size, voice: VOICE });
      const [particle] = particlesAt([event], asTick(event.tick + 1), 0);
      if (particle === undefined) throw new Error(`no ${size} SWING particle`);
      expect(particleRects(particle)).toEqual([expect.objectContaining({ width, height })]);
    }
  });
  it('draws the same particles for the same event, tick and ms', () => {
    const event = preset({ style: 'RAIN', color: '#feae34', size: 'LARGE', voice: VOICE });
    expect(particlesAt([event], asTick(12), 37.5)).toEqual(
      particlesAt([{ ...event }], asTick(12), 37.5),
    );
  });
  it(`keeps 84 LARGE presets on one tick to ${MAX_PARTICLES} particles`, () => {
    const crowd = Array.from({ length: 84 }, (_, index) =>
      preset(
        {
          style: FX_STYLES[index % FX_STYLES.length] ?? 'BURST',
          color: '#ffffff',
          size: 'LARGE',
          voice: VOICE,
        },
        index,
      ),
    );
    expect(particlesAt(crowd, asTick(10), 0).length).toBeLessThanOrEqual(MAX_PARTICLES);
  });
  it('turns the ItemTriggered of every catalog item into one preset of its own fx', () => {
    [...realCatalog.items.values()].forEach((item, order) => {
      const events = vfxEvents(previewReplay(item, order + 1), previewStage(item), (code) =>
        code === item.code ? item : undefined,
      );
      const presets = events.filter((event) => event.kind === 'PRESET');
      expect(
        presets.map((event) => event.fx),
        item.code,
      ).toEqual([item.fx]);
    });
  });
});
