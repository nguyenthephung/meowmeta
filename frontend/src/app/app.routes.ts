import type { Routes } from '@angular/router';
import { ClassSelect } from './class-select/class-select';
import { ShopScreen } from './shop/shop-screen/shop-screen';

export const routes: Routes = [
  { path: '', component: ClassSelect, title: 'MeowMeta' },
  { path: 'runs/:runId', component: ShopScreen, title: 'MeowMeta · Shop' },
  { path: '**', redirectTo: '' },
];
