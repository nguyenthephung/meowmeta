import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it } from 'vitest';
import { FTUE_DONE_VALUE, FTUE_STORAGE_KEY, FtueState } from './ftue-state';

describe('FtueState', () => {
  afterEach(() => {
    TestBed.resetTestingModule();
    localStorage.removeItem(FTUE_STORAGE_KEY);
  });

  it('starts at step 1 when localStorage is empty and completes after step 3', () => {
    const state = TestBed.inject(FtueState);
    expect(state.done()).toBe(false);
    expect(state.step()).toBe(1);

    state.next();
    expect(state.step()).toBe(2);
    expect(state.done()).toBe(false);

    state.next();
    expect(state.step()).toBe(3);
    expect(state.done()).toBe(false);

    state.next();
    expect(state.done()).toBe(true);
    expect(localStorage.getItem(FTUE_STORAGE_KEY)).toBe(FTUE_DONE_VALUE);
  });

  it('marks done immediately on skip and persists to localStorage', () => {
    const state = TestBed.inject(FtueState);
    state.skip();
    expect(state.done()).toBe(true);
    expect(localStorage.getItem(FTUE_STORAGE_KEY)).toBe(FTUE_DONE_VALUE);
  });

  it('marks done automatically when observing round >= 2', () => {
    const state = TestBed.inject(FtueState);
    state.observeRound(1);
    expect(state.done()).toBe(false);

    state.observeRound(2);
    expect(state.done()).toBe(true);
    expect(localStorage.getItem(FTUE_STORAGE_KEY)).toBe(FTUE_DONE_VALUE);
  });

  it('initializes as done when localStorage already holds done', () => {
    localStorage.setItem(FTUE_STORAGE_KEY, FTUE_DONE_VALUE);
    const state = TestBed.inject(FtueState);
    expect(state.done()).toBe(true);
  });
});
