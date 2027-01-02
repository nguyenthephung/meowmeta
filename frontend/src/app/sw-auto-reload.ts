import {
  DOCUMENT,
  DestroyRef,
  EnvironmentProviders,
  InjectionToken,
  inject,
  provideAppInitializer,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { SwUpdate } from '@angular/service-worker';

export const PAGE_RELOADER = new InjectionToken<() => void>('PAGE_RELOADER', {
  providedIn: 'root',
  factory: () => {
    const win = inject(DOCUMENT).defaultView;
    return () => win?.location.reload();
  },
});

export function installSwAutoReload(
  swUpdate: SwUpdate | null,
  reload: () => void,
  destroyRef: DestroyRef,
): void {
  if (!swUpdate?.isEnabled) {
    return;
  }
  let reloading = false;
  const triggerReload = () => {
    if (reloading) {
      return;
    }
    reloading = true;
    reload();
  };

  swUpdate.versionUpdates.pipe(takeUntilDestroyed(destroyRef)).subscribe((event) => {
    if (event.type === 'VERSION_READY') {
      void swUpdate.activateUpdate().then(triggerReload, triggerReload);
    }
  });

  swUpdate.unrecoverable.pipe(takeUntilDestroyed(destroyRef)).subscribe(() => {
    triggerReload();
  });

  void swUpdate.checkForUpdate();
}

export function provideSwAutoReload(): EnvironmentProviders {
  return provideAppInitializer(() => {
    installSwAutoReload(
      inject(SwUpdate, { optional: true }),
      inject(PAGE_RELOADER),
      inject(DestroyRef),
    );
  });
}
