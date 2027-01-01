import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');

const BASE_URL = (process.env.DEMO_BASE_URL ?? 'http://localhost:8080').replace(/\/+$/, '');
const VIEWPORT = { width: 1280, height: 720 };
const MOVE_STEPS = 15;
const TARGET_FPS = 15;
const FRAME_INTERVAL_MS = Math.round(1000 / TARGET_FPS);
const GRID_COLS = 9;
const GRID_ROWS = 7;

const RAW_VIDEO_PATH = path.join(REPO_ROOT, 'raw-assets', 'demo-raw.webm');
const OUTPUT_GIF_PATH = path.join(REPO_ROOT, 'docs', 'assets', 'demo-preview.gif');
const PYTHON_BIN = fs.existsSync(path.join(REPO_ROOT, 'tools', '.venv', 'bin', 'python'))
  ? path.join(REPO_ROOT, 'tools', '.venv', 'bin', 'python')
  : 'python3';

const require = createRequire(import.meta.url);
const { chromium } = require(
  require.resolve('playwright', { paths: [path.resolve(REPO_ROOT, 'frontend', 'node_modules')] }),
);

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function assertServerReachable(baseUrl) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4000);
  try {
    const res = await fetch(baseUrl, { signal: controller.signal });
    if (res.status >= 500) {
      throw new Error(`HTTP ${res.status}`);
    }
  } catch (err) {
    throw new Error(
      `DEMO_BASE_URL (${baseUrl}) is not reachable (${err instanceof Error ? err.message : String(err)}). ` +
        'Start the local MeowMeta stack first, then re-run: DEMO_BASE_URL=http://localhost:8080 node tools/record_demo.mjs',
    );
  } finally {
    clearTimeout(timer);
  }
}

function rotatePoint(dx, dy, rotation) {
  const steps = ((rotation / 90) % 4 + 4) % 4;
  let x = dx;
  let y = dy;
  for (let i = 0; i < steps; i += 1) {
    const nx = -y;
    const ny = x;
    x = nx;
    y = ny;
  }
  return { dx: x, dy: y };
}

function normalizedRotatedCells(cells, rotation) {
  const rotated = cells.map((c) => rotatePoint(c.dx, c.dy, rotation));
  const minX = Math.min(...rotated.map((c) => c.dx));
  const minY = Math.min(...rotated.map((c) => c.dy));
  return rotated.map((c) => ({ dx: c.dx - minX, dy: c.dy - minY }));
}

function rotateStarOffsets(cells, starSlots, rotation) {
  const rotatedCells = cells.map((c) => rotatePoint(c.dx, c.dy, rotation));
  const minX = Math.min(...rotatedCells.map((c) => c.dx));
  const minY = Math.min(...rotatedCells.map((c) => c.dy));
  return (starSlots ?? []).map((slot) => {
    const r = rotatePoint(slot.dx, slot.dy, rotation);
    return { dx: r.dx - minX, dy: r.dy - minY, accepts: slot.accepts ?? [] };
  });
}

function keyOf(x, y) {
  return `${x},${y}`;
}

