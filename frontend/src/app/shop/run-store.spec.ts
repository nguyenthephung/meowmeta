import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
  type TestRequest,
} from '@angular/common/http/testing';
import { ApplicationRef, ErrorHandler } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { catalogDocument, instanceId } from '../../testing/catalog-fixture';
import {
  RUN_ID,
  chaosRun,
  chaosRunDocument,
  CHAOS_ITEMS,
  CHAOS_OFFERS,
} from '../../testing/run-fixture';
import { GOLDEN_EVENTS, replayDocument } from '../../testing/replay-fixture';
import type { InstanceId } from '../api/contract';
import type { RunCommand } from '../api/run-command';
import { RunStore, type StateCommit } from './run-store';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const RUN_URL = `/api/runs/${RUN_ID}`;

const moveSandalBody = {
  itemInstanceId: instanceId('item0002'),
  anchor: { x: 2, y: 2 },
  rotation: 0,
} as const;
const moveSandal: RunCommand = { kind: 'PLACE_ITEM', body: moveSandalBody };
const sellSandal: RunCommand = { kind: 'SELL', body: { instanceId: instanceId('item0002') } };
const buyFishIntoStorage: RunCommand = {
  kind: 'BUY',
  body: { slotIndex: 0, destination: { type: 'STORAGE' } },
};
const reserveHelmet: RunCommand = { kind: 'RESERVE', body: { slotIndex: 1, reserved: true } };
const buyFishOntoGrid: RunCommand = {
  kind: 'BUY',
  body: { slotIndex: 0, destination: { type: 'GRID', anchor: { x: 3, y: 3 }, rotation: 0 } },
};
const fishBoughtAt33 = {
  gold: 8,
  items: [...CHAOS_ITEMS, { id: 'fish0001', code: 'DRIED_FISH', x: 3, y: 3 }],
  offers: [undefined, ...CHAOS_OFFERS.slice(1)],
};

function moveTo44Body(itemInstanceId: InstanceId) {
  return { itemInstanceId, anchor: { x: 4, y: 4 }, rotation: 0 } as const;
}

function moveTo44(itemInstanceId: InstanceId): RunCommand {
  return { kind: 'PLACE_ITEM', body: moveTo44Body(itemInstanceId) };
}

function itemIdAt(store: RunStore, x: number, y: number): InstanceId {
  const item = store.state()?.backpack.items.find(({ anchor }) => anchor.x === x && anchor.y === y);
  if (item === undefined) throw new Error(`no item anchored at (${x}, ${y})`);
  return item.itemInstanceId;
}

function problem(status: number, code: string) {
  return {
    body: { type: 'about:blank', title: 'Rejected', status, code },
    options: {
      status,
      statusText: 'Rejected',
      headers: { 'Content-Type': 'application/problem+json' },
    },
  };
}

async function openStore(): Promise<{
  store: RunStore;
  http: HttpTestingController;
  commits: StateCommit[];
}> {
  const commits: StateCommit[] = [];
  const store = TestBed.runInInjectionContext(
    () =>
      new RunStore(
        () => RUN_ID,
        (commit) => commits.push(commit),
      ),
  );
  TestBed.tick();
  const http = TestBed.inject(HttpTestingController);
  http.expectOne(RUN_URL).flush(chaosRunDocument());
  http.expectOne('/api/catalog').flush(catalogDocument);
  await TestBed.inject(ApplicationRef).whenStable();
  return { store, http, commits };
}

function nextMutation(http: HttpTestingController, path: string): Promise<TestRequest> {
  return vi.waitFor(() => http.expectOne({ method: 'POST', url: `${RUN_URL}/${path}` }));
}

let reported: unknown[] = [];

