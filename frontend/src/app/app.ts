import { ChangeDetectionStrategy, Component, DOCUMENT, DestroyRef, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { REDUCED_MOTION } from './motion/reduced-motion';
import { installTactile } from './motion/tactile';
@Component({
  selector: 'mm-root',
  imports: [RouterOutlet],
  templateUrl: './app.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class App {
  constructor() {
    const reduced = inject(REDUCED_MOTION);
    inject(DestroyRef).onDestroy(installTactile(inject(DOCUMENT), () => reduced()));
  }
}
