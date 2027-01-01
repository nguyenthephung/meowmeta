import type { Routes } from '@angular/router';
import { SharedReplay } from './arena/shared-replay/shared-replay';
import { ClassSelect } from './class-select/class-select';
import { MetaPage } from './meta/meta-page';
import { ShopScreen } from './shop/shop-screen/shop-screen';

const DEV_ROUTES: Routes =
  typeof ngDevMode === 'undefined' || ngDevMode
    ? [
        {
          path: 'dev/fx',
          loadComponent: () => import('./dev/fx-preview/fx-preview').then((m) => m.FxPreview),
          title: 'MeowMeta · fx',
        },
        {
          path: 'dev/audio',
          loadComponent: () =>
            import('./dev/audio-preview/audio-preview').then((m) => m.AudioPreview),
          title: 'MeowMeta · audio',
        },
      ]
    : [];

export const routes: Routes = [
  { path: '', component: ClassSelect, title: 'MeowMeta' },
  { path: 'meta', component: MetaPage, title: 'MeowMeta · Meta' },
  { path: 'runs/:runId', component: ShopScreen, title: 'MeowMeta · Shop' },
  { path: 'replays/:battleId', component: SharedReplay, title: 'MeowMeta · Replay' },
  ...DEV_ROUTES,
  { path: '**', redirectTo: '' },
];
