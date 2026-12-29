import type { Routes } from '@angular/router';
import { SharedReplay } from './arena/shared-replay/shared-replay';
import { ClassSelect } from './class-select/class-select';
import { ShopScreen } from './shop/shop-screen/shop-screen';

const DEV_ROUTES: Routes =
  typeof ngDevMode === 'undefined' || ngDevMode
    ? [
        {
          path: 'dev/fx',
          loadComponent: () => import('./dev/fx-preview/fx-preview').then((m) => m.FxPreview),
          title: 'MeowMeta · fx',
        },
      ]
    : [];

export const routes: Routes = [
  { path: '', component: ClassSelect, title: 'MeowMeta' },
  { path: 'runs/:runId', component: ShopScreen, title: 'MeowMeta · Shop' },
  { path: 'replays/:battleId', component: SharedReplay, title: 'MeowMeta · Replay' },
  ...DEV_ROUTES,
  { path: '**', redirectTo: '' },
];
