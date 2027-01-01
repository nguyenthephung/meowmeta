import { HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it } from 'vitest';
import { isGuestId, type RunId } from './contract';
import { GUEST_ID_STORAGE_KEY, resolveGuestId } from './guest-id';
import { RunApi, RunRejected, rejectionOf } from './run-api';

function memoryStorage(initial: Record<string, string> = {}): Storage {
  const map = new Map<string, string>(Object.entries(initial));
  return {
    get length() {
      return map.size;
    },
    clear: () => map.clear(),
    getItem: (key: string) => map.get(key) ?? null,
    key: (index: number) => [...map.keys()][index] ?? null,
    removeItem: (key: string) => {
      map.delete(key);
    },
    setItem: (key: string, value: string) => {
      map.set(key, value);
    },
  };
}

describe('resolveGuestId', () => {
  it('generates and persists a valid UUID when storage is empty', () => {
    const storage = memoryStorage();
    const id = resolveGuestId(storage);
    expect(isGuestId(id)).toBe(true);
    expect(storage.getItem(GUEST_ID_STORAGE_KEY)).toBe(id);
  });

  it('reuses an existing valid UUID from storage', () => {
    const existing = '11111111-2222-4333-8444-555555555555';
    const storage = memoryStorage({ [GUEST_ID_STORAGE_KEY]: existing });
    const id = resolveGuestId(storage, () => 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee');
    expect(id).toBe(existing);
    expect(storage.getItem(GUEST_ID_STORAGE_KEY)).toBe(existing);
  });

  it('replaces corrupt non-UUID storage values with a fresh UUID', () => {
    const fresh = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee';
    const storage = memoryStorage({ [GUEST_ID_STORAGE_KEY]: 'not-a-uuid' });
    const id = resolveGuestId(storage, () => fresh);
    expect(id).toBe(fresh);
    expect(storage.getItem(GUEST_ID_STORAGE_KEY)).toBe(fresh);
  });

  it('returns a valid UUID without throwing when storage throws', () => {
    const brokenStorage: Storage = {
      length: 0,
      clear: () => {
        throw new Error('blocked');
      },
      getItem: () => {
        throw new Error('blocked');
      },
      key: () => null,
      removeItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('quota exceeded');
      },
    };
    const fresh = '99999999-8888-4777-8666-555555555555';
    expect(resolveGuestId(brokenStorage, () => fresh)).toBe(fresh);
  });
});

describe('RunApi guest header and 429/403 handling', () => {
  afterEach(() => {
    TestBed.resetTestingModule();
    localStorage.removeItem(GUEST_ID_STORAGE_KEY);
  });

  it('maps HTTP 429 and 403 Problem responses to RunRejected', () => {
    const rateLimited = rejectionOf(
      new HttpErrorResponse({
        status: 429,
        error: {
          type: 'about:blank',
          title: 'Too Many Requests',
          status: 429,
          code: 'RATE_LIMITED',
        },
      }),
    );
    expect(rateLimited).toBeInstanceOf(RunRejected);
    expect((rateLimited as RunRejected).status).toBe(429);
    expect((rateLimited as RunRejected).code).toBe('RATE_LIMITED');

    const forbidden = rejectionOf(
      new HttpErrorResponse({
        status: 403,
        error: {
          type: 'about:blank',
          title: 'Forbidden',
          status: 403,
          code: 'FORBIDDEN',
        },
      }),
    );
    expect(forbidden).toBeInstanceOf(RunRejected);
    expect((forbidden as RunRejected).status).toBe(403);
    expect((forbidden as RunRejected).code).toBe('FORBIDDEN');
  });

  it('attaches X-Guest-Id on createRun and run mutations and rejects with RunRejected on 429/403', async () => {
    const storedGuestId = '22222222-3333-4444-8555-666666666666';
    localStorage.setItem(GUEST_ID_STORAGE_KEY, storedGuestId);
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const api = TestBed.inject(RunApi);
    const http = TestBed.inject(HttpTestingController);

    const createPromise = api.createRun('CHAOS');
    const createReq = http.expectOne('/api/runs');
    expect(createReq.request.headers.get('X-Guest-Id')).toBe(storedGuestId);
    expect(createReq.request.headers.get('Idempotency-Key')).toBeTruthy();
    createReq.flush(
      {
        type: 'about:blank',
        title: 'Too Many Requests',
        status: 429,
        code: 'RATE_LIMITED',
      },
      { status: 429, statusText: 'Too Many Requests' },
    );
    await expect(createPromise).rejects.toMatchObject({
      name: 'RunRejected',
      status: 429,
      code: 'RATE_LIMITED',
    });

    const runId = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee' as RunId;
    const rollPromise = api.mutate(runId, { kind: 'ROLL' });
    const rollReq = http.expectOne(`/api/runs/${runId}/shop/roll`);
    expect(rollReq.request.headers.get('X-Guest-Id')).toBe(storedGuestId);
    rollReq.flush(
      {
        type: 'about:blank',
        title: 'Forbidden',
        status: 403,
        code: 'FORBIDDEN',
      },
      { status: 403, statusText: 'Forbidden' },
    );
    await expect(rollPromise).rejects.toMatchObject({
      name: 'RunRejected',
      status: 403,
      code: 'FORBIDDEN',
    });
    http.verify();
  });
});
