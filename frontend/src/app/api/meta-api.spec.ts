import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it } from 'vitest';
import { ContractViolation } from './json-reader';
import { MetaApi, parseMetaStats } from './meta-api';

const SAMPLE_RESPONSE = {
  totalBattles: 42,
  minSamples: 5,
  opponentKind: 'ALL',
  cachedAt: '2027-01-01T00:00:00Z',
  classes: [
    {
      classCode: 'CHAOS',
      wins: 12,
      losses: 8,
      draws: 0,
      battles: 20,
      winratePermille: 600,
    },
  ],
  subclasses: [
    {
      subclassCode: 'CHAOS_RELIC_BONK',
      classCode: 'CHAOS',
      wins: 4,
      losses: 2,
      draws: 0,
      battles: 6,
      winratePermille: 666,
    },
  ],
  craftedItems: [
    {
      itemCode: 'FIRE_SWORD',
      wins: 3,
      losses: 1,
      draws: 0,
      battles: 4,
      winratePermille: 750,
    },
  ],
};

describe('parseMetaStats', () => {
  it('parses a valid MetaStatsResponse payload', () => {
    const parsed = parseMetaStats(SAMPLE_RESPONSE);
    expect(parsed.totalBattles).toBe(42);
    expect(parsed.minSamples).toBe(5);
    expect(parsed.opponentKind).toBe('ALL');
    expect(parsed.classes[0]?.classCode).toBe('CHAOS');
    expect(parsed.subclasses[0]?.subclassCode).toBe('CHAOS_RELIC_BONK');
    expect(parsed.craftedItems[0]?.itemCode).toBe('FIRE_SWORD');
  });

  it('rejects out-of-range winratePermille or invalid opponentKind', () => {
    expect(() =>
      parseMetaStats({
        ...SAMPLE_RESPONSE,
        opponentKind: 'UNKNOWN',
      }),
    ).toThrow(ContractViolation);

    expect(() =>
      parseMetaStats({
        ...SAMPLE_RESPONSE,
        classes: [{ ...SAMPLE_RESPONSE.classes[0], winratePermille: 1200 }],
      }),
    ).toThrow(ContractViolation);
  });
});

describe('MetaApi', () => {
  afterEach(() => {
    TestBed.resetTestingModule();
  });

  it('requests GET /api/meta/stats with opponentKind query param and parses response', async () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const api = TestBed.inject(MetaApi);
    const http = TestBed.inject(HttpTestingController);

    const promise = api.getMetaStats('GHOST');
    const req = http.expectOne('/api/meta/stats?opponentKind=GHOST');
    expect(req.request.method).toBe('GET');
    req.flush({ ...SAMPLE_RESPONSE, opponentKind: 'GHOST' });

    const stats = await promise;
    expect(stats.opponentKind).toBe('GHOST');
    expect(stats.totalBattles).toBe(42);
    http.verify();
  });

  it('converts HTTP 429 into RunRejected', async () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const api = TestBed.inject(MetaApi);
    const http = TestBed.inject(HttpTestingController);

    const promise = api.getMetaStats('ALL');
    const req = http.expectOne('/api/meta/stats?opponentKind=ALL');
    req.flush(
      {
        type: 'about:blank',
        title: 'Too Many Requests',
        status: 429,
        code: 'RATE_LIMITED',
      },
      { status: 429, statusText: 'Too Many Requests' },
    );

    await expect(promise).rejects.toMatchObject({
      name: 'RunRejected',
      status: 429,
      code: 'RATE_LIMITED',
    });
    http.verify();
  });
});
