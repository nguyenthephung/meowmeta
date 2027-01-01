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
import { RARITY_TIER, rayPatternOf } from './signature';
import { eventSeed, splitMix64 } from './split-mix';
import { pixelCentre, vfxEvents, vfxStage, type VfxEvent, type VfxStage } from './vfx-events';
import type { Particle } from './particle';
import {
  BEAM_TICKS,
  COLUMN_OVAL,
  IMPACT_CORE_PX,
  MAX_OPAQUE_PX,
  MAX_PARTICLES,
  RING_RADII_PX,
  SHARD_TICKS,
  VFX_COLORS,
  beamsAt,
  marksAt,
  particleOpaquePx,
  particleRects,
  particlesAt,
  strokeRects,
  vfxFrameAt,
  withinParticleBudget,
  type FxNode,
  type Mark,
  type ParticleLayer,
  type PixelRect,
  type Spawned,
} from './vfx-frame';
import { FX_SIZES } from '../../api/contract';
import { battleFx } from '../fx/battle-fx';
import { fxNodePlan, reservedFxNodes, type FxScene } from '../fx/fx-nodes';
import { replayFrames } from '../replay/replay-frames';
import { damageDelivery } from '../../catalog/catalog-parser';
type SystemName =
  | keyof typeof VFX_COLORS
  | 'FROST'
  | Exclude<VfxEvent['kind'], 'BURST' | 'FLIGHT' | 'BEAM' | 'FROST'>;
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
    default:
      return event.kind;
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
  'AFTERIMAGE',
  'MUZZLE',
  'IMPACT',
  'HP_EDGE',
];
const PALETTE: ReadonlySet<string> = new Set(ENDESGA_32);
function paletteOf(system: SystemName): readonly string[] {
  return system === 'FROST'
    ? VFX_COLORS.COLD
    : system in VFX_COLORS
      ? VFX_COLORS[system as keyof typeof VFX_COLORS]
      : ENDESGA_32;
}
function colorOf(particle: Particle): string | undefined {
  return particle.shape === 'SHARD' ? undefined : particle.color;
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
      const particles = particlesAt([event], asTick(event.tick), 50);
      expect(particles.length).toBeGreaterThanOrEqual(1);
      for (const particle of particles) {
        const color = colorOf(particle);
        if (color !== undefined) {
          expect(PALETTE.has(color)).toBe(true);
          expect(paletteOf(system)).toContain(color);
        }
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
  it(`keeps a crowded tick to ${MAX_PARTICLES} particles`, () => {
    const tick = 50;
    const crowd = GOLDENS.flatMap((name) => eventsOf(name)).map((event, index): VfxEvent =>
      event.kind === 'FROST'
        ? { ...event, index, tick, untilTick: tick + 20 }
        : { ...event, index, tick },
    );
    expect(crowd.length).toBeGreaterThan(MAX_PARTICLES / 12);
    expect(particlesAt(crowd, asTick(tick), 0)).toHaveLength(MAX_PARTICLES);
  });
  it('drops shards first, then muzzle particles, afterimages and Máu edge particles, and preset or system particles last, larger event index first', () => {
    const dot: Particle = { shape: 'DOT', x: 0, y: 0, size: 2, color: '#ffffff' };
    const of = (layer: ParticleLayer, index: number, count: number): Spawned[] =>
      Array.from({ length: count }, () => ({ index, layer, particle: dot }));
    const spawned = [
      ...of('SHARD', 1, 100),
      ...of('MUZZLE', 2, 100),
      ...of('AFTERIMAGE', 3, 20),
      ...of('HP_EDGE', 4, 20),
      ...of('SYSTEM', 5, 100),
      ...of('SHARD', 6, 100),
    ];
    const kept = withinParticleBudget(spawned);
    const count = (layer: ParticleLayer, index: number) =>
      kept.filter((entry) => entry.layer === layer && entry.index === index).length;
    expect(kept).toHaveLength(MAX_PARTICLES);
    expect(count('SYSTEM', 5)).toBe(100);
    expect(count('HP_EDGE', 4)).toBe(20);
    expect(count('AFTERIMAGE', 3)).toBe(20);
    expect(count('MUZZLE', 2)).toBe(100);
    expect(count('SHARD', 1)).toBe(16);
    expect(count('SHARD', 6)).toBe(0);
    expect(withinParticleBudget(spawned.slice(0, 200))).toHaveLength(200);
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
      }),
    ).toEqual([{ x: 4, y: -1, width: 2, height: 42 }]);
  });
});