function buildGridContext(run, catalog) {
  const bagByCode = new Map(catalog.bags.map((b) => [b.code, b]));
  const itemByCode = new Map(catalog.items.map((i) => [i.code, i]));

  const unlocked = new Set();
  for (const placedBag of run.backpack.bags ?? []) {
    const def = bagByCode.get(placedBag.bagCode);
    if (!def) continue;
    for (const c of normalizedRotatedCells(def.cells, placedBag.rotation ?? 0)) {
      unlocked.add(keyOf(placedBag.x + c.dx, placedBag.y + c.dy));
    }
  }

  const occupied = new Set();
  const placedItems = [];
  const outgoingStars = [];
  for (const placed of run.backpack.items ?? []) {
    const def = itemByCode.get(placed.itemCode);
    if (!def) continue;
    const cells = normalizedRotatedCells(def.cells, placed.rotation ?? 0).map((c) => ({
      x: placed.x + c.dx,
      y: placed.y + c.dy,
    }));
    for (const c of cells) {
      occupied.add(keyOf(c.x, c.y));
    }
    const stars = rotateStarOffsets(def.cells, def.starSlots, placed.rotation ?? 0).map((s) => ({
      x: placed.x + s.dx,
      y: placed.y + s.dy,
      accepts: s.accepts,
      sourceCode: placed.itemCode,
    }));
    outgoingStars.push(...stars);
    placedItems.push({ placed, def, cells, stars });
  }

  const placedCodes = new Set(placedItems.map((p) => p.placed.itemCode));
  const recipePartners = new Map();
  for (const recipe of catalog.recipes ?? []) {
    if (placedCodes.has(recipe.primary)) {
      recipePartners.set(recipe.secondary, recipe.primary);
    }
    if (placedCodes.has(recipe.secondary)) {
      recipePartners.set(recipe.primary, recipe.secondary);
    }
  }

  return { itemByCode, unlocked, occupied, placedItems, outgoingStars, recipePartners };
}

function canPlaceAt(cells, x, y, unlocked, occupied) {
  for (const c of cells) {
    const cx = x + c.dx;
    const cy = y + c.dy;
    if (cx < 0 || cx >= GRID_COLS || cy < 0 || cy >= GRID_ROWS) return false;
    const k = keyOf(cx, cy);
    if (!unlocked.has(k) || occupied.has(k)) return false;
  }
  return true;
}

