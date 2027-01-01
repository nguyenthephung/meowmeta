import { DOCUMENT, Injectable, inject, signal } from '@angular/core';

export const FTUE_STORAGE_KEY = 'meowmeta.ftue.v1';
export const FTUE_DONE_VALUE = 'done';
export const FTUE_TOTAL_STEPS = 3;

export type FtueStep = 1 | 2 | 3;

function readDone(storage: Storage | null): boolean {
  if (storage === null) return false;
  try {
    return storage.getItem(FTUE_STORAGE_KEY) === FTUE_DONE_VALUE;
  } catch {
    return false;
  }
}

function writeDone(storage: Storage | null): void {
  if (storage === null) return;
  try {
    storage.setItem(FTUE_STORAGE_KEY, FTUE_DONE_VALUE);
  } catch {
    return;
  }
}

function storageOf(document: Document): Storage | null {
  try {
    return document.defaultView?.localStorage ?? null;
  } catch {
    return null;
  }
}

@Injectable({ providedIn: 'root' })
export class FtueState {
  private readonly storage = storageOf(inject(DOCUMENT));
  private readonly completed = signal<boolean>(readDone(this.storage));
  private readonly currentStep = signal<FtueStep>(1);

  readonly done = this.completed.asReadonly();
  readonly step = this.currentStep.asReadonly();

  next(): void {
    if (this.completed()) return;
    const current = this.currentStep();
    if (current === 1) {
      this.currentStep.set(2);
    } else if (current === 2) {
      this.currentStep.set(3);
    } else {
      this.complete();
    }
  }

  skip(): void {
    this.complete();
  }

  observeRound(round: number): void {
    if (round >= 2 && !this.completed()) {
      this.complete();
    }
  }

  private complete(): void {
    this.completed.set(true);
    writeDone(this.storage);
  }
}
