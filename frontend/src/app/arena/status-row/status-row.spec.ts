import { TestBed } from '@angular/core/testing';
import { STATUS_RULES } from '../../i18n/strings.vi';
import type { StatusStacks } from '../replay/replay-frames';
import type { StatusFx } from '../fx/battle-fx';
import { BUFFS, DEBUFFS, StatusRow, rowStatuses } from './status-row';
const NONE: StatusStacks = {
  HASTE: 0,
  EMPOWER: 0,
  REGEN: 0,
  LUCK: 0,
  VAMPIRISM: 0,
  THORNS: 0,
  POISON: 0,
  BURN: 0,
  BLIND: 0,
  COLD: 0,
};
function render(stacks: StatusStacks, fx?: StatusFx): HTMLElement {
  const fixture = TestBed.createComponent(StatusRow);
  if (fx !== undefined) fixture.componentRef.setInput('fx', fx);
  fixture.componentRef.setInput('side', 'LEFT');
  fixture.componentRef.setInput('group', 'Buffs');
  fixture.componentRef.setInput('types', [...BUFFS, ...DEBUFFS]);
  fixture.componentRef.setInput('stacks', stacks);
  fixture.detectChanges();
  return fixture.nativeElement;
}
describe('StatusRow', () => {
  it('gives every shown status a focusable icon and a tooltip with its name, stacks and rule', () => {
    const all = Object.fromEntries(
      Object.keys(NONE).map((type, index) => [type, index + 1]),
    ) as unknown as StatusStacks;
    const root = render(all);
    const icons = [...root.querySelectorAll('[data-testid="status-icon"]')];
    expect(icons).toHaveLength(BUFFS.length + DEBUFFS.length);
    for (const icon of icons) {
      const type = icon.getAttribute('data-status') as keyof StatusStacks;
      expect(icon.getAttribute('tabindex')).toBe('0');
      const tooltip = root.querySelector(`[data-testid="status-tooltip"][data-status="${type}"]`);
      expect(tooltip?.getAttribute('role')).toBe('tooltip');
      expect(
        tooltip?.querySelector('[data-testid="status-tooltip-name"]')?.textContent?.trim(),
      ).toBe(`${type} ×${all[type]}`);
      expect(tooltip?.querySelector('[data-testid="status-tooltip-rule"]')?.textContent).toBe(
        STATUS_RULES[type],
      );
    }
  });
  it('shows no tooltip while no status is up', () => {
    expect(render(NONE).querySelector('[data-testid="status-tooltip"]')).toBeNull();
  });

  it('pops a gained status at 48, 40 then 36px, white and with its stack count nudged up on the first tick', () => {
    const icon = (age: number) =>
      render(
        { ...NONE, HASTE: 2 },
        { popAge: new Map([['HASTE', age]]), expireAge: new Map(), numbers: [] },
      ).querySelector<HTMLElement>('[data-testid="status-icon"]');
    expect([0, 1, 2].map((age) => icon(age)?.dataset['sizePx'])).toEqual(['48', '40', '36']);
    expect([0, 1, 2].map((age) => icon(age)?.dataset['pop'])).toEqual(['0', '1', '2']);
    expect(icon(0)?.querySelector('img')?.style.filter).toBe('brightness(0) invert(1)');
    expect(icon(1)?.querySelector('img')?.style.filter).toBe('');
    expect(
      icon(0)?.querySelector<HTMLElement>('[data-testid="status-stacks"]')?.style.translate,
    ).toBe('0px -2px');
    const resting = render({ ...NONE, HASTE: 2 }).querySelector<HTMLElement>(
      '[data-testid="status-icon"]',
    );
    expect(resting?.dataset['pop']).toBeUndefined();
    expect(resting?.dataset['sizePx']).toBe('32');
  });

  it('keeps a status that lost its last stack for 2 ticks, shrinking 24 then 16px with no stack count', () => {
    const expireAge = new Map([['HASTE', 1]] as const);
    expect(rowStatuses(BUFFS, { ...NONE, LUCK: 1 }, expireAge)).toEqual(['HASTE', 'LUCK']);
    expect(rowStatuses(BUFFS, { ...NONE, LUCK: 1 }, new Map())).toEqual(['LUCK']);
    const icon = (age: number) =>
      render(NONE, {
        popAge: new Map(),
        expireAge: new Map([['HASTE', age]]),
        numbers: [],
      }).querySelector<HTMLElement>('[data-testid="status-icon"]');
    expect([0, 1].map((age) => icon(age)?.dataset['sizePx'])).toEqual(['24', '16']);
    expect(icon(0)?.dataset['expiring']).toBe('true');
    expect(icon(0)?.querySelector('[data-testid="status-stacks"]')).toBeNull();
  });

  it('floats a StatusTicked number in the colour of its status beside the icon', () => {
    const root = render(
      { ...NONE, BURN: 3, REGEN: 1 },
      {
        popAge: new Map(),
        expireAge: new Map(),
        numbers: [
          { key: 4, status: 'BURN', amount: 6, age: 2 },
          { key: 5, status: 'REGEN', amount: 2, age: 0 },
        ],
      },
    );
    const numbers = [...root.querySelectorAll<HTMLElement>('[data-testid="status-number"]')];
    expect(numbers.map((number) => [number.dataset['status'], number.textContent?.trim()])).toEqual(
      [
        ['REGEN', '+2'],
        ['BURN', '6'],
      ],
    );
    expect(numbers.map((number) => number.style.top)).toEqual(['0px', '-8px']);
    expect(numbers.every((number) => number.dataset['fx'] === 'status-number')).toBe(true);
  });
});