function rasterPx(rects: readonly PixelRect[], within?: PixelRect): number {
  const painted = new Set<number>();
  for (const { x, y, width, height } of rects) {
    for (let py = y; py < y + height; py++) {
      for (let px = x; px < x + width; px++) {
        const inside =
          within === undefined ||
          (px >= within.x &&
            px < within.x + within.width &&
            py >= within.y &&
            py < within.y + within.height);
        if (inside) painted.add(py * 4096 + px);
      }
    }
  }
  return painted.size;
}
function markPx(marks: readonly Mark[], within?: PixelRect): number {
  return rasterPx(
    marks.flatMap(({ layers }) => layers.flatMap(({ rects }) => rects)),
    within,
  );
}
function coloursOf(marks: readonly Mark[]): Set<string> {
  return new Set(
    marks.flatMap(({ layers }) =>
      layers.filter(({ rects }) => rects.length > 0).map(({ color }) => color),
    ),
  );
}
type Impact = VfxEvent & { readonly kind: 'IMPACT' };
function impact(overrides: Partial<Impact> = {}): Impact {
  return {
    kind: 'IMPACT',
    index: 7,
    tick: 20,
    seed: eventSeed('6006', 7),
    at: { x: 640, y: 360 },
    size: 'SMALL',
    color: '#b55088',
    rays: 'RAYS_8',
    rings: 1,
    shards: 10,
    sprite: { src: 'assets/sprites/POP_CAT.webp', rotation: 0, width: 64, height: 64 },
    ...overrides,
  };
}
describe('marksAt (GDD 7.1 "Va chạm", "Status")', () => {
  it('draws shadow, body and highlight on ages 0..3 of a hit with 1 shock ring, and nothing on age 4', () => {
    const hit = impact();
    for (const age of [0, 1, 2, 3]) {
      expect([...coloursOf(marksAt([hit], asTick(hit.tick + age)))].sort(), `age ${age}`).toEqual(
        age === 1
          ? ['#181425', '#b55088', '#fee761', '#ffffff']
          : ['#181425', '#b55088', '#ffffff'],
      );
    }
    expect(marksAt([hit], asTick(hit.tick + 4))).toEqual([]);
    expect(marksAt([hit], asTick(hit.tick - 1))).toEqual([]);
  });
  it('swaps the highlight to #fee761 on a white body and the shadow to #3a4466 on a #181425 body', () => {
    const white = impact({ color: '#ffffff', rings: 0 });
    expect([...coloursOf(marksAt([white], asTick(white.tick)))].sort()).toEqual([
      '#181425',
      '#fee761',
      '#ffffff',
    ]);
    const ink = impact({ color: '#181425', rings: 0 });
    expect([...coloursOf(marksAt([ink], asTick(ink.tick)))].sort()).toEqual([
      '#181425',
      '#3a4466',
      '#ffffff',
    ]);
  });
  it.each(FX_SIZES)('%s core is a 28 / 36 / 44px square that shrinks to 2/3 then 1/3', (size) => {
    const hit = impact({ size, rings: 0 });
    const cores = [0, 1, 2].map((age) => {
      const [mark] = marksAt([hit], asTick(hit.tick + age));
      return mark?.layers[1]?.rects[0];
    });
    const full = IMPACT_CORE_PX[size];
    expect(cores.map((core) => core?.width)).toEqual([
      full,
      Math.floor((full * 2) / 3),
      Math.floor(full / 3),
    ]);
    expect(marksAt([hit], asTick(hit.tick + 3))).toEqual([]);
  });
  it('runs ring k through radius 24, 40 and a dashed 52, k ticks late', () => {
    const hit = impact({ rings: 2 });
    const marks = (age: number) => marksAt([hit], asTick(hit.tick + age));
    expect(marks(0)).toHaveLength(1);
    expect(marks(1)).toHaveLength(2);
    expect(marks(2)).toHaveLength(3);
    expect(marks(3)).toHaveLength(2);
    expect(marks(4)).toHaveLength(1);
    expect(marks(5)).toEqual([]);
    const ringWidth = (age: number) => {
      const body = marks(age).at(-1)?.layers[1]?.rects ?? [];
      return (
        Math.max(...body.map(({ x, width }) => x + width)) - Math.min(...body.map(({ x }) => x))
      );
    };
    expect([1, 2, 3].map((age) => marks(age)[1]?.layers[1]?.color)).toEqual([
      '#ffffff',
      '#b55088',
      '#b55088',
    ]);
    expect(ringWidth(2)).toBe(2 * (RING_RADII_PX[0] + 1) + 1);
    const solid = markPx([marksAt([impact({ rings: 1 })], asTick(22))[1] as Mark]);
    const dashed = markPx([marksAt([impact({ rings: 1 })], asTick(23))[0] as Mark]);
    expect(dashed).toBeLessThan(solid);
  });
  it('gives a light hit 0 shock rings and 6 shards, a medium hit 1 ring and 10, a heavy hit 16', () => {
    const { replay, stage } = compiled.get('zero-day-vs-supreme-gigachad') ?? {};
    if (replay === undefined || stage === undefined) throw new Error('not compiled');
    const impacts = eventsOf('zero-day-vs-supreme-gigachad').filter(
      (event): event is Impact => event.kind === 'IMPACT',
    );
    const seen = new Set<string>();
    for (const hit of impacts) {
      const attack = replay.events[hit.index];
      if (attack?.type !== 'AttackResolved') throw new Error('impact without an attack');
      const target = attack.side === 'LEFT' ? replay.started.rightHero : replay.started.leftHero;
      const permille = Math.min(
        1000,
        Math.floor((4000 * (attack.blockAbsorbed + attack.hpLost)) / target.maxHp),
      );
      const grade =
        attack.isCrit || permille >= 250 ? 'HEAVY' : permille >= 100 ? 'MEDIUM' : 'LIGHT';
      seen.add(grade);
      const trigger = [...replay.events.slice(0, hit.index)]
        .reverse()
        .find(
          (event) =>
            event.type === 'ItemTriggered' && event.itemInstanceId === attack.itemInstanceId,
        );
      const source = trigger?.type === 'ItemTriggered' ? itemDefOf(trigger.itemCode) : undefined;
      if (source === undefined) throw new Error(`no source item for event ${hit.index}`);
      const tier = RARITY_TIER[source.rarity];
      expect(hit.rings, `event ${hit.index}`).toBe((grade === 'LIGHT' ? 0 : 1) + tier.extraRings);
      expect(hit.shards, `event ${hit.index}`).toBe(
        { LIGHT: 6, MEDIUM: 10, HEAVY: 16 }[grade] + tier.extraShards,
      );
      expect(hit.rays).toBe(rayPatternOf(source.code));
      expect(particlesAt([hit], asTick(hit.tick), 0)).toHaveLength(hit.shards);
      expect(particlesAt([hit], asTick(hit.tick + SHARD_TICKS - 1), 99)).toHaveLength(hit.shards);
      expect(particlesAt([hit], asTick(hit.tick + SHARD_TICKS), 0)).toEqual([]);
      expect(hit.at).toEqual(
        pixelCentre(stage.healthBar[attack.side === 'LEFT' ? 'RIGHT' : 'LEFT']),
      );
    }
    expect([...seen].sort()).toEqual(['HEAVY', 'LIGHT', 'MEDIUM']);
  });
  it('puts one impact on the defender Máu bar for every AttackResolved that is not missed', () => {
    const { replay } = compiled.get('emo-vs-tech') ?? {};
    if (replay === undefined) throw new Error('not compiled');
    const landed = replay.events.filter(
      (event) => event.type === 'AttackResolved' && !event.isMissed,
    );
    expect(eventsOf('emo-vs-tech').filter(({ kind }) => kind === 'IMPACT')).toHaveLength(
      landed.length,
    );
  });
  it('stacks a Buff column of 1, 2 then 3 ovals for 3 ticks, merging one side and tick into one column', () => {
    const { replay, stage } = compiled.get('emo-vs-tech') ?? {};
    if (replay === undefined || stage === undefined) throw new Error('not compiled');
    const columns = eventsOf('emo-vs-tech').filter(({ kind }) => kind === 'COLUMN');
    const keys = columns.map(
      (column) => `${column.tick}:${column.kind === 'COLUMN' && column.at.x}`,
    );
    expect(new Set(keys).size).toBe(keys.length);
    const column = columns.find(({ tick }) => tick > 3);
    if (column?.kind !== 'COLUMN') throw new Error('emo-vs-tech has no Buff after tick 3');
    const panel = (['LEFT', 'RIGHT'] as const)
      .map((side) => stage.heroPanel[side])
      .find((rect) => pixelCentre(rect).x === column.at.x);
    expect([0, 1, 2, 3].map((age) => marksAt([column], asTick(column.tick + age)).length)).toEqual([
      1, 2, 3, 0,
    ]);
    const first = marksAt([column], asTick(column.tick));
    const body = first[0]?.layers[1]?.rects ?? [];
    expect(
      Math.max(...body.map(({ x, width }) => x + width)) - Math.min(...body.map(({ x }) => x)),
    ).toBe(2 * COLUMN_OVAL.rx + 1);
    expect(markPx(first, panel)).toBe(markPx(first));
    expect(markPx(first, panel)).toBeGreaterThanOrEqual(1500);
  });
  it('draws the feedback of a tick 0 StatusChanged on ticks 3..5', () => {
    const early = eventsOf('emo-vs-tech').filter(
      (event) => event.kind === 'COLUMN' && replayTick('emo-vs-tech', event.index) === 0,
    );
    expect(early.length).toBeGreaterThan(0);
    for (const column of early) {
      expect(column.tick).toBe(3);
      expect([2, 3, 4, 5, 6].map((tick) => marksAt([column], asTick(tick)).length)).toEqual([
        0, 1, 2, 3, 0,
      ]);
    }
  });
});
function replayTick(name: GoldenName, index: number): number | undefined {
  return compiled.get(name)?.replay.events[index]?.tick;
}
describe('opaque-pixel bounds (GDD 7.1 "Ngân sách diện tích")', () => {
  it('bounds every impact, ring and column mark by its maxOpaquePx', () => {
    const marks = [
      ...FX_SIZES.flatMap((size) =>
        (['STRAIGHT_4', 'DIAGONAL_4', 'RAYS_8', 'RAYS_6'] as const).flatMap((rays) =>
          [0, 1, 2, 3, 4, 5].flatMap((age) =>
            marksAt([impact({ size, rays, rings: 3 })], asTick(20 + age)),
          ),
        ),
      ),
      ...GOLDENS.flatMap((name) =>
        eventsOf(name)
          .filter(({ kind }) => kind === 'COLUMN')
          .slice(0, 2)
          .flatMap((column) =>
            [0, 1, 2].flatMap((age) => marksAt([column], asTick(column.tick + age))),
          ),
      ),
    ];
    expect(marks.length).toBeGreaterThan(100);
    for (const mark of marks) expect(markPx([mark])).toBeLessThanOrEqual(mark.maxOpaquePx);
  });
  it('bounds every GODLY streak and every ripple of an item without DAMAGE by its maxOpaquePx', () => {
    const marksOfKind = (kind: 'STREAK' | 'RIPPLE') =>
      GOLDENS.flatMap((name) => eventsOf(name).filter((event) => event.kind === kind)).flatMap(
        (event) =>
          [0, 1, 2, 3, 4].flatMap((age) =>
            [0, 50].flatMap((ms) => marksAt([event], asTick(event.tick + age), ms)),
          ),
      );
    for (const kind of ['STREAK', 'RIPPLE'] as const) {
      const marks = marksOfKind(kind);
      expect(marks.length, kind).toBeGreaterThan(0);
      for (const mark of marks) {
        expect(markPx([mark]), kind).toBeGreaterThan(0);
        expect(markPx([mark]), kind).toBeLessThanOrEqual(mark.maxOpaquePx);
      }
    }
  });
  it('bounds every particle shape by the sum of its rectangles', () => {
    const sprite = {
      src: 'assets/sprites/POP_CAT.webp',
      rotation: 0,
      width: 128,
      height: 64,
    } as const;
    const shapes: Particle[] = [
      ...(['DOT', 'PLUS', 'HEX', 'CRYSTAL', 'DASH', 'PAW', 'CRUMB'] as const).map(
        (shape): Particle => ({
          shape,
          x: 100,
          y: 100,
          size: 3,
          color: '#ffffff',
        }),
      ),
      { shape: 'COLUMN', x: 10, y: 10, width: 8, height: 120, color: '#ffffff' },
      { shape: 'SILHOUETTE', sprite, x: 40, y: 40, color: '#b55088' },
      { shape: 'SHARD', sprite, cut: 9, x: 40, y: 40 },
    ];
    for (const particle of shapes) {
      expect(rasterPx(particleRects(particle)), particle.shape).toBeLessThanOrEqual(
        particleOpaquePx(particle),
      );
    }
    const boundOf = (shape: Particle['shape']) =>
      shapes.filter((particle) => particle.shape === shape).map(particleOpaquePx);
    expect(boundOf('SILHOUETTE')).toEqual([128 * 64]);
    expect(boundOf('SHARD')).toEqual([16]);
  });
  it('drops whatever would pass 230 400 opaque pixels, DOM nodes before marks before particles within an event', () => {
    const big = (key: string, index: number): FxNode => ({ key, index, maxOpaquePx: 100_000 });
    const hit = impact({ index: 2, tick: 20, rings: 0 });
    const frame = vfxFrameAt([hit], [big('a', 1), big('b', 2), big('c', 3)], asTick(20), 0);
    expect([...frame.keptNodes]).toEqual(['a', 'b']);
    expect(frame.marks).toHaveLength(1);
    expect(frame.particles).toHaveLength(hit.shards);
    expect(frame.maxOpaquePx).toBeLessThanOrEqual(MAX_OPAQUE_PX);
    const full = vfxFrameAt(
      [hit],
      [big('a', 0), big('b', 1), { ...big('c', 1), maxOpaquePx: 30_400 }],
      asTick(20),
      0,
    );
    expect([...full.keptNodes]).toEqual(['a', 'b', 'c']);
    expect(full.marks).toEqual([]);
    expect(full.particles).toEqual([]);
    expect(full.maxOpaquePx).toBe(MAX_OPAQUE_PX);
  });
  const hasCooldown = (code: ItemCode) => realCatalog.items.get(code)?.cooldownMs !== undefined;
  const deliveryOf = (code: ItemCode) => {
    const item = realCatalog.items.get(code);
    return item === undefined ? undefined : damageDelivery(item);
  };
  const tierOf = (code: ItemCode) => {
    const item = realCatalog.items.get(code);
    return item?.fx === undefined
      ? undefined
      : { tier: RARITY_TIER[item.rarity], color: item.fx.color };
  };
  it.each(['tech-vs-chaos', 'zero-day-vs-supreme-gigachad'] as const)(
    '%s: on every tick, at ms 0 and mid-tick, what is drawn sums to at most 230 400 opaque pixels and 256 particles',
    (name) => {
      const replay = goldenReplay(name);
      const { leftGrid, rightGrid } = replay.started;
      const LEFT = openCellBox(leftGrid, realCatalog);
      const RIGHT = openCellBox(rightGrid, realCatalog);
      const cellPx = battleCellPx(LEFT, RIGHT, BACKPACK_ZONE);
      const layout = battleLayout(cellPx, LEFT, RIGHT);
      const views = {
        LEFT: arenaBackpackView(leftGrid, realCatalog, cellPx),
        RIGHT: arenaBackpackView(rightGrid, realCatalog, cellPx),
      };
      const stage = vfxStage(layout, views, cellPx);
      const scene: FxScene = {
        fx: battleFx(replay, { hasCooldown, deliveryOf, tierOf }),
        frames: replayFrames(replay),
        layout,
        stage,
        views,
        cellPx,
      };
      const events = vfxEvents(replay, stage, itemDefOf);
      let peak = 0;
      for (let tick = 0; tick <= replay.ended.tick; tick++) {
        const reservedNodes = reservedFxNodes(
          scene.fx.critAt(asTick(tick)),
          scene.fx.tierAt(asTick(tick)),
        );
        for (const ms of [0, 50]) {
          const plan = fxNodePlan(scene, {
            tick: asTick(tick),
            tickProgress: ms / 100,
            still: false,
            reservedNodes,
          });
          const frame = vfxFrameAt(events, plan.candidates, asTick(tick), ms);
          const drawn =
            plan.candidates
              .filter(({ key }) => frame.keptNodes.has(key))
              .reduce((sum, node) => sum + node.maxOpaquePx, 0) +
            frame.marks.reduce((sum, mark) => sum + mark.maxOpaquePx, 0) +
            frame.beams.reduce((sum, beam) => sum + rasterPx(strokeRects(beam)), 0) +
            frame.particles.reduce((sum, particle) => sum + particleOpaquePx(particle), 0);
          expect(drawn, `tick ${tick} ms ${ms}`).toBeLessThanOrEqual(MAX_OPAQUE_PX);
          expect(frame.particles.length).toBeLessThanOrEqual(MAX_PARTICLES);
          expect(plan.candidates.length + reservedNodes).toBeLessThanOrEqual(24);
          peak = Math.max(peak, drawn);
        }
      }
      expect(peak).toBeGreaterThan(0);
    },
  );
});
