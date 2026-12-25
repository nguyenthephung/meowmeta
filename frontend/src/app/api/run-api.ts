import { HttpClient, HttpErrorResponse, httpResource } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import type { ClassCode, ErrorCode, RunId, Schemas } from './contract';
import { parseProblem } from './problem';
import { COMMAND_PATHS, type RunCommand } from './run-command';
import { parseRunState, type RunState } from './run-state';

const CONFLICT = 409;
const UNPROCESSABLE = 422;

/** A `409` or `422` problem+json answer: the server kept its RunState unchanged. */
export class RunRejected extends Error {
  constructor(
    readonly status: typeof CONFLICT | typeof UNPROCESSABLE,
    readonly code: ErrorCode,
  ) {
    super(`HTTP ${status} ${code}`);
    this.name = 'RunRejected';
  }
}

function rejectionOf(error: unknown): unknown {
  if (!(error instanceof HttpErrorResponse)) return error;
  const { status } = error;
  return status === CONFLICT || status === UNPROCESSABLE
    ? new RunRejected(status, parseProblem(error.error).code)
    : error;
}

function idempotencyHeaders() {
  return { 'Idempotency-Key': crypto.randomUUID() };
}

@Injectable({ providedIn: 'root' })
export class RunApi {
  private readonly http = inject(HttpClient);

  async createRun(classCode: ClassCode): Promise<RunState> {
    const body: Schemas['CreateRunRequest'] = { classCode };
    const response = await firstValueFrom(
      this.http.post<unknown>('/api/runs', body, { headers: idempotencyHeaders() }),
    );
    return parseRunState(response);
  }

  /** Sends one mutation with a fresh `Idempotency-Key`; a 409/422 answer throws {@link RunRejected}. */
  async mutate(runId: RunId, command: RunCommand): Promise<RunState> {
    const url = `/api/runs/${encodeURIComponent(runId)}/${COMMAND_PATHS[command.kind]}`;
    const body = command.kind === 'ROLL' ? null : command.body;
    try {
      const response = await firstValueFrom(this.http.post<unknown>(url, body, { headers: idempotencyHeaders() }));
      return parseRunState(response);
    } catch (error) {
      throw rejectionOf(error);
    }
  }
}

export function runResource(runId: () => RunId | undefined) {
  return httpResource(
    () => {
      const id = runId();
      return id === undefined ? undefined : `/api/runs/${encodeURIComponent(id)}`;
    },
    { parse: parseRunState },
  );
}
