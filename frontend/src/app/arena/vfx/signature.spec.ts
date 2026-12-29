import { realCatalog } from '../../../testing/catalog-fixture';
import { RARITIES, asTick, type Rarity } from '../../api/contract';
import type { BattleEvent } from '../../api/battle-replay';
import type { Fx, ItemDef } from '../../catalog/catalog-parser';
import {
  PREVIEW_TRIGGER_TICK,
  previewReplay,
  previewStage,
} from '../../dev/fx-preview/fx-preview-replay';
import {
  RARITY_TIER,
  fnv1a32,
  muzzleShapeOf,
  rayPatternOf,
  signatureKey,
  signatureOf,
} from './signature';
import { vfxEvents, type VfxEvent } from './vfx-events';
import { marksAt, particlesAt } from './vfx-frame';

type FxItem = ItemDef & { readonly fx: Fx };
const ITEMS = [...realCatalog.items.values()].filter(
  (item): item is FxItem => item.fx !== undefined,
);
const TRIGGER_KINDS: readonly VfxEvent['kind'][] = ['PRESET', 'AFTERIMAGE', 'MUZZLE', 'IMPACT'];
function heavyTrigger(item: FxItem, rarity: Rarity = item.rarity): readonly VfxEvent[] {
  const replay = previewReplay(item, 7);
  const events = replay.events.map((event): BattleEvent =>
    event.type === 'AttackResolved' ? { ...event, isCrit: true } : event,
  );
  return vfxEvents({ ...replay, events }, previewStage(item), (code) =>
    code === item.code ? { ...item, rarity } : undefined,
  );
}
function mostParticles(event: VfxEvent): number {
  let most = 0;
  for (let age = 0; age < 12; age++) {
    for (const ms of [0, 50, 99]) {
      most = Math.max(most, particlesAt([event], asTick(event.tick + age), ms).length);
    }
  }
  return most;
}

describe('item signature (GDD 7.1 "Chữ ký từng món")', () => {
  it('gives the 84 catalog items 84 different signature keys', () => {
    expect(ITEMS).toHaveLength(84);
    expect(new Set(ITEMS.map(signatureKey)).size).toBe(84);
  });

  it('hashes item codes with FNV-1a 32-bit', () => {
    expect(fnv1a32('')).toBe(0x811c9dc5);
    expect(fnv1a32('a')).toBe(0xe40c292c);
    expect(fnv1a32('foobar')).toBe(0xbf9cf968);
  });

  it('picks the ray pattern from the hash of the item code, and every pattern is in use', () => {
    const patterns = ['STRAIGHT_4', 'DIAGONAL_4', 'RAYS_8', 'RAYS_6'] as const;
    for (const item of ITEMS) {
      expect(rayPatternOf(item.code)).toBe(patterns[fnv1a32(item.code) % 4]);
    }
    expect(new Set(ITEMS.map((item) => rayPatternOf(item.code))).size).toBe(4);
  });

  it('shapes muzzle particles by the first tag in CAT, WEAPON, FOOD, ARMOR, GEM, ACCESSORY order', () => {
    expect(muzzleShapeOf(['CAT', 'WEAPON'])).toBe('PAW');
    expect(muzzleShapeOf(['WEAPON'])).toBe('DASH');
    expect(muzzleShapeOf(['FOOD'])).toBe('CRUMB');
    expect(muzzleShapeOf(['ARMOR'])).toBe('HEX');
    expect(muzzleShapeOf(['GEM'])).toBe('CRYSTAL');
    expect(muzzleShapeOf(['ACCESSORY'])).toBe('PLUS');
    for (const item of ITEMS) {
      const muzzle = heavyTrigger(item).find((event) => event.kind === 'MUZZLE');
      expect(muzzle?.kind === 'MUZZLE' && muzzle.shape, item.code).toBe(signatureOf(item).muzzle);
    }
  });
});

