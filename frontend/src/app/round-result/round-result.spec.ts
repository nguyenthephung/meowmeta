import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { REDUCED_MOTION } from '../motion/reduced-motion';
import { ROUND_RESULT_MOTION, RoundResult } from './round-result';
import type { RoundResultView } from './round-result-view';

const WIN_VIEW: RoundResultView = {
  outcome: 'WIN',
  trophies: { before: 1, after: 2 },
  hearts: { before: 5, after: 5 },
  remainingHp: { left: 42, right: 0 },
  incomeGold: 9,
};

const LOSS_END_VIEW: RoundResultView = {
  outcome: 'LOSS',
  trophies: { before: 2, after: 2 },
  hearts: { before: 1, after: 0 },
  remainingHp: { left: 0, right: 18 },
  incomeGold: undefined,
};

describe('RoundResult', () => {
  const originalAnimate = HTMLElement.prototype.animate;

  afterEach(() => {
    Object.defineProperty(HTMLElement.prototype, 'animate', {
      value: originalAnimate,
      configurable: true,
      writable: true,
    });
  });

  function installAnimate(
    impl: (
      this: HTMLElement,
      frames: Keyframe[] | PropertyIndexedKeyframes | null,
      options?: number | KeyframeAnimationOptions,
    ) => Animation,
  ) {
    const spy = vi.fn(impl);
    Object.defineProperty(HTMLElement.prototype, 'animate', {
      value: spy,
      configurable: true,
      writable: true,
    });
    return spy;
  }

  function mount(view: RoundResultView, reducedMotion: boolean) {
    TestBed.configureTestingModule({
      providers: [{ provide: REDUCED_MOTION, useValue: signal(reducedMotion).asReadonly() }],
    });
    const fixture = TestBed.createComponent(RoundResult);
    fixture.componentRef.setInput('view', view);
    fixture.detectChanges();
    return fixture;
  }

  it('starts 0 animations when reducedMotion is true', () => {
    const animateSpy = installAnimate(
      () => ({ finish: vi.fn(), addEventListener: vi.fn() }) as unknown as Animation,
    );
    mount(WIN_VIEW, true);
    expect(animateSpy).not.toHaveBeenCalled();
  });

  it('schedules the 4-stage reveal timings for WIN with income and settles on pointerdown', () => {
    const finishes: ReturnType<typeof vi.fn>[] = [];
    const calls: {
      testId: string | null;
      delay: number | undefined;
      duration: number | undefined;
    }[] = [];
    installAnimate(function (this: HTMLElement, _frames, options) {
      const timing = typeof options === 'number' ? { duration: options } : options;
      calls.push({
        testId: this.getAttribute('data-testid'),
        delay: timing?.delay,
        duration: typeof timing?.duration === 'number' ? timing.duration : undefined,
      });
      const finish = vi.fn();
      finishes.push(finish);
      return {
        finish,
        addEventListener: vi.fn(),
      } as unknown as Animation;
    });
    const fixture = mount(WIN_VIEW, false);
    const root = fixture.nativeElement as HTMLElement;
    Object.defineProperty(root, 'getAnimations', {
      value: () => finishes.map((finish) => ({ finish }) as unknown as Animation),
      configurable: true,
    });

    expect(calls.find((c) => c.testId === 'round-result-banner')).toMatchObject({
      delay: ROUND_RESULT_MOTION.banner.delayMs,
      duration: ROUND_RESULT_MOTION.banner.durationMs,
    });
    expect(calls.find((c) => c.testId === 'round-trophy-slot')).toMatchObject({
      delay: ROUND_RESULT_MOTION.trophy.delayMs,
      duration: ROUND_RESULT_MOTION.trophy.durationMs,
    });
    expect(calls.find((c) => c.testId === 'round-result-income')).toMatchObject({
      delay: ROUND_RESULT_MOTION.income.delayMs,
      duration: ROUND_RESULT_MOTION.income.durationMs,
    });
    expect(calls.find((c) => c.testId === 'round-result-actions')).toMatchObject({
      delay: ROUND_RESULT_MOTION.actions.delayWithIncomeMs,
      duration: ROUND_RESULT_MOTION.actions.durationMs,
    });

    root.dispatchEvent(new Event('pointerdown'));
    expect(finishes.length).toBeGreaterThan(0);
    for (const finish of finishes) expect(finish).toHaveBeenCalledTimes(1);
  });

  it('uses the shorter actions delay and shakes/cracks the lost heart when incomeGold is undefined', () => {
    const calls: { testId: string | null; delay: number | undefined }[] = [];
    installAnimate(function (this: HTMLElement, _frames, options) {
      const timing = typeof options === 'number' ? { duration: options } : options;
      calls.push({ testId: this.getAttribute('data-testid'), delay: timing?.delay });
      return { finish: vi.fn(), addEventListener: vi.fn() } as unknown as Animation;
    });
    mount(LOSS_END_VIEW, false);
    const heartCalls = calls.filter((c) => c.testId === 'round-heart-slot');
    expect(heartCalls.map((c) => c.delay)).toEqual([
      ROUND_RESULT_MOTION.heartShake.delayMs,
      ROUND_RESULT_MOTION.heartCrack.delayMs,
    ]);
    expect(calls.find((c) => c.testId === 'round-result-actions')?.delay).toBe(
      ROUND_RESULT_MOTION.actions.delayWithoutIncomeMs,
    );
  });
});