describe('RunStore', () => {
  beforeEach(() => {
    reported = [];
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: ErrorHandler,
          useValue: { handleError: (error: unknown) => reported.push(error) },
        },
      ],
    });
  });

  afterEach(() => {
    TestBed.inject(HttpTestingController).verify();
  });

  it('shows the RunState of GET /api/runs/{runId}', async () => {
    const { store } = await openStore();
    expect(store.state()).toEqual(chaosRun());
  });

  it('applies a mutation before the server answers, then shows the server RunState', async () => {
    const { store, http } = await openStore();
    const settled = store.dispatch(moveSandal);
    expect(
      store.state()?.backpack.items.find((item) => item.itemInstanceId === 'item0002')?.anchor,
    ).toEqual({
      x: 2,
      y: 2,
    });

    const request = await nextMutation(http, 'grid/place');
    expect(request.request.body).toEqual(moveSandalBody);
    expect(request.request.headers.get('Idempotency-Key')).toMatch(UUID);
    const moved = {
      items: [
        { id: 'item0001', code: 'POP_CAT', x: 6, y: 2 },
        { id: 'item0002', code: 'HONEYCOMB_SANDAL', x: 2, y: 2 },
      ],
      buildStats: { dpsMilli: 4000, staminaUseMilliPerSec: 873, staminaRegenMilliPerSec: 1000 },
    };
    request.flush(chaosRunDocument(moved));
    await settled;

    expect(store.state()).toEqual(chaosRun(moved));
    expect(store.failure()).toBeUndefined();
  });

  it('rolls back to the server RunState on 422 and reports the ErrorCode', async () => {
    const { store, http } = await openStore();
    const settled = store.dispatch(sellSandal);
    expect(store.state()?.gold).toBe(13);

    const { body, options } = problem(422, 'NOT_SELLABLE');
    (await nextMutation(http, 'shop/sell')).flush(body, options);
    await settled;

    expect(store.state()).toEqual(chaosRun());
    expect(store.failure()).toEqual({ kind: 'REJECTED', status: 422, code: 'NOT_SELLABLE' });
  });

  it('rolls back to the server RunState on 409', async () => {
    const { store, http } = await openStore();
    const settled = store.dispatch(moveSandal);
    const { body, options } = problem(409, 'RUN_LOCKED');
    (await nextMutation(http, 'grid/place')).flush(body, options);
    await settled;

    expect(store.state()).toEqual(chaosRun());
    expect(store.failure()).toEqual({ kind: 'REJECTED', status: 409, code: 'RUN_LOCKED' });
  });

  it('drops the mutations queued behind a rejected one without sending them', async () => {
    const { store, http } = await openStore();
    const first = store.dispatch(moveSandal);
    const second = store.dispatch({ kind: 'ROLL' });
    expect(store.state()?.gold).toBe(9);

    const { body, options } = problem(422, 'PLACEMENT_OVERLAPS_MULTIPLE');
    (await nextMutation(http, 'grid/place')).flush(body, options);
    await Promise.all([first, second]);

    expect(store.state()).toEqual(chaosRun());
  });

  it('sends queued mutations one at a time, each with a fresh Idempotency-Key, keeping later ones applied', async () => {
    const { store, http } = await openStore();
    const first = store.dispatch(buyFishIntoStorage);
    const second = store.dispatch(reserveHelmet);
    expect(store.state()?.gold).toBe(8);
    expect(store.state()?.backpack.storage.map((entry) => entry.itemCode)).toEqual(['DRIED_FISH']);
    expect(store.state()?.shop.slots[1].reserved).toBe(true);

    const buy = await nextMutation(http, 'shop/buy');
    http.expectNone(`${RUN_URL}/shop/reserve`);
    const bought = {
      gold: 8,
      storage: [{ id: 'fish0001', code: 'DRIED_FISH' }],
      offers: [undefined, ...CHAOS_OFFERS.slice(1)],
    };
    buy.flush(chaosRunDocument(bought));
    await first;
    expect(store.state()?.backpack.storage).toEqual([
      { instanceId: 'fish0001', itemCode: 'DRIED_FISH' },
    ]);
    expect(store.state()?.shop.slots[1].reserved).toBe(true);

    const reserve = await nextMutation(http, 'shop/reserve');
    expect(reserve.request.headers.get('Idempotency-Key')).not.toBe(
      buy.request.headers.get('Idempotency-Key'),
    );
    const reservedOffers = [
      undefined,
      { ...CHAOS_OFFERS[1], reserved: true },
      ...CHAOS_OFFERS.slice(2),
    ];
    reserve.flush(chaosRunDocument({ ...bought, offers: reservedOffers }));
    await second;

    expect(store.state()).toEqual(chaosRun({ ...bought, offers: reservedOffers }));
  });

  it('sends a move queued on a just-bought item with the instance id of the buy reply', async () => {
    const { store, http } = await openStore();
    const buying = store.dispatch(buyFishOntoGrid);
    const moving = store.dispatch(moveTo44(itemIdAt(store, 3, 3)));

    (await nextMutation(http, 'shop/buy')).flush(chaosRunDocument(fishBoughtAt33));
    await buying;
    expect(itemIdAt(store, 4, 4)).toBe('fish0001');

    const move = await nextMutation(http, 'grid/place');
    expect(move.request.body).toEqual(moveTo44Body(instanceId('fish0001')));
    const moved = {
      ...fishBoughtAt33,
      items: [...CHAOS_ITEMS, { id: 'fish0001', code: 'DRIED_FISH', x: 4, y: 4 }],
    };
    move.flush(chaosRunDocument(moved));
    await moving;

    expect(store.state()).toEqual(chaosRun(moved));
    expect(store.failure()).toBeUndefined();
  });

  it('halts on a buy reply that does not add exactly one instance id, reporting it once and sending nothing after it', async () => {
    const { store, http, commits } = await openStore();
    const buying = store.dispatch(buyFishOntoGrid);
    const moving = store.dispatch(moveTo44(itemIdAt(store, 3, 3)));
    const shownBefore = store.state();

    (await nextMutation(http, 'shop/buy')).flush(chaosRunDocument());
    await Promise.all([buying, moving]);

    expect(reported).toEqual([
      expect.objectContaining({
        message: expect.stringContaining('a buy reply must add exactly 1 instance id, it added 0'),
      }),
    ]);
    expect(store.halted()).toBe(true);
    expect(store.state()).toEqual(chaosRun());
    expect(store.failure()).toBeUndefined();
    expect(commits).toEqual([
      {
        command: buyFishOntoGrid,
        change: { kind: 'ROLLED_BACK' },
        before: { run: shownBefore, catalog: store.catalog() },
        after: { run: chaosRun(), catalog: store.catalog() },
        confirmed: { before: chaosRun(), after: chaosRun() },
      },
    ]);
    http.expectNone(`${RUN_URL}/grid/place`);
  });

  it('halts on a 200 reply that breaks the RunState contract', async () => {
    const { store, http } = await openStore();
    const settled = store.dispatch(moveSandal);
    (await nextMutation(http, 'grid/place')).flush({ ...chaosRunDocument(), hearts: 9 });
    await settled;

    expect(reported).toEqual([
      expect.objectContaining({ message: expect.stringContaining('$.hearts') }),
    ]);
    expect(store.halted()).toBe(true);
    expect(store.state()).toEqual(chaosRun());
    expect(store.failure()).toBeUndefined();
  });

  it('halts on a 422 whose problem body breaks the contract', async () => {
    const { store, http } = await openStore();
    const settled = store.dispatch(sellSandal);
    const { options } = problem(422, 'NOT_SELLABLE');
    (await nextMutation(http, 'shop/sell')).flush({ title: 'Rejected' }, options);
    await settled;

    expect(reported).toHaveLength(1);
    expect(store.halted()).toBe(true);
    expect(store.state()).toEqual(chaosRun());
    expect(store.failure()).toBeUndefined();
  });

  it('once halted, neither predicts nor sends a later mutation', async () => {
    const { store, http } = await openStore();
    const settled = store.dispatch(moveSandal);
    (await nextMutation(http, 'grid/place')).flush({ ...chaosRunDocument(), hearts: 9 });
    await settled;

    const later = store.dispatch(sellSandal);
    expect(store.state()).toEqual(chaosRun());
    await later;

    http.expectNone(`${RUN_URL}/shop/sell`);
    expect(reported).toHaveLength(1);
  });

  it('rolls back on a network failure', async () => {
    const { store, http } = await openStore();
    const settled = store.dispatch(moveSandal);
    (await nextMutation(http, 'grid/place')).error(new ProgressEvent('error'));
    await settled;

    expect(store.state()).toEqual(chaosRun());
    expect(store.failure()).toEqual({ kind: 'FAILED', message: expect.any(String) });
  });

  it('reports a buy reply as answered, renaming the provisional id to the server id', async () => {
    const { store, http, commits } = await openStore();
    const buying = store.dispatch(buyFishOntoGrid);
    const provisional = itemIdAt(store, 3, 3);
    const shownBefore = store.state();

    (await nextMutation(http, 'shop/buy')).flush(chaosRunDocument(fishBoughtAt33));
    await buying;

    expect(commits).toEqual([
      {
        command: buyFishOntoGrid,
        change: { kind: 'ANSWERED', renamed: { from: provisional, to: 'fish0001' } },
        before: { run: shownBefore, catalog: store.catalog() },
        after: { run: chaosRun(fishBoughtAt33), catalog: store.catalog() },
        confirmed: { before: chaosRun(), after: chaosRun(fishBoughtAt33) },
      },
    ]);
  });

  it('reports a Roll reply as answered without a rename, with the RunState shown before and after', async () => {
    const { store, http, commits } = await openStore();
    const rolling = store.dispatch({ kind: 'ROLL' });
    const rolled = {
      gold: 9,
      offers: [{ code: 'BIRD_EYE_CHILI', price: 4 }, ...CHAOS_OFFERS.slice(1)],
    };

    (await nextMutation(http, 'shop/roll')).flush(chaosRunDocument(rolled));
    await rolling;

    const beforeRun = chaosRun({ gold: 9 });
    expect(commits).toEqual([
      {
        command: { kind: 'ROLL' },
        change: { kind: 'ANSWERED' },
        before: {
          run: { ...beforeRun, shop: { ...beforeRun.shop, rollCost: 3 } },
          catalog: store.catalog(),
        },
        after: { run: chaosRun(rolled), catalog: store.catalog() },
        confirmed: { before: chaosRun(), after: chaosRun(rolled) },
      },
    ]);
  });

  it('reports a rollback with the RunState shown before and the server RunState after', async () => {
    const { store, http, commits } = await openStore();
    const settled = store.dispatch(sellSandal);
    const shownBefore = store.state();

    const { body, options } = problem(422, 'NOT_SELLABLE');
    (await nextMutation(http, 'shop/sell')).flush(body, options);
    await settled;

    expect(commits).toEqual([
      {
        command: sellSandal,
        change: { kind: 'ROLLED_BACK' },
        before: { run: shownBefore, catalog: store.catalog() },
        after: { run: chaosRun(), catalog: store.catalog() },
        confirmed: { before: chaosRun(), after: chaosRun() },
      },
    ]);
  });

  it('rolls back and reports a failure that is not a rule rejection', async () => {
    const { store, http } = await openStore();
    const settled = store.dispatch({ kind: 'ROLL' });
    (await nextMutation(http, 'shop/roll')).flush('boom', {
      status: 500,
      statusText: 'Server Error',
    });
    await settled;

    expect(store.state()).toEqual(chaosRun());
    expect(store.failure()).toEqual({ kind: 'FAILED', message: expect.stringContaining('500') });
  });
  describe('FIGHT (STATECHART 5)', () => {
    const BATTLES_URL = `${RUN_URL}/battles`;
    const replay = () => replayDocument(GOLDEN_EVENTS['chaos-vs-rich']);
    const roundTwo = () => ({ ...chaosRunDocument(), round: 2, gold: 12, trophies: 1 });
    function nextFight(http: HttpTestingController): Promise<TestRequest> {
      return vi.waitFor(() => http.expectOne({ method: 'POST', url: BATTLES_URL }));
    }
    it('posts FIGHT with a null body and an Idempotency-Key, then holds the replay and the RunState it started from', async () => {
      const { store, http } = await openStore();
      const fighting = store.fight();
      expect(store.battle()).toEqual({ kind: 'AWAITING_REPLAY' });
      expect(store.canFight()).toBe(false);
      const request = await nextFight(http);
      expect(request.request.body).toBeNull();
      expect(request.request.headers.get('Idempotency-Key')).toMatch(UUID);
      request.flush(replay(), { status: 201, statusText: 'Created' });
      await fighting;
      const battle = store.battle();
      expect(battle?.kind).toBe('REPLAY');
      if (battle?.kind !== 'REPLAY') return;
      expect(battle.replay.ended.leftFinal.hp).toBe(48);
      expect(battle.before).toEqual(chaosRun());
      expect(battle.read).toEqual({ kind: 'UNREAD' });
    });
    it('sends no mutation while a battle is active', async () => {
      const { store, http } = await openStore();
      const fighting = store.fight();
      const refused = store.dispatch(moveSandal);
      expect(store.state()).toEqual(chaosRun());
      (await nextFight(http)).flush(replay(), { status: 201, statusText: 'Created' });
      await Promise.all([fighting, refused]);
      http.expectNone(`${RUN_URL}/grid/place`);
      expect(store.state()).toEqual(chaosRun());
    });
    it('does not fight while a mutation is pending', async () => {
      const { store, http } = await openStore();
      const moving = store.dispatch(moveSandal);
      expect(store.canFight()).toBe(false);
      const refused = store.fight();
      expect(store.battle()).toBeUndefined();
      (await nextMutation(http, 'grid/place')).flush(chaosRunDocument());
      await Promise.all([moving, refused]);
      http.expectNone(BATTLES_URL);
      expect(store.canFight()).toBe(true);
    });
    it('does not fight outside phase SHOP', async () => {
      const commits: StateCommit[] = [];
      const store = TestBed.runInInjectionContext(
        () =>
          new RunStore(
            () => RUN_ID,
            (commit) => commits.push(commit),
          ),
      );
      TestBed.tick();
      const http = TestBed.inject(HttpTestingController);
      http.expectOne(RUN_URL).flush({ ...chaosRunDocument(), status: 'GAME_OVER', phase: 'ENDED' });
      http.expectOne('/api/catalog').flush(catalogDocument);
      await TestBed.inject(ApplicationRef).whenStable();
      expect(store.canFight()).toBe(false);
      await store.fight();
      http.expectNone(BATTLES_URL);
    });
    it('stays in the Shop with the failure on 409 and on a network error', async () => {
      const { store, http } = await openStore();
      const rejected = store.fight();
      const { body, options } = problem(409, 'RUN_LOCKED');
      (await nextFight(http)).flush(body, options);
      await rejected;
      expect(store.battle()).toBeUndefined();
      expect(store.failure()).toEqual({ kind: 'REJECTED', status: 409, code: 'RUN_LOCKED' });
      const failed = store.fight();
      (await nextFight(http)).error(new ProgressEvent('error'));
      await failed;
      expect(store.battle()).toBeUndefined();
      expect(store.failure()).toEqual({ kind: 'FAILED', message: expect.any(String) });
      expect(store.canFight()).toBe(true);
    });
    it('halts on a replay that breaks the contract', async () => {
      const { store, http } = await openStore();
      const fighting = store.fight();
      (await nextFight(http)).flush(replayDocument(GOLDEN_EVENTS['chaos-vs-rich'].slice(1)), {
        status: 201,
        statusText: 'Created',
      });
      await fighting;
      expect(store.battle()).toBeUndefined();
      expect(store.halted()).toBe(true);
      expect(reported).toEqual([expect.objectContaining({ path: '$.events[0]' })]);
      expect(store.canFight()).toBe(false);
    });
    async function replaying() {
      const opened = await openStore();
      const fighting = opened.store.fight();
      (await nextFight(opened.http)).flush(replay(), { status: 201, statusText: 'Created' });
      await fighting;
      return opened;
    }
    it('reads the RunState of GET /api/runs/{runId} at Ended and applies it only on leaving the replay', async () => {
      const { store, http } = await replaying();
      store.leaveBattle();
      expect(store.battle()?.kind).toBe('REPLAY');
      const reading = store.readRoundResult();
      expect(store.battle()).toEqual(
        expect.objectContaining({ kind: 'REPLAY', read: { kind: 'READING' } }),
      );
      const again = store.readRoundResult();
      http.expectOne({ method: 'GET', url: RUN_URL }).flush(roundTwo());
      await Promise.all([reading, again]);
      const battle = store.battle();
      expect(battle?.kind === 'REPLAY' && battle.read.kind).toBe('READ');
      expect(store.state()).toEqual(chaosRun());
      store.leaveBattle();
      expect(store.battle()).toBeUndefined();
      expect(store.state()).toEqual(expect.objectContaining({ round: 2, gold: 12, trophies: 1 }));
      expect(store.canFight()).toBe(true);
      http.expectNone({ method: 'GET', url: RUN_URL });
    });
    it('keeps the replay with the failure when that read fails, and reads again on request', async () => {
      const { store, http } = await replaying();
      const reading = store.readRoundResult();
      http.expectOne({ method: 'GET', url: RUN_URL }).error(new ProgressEvent('error'));
      await reading;
      expect(store.battle()).toEqual(
        expect.objectContaining({ kind: 'REPLAY', read: { kind: 'FAILED' } }),
      );
      expect(store.failure()).toEqual({ kind: 'FAILED', message: expect.any(String) });
      const retry = store.readRoundResult();
      expect(store.failure()).toBeUndefined();
      http.expectOne({ method: 'GET', url: RUN_URL }).flush(roundTwo());
      await retry;
      store.leaveBattle();
      expect(store.state()).toEqual(expect.objectContaining({ round: 2 }));
    });
    it('halts on a next RunState that breaks the contract', async () => {
      const { store, http } = await replaying();
      const reading = store.readRoundResult();
      http.expectOne({ method: 'GET', url: RUN_URL }).flush({ ...roundTwo(), hearts: 9 });
      await reading;
      expect(store.battle()).toBeUndefined();
      expect(store.halted()).toBe(true);
      expect(store.state()).toEqual(chaosRun());
      expect(reported).toHaveLength(1);
    });
  });
});
