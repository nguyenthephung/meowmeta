import { TestBed } from '@angular/core/testing';
import { STATUS_RULES } from '../../i18n/strings.vi';
import type { StatusStacks } from '../replay/replay-frames';
import { BUFFS, DEBUFFS, StatusRow } from './status-row';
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
function render(stacks: StatusStacks): HTMLElement {
  const fixture = TestBed.createComponent(StatusRow);
  fixture.componentRef.setInput('side', 'LEFT');
  fixture.componentRef.setInput('label', 'Buffs');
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
});
