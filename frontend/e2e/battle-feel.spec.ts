import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { startFight } from './support/run-flow';
import { battleLayout, healthCutEdge } from '../src/app/arena/battle-layout';
import {
  KNOCKBACK_PX,
  NUMBER_BASE_SCALE,
  shakeAmplitudePx,
  trauma,
} from '../src/app/arena/replay/fx-curves';
import {
  goldenBattle,
  goldenCrit,
  goldenReplayTimeoutMs,
  type GoldenName,
} from './support/golden-battle';
import { screenPixels } from './support/screen-pixels';

const EVIDENCE_DIR = join(__dirname, '..', '..', '.verify', 'phase-5', 'W1');
const BATTLES_PATH = /\/api\/runs\/[0-9a-f-]{36}\/battles$/;
const FX_NODE_LIMIT = 24;
const WHITE_OUT = 'brightness(0) invert(1)';
const WHITE = 'rgb(255, 255, 255)';
const BUTTER = 'rgb(254, 231, 97)';
const DANGER = 'rgb(228, 59, 68)';
const BLIND_PLUM = 'rgb(104, 56, 108)';
const REST_SHADOW = 'drop-shadow(rgb(24, 20, 37) 0px 2px 0px)';
const TONE_COLOUR = {
  HP: DANGER,
  BLOCK: 'rgb(0, 153, 219)',
  CRIT: 'rgb(254, 174, 52)',
};
const ONE_CELL = { x: 0, y: 0, width: 1, height: 1 };
const LAYOUT = battleLayout(64, ONE_CELL, ONE_CELL);
const SANDAL = 'chaositem2';
const POP_CAT = 'chaositem1';
const MELEE_TICK = 17;
const RANGED_TICK = 18;
const HP_DROP = { tick: 18, before: 90, after: 85, maxHp: 90 };
const CRIT = goldenCrit();
const CRIT_TICK = CRIT.tick;
const HP_TONE_TICK = 51;
const STATUSES: GoldenName = 'tech-vs-chaos';
const DEBUFF = { tick: 17, side: 'LEFT', status: 'BLIND' };
const SOURCED_BUFF = { tick: 50, side: 'LEFT', status: 'EMPOWER', source: 'techitem2' };
const STATUS_WATCH_UNTIL = 56;
const FROZEN: GoldenName = 'zero-day-vs-supreme-gigachad';
const GODLY_AND_UNIQUE: GoldenName = 'zero-day-vs-supreme-gigachad';
const SMALL_CELLS = {
  golden: 'zero-day-vs-supreme-gigachad',
  side: 'LEFT',
  id: 'techitm2',
  chargingFrom: 3,
  chargingUntil: 10,
} as const;
const FROZEN_ITEM = { side: 'RIGHT', id: 'chaositm1', from: 5, until: 19 };

