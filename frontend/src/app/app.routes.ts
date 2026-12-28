import type { Routes } from '@angular/router';
import { SharedReplay } from './arena/shared-replay/shared-replay';
import { ClassSelect } from './class-select/class-select';
import { ShopScreen } from './shop/shop-screen/shop-screen';

export const routes: Routes = [
  { path: '', component: ClassSelect, title: 'MeowMeta' },
  { path: 'runs/:runId', component: ShopScreen, title: 'MeowMeta · Shop' },
  { path: 'replays/:battleId', component: SharedReplay, title: 'MeowMeta · Replay' },
  { path: '**', redirectTo: '' },
];
