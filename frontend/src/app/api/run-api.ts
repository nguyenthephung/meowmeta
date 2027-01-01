import { HttpClient, HttpErrorResponse, httpResource } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import type { Branded, ClassCode, ErrorCode, RunId, Schemas, SubclassCode } from './contract';
import {
  parseBattleReplay,
  parsePublicReplay,
  type BattleReplay,
  type PublicReplay,
} from './battle-replay';
import { GuestIdStore } from './guest-id';
import { parseProblem } from './problem';
import { COMMAND_PATHS, type RunCommand } from './run-command';
import { parseRunState, type RunState } from './run-state';

const FORBIDDEN = 403;
const CONFLICT = 409;
const UNPROCESSABLE = 422;
const TOO_MANY_REQUESTS = 429;

export type RejectedStatus =
  typeof FORBIDDEN | typeof CONFLICT | typeof UNPROCESSABLE | typeof TOO_MANY_REQUESTS;

export type VictoryPath = Schemas['VictoryChoiceRequest']['choice'];

export class RunRejected extends Error {
  constructor(
    readonly status: RejectedStatus,
    readonly code: ErrorCode,
  ) {
    super(`HTTP ${status} ${code}`);
    this.name = 'RunRejected';
  }
}

function isRejectedStatus(status: number): status is RejectedStatus {
  return (
    status === FORBIDDEN ||
    status === CONFLICT ||
    status === UNPROCESSABLE ||
    status === TOO_MANY_REQUESTS
  );
}

export function rejectionOf(error: unknown): unknown {
  if (!(error instanceof HttpErrorResponse)) return error;
  const { status } = error;
  return isRejectedStatus(status) ? new RunRejected(status, parseProblem(error.error).code) : error;
}

function runPath(runId: RunId, action?: string): string {
  const run = `/api/runs/${encodeURIComponent(runId)}`;
  return action === undefined ? run : `${run}/${action}`;
}

@Injectable({ providedIn: 'root' })
export class RunApi {
  private readonly http = inject(HttpClient);
  private readonly guestId = inject(GuestIdStore);

  private mutationHeaders(): Record<string, string> {
    return {
      'Idempotency-Key': crypto.randomUUID(),
      'X-Guest-Id': this.guestId.id(),
    };
  }

  async createRun(classCode: ClassCode): Promise<RunState> {
    const body: Schemas['CreateRunRequest'] = { classCode };
    return this.post('/api/runs', body, parseRunState);
  }

  mutate(runId: RunId, command: RunCommand): Promise<RunState> {
    const body = command.kind === 'ROLL' ? null : command.body;
    return this.post(runPath(runId, COMMAND_PATHS[command.kind]), body, parseRunState);
  }
  chooseSubclass(runId: RunId, subclassCode: SubclassCode): Promise<RunState> {
    const body: Branded<Schemas['ChooseSubclassRequest']> = { subclassCode };
    return this.post(runPath(runId, 'subclass'), body, parseRunState);
  }
  chooseVictoryPath(runId: RunId, choice: VictoryPath): Promise<RunState> {
    const body: Schemas['VictoryChoiceRequest'] = { choice };
    return this.post(runPath(runId, 'victory-choice'), body, parseRunState);
  }
  startBattle(runId: RunId): Promise<BattleReplay> {
    return this.post(runPath(runId, 'battles'), null, parseBattleReplay);
  }
  async getRun(runId: RunId): Promise<RunState> {
    return parseRunState(
      await firstValueFrom(
        this.http.get<unknown>(runPath(runId), {
          headers: { 'X-Guest-Id': this.guestId.id() },
        }),
      ),
    );
  }
  async getPublicReplay(battleId: string): Promise<PublicReplay> {
    const url = `/api/battles/${encodeURIComponent(battleId)}/replay`;
    try {
      return parsePublicReplay(await firstValueFrom(this.http.get<unknown>(url)));
    } catch (error) {
      throw rejectionOf(error);
    }
  }
  private async post<T>(url: string, body: unknown, parse: (value: unknown) => T): Promise<T> {
    try {
      const response = await firstValueFrom(
        this.http.post<unknown>(url, body, { headers: this.mutationHeaders() }),
      );
      return parse(response);
    } catch (error) {
      throw rejectionOf(error);
    }
  }
}
export function runResource(runId: () => RunId | undefined) {
  return httpResource(
    () => {
      const id = runId();
      return id === undefined ? undefined : runPath(id);
    },
    { parse: parseRunState },
  );
}
