import { HttpClient, httpResource } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import type { ClassCode, Schemas } from './contract';
import { parseRunState, type RunState } from './run-state';

@Injectable({ providedIn: 'root' })
export class RunApi {
  private readonly http = inject(HttpClient);

  async createRun(classCode: ClassCode): Promise<RunState> {
    const body: Schemas['CreateRunRequest'] = { classCode };
    const response = await firstValueFrom(
      this.http.post<unknown>('/api/runs', body, {
        headers: { 'Idempotency-Key': crypto.randomUUID() },
      }),
    );
    return parseRunState(response);
  }
}

/** `GET /api/runs/{runId}`, parsed once into a typed RunState; call from an injection context. */
export function runResource(runId: () => string) {
  return httpResource(() => `/api/runs/${encodeURIComponent(runId())}`, { parse: parseRunState });
}