function isAdjacentToItem(cells, x, y, targetCells) {
  const targetSet = new Set(targetCells.map((c) => keyOf(c.x, c.y)));
  for (const c of cells) {
    const cx = x + c.dx;
    const cy = y + c.dy;
    for (const [ox, oy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      if (targetSet.has(keyOf(cx + ox, cy + oy))) return true;
    }
  }
  return false;
}

function chooseBestPurchase(run, catalog) {
  const ctx = buildGridContext(run, catalog);
  let best = null;

  for (const slot of run.shop?.slots ?? []) {
    const offer = slot.offer;
    if (!offer || offer.price > run.gold) continue;
    const itemDef = ctx.itemByCode.get(offer.itemCode);
    if (!itemDef) continue;

    const partnerCode = ctx.recipePartners.get(offer.itemCode) ?? null;
    const partnerPlaced = partnerCode
      ? ctx.placedItems.find((p) => p.placed.itemCode === partnerCode)
      : null;

    const rotations = [90, 0, 180, 270];
    for (const rotation of rotations) {
      const cells = normalizedRotatedCells(itemDef.cells, rotation);
      const itemStars = rotateStarOffsets(itemDef.cells, itemDef.starSlots, rotation);
      const width = Math.max(...cells.map((c) => c.dx)) + 1;
      const height = Math.max(...cells.map((c) => c.dy)) + 1;
      const isNonSquare = width !== height;

      for (let y = 0; y < GRID_ROWS; y += 1) {
        for (let x = 0; x < GRID_COLS; x += 1) {
          if (!canPlaceAt(cells, x, y, ctx.unlocked, ctx.occupied)) continue;

          const placedKeys = new Set(cells.map((c) => keyOf(x + c.dx, y + c.dy)));
          let litIncoming = 0;
          for (const star of ctx.outgoingStars) {
            if (
              placedKeys.has(keyOf(star.x, star.y)) &&
              itemDef.tags.some((t) => star.accepts.includes(t))
            ) {
              litIncoming += 1;
            }
          }

          let litOutgoing = 0;
          for (const star of itemStars) {
            const sx = x + star.dx;
            const sy = y + star.dy;
            for (const other of ctx.placedItems) {
              if (
                other.cells.some((c) => c.x === sx && c.y === sy) &&
                other.def.tags.some((t) => star.accepts.includes(t))
              ) {
                litOutgoing += 1;
              }
            }
          }

          const touchesPartner =
            partnerPlaced !== null && isAdjacentToItem(cells, x, y, partnerPlaced.cells);

          let score = 0;
          if (touchesPartner) score += 200;
          else if (partnerCode) score += 80;
          score += litIncoming * 60 + litOutgoing * 45;
          if (isNonSquare && rotation === 90) score += 20;
          if (rotation === 90) score += 10;

          if (best === null || score > best.score) {
            best = {
              slotIndex: slot.slotIndex,
              itemCode: offer.itemCode,
              x,
              y,
              rotation,
              cells,
              score,
              litStars: litIncoming + litOutgoing,
              touchesPartner,
            };
          }
        }
      }
    }
  }
  return best;
}

class FrameRecorder {
  constructor(cdpSession, framesDir) {
    this.cdp = cdpSession;
    this.framesDir = framesDir;
    this.count = 0;
    this.active = false;
    this.remaining = 0;
    this.loopPromise = null;
  }

  async captureOne() {
    const { data } = await this.cdp.send('Page.captureScreenshot', { format: 'png' });
    const filename = `frame_${String(this.count).padStart(4, '0')}.png`;
    fs.writeFileSync(path.join(this.framesDir, filename), Buffer.from(data, 'base64'));
    this.count += 1;
  }

  startWindow(maxFrames) {
    this.active = true;
    this.remaining = maxFrames;
    this.loopPromise = (async () => {
      while (this.active && this.remaining > 0) {
        const started = Date.now();
        try {
          await this.captureOne();
        } catch {
          break;
        }
        this.remaining -= 1;
        const elapsed = Date.now() - started;
        if (this.active && this.remaining > 0 && elapsed < FRAME_INTERVAL_MS) {
          await sleep(FRAME_INTERVAL_MS - elapsed);
        }
      }
    })();
  }

  async finishWindow(topUp = true) {
    if (topUp && this.remaining > 0 && this.loopPromise) {
      await this.loopPromise;
      this.active = false;
      return;
    }
    this.active = false;
    if (this.loopPromise) {
      await this.loopPromise;
      this.loopPromise = null;
    }
  }
}

async function centreOf(locator) {
  const box = await locator.boundingBox();
  if (!box) throw new Error('element is not laid out');
  return { x: Math.round(box.x + box.width / 2), y: Math.round(box.y + box.height / 2) };
}

async function cellCentre(page, x, y) {
  return page.getByTestId('backpack-grid').evaluate(
    (grid, { col, row, cols, rows }) => {
      const rect = grid.getBoundingClientRect();
      const cellW = grid.clientWidth / cols;
      const cellH = grid.clientHeight / rows;
      return {
        x: Math.round(rect.left + grid.clientLeft + col * cellW + cellW / 2),
        y: Math.round(rect.top + grid.clientTop + row * cellH + cellH / 2),
      };
    },
    { col: x, row: y, cols: GRID_COLS, rows: GRID_ROWS },
  );
}

async function smoothMove(page, point, steps = MOVE_STEPS) {
  await page.mouse.move(point.x, point.y, { steps });
}

async function pullRope(page) {
  const rope = page.getByTestId('roll-button');
  const start = await centreOf(rope);
  const rolled = page.waitForResponse(
    (res) => res.request().method() === 'POST' && new URL(res.url()).pathname.endsWith('/shop/roll'),
  );
  await smoothMove(page, start);
  await page.mouse.down();
  await smoothMove(page, { x: start.x, y: start.y + 120 });
  await page.mouse.up();
  await rolled;
}

async function readRunState(page, runId) {
  const guestId = await page.evaluate(() => window.localStorage.getItem('meowmeta.guestId.v1'));
  const headers = guestId ? { 'X-Guest-Id': guestId } : {};
  const res = await page.request.get(`${BASE_URL}/api/runs/${runId}`, { headers });
  if (res.status() !== 200) {
    throw new Error(`GET /api/runs/${runId} returned ${res.status()}`);
  }
  return res.json();
}

async function main() {
  await assertServerReachable(BASE_URL);

  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'meowmeta-demo-'));
  const videoTmpDir = path.join(tmpRoot, 'video');
  const framesDir = path.join(tmpRoot, 'frames');
  fs.mkdirSync(videoTmpDir, { recursive: true });
  fs.mkdirSync(framesDir, { recursive: true });

  const errors = [];
  const browser = await chromium.launch({ headless: true });
  let recordedVideoPath = null;

  try {
    const context = await browser.newContext({
      viewport: VIEWPORT,
      recordVideo: { dir: videoTmpDir, size: VIEWPORT },
    });
    const page = await context.newPage();
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(`console: ${msg.text()}`);
    });
    page.on('pageerror', (err) => {
      errors.push(`pageerror: ${err.message}`);
    });
    page.on('response', (res) => {
      if (res.request().resourceType() === 'image' && res.status() >= 400) {
        errors.push(`image ${res.status()}: ${res.url()}`);
      }
    });

    const cdp = await context.newCDPSession(page);
    const recorder = new FrameRecorder(cdp, framesDir);

    await page.goto(BASE_URL, { waitUntil: 'networkidle' });
    await page.getByTestId('title-screen').waitFor({ state: 'visible' });

    const richBtn = page.locator('button[data-class-code="RICH"]');
    if (await richBtn.isVisible()) {
      await smoothMove(page, await centreOf(richBtn));
      await richBtn.click();
      await sleep(250);
    }

    recorder.startWindow(15);
    const chaosBtn = page.locator('button[data-class-code="CHAOS"]');
    await smoothMove(page, await centreOf(chaosBtn));
    await chaosBtn.click();
    await sleep(300);

    const runCreated = page.waitForResponse(
      (res) => res.request().method() === 'POST' && new URL(res.url()).pathname === '/api/runs',
    );
    const playBtn = page.getByTestId('play-now-button');
    await smoothMove(page, await centreOf(playBtn));
    await playBtn.click();
    const initialRun = await (await runCreated).json();
    const runId = initialRun.runId;
    await page.getByTestId('hud-round').waitFor({ state: 'visible' });
    await recorder.finishWindow(true);

    const ftue = page.getByTestId('ftue-coach');
    if (await ftue.isVisible()) {
      const ftueNext = page.getByTestId('ftue-next');
      if (await ftueNext.isVisible()) {
        await smoothMove(page, await centreOf(ftueNext));
        await ftueNext.click();
        await sleep(200);
      }
      const ftueSkip = page.getByTestId('ftue-skip');
      if (await ftueSkip.isVisible()) {
        await smoothMove(page, await centreOf(ftueSkip));
        await ftueSkip.click();
        await ftue.waitFor({ state: 'detached' });
      }
    }

    const catalogRes = await page.request.get(`${BASE_URL}/api/catalog`);
    const catalog = await catalogRes.json();
    let run = await readRunState(page, runId);
    let plan = chooseBestPurchase(run, catalog);

    if ((!plan || plan.score < 50) && (run.shop?.freeRolls ?? 0) > 0) {
      await pullRope(page);
      await sleep(350);
      run = await readRunState(page, runId);
      plan = chooseBestPurchase(run, catalog);
    }

    if (plan) {
      const slotLocator = page.getByTestId(`shop-slot-${plan.slotIndex}`);
      const slotCenter = await centreOf(slotLocator);
      const gridMid = await cellCentre(page, 4, 3);
      const width = Math.max(...plan.cells.map((c) => c.dx)) + 1;
      const height = Math.max(...plan.cells.map((c) => c.dy)) + 1;
      const targetCenter = await cellCentre(
        page,
        plan.x + (width - 1) / 2,
        plan.y + (height - 1) / 2,
      );

      recorder.startWindow(48);
      await smoothMove(page, slotCenter);
      await page.mouse.down();
      await smoothMove(page, gridMid);

      const rotationsNeeded = ((plan.rotation / 90) % 4 + 4) % 4;
      const presses = rotationsNeeded === 0 ? 4 : rotationsNeeded;
      for (let i = 0; i < presses; i += 1) {
        await page.keyboard.press('r');
        await sleep(160);
      }

      await smoothMove(page, targetCenter);
      await sleep(900);

      const bought = page.waitForResponse(
        (res) =>
          res.request().method() === 'POST' && new URL(res.url()).pathname.endsWith('/shop/buy'),
      );
      await page.mouse.up();
      await bought;
      await sleep(450);
      await recorder.finishWindow(true);
    }

    const fightBtn = page.getByTestId('fight-button');
    await smoothMove(page, await centreOf(fightBtn));
    const battleResponse = page.waitForResponse(
      (res) =>
        res.request().method() === 'POST' &&
        /^\/api\/runs\/[0-9a-f-]{36}\/battles$/.test(new URL(res.url()).pathname),
      { timeout: 15_000 },
    );
    await fightBtn.click();
    await battleResponse;
    await page.getByTestId('arena-screen').waitFor({ state: 'visible' });

    const speed2x = page.getByTestId('speed-2x');
    if (await speed2x.isVisible()) {
      await smoothMove(page, await centreOf(speed2x));
      await speed2x.click();
    }

    recorder.startWindow(26);
    await sleep(1800);
    await recorder.finishWindow(false);

    await page.getByTestId('round-result').waitFor({ state: 'visible', timeout: 60_000 });
    recorder.startWindow(16);
    await sleep(1100);

    const logBtn = page.getByTestId('round-result-log');
    if (await logBtn.isVisible()) {
      await smoothMove(page, await centreOf(logBtn));
      await logBtn.click();
      await page.getByTestId('combat-log').waitFor({ state: 'visible' });
      await recorder.finishWindow(true);
      await sleep(1500);
    } else {
      await recorder.finishWindow(true);
      await sleep(1200);
    }

    recorder.startWindow(15);
    await page.goto(`${BASE_URL}/meta`, { waitUntil: 'networkidle' });
    await page.getByTestId('meta-page').waitFor({ state: 'visible' });
    await recorder.finishWindow(true);
    await sleep(1000);

    const video = page.video();
    await context.close();
    if (video) {
      recordedVideoPath = await video.path();
    }
  } finally {
    await browser.close();
  }

  if (errors.length > 0) {
    throw new Error(`Demo recording encountered errors:\n${errors.join('\n')}`);
  }

  if (!recordedVideoPath || !fs.existsSync(recordedVideoPath)) {
    throw new Error('Playwright did not produce a recorded WebM video');
  }

  fs.mkdirSync(path.dirname(RAW_VIDEO_PATH), { recursive: true });
  fs.copyFileSync(recordedVideoPath, RAW_VIDEO_PATH);

  const gifBuild = spawnSync(
    PYTHON_BIN,
    [
      path.join(REPO_ROOT, 'tools', 'frames_to_gif.py'),
      '--frames-dir',
      framesDir,
      '--output',
      OUTPUT_GIF_PATH,
      '--fps',
      String(TARGET_FPS),
      '--width',
      '800',
      '--height',
      '450',
      '--max-bytes',
      '5000000',
    ],
    { stdio: 'inherit' },
  );

  fs.rmSync(tmpRoot, { recursive: true, force: true });

  if (gifBuild.status !== 0) {
    throw new Error(`frames_to_gif.py failed with exit code ${gifBuild.status}`);
  }

  const webmMb = (fs.statSync(RAW_VIDEO_PATH).size / 1_000_000).toFixed(2);
  const gifMb = (fs.statSync(OUTPUT_GIF_PATH).size / 1_000_000).toFixed(2);
  console.log(`Demo recorded cleanly (0 errors):`);
  console.log(`  raw video: ${path.relative(REPO_ROOT, RAW_VIDEO_PATH)} (${webmMb} MB)`);
  console.log(`  preview:   ${path.relative(REPO_ROOT, OUTPUT_GIF_PATH)} (${gifMb} MB)`);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exitCode = 1;
});
