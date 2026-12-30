import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ApplicationRef, ErrorHandler, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { MANIFEST_URL } from '../../audio/audio-manager';
import { catalogDocument } from '../../../testing/catalog-fixture';
import { GOLDEN_EVENTS, publicReplayDocument } from '../../../testing/replay-fixture';
import { routes } from '../../app.routes';
import { REDUCED_MOTION } from '../../motion/reduced-motion';
import { ANIMATION_FRAMES } from '../replay/battle-replay-scheduler';
import { SHARED_HALTED_TEXT } from './shared-replay';

const BATTLE_ID = '3c1f8e2a-5b7d-4c9e-8a1b-2d3e4f5a6b7c';
const REPLAY_URL = `/api/battles/${BATTLE_ID}/replay`;
let reported: unknown[] = [];

function http(): HttpTestingController {
  return TestBed.inject(HttpTestingController);
}

async function settle(harness: RouterTestingHarness): Promise<void> {
  await TestBed.inject(ApplicationRef).whenStable();
  harness.detectChanges();
}

async function open(url: string): Promise<RouterTestingHarness> {
  const harness = await RouterTestingHarness.create();
  await harness.navigateByUrl(url);
  TestBed.tick();
  return harness;
}

function root(harness: RouterTestingHarness): HTMLElement {
  const element = harness.routeNativeElement;
  if (element === null) throw new Error('no routed component');
  return element;
}

function text(element: HTMLElement, testId: string): string {
  return (
    element.querySelector(`[data-testid="${testId}"]`)?.textContent?.replace(/\s+/g, ' ').trim() ??
    ''
  );
}

function click(element: HTMLElement, testId: string): void {
  element.querySelector<HTMLElement>(`[data-testid="${testId}"]`)?.click();
}

describe('SharedReplay (STATECHART 5.1)', () => {
  beforeEach(() => {
    reported = [];
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes, withComponentInputBinding()),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ANIMATION_FRAMES, useValue: { request: () => 1, cancel: () => undefined } },
        { provide: REDUCED_MOTION, useValue: signal(true).asReadonly() },
        {
          provide: ErrorHandler,
          useValue: { handleError: (error: unknown) => reported.push(error) },
        },
      ],
    });
  });

  afterEach(() => http().verify());

  it('replays the public battle without reading any run, and stays on it after the Combat Log', async () => {
    const harness = await open(`/replays/${BATTLE_ID}`);
    http()
      .expectOne({ method: 'GET', url: REPLAY_URL })
      .flush(publicReplayDocument(GOLDEN_EVENTS['chaos-vs-rich'], { round: 7 }));
    http().expectOne('/api/catalog').flush(catalogDocument);
    await settle(harness);
    const page = root(harness);
    expect(page.querySelector('[data-testid="arena-screen"]')?.getAttribute('data-state')).toBe(
      'PLAYING',
    );
    expect(text(page, 'arena-round')).toBe('Round 7');
    expect(page.querySelector('[data-testid="arena-trophies"]')).toBeNull();
    click(page, 'skip-button');
    await settle(harness);
    expect(text(page, 'battle-result')).toBe('Thắng');
    click(page, 'combat-log-close');
    await settle(harness);
    expect(page.querySelector('[data-testid="combat-log"]')).toBeNull();
    expect(page.querySelector('[data-testid="arena-screen"]')).not.toBeNull();
    expect(page.querySelector('[data-testid="shared-home"]')?.getAttribute('href')).toBe('/');
    click(page, 'open-log');
    await settle(harness);
    expect(page.querySelector('[data-testid="combat-log"]')).not.toBeNull();
    http().expectNone((request) => request.url.startsWith('/api/runs'));
    http().expectOne(MANIFEST_URL);
    expect(reported).toEqual([]);
  });

  it('shows the not-found message for a 404 without halting', async () => {
    const harness = await open(`/replays/${BATTLE_ID}`);
    http()
      .expectOne(REPLAY_URL)
      .flush(
        { type: 'about:blank', title: 'Not Found', status: 404, code: 'NOT_FOUND' },
        { status: 404, statusText: 'Not Found' },
      );
    http().expectOne('/api/catalog').flush(catalogDocument);
    await settle(harness);
    const page = root(harness);
    expect(text(page, 'shared-not-found')).toContain('Không tìm thấy trận này');
    expect(page.querySelector('[data-testid="shared-home"]')?.getAttribute('href')).toBe('/');
    expect(reported).toEqual([]);
  });

  it('shows the not-found message for an id that is not a UUID without asking the server', async () => {
    const harness = await open('/replays/not-a-uuid');
    http().expectNone((request) => request.url.startsWith('/api/battles'));
    http().expectOne('/api/catalog').flush(catalogDocument);
    await settle(harness);
    expect(text(root(harness), 'shared-not-found')).toContain('Không tìm thấy trận này');
  });

  it('halts on a reply that names its run', async () => {
    const harness = await open(`/replays/${BATTLE_ID}`);
    http()
      .expectOne(REPLAY_URL)
      .flush(
        publicReplayDocument(GOLDEN_EVENTS['chaos-vs-rich'], {
          runId: '7f9a3c52-1d4e-4b8a-9c3f-2e6d8b1a0c47',
        }),
      );
    http().expectOne('/api/catalog').flush(catalogDocument);
    await settle(harness);
    expect(text(root(harness), 'shared-halted')).toBe(SHARED_HALTED_TEXT);
    expect(reported).toHaveLength(1);
  });
});
