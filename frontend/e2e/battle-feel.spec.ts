import { mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import {
  knockbackAwayPx,
  lungeTowardOpponentPx,
  projectileArcToOpponent,
  shakeAmplitudePx,
  trauma,
} from '../src/app/arena/replay/fx-curves';
import { HITSTOP_MS_PER_CRIT, MS_PER_TICK_AT_1X } from '../src/app/arena/replay/playback-clock';

const EVIDENCE_DIR = join(__dirname, '..', '..', '.verify', 'phase-4.5', 'T3b');
const GOLDEN = join(
  __dirname,
  '..',
  '..',
  'backend',
  'battle-engine',
  'src',
  'test',
  'resources',
  'dev',
  'meowmeta',
  'engine',
  'golden',
  'chaos-vs-rich.json',
);
const BATTLES_PATH = /\/api\/runs\/[0-9a-f-]{36}\/battles$/;
const FX_NODE_LIMIT = 24;
const WHITE_FILTER = 'brightness(0) invert(1)';
const BUTTER = 'rgb(254, 231, 97)';
const TONE_COLOUR = {
  HP: 'rgb(228, 59, 68)',
  BLOCK: 'rgb(0, 153, 219)',
  CRIT: 'rgb(254, 174, 52)',
};
const MELEE_TICK = 17;
const RANGED_TICK = 18;
const KNOCKBACK_TICK = 34;
const STATUS_TICK = 35;
const CRIT_TICK = 36;
const CRIT_DAMAGE = 5;
const MAX_HP = 25;
const HP_DROP_TICK = 51;
const REPLAY_START_SLACK_MS = 5_000;

interface GoldenEvent {
  readonly type: string;
  readonly tick: number;
  readonly [field: string]: unknown;
}
interface Box {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}
interface Snapshot {
  readonly t: number;
  readonly tick: number;
  readonly progress: number;
  readonly state: string;
  readonly stage: string;
  readonly items: Record<
    string,
    { lunge: number; translate: string; flash: boolean; border: string; strike: string | null }
  >;
  readonly projectiles: {
    side: string;
    age: number;
    centre: { x: number; y: number };
    left: string;
    top: string;
    rendering: string;
    pointer: string;
  }[];
  readonly impacts: { side: string; centre: { x: number; y: number }; pointer: string }[];
  readonly heroes: Record<
    string,
    { hit: boolean; filter: string; translate: string; slot: string }
  >;
  readonly drains: Record<string, { drain: number; hp: number }>;
  readonly numbers: { side: string; tone: string; text: string; colour: string; ticks: number }[];
  readonly fxCount: number;
}
interface FxProbe {
  maxLive: number;
  live: number;
  added: number;
  projectiles: number;
  blocked: number;
  longTasks: number[];
}
declare global {
  interface Window {
    battleSnapshots: Snapshot[];
    fxProbe: FxProbe;
  }
}

function goldenEvents(): GoldenEvent[] {
  const events: GoldenEvent[] = JSON.parse(readFileSync(GOLDEN, 'utf8'));
  return events.map((event) =>
    event.type === 'AttackResolved' && event.tick === CRIT_TICK
      ? { ...event, isCrit: true }
      : event,
  );
}

function goldenReplayTimeoutMs(): number {
  const events = goldenEvents();
  const lastTick = events.at(-1)?.tick;
  if (lastTick === undefined) throw new Error(`${GOLDEN} has no events`);
  const crits = events.filter(
    (event) => event.type === 'AttackResolved' && event['isCrit'] === true,
  ).length;
  return (lastTick + 1) * MS_PER_TICK_AT_1X + crits * HITSTOP_MS_PER_CRIT + REPLAY_START_SLACK_MS;
}
function installProbe(): void {
  const probe: FxProbe = {
    maxLive: 0,
    live: 0,
    added: 0,
    projectiles: 0,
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
  new MutationObserver((records) => {
    for (const record of records) {
      record.addedNodes.forEach((node) => {
        for (const element of fxNodes(node)) {
          probe.added += 1;
          probe.live += 1;
          probe.maxLive = Math.max(probe.maxLive, probe.live);
          if (element.dataset['fx'] === 'projectile') probe.projectiles += 1;
          if (getComputedStyle(element).pointerEvents !== 'none') probe.blocked += 1;
        }
      });
      record.removedNodes.forEach((node) => {
        probe.live -= fxNodes(node).length;
      });
    }
  }).observe(document, { childList: true, subtree: true });
  new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) probe.longTasks.push(entry.duration);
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
      const border = item.querySelector<HTMLElement>('[data-testid="item-flash"]');
      items[item.dataset['instanceId'] ?? '?'] = {
        lunge: Number(item.dataset['lungePx']),
        translate: getComputedStyle(item).translate,
        flash: item.dataset['flash'] === 'true',
        border: border === null ? '' : getComputedStyle(border).borderTopColor,
        strike: item.dataset['strike'] ?? null,
      };
    }
    const heroes: Snapshot['heroes'] = {};
    const drains: Snapshot['drains'] = {};
    for (const side of ['LEFT', 'RIGHT']) {
      const hero = document.querySelector<HTMLElement>(
        `[data-testid="hero-character"][data-side="${side}"]`,
      );
      const slot = document.querySelector(`[data-testid="hero-panel-slot"][data-side="${side}"]`);
      const panel = document.querySelector(`[data-testid="hero-panel"][data-side="${side}"]`);
      if (hero === null || slot === null || panel === null) continue;
      heroes[side] = {
        hit: hero.dataset['hit'] === 'true',
        filter: getComputedStyle(hero).filter,
        translate: getComputedStyle(hero).translate,
        slot: getComputedStyle(slot).translate,
      };
      drains[side] = {
        drain: Number(
          panel.querySelector('[data-testid="hero-hp-drain"]')?.getAttribute('data-value'),
        ),
        hp: Number(panel.querySelector('[aria-label="Health"]')?.getAttribute('aria-valuenow')),
      };
    }
    window.battleSnapshots.push({
      t: performance.now(),
      tick: Number(arena.dataset['tick']),
      progress: Number(arena.dataset['tickProgress']),
      state: arena.dataset['state'] ?? '',
      stage: stage === null ? 'none' : getComputedStyle(stage).translate,
      items,
      projectiles: [...document.querySelectorAll<HTMLElement>('[data-testid="fx-projectile"]')].map(
        (shot) => ({
          side: shot.dataset['side'] ?? '',
          age: Number(shot.dataset['age']),
          centre: centreIn(shot, frame),
          left: shot.style.left,
          top: shot.style.top,
          rendering: getComputedStyle(shot).imageRendering,
          pointer: getComputedStyle(shot).pointerEvents,
        }),
      ),
      impacts: [...document.querySelectorAll<HTMLElement>('[data-testid="fx-impact"]')].map(
        (impact) => ({
          side: impact.dataset['side'] ?? '',
          centre: centreIn(impact, frame),
          pointer: getComputedStyle(impact).pointerEvents,
        }),
      ),
      heroes,
      drains,
      numbers: [...document.querySelectorAll<HTMLElement>('[data-testid="damage-number"]')].map(
        (number) => ({
          side: number.dataset['side'] ?? '',
          tone: number.dataset['tone'] ?? '',
          text: number.textContent?.trim() ?? '',
          colour: getComputedStyle(number).color,
          ticks: Number(number.dataset['ticksSinceAttack']),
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

async function fightGolden(page: Page): Promise<void> {
  await page.addInitScript(installProbe);
  const events = goldenEvents();
  const ended = events.at(-1);
  await page.route(BATTLES_PATH, async (route) => {
    const response = await route.fetch();
    const real = await response.json();
    return route.fulfill({
      response,
      json: { ...real, events, summary: ended?.['combatStatsSummary'], crafted: [] },
    });
  });
  await page.goto('/');
  await page.locator('button[data-class-code="CHAOS"]').click();
  await expect(page.getByTestId('hud-round')).toHaveText('Round 1');
  await page.getByTestId('fight-button').click();
  await expect(page.getByTestId('arena-screen')).toBeVisible();
}

async function watch(page: Page): Promise<Snapshot[]> {
  await page.evaluate(startSnapshots);
  await expect(page.getByTestId('battle-ended')).toBeVisible({ timeout: goldenReplayTimeoutMs() });
  return page.evaluate(() => window.battleSnapshots);
}

function px(translate: string): number {
  return translate === 'none' ? 0 : Number.parseFloat(translate.split(' ')[0]);
}

function at(snapshots: readonly Snapshot[], tick: number): Snapshot[] {
  return snapshots.filter((snapshot) => snapshot.tick === tick && snapshot.state !== 'ENDED');
}

async function panelBox(page: Page, side: string): Promise<Box> {
  return page.evaluate((side) => {
    const arena = document.querySelector('[data-testid="arena-screen"]')?.getBoundingClientRect();
    const panel = document
      .querySelector(`[data-testid="hero-panel"][data-side="${side}"]`)
      ?.getBoundingClientRect();
    if (arena === undefined || panel === undefined) throw new Error('no Hero panel');
    return {
      x: panel.left - arena.left,
      y: panel.top - arena.top,
      width: panel.width,
      height: panel.height,
    };
  }, side);
}

async function itemCentre(page: Page, instanceId: string): Promise<{ x: number; y: number }> {
  return page.evaluate((instanceId) => {
    const arena = document.querySelector('[data-testid="arena-screen"]')?.getBoundingClientRect();
    const sprite = document
      .querySelector(`[data-testid="arena-item"][data-instance-id="${instanceId}"] img`)
      ?.getBoundingClientRect();
    if (arena === undefined || sprite === undefined) throw new Error(`no item ${instanceId}`);
    return {
      x: sprite.left - arena.left + sprite.width / 2,
      y: sprite.top - arena.top + sprite.height / 2,
    };
  }, instanceId);
}

async function reachTick(page: Page, tick: number): Promise<void> {
  await page.waitForFunction(
    (tick) =>
      Number(document.querySelector('[data-testid="arena-screen"]')?.getAttribute('data-tick')) >=
      tick,
    tick,
    { polling: 'raf', timeout: 10_000 },
  );
}

function inside({ x, y }: { x: number; y: number }, box: Box): boolean {
  return x >= box.x && x <= box.x + box.width && y >= box.y && y <= box.y + box.height;
}

async function snap(page: Page, name: string): Promise<void> {
  mkdirSync(EVIDENCE_DIR, { recursive: true });
  await page.screenshot({ path: join(EVIDENCE_DIR, `${name}.png`) });
}

test.describe('Battle game feel with motion', () => {
  test.use({ reducedMotion: 'no-preference' });

  test('d. MELEE lunges, RANGED fires, the hit hero flashes and recoils, HP drains late, crits shake on whole pixels', async ({
    page,
  }) => {
    test.setTimeout(60_000);
    const errors = collectErrors(page);
    await fightGolden(page);
    const snapshots = await watch(page);
    const rightPanel = await panelBox(page, 'RIGHT');

    const melee = snapshots.filter(({ tick }) => tick >= MELEE_TICK && tick < MELEE_TICK + 4);
    expect(melee.length).toBeGreaterThan(8);
    for (const { tick, progress, items } of melee) {
      const sandal = items['chaositem2'];
      const expected = lungeTowardOpponentPx(tick - MELEE_TICK + progress);
      expect(sandal.strike).toBe('MELEE');
      expect(sandal.lunge).toBe(expected);
      expect(px(sandal.translate)).toBe(expected);
    }
    const lunges = melee.map(({ items }) => items['chaositem2'].lunge);
    expect(Math.min(...lunges)).toBeLessThanOrEqual(-3);
    expect(Math.min(...lunges)).toBeGreaterThanOrEqual(-4);
    expect(Math.max(...lunges)).toBeGreaterThanOrEqual(10);
    expect(Math.max(...lunges)).toBeLessThanOrEqual(12);
    for (const { items } of at(snapshots, MELEE_TICK + 4))
      expect(items['chaositem2'].lunge).toBe(0);

    for (const { items } of at(snapshots, RANGED_TICK)) {
      expect(items['chaositem1'].strike).toBe('RANGED');
      expect(items['chaositem1'].lunge).toBe(0);
    }
    const flight = (age: number) =>
      at(snapshots, RANGED_TICK + age).map(({ projectiles }) =>
        projectiles.find((shot) => shot.side === 'LEFT' && shot.age === age),
      );
    const landed = flight(3);
    expect(landed.length).toBeGreaterThan(0);
    const hitPoint = landed[0]?.centre ?? { x: 0, y: 0 };
    expect(inside(hitPoint, rightPanel)).toBe(true);
    for (const shot of landed) {
      expect(shot?.centre).toEqual(hitPoint);
      expect(shot?.rendering).toBe('pixelated');
      expect(shot?.pointer).toBe('none');
      expect(shot?.left).toMatch(/^-?\d+px$/);
      expect(shot?.top).toMatch(/^-?\d+px$/);
    }
    const early = [0, 1, 2].flatMap(flight);
    expect(early.length).toBeGreaterThan(6);
    const popCat = await itemCentre(page, 'chaositem1');
    for (const age of [0, 1, 2]) {
      for (const { tick, progress, projectiles } of at(snapshots, RANGED_TICK + age)) {
        const shot = projectiles.find((candidate) => candidate.side === 'LEFT');
        expect(shot?.centre).toEqual(
          projectileArcToOpponent(popCat, hitPoint, tick - RANGED_TICK + progress),
        );
      }
    }
    for (const { projectiles } of at(snapshots, RANGED_TICK + 4)) {
      expect(projectiles.filter(({ side }) => side === 'LEFT')).toEqual([]);
    }

    for (const { heroes, impacts } of at(snapshots, KNOCKBACK_TICK)) {
      expect(heroes['RIGHT'].hit).toBe(true);
      expect(heroes['RIGHT'].filter).toBe(WHITE_FILTER);
      expect(
        impacts.some(({ side, centre }) => side === 'RIGHT' && inside(centre, rightPanel)),
      ).toBe(true);
    }
    for (const { tick, progress, heroes } of [
      ...at(snapshots, KNOCKBACK_TICK),
      ...at(snapshots, KNOCKBACK_TICK + 1),
    ]) {
      const push = knockbackAwayPx(tick - KNOCKBACK_TICK + progress);
      expect(px(heroes['RIGHT'].translate)).toBe(push);
      expect(px(heroes['RIGHT'].slot)).toBe(push);
    }
    for (const { heroes, impacts } of at(snapshots, KNOCKBACK_TICK + 1)) {
      expect(heroes['RIGHT'].hit).toBe(false);
      expect(heroes['RIGHT'].filter).toBe('none');
      expect(impacts.every(({ pointer }) => pointer === 'none')).toBe(true);
    }

    for (const { items } of snapshots) {
      for (const item of Object.values(items)) expect(item.border).toBe(item.flash ? BUTTER : '');
    }
    for (const { items } of at(snapshots, STATUS_TICK - 1))
      expect(items['richitem1'].flash).toBe(false);
    for (const { items } of at(snapshots, STATUS_TICK)) {
      expect(items['richitem1'].flash).toBe(true);
      expect(items['richitem1'].border).toBe(BUTTER);
    }

    const hold = snapshots.filter(({ tick, state }) => tick === CRIT_TICK && state === 'HITSTOP');
    const played = at(snapshots, CRIT_TICK).find(({ state }) => state === 'PLAYING');
    expect(hold.length).toBeGreaterThan(0);
    expect((played?.t ?? 0) - hold[0].t).toBeGreaterThanOrEqual(60 - 20);
    expect((played?.t ?? 0) - hold[0].t).toBeLessThanOrEqual(60 + 20);
    const crit = snapshots.filter(({ tick }) => tick >= CRIT_TICK && tick < CRIT_TICK + 4);
    const amplitude = (snapshot: Snapshot) =>
      shakeAmplitudePx(trauma(CRIT_DAMAGE, MAX_HP), snapshot.tick - CRIT_TICK + snapshot.progress);
    for (const snapshot of crit) {
      const [x, y] =
        snapshot.stage === 'none' ? [0, 0] : snapshot.stage.split(' ').map(Number.parseFloat);
      expect(Number.isInteger(x) && Number.isInteger(y ?? 0)).toBe(true);
      expect(Math.abs(x)).toBeLessThanOrEqual(amplitude(snapshot));
    }
    expect(crit.some(({ stage }) => stage !== 'none')).toBe(true);
    for (const { stage } of at(snapshots, CRIT_TICK + 4)) expect(stage).toBe('none');
    const critNumber = at(snapshots, CRIT_TICK).flatMap(({ numbers }) =>
      numbers.filter(({ ticks }) => ticks === 0),
    );
    expect(critNumber[0]).toMatchObject({ tone: 'CRIT', text: '5!', colour: TONE_COLOUR.CRIT });

    const blockOnly = at(snapshots, MELEE_TICK)[0].numbers.find(({ ticks }) => ticks === 0);
    expect(blockOnly).toMatchObject({ tone: 'BLOCK', colour: TONE_COLOUR.BLOCK });
    const hpLoss = at(snapshots, HP_DROP_TICK)[0].numbers.find(({ ticks }) => ticks === 0);
    expect(hpLoss).toMatchObject({ tone: 'HP', colour: TONE_COLOUR.HP });

    const before = at(snapshots, HP_DROP_TICK - 1)[0].drains['RIGHT'].hp;
    for (let tick = HP_DROP_TICK; tick < HP_DROP_TICK + 3; tick++) {
      for (const { drains } of at(snapshots, tick)) {
        expect(drains['RIGHT'].drain).toBe(before);
        expect(drains['RIGHT'].hp).toBeLessThan(before);
      }
    }
    for (const { drains } of snapshots) {
      expect(drains['RIGHT'].drain).toBeGreaterThanOrEqual(drains['RIGHT'].hp);
    }

    const last = snapshots.at(-1);
    expect(last?.drains['RIGHT'].drain).toBe(last?.drains['RIGHT'].hp);
    await expect(page.locator('[data-fx]')).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test('d. a 4x replay keeps at most 24 live FX nodes that ignore the pointer, removes them all and has no task over 50ms', async ({
    page,
  }) => {
    test.setTimeout(60_000);
    const errors = collectErrors(page);
    await fightGolden(page);
    await page.getByTestId('speed-4x').click();
    await expect(page.getByTestId('battle-ended')).toBeVisible({
      timeout: goldenReplayTimeoutMs(),
    });
    await expect(page.locator('[data-fx]')).toHaveCount(0);
    const probe = await page.evaluate(() => window.fxProbe);
    expect(probe.added).toBeGreaterThan(0);
    expect(probe.projectiles).toBeGreaterThan(0);
    expect(probe.maxLive).toBeLessThanOrEqual(FX_NODE_LIMIT);
    expect(probe.live).toBe(0);
    expect(probe.blocked).toBe(0);
    expect(probe.longTasks.filter((duration) => duration > 50)).toEqual([]);
    expect(errors).toEqual([]);
  });

  test('d. Skip clears every FX node and settles the drain bar on the real HP', async ({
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
      const hp = await panel.getByRole('meter', { name: 'Health' }).getAttribute('aria-valuenow');
      await expect(panel.getByTestId('hero-hp-drain')).toHaveAttribute('data-value', hp ?? '');
      const hero = page.locator(`[data-testid="hero-character"][data-side="${side}"]`);
      expect(await hero.evaluate((element) => getComputedStyle(element).translate)).toBe('none');
    }
    expect(
      await page
        .getByTestId('arena-backpacks')
        .evaluate((element) => getComputedStyle(element).translate),
    ).toBe('none');
    for (const lunge of await page
      .getByTestId('arena-item')
      .evaluateAll((items) => items.map((item) => item.getAttribute('data-lunge-px')))) {
      expect(lunge).toBe('0');
    }
    expect(errors).toEqual([]);
  });

  test('d. evidence: a MELEE lunge and a RANGED shot caught mid-replay', async ({ page }) => {
    const errors = collectErrors(page);
    await fightGolden(page);
    await reachTick(page, RANGED_TICK);
    await snap(page, 'd-battle-lunge-projectile');
    await reachTick(page, CRIT_TICK);
    await snap(page, 'd-battle-crit');
    await page.getByTestId('skip-button').click();
    await expect(page.getByTestId('battle-ended')).toBeVisible();
    expect(errors).toEqual([]);
  });
});

test.describe('Battle game feel with prefers-reduced-motion: reduce', () => {
  test('d. no lunge, recoil, shake or projectile plays, while the hit flash and the item border flash stay', async ({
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
    for (const { items, heroes, stage, projectiles, drains } of snapshots) {
      for (const item of Object.values(items)) expect(item.lunge).toBe(0);
      for (const hero of Object.values(heroes)) {
        expect(hero.translate).toBe('none');
        expect(hero.slot).toBe('none');
      }
      expect(stage).toBe('none');
      expect(projectiles).toEqual([]);
      for (const drain of Object.values(drains)) expect(drain.drain).toBe(drain.hp);
    }
    expect(
      at(snapshots, KNOCKBACK_TICK).every(({ heroes }) => heroes['RIGHT'].filter === WHITE_FILTER),
    ).toBe(true);
    expect(
      at(snapshots, STATUS_TICK).every(({ items }) => items['richitem1'].border === BUTTER),
    ).toBe(true);
    const probe = await page.evaluate(() => window.fxProbe);
    expect(probe.projectiles).toBe(0);
    await expect(page.locator('[data-fx]')).toHaveCount(0);
    expect(errors).toEqual([]);
  });
});
