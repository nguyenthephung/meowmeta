import { ApplicationInitStatus } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { SwUpdate, UnrecoverableStateEvent, VersionEvent } from '@angular/service-worker';
import { Subject } from 'rxjs';
import { vi } from 'vitest';
import { PAGE_RELOADER, provideSwAutoReload } from './sw-auto-reload';

interface FakeSwUpdate {
  isEnabled: boolean;
  versionUpdates: Subject<VersionEvent>;
  unrecoverable: Subject<UnrecoverableStateEvent>;
  activateUpdate: ReturnType<typeof vi.fn<() => Promise<boolean>>>;
  checkForUpdate: ReturnType<typeof vi.fn<() => Promise<boolean>>>;
}

function createFakeSwUpdate(isEnabled: boolean): FakeSwUpdate {
  return {
    isEnabled,
    versionUpdates: new Subject<VersionEvent>(),
    unrecoverable: new Subject<UnrecoverableStateEvent>(),
    activateUpdate: vi.fn<() => Promise<boolean>>().mockResolvedValue(true),
    checkForUpdate: vi.fn<() => Promise<boolean>>().mockResolvedValue(false),
  };
}

describe('provideSwAutoReload', () => {
  afterEach(() => {
    TestBed.resetTestingModule();
  });

  it('activates the update and reloads once when VERSION_READY arrives', async () => {
    const sw = createFakeSwUpdate(true);
    const reload = vi.fn();

    TestBed.configureTestingModule({
      providers: [
        { provide: SwUpdate, useValue: sw },
        { provide: PAGE_RELOADER, useValue: reload },
        provideSwAutoReload(),
      ],
    });
    await TestBed.inject(ApplicationInitStatus).donePromise;

    expect(sw.checkForUpdate).toHaveBeenCalledTimes(1);

    sw.versionUpdates.next({ type: 'VERSION_DETECTED', version: { hash: 'v2' } });
    expect(sw.activateUpdate).not.toHaveBeenCalled();
    expect(reload).not.toHaveBeenCalled();

    sw.versionUpdates.next({
      type: 'VERSION_READY',
      currentVersion: { hash: 'v1' },
      latestVersion: { hash: 'v2' },
    });
    await Promise.resolve();

    expect(sw.activateUpdate).toHaveBeenCalledTimes(1);
    expect(reload).toHaveBeenCalledTimes(1);

    sw.unrecoverable.next({ type: 'UNRECOVERABLE_STATE', reason: 'stale cache' });
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('reloads when the service worker reports an unrecoverable state', async () => {
    const sw = createFakeSwUpdate(true);
    const reload = vi.fn();

    TestBed.configureTestingModule({
      providers: [
        { provide: SwUpdate, useValue: sw },
        { provide: PAGE_RELOADER, useValue: reload },
        provideSwAutoReload(),
      ],
    });
    await TestBed.inject(ApplicationInitStatus).donePromise;

    sw.unrecoverable.next({ type: 'UNRECOVERABLE_STATE', reason: 'missing chunk' });
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('does nothing when SwUpdate is disabled', async () => {
    const sw = createFakeSwUpdate(false);
    const reload = vi.fn();

    TestBed.configureTestingModule({
      providers: [
        { provide: SwUpdate, useValue: sw },
        { provide: PAGE_RELOADER, useValue: reload },
        provideSwAutoReload(),
      ],
    });
    await TestBed.inject(ApplicationInitStatus).donePromise;

    sw.versionUpdates.next({
      type: 'VERSION_READY',
      currentVersion: { hash: 'v1' },
      latestVersion: { hash: 'v2' },
    });
    await Promise.resolve();

    expect(sw.checkForUpdate).not.toHaveBeenCalled();
    expect(sw.activateUpdate).not.toHaveBeenCalled();
    expect(reload).not.toHaveBeenCalled();
  });
});