describe('rarity tiers on a trigger (GDD 7.1 "Bậc Rarity khi kích hoạt")', () => {
  it('adds 0 / 1 / 1 / 2 / 2 / 2 shock rings, 5 afterimages and 4 shards from EPIC, a panel rim from LEGENDARY, a streak from GODLY and an owner outline for UNIQUE', () => {
    expect(RARITIES.map((rarity) => RARITY_TIER[rarity].extraRings)).toEqual([0, 1, 1, 2, 2, 2]);
    expect(RARITIES.map((rarity) => RARITY_TIER[rarity].afterimages)).toEqual([3, 3, 5, 5, 5, 5]);
    expect(RARITIES.map((rarity) => RARITY_TIER[rarity].extraShards)).toEqual([0, 0, 4, 4, 4, 4]);
    expect(RARITIES.filter((rarity) => RARITY_TIER[rarity].rimsEnemyPanel)).toEqual([
      'LEGENDARY',
      'GODLY',
      'UNIQUE',
    ]);
    expect(RARITIES.filter((rarity) => RARITY_TIER[rarity].streaks)).toEqual(['GODLY', 'UNIQUE']);
    expect(RARITIES.filter((rarity) => RARITY_TIER[rarity].outlinesOwner)).toEqual(['UNIQUE']);
  });

  it('keeps one trigger to 51 particles for COMMON and RARE and 57 from EPIC, on a heavy hit of every item', () => {
    for (const item of ITEMS) {
      const particles = heavyTrigger(item)
        .filter((event) => TRIGGER_KINDS.includes(event.kind))
        .reduce((sum, event) => sum + mostParticles(event), 0);
      const cap = item.rarity === 'COMMON' || item.rarity === 'RARE' ? 51 : 57;
      expect(particles, `${item.code} ${item.rarity}`).toBeLessThanOrEqual(cap);
    }
  });

  it('gives the same attacking item more to draw at each tier', () => {
    const item = ITEMS.find(({ code }) => code === 'EL_GATO');
    if (item === undefined) throw new Error('no EL_GATO in the catalog');
    const drawn = RARITIES.map((rarity) => {
      const events = heavyTrigger(item, rarity);
      const impact = events.find((event) => event.kind === 'IMPACT');
      const afterimage = events.find((event) => event.kind === 'AFTERIMAGE');
      return {
        rings: impact?.kind === 'IMPACT' ? impact.rings : -1,
        shards: impact?.kind === 'IMPACT' ? impact.shards : -1,
        afterimages: afterimage?.kind === 'AFTERIMAGE' ? afterimage.count : -1,
        streak: events.some((event) => event.kind === 'STREAK'),
      };
    });
    expect(drawn).toEqual([
      { rings: 1, shards: 16, afterimages: 3, streak: false },
      { rings: 2, shards: 16, afterimages: 3, streak: false },
      { rings: 2, shards: 20, afterimages: 5, streak: false },
      { rings: 3, shards: 20, afterimages: 5, streak: false },
      { rings: 3, shards: 20, afterimages: 5, streak: true },
      { rings: 3, shards: 20, afterimages: 5, streak: true },
    ]);
  });

  it('runs a GODLY streak of 128×64 from midfield to the Máu bar on the 2 ticks before the trigger', () => {
    const item = ITEMS.find(({ code }) => code === 'EL_GATO');
    if (item === undefined) throw new Error('no EL_GATO in the catalog');
    const streak = heavyTrigger(item, 'GODLY').find((event) => event.kind === 'STREAK');
    if (streak?.kind !== 'STREAK') throw new Error('no streak');
    expect(streak.tick).toBe(PREVIEW_TRIGGER_TICK - 2);
    expect(streak.from.x).toBe(640);
    const body = (tick: number, ms: number) =>
      marksAt([streak], asTick(tick), ms)[0]?.layers[1]?.rects[0];
    expect(body(streak.tick, 0)).toMatchObject({
      x: 640 - 64,
      y: streak.to.y - 32,
      width: 128,
      height: 64,
    });
    expect(body(streak.tick + 1, 99)?.x).toBeGreaterThan(streak.to.x - 64 - 8);
    expect(marksAt([streak], asTick(streak.tick + 2), 0)).toEqual([]);
    const stripes = marksAt([streak], asTick(streak.tick), 0)[0]?.layers[2];
    expect(stripes?.color).toBe('#ffffff');
    expect(stripes?.rects.map(({ height }) => height)).toEqual([4, 4]);
  });

  it('rings an item that deals no DAMAGE around its own centre on ticks t + 1 .. t + 3, and never for COMMON', () => {
    const item = ITEMS.find(({ code }) => code === 'POT_LID_SHIELD');
    if (item === undefined) throw new Error('no POT_LID_SHIELD in the catalog');
    expect(heavyTrigger(item, 'COMMON').some(({ kind }) => kind === 'RIPPLE')).toBe(false);
    const ripple = heavyTrigger(item, 'RARE').find((event) => event.kind === 'RIPPLE');
    if (ripple?.kind !== 'RIPPLE') throw new Error('no ripple');
    expect(
      [0, 1, 2, 3, 4].map((age) => marksAt([ripple], asTick(ripple.tick + age)).length),
    ).toEqual([0, 1, 1, 1, 0]);
    const legendary = heavyTrigger(item, 'LEGENDARY').find((event) => event.kind === 'RIPPLE');
    if (legendary?.kind !== 'RIPPLE') throw new Error('no ripple');
    expect(marksAt([legendary], asTick(legendary.tick + 2))).toHaveLength(2);
  });
});