interface Point {
  readonly x: number;
  readonly y: number;
}
interface Snapshot {
  readonly t: number;
  readonly tick: number;
  readonly progress: number;
  readonly state: string;
  readonly stage: string;
  readonly items: Record<
    string,
    {
      strike: string | null;
      strikeAge: string | null;
      translate: string;
      scale: string;
      filter: string;
      flash: boolean;
      border: string;
      borderWidths: string[];
      borderScale: number;
    }
  >;
  readonly ghosts: { side: string; age: number; centre: Point; pointer: string }[];
  readonly heroes: Record<
    string,
    { hit: boolean; filter: string; translate: string; scale: string; slot: string }
  >;
  readonly panels: Record<
    string,
    {
      hpText: string;
      hp: number;
      drain: number;
      drainColour: string;
      fillColour: string;
      bar: string;
      debuffFlash: string | null;
      outline: string;
    }
  >;
  readonly numbers: {
    side: string;
    tone: string;
    text: string;
    colour: string;
    ticks: number;
    centre: Point;
    scale: string;
  }[];
  readonly statusIcons: { side: string; status: string; pop: string | null }[];
  readonly flying: { side: string; status: string; centre: Point }[];
  readonly fxCount: number;
}
interface FxProbe {
  maxLive: number;
  live: number;
  added: number;
  ghosts: number;
  dims: number;
  maxLiveWithDim: number;
  blocked: number;
  longTasks: { startTime: number; duration: number }[];
}
declare global {
  interface Window {
    battleSnapshots: Snapshot[];
    fxProbe: FxProbe;
  }
}
function installProbe(): void {
  const probe: FxProbe = {
    maxLive: 0,
    live: 0,
    added: 0,
    ghosts: 0,
    dims: 0,
    maxLiveWithDim: 0,
    blocked: 0,
    longTasks: [],
  };
  window.fxProbe = probe;
  const fxNodes = (node: Node) =>
    node instanceof HTMLElement
      ? [node, ...node.querySelectorAll<HTMLElement>('[data-fx]')].filter(
          (element) => element.dataset['fx'] !== undefined,
        )
      : [];
  const liveNodes = new Set<HTMLElement>();
  new MutationObserver((records) => {
    for (const record of records) {
      record.addedNodes.forEach((node) => {
        for (const element of fxNodes(node)) {
          if (liveNodes.has(element) || !element.isConnected) continue;
          liveNodes.add(element);
          probe.added += 1;
          if (element.dataset['fx'] === 'ghost') probe.ghosts += 1;
          if (element.dataset['fx'] === 'rarity-dim') probe.dims += 1;
          if (getComputedStyle(element).pointerEvents !== 'none') probe.blocked += 1;
        }
        probe.live = liveNodes.size;
        probe.maxLive = Math.max(probe.maxLive, probe.live);
        if ([...liveNodes].some((element) => element.dataset['fx'] === 'rarity-dim')) {
          probe.maxLiveWithDim = Math.max(probe.maxLiveWithDim, probe.live);
        }
      });
      record.removedNodes.forEach((node) => {
        for (const element of fxNodes(node)) {
          if (!element.isConnected) liveNodes.delete(element);
        }
        probe.live = liveNodes.size;
      });
    }
  }).observe(document, { childList: true, subtree: true });
  new PerformanceObserver((list) => {
    for (const { startTime, duration } of list.getEntries()) {
      probe.longTasks.push({ startTime, duration });
    }
  }).observe({ type: 'longtask' });
}
function startSnapshots(): void {
  window.battleSnapshots = [];
  const centreIn = (element: Element, frame: DOMRect) => {
    const box = element.getBoundingClientRect();
    return { x: box.left - frame.left + box.width / 2, y: box.top - frame.top + box.height / 2 };
  };
  const sample = () => {
    const arena = document.querySelector<HTMLElement>('[data-testid="arena-screen"]');
    if (arena === null) return;
    const frame = arena.getBoundingClientRect();
    const stage = document.querySelector('[data-testid="arena-backpacks"]');
    const items: Snapshot['items'] = {};
    for (const item of document.querySelectorAll<HTMLElement>('[data-testid="arena-item"]')) {
      const flashCells = [...item.querySelectorAll<HTMLElement>('[data-testid="item-flash"]')];
      const [border] = flashCells;
      const drawnSides = flashCells.flatMap((cell) => {
        const { borderTopWidth, borderRightWidth, borderBottomWidth, borderLeftWidth } =
          getComputedStyle(cell);
        return [borderTopWidth, borderRightWidth, borderBottomWidth, borderLeftWidth].filter(
          (width) => width !== '0px',
        );
      });
      const sprite = item.querySelector<HTMLElement>('[data-testid="arena-item-sprite"]');
      if (sprite === null) continue;
      const style = getComputedStyle(sprite);
      items[item.dataset['instanceId'] ?? '?'] = {
        strike: item.dataset['strike'] ?? null,
        strikeAge: item.dataset['strikeAge'] ?? null,
        translate: style.translate,
        scale: style.scale,
        filter: style.filter,
        flash: item.dataset['flash'] === 'true',
        border: border === undefined ? '' : getComputedStyle(border).borderTopColor,
        borderWidths: [...new Set(drawnSides)],
        borderScale:
          border === undefined ? 1 : border.getBoundingClientRect().width / border.offsetWidth,
      };
    }
    const heroes: Snapshot['heroes'] = {};
    const panels: Snapshot['panels'] = {};
    for (const side of ['LEFT', 'RIGHT']) {
      const hero = document.querySelector<HTMLElement>(
        `[data-testid="hero-character"][data-side="${side}"]`,
      );
      const slot = document.querySelector(`[data-testid="hero-panel-slot"][data-side="${side}"]`);
      const panel = document.querySelector<HTMLElement>(
        `[data-testid="hero-panel"][data-side="${side}"]`,
      );
      const meter = panel?.querySelector('[aria-label="Máu"]');
      const drain = panel?.querySelector<HTMLElement>('[data-testid="hero-hp-drain"]');
      const fill = drain?.nextElementSibling;
      if (hero === null || slot === null || panel === null) continue;
      if (meter === null || meter === undefined || drain === null || drain === undefined) continue;
      if (fill === null || fill === undefined) continue;
      heroes[side] = {
        hit: hero.dataset['hit'] === 'true',
        filter: getComputedStyle(hero).filter,
        translate: getComputedStyle(hero).translate,
        scale: getComputedStyle(hero).scale,
        slot: getComputedStyle(slot).translate,
      };
      panels[side] = {
        hpText: panel.querySelector('[data-testid="hero-hp"]')?.textContent?.trim() ?? '',
        hp: Number(meter.getAttribute('aria-valuenow')),
        drain: Number(drain.dataset['value']),
        drainColour: getComputedStyle(drain).backgroundColor,
        fillColour: getComputedStyle(fill).backgroundColor,
        bar: getComputedStyle(meter).translate,
        debuffFlash: panel.dataset['debuffFlash'] ?? null,
        outline: getComputedStyle(panel).outlineColor,
      };
    }
    const sideOf = (element: Element) =>
      element.closest<HTMLElement>('[data-testid="hero-panel"]')?.dataset['side'] ?? '';
    window.battleSnapshots.push({
      t: performance.now(),
      tick: Number(arena.dataset['tick']),
      progress: Number(arena.dataset['tickProgress']),
      state: arena.dataset['state'] ?? '',
      stage: stage === null ? 'none' : getComputedStyle(stage).translate,
      items,
      ghosts: [...document.querySelectorAll<HTMLElement>('[data-testid="fx-ghost"]')].map(
        (ghost) => ({
          side: ghost.dataset['side'] ?? '',
          age: Number(ghost.dataset['age']),
          centre: centreIn(ghost, frame),
          pointer: getComputedStyle(ghost).pointerEvents,
        }),
      ),
      heroes,
      panels,
      numbers: [...document.querySelectorAll<HTMLElement>('[data-testid="damage-number"]')].map(
        (number) => ({
          side: number.dataset['side'] ?? '',
          tone: number.dataset['tone'] ?? '',
          text: number.textContent?.trim() ?? '',
          colour: getComputedStyle(number).color,
          ticks: Number(number.dataset['ticksSinceAttack']),
          centre: centreIn(number, frame),
          scale: getComputedStyle(number).scale,
        }),
      ),
      statusIcons: [...document.querySelectorAll<HTMLElement>('[data-testid="status-icon"]')].map(
        (icon) => ({
          side: sideOf(icon),
          status: icon.dataset['status'] ?? '',
          pop: icon.dataset['pop'] ?? null,
        }),
      ),
      flying: [...document.querySelectorAll<HTMLElement>('[data-testid="fx-buff-icon"]')].map(
        (icon) => ({
          side: icon.dataset['side'] ?? '',
          status: icon.dataset['status'] ?? '',
          centre: centreIn(icon, frame),
        }),
      ),
      fxCount: document.querySelectorAll('[data-fx]').length,
    });
    if (arena.dataset['state'] !== 'ENDED') requestAnimationFrame(sample);
  };
  requestAnimationFrame(sample);
}
function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(`console: ${message.text()}`);
  });
  page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
  return errors;
}
async function fightGolden(page: Page, name: GoldenName = 'chaos-vs-rich'): Promise<void> {
  await page.addInitScript(installProbe);
  const golden = goldenBattle(name);
  await page.route(BATTLES_PATH, async (route) => {
    const response = await route.fetch();
    const real = await response.json();
    return route.fulfill({ response, json: { ...real, ...golden, crafted: [] } });
  });
  await page.goto('/');
  await page.locator('button[data-class-code="CHAOS"]').click();
  await page.getByTestId('play-now-button').click();
  await expect(page.getByTestId('hud-round')).toHaveText('Round 1');
  await startFight(page);
  await expect(page.getByTestId('arena-screen')).toBeVisible();
}
async function watch(page: Page): Promise<Snapshot[]> {
  await page.evaluate(startSnapshots);
  await expect(page.getByTestId('battle-ended')).toBeVisible({ timeout: goldenReplayTimeoutMs() });
  return page.evaluate(() => window.battleSnapshots);
}
async function watchUntil(page: Page, tick: number): Promise<Snapshot[]> {
  await page.evaluate(startSnapshots);
  await reachTick(page, tick);
  const snapshots = await page.evaluate(() => window.battleSnapshots);
  await page.getByTestId('skip-button').click();
  await expect(page.getByTestId('battle-ended')).toBeVisible();
  return snapshots;
}
function px(translate: string, axis: 0 | 1 = 0): number {
  return translate === 'none' ? 0 : Number.parseFloat(translate.split(' ')[axis] ?? '0');
}
function at(snapshots: readonly Snapshot[], tick: number): Snapshot[] {
  return snapshots.filter((snapshot) => snapshot.tick === tick && snapshot.state !== 'ENDED');
}
function distance(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}
function centreOf({ x, y, width, height }: typeof LAYOUT.healthBar.LEFT): Point {
  return { x: x + width / 2, y: y + height / 2 };
}
function luminance(rgb: string): number {
  const [r, g, b] = (rgb.match(/\d+/g) ?? []).map((value) => {
    const channel = Number(value) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * (r ?? 0) + 0.7152 * (g ?? 0) + 0.0722 * (b ?? 0);
}
function contrast(a: string, b: string): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return ((light ?? 0) + 0.05) / ((dark ?? 0) + 0.05);
}
function triggerTicks(name: GoldenName, itemInstanceId: string): number[] {
  return goldenBattle(name).events.flatMap((event) =>
    event.type === 'ItemTriggered' && event.itemInstanceId === itemInstanceId ? [event.tick] : [],
  );
}
async function itemCentre(page: Page, side: string, instanceId: string): Promise<Point> {
  return page.evaluate(
    ({ side, instanceId }) => {
      const arena = document.querySelector('[data-testid="arena-screen"]')?.getBoundingClientRect();
      const sprite = document
        .querySelector(
          `[data-testid="arena-backpack"][data-side="${side}"] [data-instance-id="${instanceId}"] [data-testid="arena-item-sprite"]`,
        )
        ?.getBoundingClientRect();
      if (arena === undefined || sprite === undefined) throw new Error(`no item ${instanceId}`);
      return {
        x: sprite.left - arena.left + sprite.width / 2,
        y: sprite.top - arena.top + sprite.height / 2,
      };
    },
    { side, instanceId },
  );
}
async function reachTick(page: Page, tick: number): Promise<void> {
  await page.waitForFunction(
    (tick) =>
      Number(document.querySelector('[data-testid="arena-screen"]')?.getAttribute('data-tick')) >=
      tick,
    tick,
    { polling: 'raf', timeout: 15_000 },
  );
}
async function snap(page: Page, name: string): Promise<void> {
  mkdirSync(EVIDENCE_DIR, { recursive: true });
  await page.screenshot({ path: join(EVIDENCE_DIR, `${name}.png`) });
}
async function chargeEdgeColumn(page: Page, side: string, instanceId: string): Promise<string[]> {
  const box = await page
    .locator(
      `[data-testid="arena-backpack"][data-side="${side}"] [data-instance-id="${instanceId}"] [data-testid="cooldown-shade"][data-charge-edge="true"]`,
    )
    .first()
    .evaluate((shade) => {
      const cell = shade.getBoundingClientRect();
      const item = shade.parentElement?.querySelector('[data-testid="arena-item-sprite"]');
      const sprite = item?.getBoundingClientRect() ?? cell;
      return { x: cell.x + cell.width / 2, top: sprite.top - 8, bottom: sprite.bottom + 8 };
    });
  return screenPixels(page, {
    x: Math.floor(box.x),
    y: Math.floor(box.top),
    width: 1,
    height: Math.ceil(box.bottom - box.top),
  });
}
function hasRun(column: readonly string[], run: readonly string[]): boolean {
  return column.some((_, start) => run.every((colour, k) => column[start + k] === colour));
}
function chargeEdge(cellPx: number, body: string): string[] {
  return ['#ffffff', ...Array.from({ length: cellPx === 64 ? 3 : 2 }, () => body), '#181425'];
}

test.describe('Battle game feel with motion', () => {
  test.use({ reducedMotion: 'no-preference' });
  let recorded: { readonly snapshots: Snapshot[]; readonly errors: string[] };
  test.beforeAll(async ({ browser }) => {
    test.setTimeout(60_000);
    const context = await browser.newContext({
      reducedMotion: 'no-preference',
      viewport: { width: 1280, height: 720 },
    });
    const page = await context.newPage();
    const errors = collectErrors(page);
    await fightGolden(page);
    const snapshots = await watch(page);
    await expect(page.locator('[data-fx]')).toHaveCount(0);
    await context.close();
    recorded = { snapshots, errors };
  });

  test('d. an item winds up before its trigger, its ghost lands on the Máu bar the tick Máu changes, and the hit hero flashes, squashes and recoils', () => {
    const { snapshots, errors } = recorded;
    const lastTick = goldenBattle().events.at(-1)?.tick ?? 0;
    for (const [item, delivery, pullBack] of [
      [SANDAL, 'MELEE', -4],
      [POP_CAT, 'RANGED', 0],
    ] as const) {
      const triggers = triggerTicks('chaos-vs-rich', item).filter(
        (tick) => tick >= 3 && tick + 2 < lastTick,
      );
      expect(triggers.length).toBeGreaterThan(5);
      for (const tick of triggers) {
        const poseAt = (age: number) => at(snapshots, tick + age).map(({ items }) => items[item]);
        for (const pose of poseAt(-2)) {
          expect(pose, `${item} at ${tick} - 2`).toMatchObject({
            strike: delivery,
            strikeAge: '-2',
            translate: '0px -2px',
            scale: 'none',
          });
          expect(pose?.filter).toBe('drop-shadow(rgb(24, 20, 37) 0px 4px 0px)');
        }
        for (const pose of poseAt(-1)) {
          expect(pose?.translate, `${item} at ${tick} - 1`).toBe(`${pullBack}px -4px`);
          expect(pose?.filter).toBe('drop-shadow(rgb(24, 20, 37) 0px 6px 0px)');
        }
        for (const pose of poseAt(0)) {
          expect(pose?.filter, `${item} at ${tick}`).toContain(WHITE_OUT);
          expect(pose?.scale).toBe(delivery === 'MELEE' ? '1.25 0.8' : '0.85 1.15');
          expect(px(pose?.translate ?? 'none')).toBe(delivery === 'MELEE' ? 20 : -9);
        }
        for (const pose of poseAt(1)) expect(pose?.scale).toBe('0.94 1.06');
        for (const pose of poseAt(2)) {
          expect(pose).toMatchObject({ translate: 'none', scale: 'none', filter: REST_SHADOW });
        }
        expect(poseAt(-2).length + poseAt(-1).length + poseAt(0).length).toBeGreaterThan(3);
      }
    }
    const barCentre = centreOf(LAYOUT.healthBar.RIGHT);
    const landed = at(snapshots, RANGED_TICK).map(({ ghosts }) =>
      ghosts.find(({ side, age }) => side === 'LEFT' && age === 0),
    );
    expect(landed.length).toBeGreaterThan(2);
    for (const ghost of landed) {
      expect(ghost, 'the Pop Cat ghost on its trigger tick').toBeDefined();
      expect(distance(ghost?.centre ?? { x: 0, y: 0 }, barCentre)).toBeLessThanOrEqual(8);
      expect(ghost?.pointer).toBe('none');
    }
    const flying = at(snapshots, RANGED_TICK - 1).flatMap(({ ghosts }) =>
      ghosts.filter(({ side, age }) => side === 'LEFT' && age === -1),
    );
    const flown = flying.map(({ centre }) => distance(centre, barCentre));
    expect(flown.length).toBeGreaterThan(2);
    expect(flown.every((left, k) => k === 0 || left <= (flown[k - 1] ?? 0))).toBe(true);
    expect(flown[0]).toBeGreaterThan(flown.at(-1) ?? Infinity);
    for (const { ghosts } of at(snapshots, RANGED_TICK + 1)) {
      expect(ghosts.filter(({ side }) => side === 'LEFT')).toEqual([]);
    }
    for (const { panels } of at(snapshots, HP_DROP.tick - 1)) {
      expect(panels['RIGHT']?.hpText).toBe(`${HP_DROP.before}/${HP_DROP.maxHp}`);
    }
    for (const { panels } of at(snapshots, HP_DROP.tick)) {
      expect(panels['RIGHT']?.hpText).toBe(`${HP_DROP.after}/${HP_DROP.maxHp}`);
    }
    for (const { progress, heroes } of at(snapshots, RANGED_TICK)) {
      const hero = heroes['RIGHT'];
      expect(px(hero?.translate ?? 'none')).toBe(KNOCKBACK_PX.MEDIUM);
      expect(hero?.hit).toBe(progress < 0.5);
      expect(hero?.filter).toBe(progress < 0.5 ? WHITE_OUT : 'none');
      expect(hero?.scale).toBe(progress < 0.5 ? '-1 1' : '-0.92 1.06');
    }
    for (const { heroes } of at(snapshots, RANGED_TICK + 1)) {
      expect(px(heroes['RIGHT']?.translate ?? 'none')).toBe(5);
      expect(heroes['RIGHT']?.scale).toBe('-1.04 0.97');
      expect(heroes['RIGHT']?.filter).toBe('none');
    }
    for (const { heroes } of at(snapshots, RANGED_TICK + 2)) {
      expect(px(heroes['RIGHT']?.translate ?? 'none')).toBe(2);
      expect(heroes['RIGHT']?.scale).toBe('-1 1');
    }
    for (const { heroes } of at(snapshots, RANGED_TICK + 3)) {
      expect(heroes['RIGHT']?.translate).toBe('none');
    }
    for (const { heroes, items } of snapshots) {
      for (const hero of Object.values(heroes)) expect(hero.slot).toBe('none');
      for (const item of Object.values(items)) expect(item.flash).toBe(false);
    }
    const hold = snapshots.filter(({ tick, state }) => tick === CRIT_TICK && state === 'HITSTOP');
    const played = at(snapshots, CRIT_TICK).find(({ state }) => state === 'PLAYING');
    expect(hold.length).toBeGreaterThan(0);
    expect((played?.t ?? 0) - (hold[0]?.t ?? 0)).toBeGreaterThanOrEqual(60 - 20);
    expect((played?.t ?? 0) - (hold[0]?.t ?? 0)).toBeLessThanOrEqual(60 + 20);
    const crit = snapshots.filter(({ tick }) => tick >= CRIT_TICK && tick < CRIT_TICK + 4);
    const amplitude = (snapshot: Snapshot) =>
      shakeAmplitudePx(
        trauma(CRIT.damage, CRIT.targetMaxHp),
        snapshot.tick - CRIT_TICK + snapshot.progress,
      );
    for (const snapshot of crit) {
      const x = px(snapshot.stage);
      const y = px(snapshot.stage, 1);
      expect(Number.isInteger(x) && Number.isInteger(y)).toBe(true);
      expect(Math.abs(x)).toBeLessThanOrEqual(amplitude(snapshot));
    }
    expect(crit.some(({ stage }) => stage !== 'none')).toBe(true);
    for (const { stage } of at(snapshots, CRIT_TICK + 4)) expect(stage).toBe('none');
    expect(errors).toEqual([]);
  });

  test('d. lost Máu holds white then butter for 4 ticks and drains in 4 steps, the bar shakes, and the number is born at the cut edge', () => {
    const { snapshots, errors } = recorded;
    const drainAt = (tick: number) => at(snapshots, tick).map(({ panels }) => panels['RIGHT']);
    for (const panel of drainAt(HP_DROP.tick)) {
      expect(panel).toMatchObject({ drain: HP_DROP.before, hp: HP_DROP.after, drainColour: WHITE });
      expect(px(panel?.bar ?? 'none', 1)).toBe(2);
    }
    for (const panel of drainAt(HP_DROP.tick + 1)) {
      expect(panel).toMatchObject({ drain: HP_DROP.before, drainColour: BUTTER });
      expect(px(panel?.bar ?? 'none', 1)).toBe(-2);
      expect(contrast(panel?.drainColour ?? '', panel?.fillColour ?? '')).toBeGreaterThanOrEqual(3);
      expect(panel?.fillColour).toBe(DANGER);
    }
    for (const tick of [HP_DROP.tick + 2, HP_DROP.tick + 3]) {
      for (const panel of drainAt(tick)) {
        expect(panel).toMatchObject({ drain: HP_DROP.before, bar: 'none' });
      }
    }
    const shrinking = [4, 5, 6, 7].map((age) => drainAt(HP_DROP.tick + age).map((p) => p?.drain));
    expect(shrinking.map((values) => [...new Set(values)])).toEqual([[88], [87], [86], [85]]);
    expect(new Set(shrinking.flat()).size).toBeGreaterThanOrEqual(3);
    for (const { panels } of snapshots) {
      for (const panel of Object.values(panels)) {
        expect(panel.drain).toBeGreaterThanOrEqual(panel.hp);
      }
    }
    const untilNextHit = snapshots
      .filter(({ tick }) => tick >= HP_DROP.tick && tick < 34)
      .map(({ panels }) => panels['RIGHT']?.drain ?? 0);
    expect(untilNextHit.every((value, k) => k === 0 || value <= (untilNextHit[k - 1] ?? 0))).toBe(
      true,
    );
    const last = snapshots.at(-1);
    expect(last?.panels['RIGHT']?.drain).toBe(last?.panels['RIGHT']?.hp);
    const edge = healthCutEdge(LAYOUT.healthBar.RIGHT, HP_DROP.after, HP_DROP.maxHp);
    const born = at(snapshots, HP_DROP.tick)[0]?.numbers.find(
      ({ ticks, side }) => ticks === 0 && side === 'RIGHT',
    );
    expect(born).toMatchObject({ tone: 'HP', text: '5', colour: TONE_COLOUR.HP });
    const centre = born?.centre ?? { x: 0, y: 0 };
    const nearestOnEdge = {
      x: edge.x,
      y: Math.min(edge.y + LAYOUT.healthBar.RIGHT.height, Math.max(edge.y, centre.y)),
    };
    expect(distance(centre, nearestOnEdge)).toBeLessThanOrEqual(24);
    const scaleAt = (age: number) =>
      at(snapshots, HP_DROP.tick + age)
        .flatMap(({ numbers }) =>
          numbers.filter(({ ticks, side }) => ticks === age && side === 'RIGHT'),
        )
        .map(({ scale }) => Number(scale));
    expect(new Set(scaleAt(0))).toEqual(
      new Set([Number((NUMBER_BASE_SCALE.MEDIUM * 1.3).toFixed(4))]),
    );
    expect(new Set(scaleAt(1))).toEqual(
      new Set([Number((NUMBER_BASE_SCALE.MEDIUM * 1.15).toFixed(4))]),
    );
    expect(new Set(scaleAt(2))).toEqual(new Set([NUMBER_BASE_SCALE.MEDIUM]));
    const critNumber = at(snapshots, CRIT_TICK).flatMap(({ numbers }) =>
      numbers.filter(({ ticks }) => ticks === 0),
    );
    expect(critNumber[0]).toMatchObject({
      tone: 'CRIT',
      text: `${CRIT.damage}!`,
      colour: TONE_COLOUR.CRIT,
    });
    expect(Number(critNumber[0]?.scale)).toBeCloseTo(NUMBER_BASE_SCALE.HEAVY * 1.3, 4);
    const blockOnly = at(snapshots, MELEE_TICK)[0]?.numbers.find(({ ticks }) => ticks === 0);
    expect(blockOnly).toMatchObject({ tone: 'BLOCK', colour: TONE_COLOUR.BLOCK });
    const hpLoss = at(snapshots, HP_TONE_TICK)[0]?.numbers.find(({ ticks }) => ticks === 0);
    expect(hpLoss).toMatchObject({ tone: 'HP', colour: TONE_COLOUR.HP });
    expect(errors).toEqual([]);
  });

  test('d. a gained status pops for 3 ticks, its icon flies from the source item, and a Debuff rims the panel for 2 ticks', async ({
    page,
  }) => {
    test.setTimeout(60_000);
    const errors = collectErrors(page);
    await fightGolden(page, STATUSES);
    const source = await itemCentre(page, SOURCED_BUFF.side, SOURCED_BUFF.source);
    const snapshots = await watchUntil(page, STATUS_WATCH_UNTIL);
    const popAt = (tick: number, side: string, status: string) =>
      at(snapshots, tick).map(
        ({ statusIcons }) =>
          statusIcons.find((icon) => icon.side === side && icon.status === status)?.pop ?? null,
      );
    for (const gain of [DEBUFF, SOURCED_BUFF]) {
      expect(new Set(popAt(gain.tick - 1, gain.side, gain.status))).toEqual(new Set([null]));
      expect(new Set(popAt(gain.tick, gain.side, gain.status))).toEqual(new Set(['0']));
      expect(new Set(popAt(gain.tick + 1, gain.side, gain.status))).toEqual(new Set(['1']));
      expect(new Set(popAt(gain.tick + 2, gain.side, gain.status))).toEqual(new Set(['2']));
      expect(new Set(popAt(gain.tick + 3, gain.side, gain.status))).toEqual(new Set([null]));
    }
    for (const tick of [3, 4, 5]) {
      expect(new Set(popAt(tick, 'LEFT', 'EMPOWER')), `tick 0 gain on tick ${tick}`).toEqual(
        new Set([String(tick - 3)]),
      );
    }
    expect(new Set(popAt(6, 'LEFT', 'EMPOWER'))).toEqual(new Set([null]));
    const flight = snapshots.flatMap(({ tick, flying }) =>
      flying
        .filter(({ side, status }) => side === SOURCED_BUFF.side && status === SOURCED_BUFF.status)
        .filter(() => tick >= SOURCED_BUFF.tick)
        .map(({ centre }) => ({ tick, centre })),
    );
    expect(flight[0]?.tick).toBe(SOURCED_BUFF.tick);
    expect(distance(flight[0]?.centre ?? { x: 0, y: 0 }, source)).toBeLessThanOrEqual(32);
    expect(Math.max(...flight.map(({ tick }) => tick))).toBe(SOURCED_BUFF.tick + 3);
    const landing = flight.at(-1)?.centre ?? { x: 0, y: 0 };
    expect(landing.y).toBeGreaterThan(LAYOUT.buffRow.LEFT.y - 48);
    expect(landing.x).toBeGreaterThanOrEqual(LAYOUT.buffRow.LEFT.x);
    const flashAt = (tick: number) =>
      at(snapshots, tick).map(({ panels }) => panels[DEBUFF.side]?.debuffFlash ?? null);
    expect(new Set(flashAt(DEBUFF.tick - 1))).toEqual(new Set([null]));
    expect(new Set(flashAt(DEBUFF.tick))).toEqual(new Set([DEBUFF.status]));
    expect(new Set(flashAt(DEBUFF.tick + 1))).toEqual(new Set([DEBUFF.status]));
    expect(new Set(flashAt(DEBUFF.tick + 2))).toEqual(new Set([null]));
    for (const { panels } of at(snapshots, DEBUFF.tick)) {
      expect(panels[DEBUFF.side]?.outline).toBe(BLIND_PLUM);
    }
    for (const { fxCount } of snapshots) expect(fxCount).toBeLessThanOrEqual(FX_NODE_LIMIT);
    await expect(page.locator('[data-fx]')).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test('d. the charge edge is a 1px white, 3px butter, 1px night band, and cyan while the item is frozen', async ({
    page,
  }) => {
    test.setTimeout(60_000);
    const errors = collectErrors(page);
    await fightGolden(page, STATUSES);
    await reachTick(page, 8);
    await expect(page.getByTestId('arena-backpack').first()).toHaveAttribute('data-cell-px', '64');
    await expect
      .poll(async () =>
        hasRun(await chargeEdgeColumn(page, 'LEFT', 'techitem3'), chargeEdge(64, '#fee761')),
      )
      .toBe(true);
    await page.getByTestId('skip-button').click();
    await expect(page.getByTestId('battle-ended')).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('d. at 32px cells the charge edge is a 1px white, 2px butter, 1px night band', async ({
    page,
  }) => {
    test.setTimeout(60_000);
    const errors = collectErrors(page);
    await fightGolden(page, SMALL_CELLS.golden);
    await reachTick(page, SMALL_CELLS.chargingFrom);
    for (const backpack of await page.getByTestId('arena-backpack').all()) {
      await expect(backpack).toHaveAttribute('data-cell-px', '32');
    }
    const column = () => chargeEdgeColumn(page, SMALL_CELLS.side, SMALL_CELLS.id);
    await expect.poll(async () => hasRun(await column(), chargeEdge(32, '#fee761'))).toBe(true);
    const columns: string[][] = [];
    while (
      Number(await page.getByTestId('arena-screen').getAttribute('data-tick')) <
      SMALL_CELLS.chargingUntil
    ) {
      columns.push(await column());
    }
    expect(columns.length).toBeGreaterThan(0);
    for (const sampled of columns) {
      expect(hasRun(sampled, chargeEdge(32, '#fee761'))).toBe(true);
      expect(hasRun(sampled, chargeEdge(64, '#fee761'))).toBe(false);
    }
    await page.getByTestId('skip-button').click();
    await expect(page.getByTestId('battle-ended')).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('d. a frozen item holds a cyan charge edge until it thaws', async ({ page }) => {
    test.setTimeout(60_000);
    const errors = collectErrors(page);
    await fightGolden(page, FROZEN);
    await reachTick(page, FROZEN_ITEM.from);
    const cellPx = Number(
      await page.getByTestId('arena-backpack').first().getAttribute('data-cell-px'),
    );
    const item = page.locator(
      `[data-testid="arena-backpack"][data-side="${FROZEN_ITEM.side}"] [data-instance-id="${FROZEN_ITEM.id}"]`,
    );
    await expect(item).toHaveAttribute('data-frozen', 'true');
    const columns: string[][] = [];
    while (
      Number(await page.getByTestId('arena-screen').getAttribute('data-tick')) <
      FROZEN_ITEM.until - 2
    ) {
      columns.push(await chargeEdgeColumn(page, FROZEN_ITEM.side, FROZEN_ITEM.id));
    }
    expect(columns.length).toBeGreaterThan(0);
    expect(columns.some((column) => hasRun(column, chargeEdge(cellPx, '#2ce8f5')))).toBe(true);
    expect(columns.some((column) => hasRun(column, chargeEdge(cellPx, '#fee761')))).toBe(false);
    await reachTick(page, FROZEN_ITEM.until + 2);
    await expect(item).toHaveAttribute('data-frozen', 'false');
    await page.getByTestId('skip-button').click();
    await expect(page.getByTestId('battle-ended')).toBeVisible();
    expect(errors).toEqual([]);
  });

  for (const { golden, rarityDim } of [
    { golden: 'chaos-vs-rich', rarityDim: false },
    { golden: GODLY_AND_UNIQUE, rarityDim: true },
  ] as const) {
    test(`d. a 4x replay of ${golden} keeps at most 24 live FX nodes${rarityDim ? ', the rarity-dim layer of GODLY and UNIQUE triggers among them,' : ''} that ignore the pointer, removes them all and has no task over 50ms`, async ({
      page,
    }) => {
      test.setTimeout(60_000);
      const errors = collectErrors(page);
      await fightGolden(page, golden);
      const replayStart = await page.evaluate(() => performance.now());
      await page.getByTestId('speed-4x').click();
      await expect(page.getByTestId('battle-ended')).toBeVisible({
        timeout: goldenReplayTimeoutMs(golden),
      });
      await expect(page.locator('[data-fx]')).toHaveCount(0);
      const probe = await page.evaluate(() => window.fxProbe);
      const replayLongTasks = probe.longTasks.filter(({ startTime }) => startTime >= replayStart);
      test.info().annotations.push({
        type: 'live FX nodes',
        description: JSON.stringify({
          maxLive: probe.maxLive,
          maxLiveWithDim: probe.maxLiveWithDim,
          dims: probe.dims,
        }),
      });
      expect(probe.added).toBeGreaterThan(0);
      expect(probe.ghosts).toBeGreaterThan(0);
      expect(probe.dims > 0).toBe(rarityDim);
      expect(probe.maxLiveWithDim > 0).toBe(rarityDim);
      expect(probe.maxLive).toBeLessThanOrEqual(FX_NODE_LIMIT);
      expect(probe.live).toBe(0);
      expect(probe.blocked).toBe(0);
      expect(replayLongTasks.filter(({ duration }) => duration > 50)).toEqual([]);
      expect(errors).toEqual([]);
    });
  }
  test('d. Skip clears every FX node and pose and settles the drain bar on the real HP', async ({
    page,
  }) => {
    const errors = collectErrors(page);
    await fightGolden(page);
    await reachTick(page, RANGED_TICK);
    await page.getByTestId('skip-button').click();
    await expect(page.getByTestId('battle-ended')).toBeVisible();
    await expect(page.locator('[data-fx]')).toHaveCount(0);
    for (const side of ['LEFT', 'RIGHT']) {
      const panel = page.locator(`[data-testid="hero-panel"][data-side="${side}"]`);
      const hp = await panel.getByRole('meter', { name: 'Máu' }).getAttribute('aria-valuenow');
      await expect(panel.getByTestId('hero-hp-drain')).toHaveAttribute('data-value', hp ?? '');
      const hero = page.locator(`[data-testid="hero-character"][data-side="${side}"]`);
      expect(await hero.evaluate((element) => getComputedStyle(element).translate)).toBe('none');
      expect(await hero.evaluate((element) => getComputedStyle(element).filter)).toBe('none');
    }
    expect(
      await page
        .getByTestId('arena-backpacks')
        .evaluate((element) => getComputedStyle(element).translate),
    ).toBe('none');
    for (const pose of await page.getByTestId('arena-item-sprite').evaluateAll((sprites) =>
      sprites.map((sprite) => {
        const { translate, scale, filter } = getComputedStyle(sprite);
        return { translate, scale, filter };
      }),
    )) {
      expect(pose).toEqual({ translate: 'none', scale: 'none', filter: REST_SHADOW });
    }
    expect(errors).toEqual([]);
  });

  test('d. evidence: a wind-up, a landed ghost and a crit caught mid-replay', async ({ page }) => {
    const errors = collectErrors(page);
    await fightGolden(page);
    await reachTick(page, MELEE_TICK - 1);
    await snap(page, 'd-battle-wind-up');
    await reachTick(page, RANGED_TICK);
    await snap(page, 'd-battle-impact');
    await reachTick(page, CRIT_TICK);
    await snap(page, 'd-battle-crit');
    await page.getByTestId('skip-button').click();
    await expect(page.getByTestId('battle-ended')).toBeVisible();
    expect(errors).toEqual([]);
  });
});

test.describe('Battle game feel with prefers-reduced-motion: reduce', () => {
  test('d. no pose, ghost, recoil, shake, flash or late drain plays; a triggered item wears a still white border for exactly its trigger tick', async ({
    page,
  }) => {
    test.setTimeout(60_000);
    const errors = collectErrors(page);
    await fightGolden(page);
    expect(await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches)).toBe(
      true,
    );
    const snapshots = await watch(page);
    expect(snapshots.length).toBeGreaterThan(100);
    for (const { items, heroes, stage, ghosts, flying, panels, statusIcons } of snapshots) {
      for (const item of Object.values(items)) {
        expect(item).toMatchObject({ translate: 'none', scale: 'none', filter: REST_SHADOW });
        expect(item.border).toBe(item.flash ? WHITE : '');
      }
      for (const [side, hero] of Object.entries(heroes)) {
        expect(hero).toMatchObject({ translate: 'none', slot: 'none', filter: 'none', hit: false });
        expect(hero.scale).toBe(side === 'RIGHT' ? '-1 1' : 'none');
      }
      expect(stage).toBe('none');
      expect(ghosts).toEqual([]);
      expect(flying).toEqual([]);
      for (const panel of Object.values(panels)) {
        expect(panel.drain).toBe(panel.hp);
        expect(panel.bar).toBe('none');
      }
      for (const icon of statusIcons) expect(icon.pop).toBeNull();
    }
    const borders = new Set(
      snapshots.flatMap(({ items }) =>
        Object.values(items).map(({ flash, borderWidths, borderScale }) =>
          JSON.stringify({ flash, borderWidths, borderScale }),
        ),
      ),
    );
    expect([...borders].sort()).toEqual([
      JSON.stringify({ flash: false, borderWidths: [], borderScale: 1 }),
      JSON.stringify({ flash: true, borderWidths: ['2px'], borderScale: 1 }),
    ]);
    const flashAt = (tick: number, item: string) =>
      new Set(at(snapshots, tick).map(({ items }) => items[item]?.flash));
    for (const [item, tick] of [
      [SANDAL, MELEE_TICK],
      [POP_CAT, RANGED_TICK],
      ['richitem1', 35],
    ] as const) {
      expect(flashAt(tick - 1, item), `${item} before ${tick}`).toEqual(new Set([false]));
      expect(flashAt(tick, item), `${item} on ${tick}`).toEqual(new Set([true]));
      expect(flashAt(tick + 1, item), `${item} after ${tick}`).toEqual(new Set([false]));
    }
    const probe = await page.evaluate(() => window.fxProbe);
    expect(probe.ghosts).toBe(0);
    await expect(page.locator('[data-fx]')).toHaveCount(0);
    expect(errors).toEqual([]);
  });
});
