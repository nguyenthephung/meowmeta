import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { CLASS_CODES, type ClassCode } from '../api/contract';
import { RunApi } from '../api/run-api';

type CreateRunState =
  | { readonly kind: 'IDLE' }
  | { readonly kind: 'CREATING'; readonly classCode: ClassCode }
  | { readonly kind: 'FAILED'; readonly message: string };

@Component({
  selector: 'mm-class-select',
  templateUrl: './class-select.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ClassSelect {
  private readonly runApi = inject(RunApi);
  private readonly router = inject(Router);

  protected readonly classCodes = CLASS_CODES;
  protected readonly state = signal<CreateRunState>({ kind: 'IDLE' });

  protected async choose(classCode: ClassCode): Promise<void> {
    this.state.set({ kind: 'CREATING', classCode });
    try {
      const run = await this.runApi.createRun(classCode);
      await this.router.navigate(['/runs', run.runId]);
    } catch (error) {
      const message =
        error instanceof HttpErrorResponse
          ? `HTTP ${error.status}`
          : error instanceof Error
            ? error.message
            : String(error);
      this.state.set({ kind: 'FAILED', message: `Không tạo được Run (${message}).` });
    }
  }
}
