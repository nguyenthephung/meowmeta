import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it } from 'vitest';
import { FtueCoach } from './ftue-coach';
import type { FtueStep } from './ftue-state';

@Component({
  imports: [FtueCoach],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<mm-ftue-coach
    [step]="step()"
    (next)="nextCount = nextCount + 1"
    (skip)="skipCount = skipCount + 1"
  />`,
})
class HostComponent {
  readonly step = signal<FtueStep>(1);
  nextCount = 0;
  skipCount = 0;
}

describe('FtueCoach', () => {
  afterEach(() => {
    TestBed.resetTestingModule();
  });

  it('renders step badge, keeps overlay pointer-events-none, and emits next/skip', () => {
    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();

    const root: HTMLElement = fixture.nativeElement;
    const overlay = root.querySelector('[data-testid="ftue-coach"]');
    expect(overlay?.classList.contains('pointer-events-none')).toBe(true);
    expect(overlay?.getAttribute('data-ftue-step')).toBe('1');
    expect(root.querySelector('[data-testid="ftue-step-badge"]')?.textContent?.trim()).toBe(
      'Bước 1/3',
    );

    const nextBtn = root.querySelector<HTMLButtonElement>('[data-testid="ftue-next"]');
    const skipBtn = root.querySelector<HTMLButtonElement>('[data-testid="ftue-skip"]');
    nextBtn?.click();
    skipBtn?.click();
    expect(fixture.componentInstance.nextCount).toBe(1);
    expect(fixture.componentInstance.skipCount).toBe(1);

    fixture.componentInstance.step.set(3);
    fixture.detectChanges();
    expect(root.querySelector('[data-testid="ftue-step-badge"]')?.textContent?.trim()).toBe(
      'Bước 3/3',
    );
    expect(nextBtn?.textContent?.trim()).toBe('Xong');
  });
});
