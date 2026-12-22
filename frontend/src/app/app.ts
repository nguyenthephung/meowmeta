import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  selector: 'mm-root',
  templateUrl: './app.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class App {}
