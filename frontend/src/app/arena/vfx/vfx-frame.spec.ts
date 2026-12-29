import { realCatalog } from '../../../testing/catalog-fixture';
import { goldenReplay, type GoldenName } from '../../../testing/replay-fixture';
import type { BattleReplay } from '../../api/battle-replay';
import { asTick, type ItemCode } from '../../api/contract';
import { damageVisual } from '../../catalog/catalog-parser';
import {
  arenaBackpackView,
  battleCellPx,
  openCellBox,
} from '../arena-backpack/arena-backpack-view';
import { BACKPACK_ZONE, battleLayout } from '../battle-layout';
import { ENDESGA_32 } from './endesga32';
import { eventSeed, splitMix64 } from './split-mix';
import { pixelCentre, vfxEvents, vfxStage, type VfxEvent, type VfxStage } from './vfx-events';
import type { Particle } from './particle';
import {
  BEAM_TICKS,
  MAX_PARTICLES,
  VFX_COLORS,
  beamsAt,
  particleRects,
  particlesAt,
  strokeRects,
} from './vfx-frame';
type SystemName = keyof typeof VFX_COLORS | 'FROST' | 'PRESET';
const itemDefOf = (code: ItemCode) => realCatalog.items.get(code);
const visualOf = (code: ItemCode) => {
  const item = realCatalog.items.get(code);
  return item === undefined ? undefined : damageVisual(item);
};
function stageOf(replay: BattleReplay): VfxStage {
  const { leftGrid, rightGrid } = replay.started;
  const LEFT = openCellBox(leftGrid, realCatalog);
  const RIGHT = openCellBox(rightGrid, realCatalog);
  const cellPx = battleCellPx(LEFT, RIGHT, BACKPACK_ZONE);
  const views = {
    LEFT: arenaBackpackView(leftGrid, realCatalog, cellPx),
    RIGHT: arenaBackpackView(rightGrid, realCatalog, cellPx),
  };
  return vfxStage(battleLayout(cellPx, LEFT, RIGHT), views, cellPx);
}
const GOLDENS: readonly GoldenName[] = [
  'zero-day-vs-supreme-gigachad',
  'overclocker-vs-immortal-hat',
  'emo-vs-tech',
];
const compiled = new Map(
  GOLDENS.map((name) => {
    const replay = goldenReplay(name);
    const stage = stageOf(replay);
    return [name, { replay, stage, events: vfxEvents(replay, stage, itemDefOf) }];
  }),
);
function eventsOf(name: GoldenName): readonly VfxEvent[] {
  const entry = compiled.get(name);
  if (entry === undefined) throw new Error(`${name} not compiled`);
  return entry.events;
}
function systemOf(event: VfxEvent): SystemName {
  switch (event.kind) {
    case 'BURST':
    case 'FLIGHT':
      return event.system;
    case 'FROST':
      return 'FROST';
    case 'BEAM':
      return event.visual;
    case 'PRESET':
      return 'PRESET';
  }
}
function sample(system: SystemName): VfxEvent {
  for (const name of GOLDENS) {
    const event = eventsOf(name).find((candidate) => systemOf(candidate) === system);
    if (event !== undefined) return event;
  }
  throw new Error(`no golden replay shows ${system}`);
}
const SYSTEMS: readonly SystemName[] = [
  'BURN',
  'POISON',
  'HEAL',
  'VAMPIRISM',
  'BLOCK',
  'THORNS',
  'COLD',
  'FROST',
  'DIVINE_SHIELD',
  'REVIVE',
  'LASER',
  'LIGHTNING',
  'PRESET',
];
const PALETTE: ReadonlySet<string> = new Set(ENDESGA_32);
function paletteOf(system: SystemName): readonly string[] {
  return system === 'FROST'
    ? VFX_COLORS.COLD
    : system === 'PRESET'
      ? ENDESGA_32
      : VFX_COLORS[system];
}
function isWholePixel(particle: Particle): boolean {
  return particleRects(particle).every((rect) => Object.values(rect).every(Number.isInteger));
}
describe('splitMix64', () => {
  it('yields the reference SplitMix64 stream of seed 0 in 16-bit lanes, low lane first', () => {
    const rng = splitMix64(0n);
    expect([0, 1, 2, 3].map(() => rng.int(0, 0xffff))).toEqual([0xcdaf, 0x7b1d, 0xa839, 0xe220]);
  });
  it('seeds each event with the battle seed XOR its event index', () => {
    expect(eventSeed('6006', 3)).toBe(6006n ^ 3n);
    expect(eventSeed('-1', 1)).toBe(0xfffffffffffffffen);
  });
});
describe('particlesAt', () => {
  for (const system of SYSTEMS) {
    it(`${system}: one sample event draws whole-pixel particles in its Endesga 32 colours`, () => {
      const event = sample(system);
      const particles = particlesAt([event], asTick(event.tick), 0);
      expect(particles.length).toBeGreaterThanOrEqual(1);
      for (const particle of particles) {
        expect(PALETTE.has(particle.color)).toBe(true);
        expect(paletteOf(system)).toContain(particle.color);
        expect(isWholePixel(particle), JSON.stringify(particle)).toBe(true);
      }
    });
  }
  it('draws the same particles for the same events, tick and ms', () => {
    const events = eventsOf('zero-day-vs-supreme-gigachad');
    const replay = goldenReplay('zero-day-vs-supreme-gigachad');
    const again = vfxEvents(replay, stageOf(replay), itemDefOf);
    for (const tick of [0, 12, 40, 60, 84]) {
      expect(particlesAt(again, asTick(tick), 37.5)).toEqual(
        particlesAt(events, asTick(tick), 37.5),
      );
    }
  });
  it('draws nothing before an event tick or once its duration in ticks has passed', () => {
    for (const system of SYSTEMS) {
      const event = sample(system);
      const end = (() => {
        for (let age = 1; age < 64; age++) {
          if (particlesAt([event], asTick(event.tick + age), 0).length === 0) return age;
        }
        return Infinity;
      })();
      expect(end, system).toBeLessThan(64);
      if (event.kind === 'FROST') expect(end).toBe(event.untilTick - event.tick);
      expect(particlesAt([event], asTick(event.tick + 60), 99)).toEqual([]);
      if (event.tick > 0) expect(particlesAt([event], asTick(event.tick - 1), 99)).toEqual([]);
    }
  });
  it(`keeps every event of the densest end-game replays on one tick to ${MAX_PARTICLES} particles, lowest event index first`, () => {
    const tick = 50;
    const crowd = GOLDENS.flatMap((name) => eventsOf(name)).map((event, index): VfxEvent =>
      event.kind === 'FROST'
        ? { ...event, index, tick, untilTick: tick + 20 }
        : { ...event, index, tick },
    );
    const particles = particlesAt(crowd, asTick(tick), 0);
    expect(crowd.length).toBeGreaterThan(MAX_PARTICLES / 12);
    expect(particles).toHaveLength(MAX_PARTICLES);
    const [first] = crowd;
    if (first === undefined) throw new Error('empty crowd');
    const own = particlesAt([first], asTick(tick), 0);
    expect(particles.slice(0, own.length)).toEqual(own);
  });
});
describe('vfxEvents', () => {
  it('aims a LASER from the anchor cell centre of its item at the defender panel centre for 3 ticks', () => {
    const { replay, stage } = compiled.get('zero-day-vs-supreme-gigachad') ?? {};
    if (replay === undefined || stage === undefined) throw new Error('not compiled');
    const laser = sample('LASER');
    const trigger = replay.events[laser.index];
    if (trigger?.type !== 'ItemTriggered' || laser.kind !== 'BEAM') throw new Error('not a beam');
    expect(visualOf(trigger.itemCode)).toBe('LASER');
    expect(laser.from).toEqual(stage.items[trigger.side].get(trigger.itemInstanceId)?.anchor);
    const defender = trigger.side === 'LEFT' ? 'RIGHT' : 'LEFT';
    expect(laser.to).toEqual(pixelCentre(stage.heroPanel[defender]));
    for (let age = 0; age < BEAM_TICKS; age++) {
      const strokes = beamsAt([laser], asTick(laser.tick + age), 50);
      expect(strokes.map(({ color }) => color)).toEqual([...VFX_COLORS.LASER]);
      expect(strokes[0]?.thickness).toBeGreaterThanOrEqual(2);
      expect(strokes[0]?.thickness).toBeLessThanOrEqual(4);
    }
    expect(beamsAt([laser], asTick(laser.tick + BEAM_TICKS), 0)).toEqual([]);
  });
  it('breaks a LIGHTNING bolt into seeded segments that stay put within a tick', () => {
    const bolt = sample('LIGHTNING');
    const [outer] = beamsAt([bolt], asTick(bolt.tick), 0);
    expect(outer?.points).toHaveLength(6);
    expect(beamsAt([bolt], asTick(bolt.tick), 90)[0]?.points).toEqual(outer?.points);
    expect(outer?.points.every(({ x, y }) => Number.isInteger(x) && Number.isInteger(y))).toBe(
      true,
    );
  });
});
describe('strokeRects', () => {
  it('rasterises a Bresenham line into whole-pixel runs that cover both ends', () => {
    const rects = strokeRects({
      points: [
        { x: 10, y: 10 },
        { x: 30, y: 15 },
      ],
      thickness: 3,
      color: '#b55088',
    });
    expect(rects).toHaveLength(6);
    const covers = (px: number, py: number) =>
      rects.some(
        ({ x, y, width, height }) => px >= x && px < x + width && py >= y && py < y + height,
      );
    expect(covers(10, 10) && covers(30, 15)).toBe(true);
    expect(rects.every((rect) => Object.values(rect).every(Number.isInteger))).toBe(true);
  });
  it('draws a vertical line as one run', () => {
    expect(
      strokeRects({
        points: [
          { x: 5, y: 40 },
          { x: 5, y: 0 },
        ],
        thickness: 2,
        color: '#fee761',
      }),
    ).toEqual([{ x: 4, y: -1, width: 2, height: 42 }]);
  });
});
