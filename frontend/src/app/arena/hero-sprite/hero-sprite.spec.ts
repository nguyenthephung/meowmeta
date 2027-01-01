import { TestBed } from '@angular/core/testing';
import type { ClassCode, Side } from '../../api/contract';
import { HeroSprite } from './hero-sprite';

function render(classCode: ClassCode, side: Side): HTMLElement {
  const fixture = TestBed.createComponent(HeroSprite);
  fixture.componentRef.setInput('classCode', classCode);
  fixture.componentRef.setInput('side', side);
  fixture.componentRef.setInput('name', `Bạn · ${classCode}`);
  fixture.detectChanges();
  return fixture.nativeElement;
}

describe('HeroSprite', () => {
  it.each<ClassCode>(['CHAOS', 'RICH', 'EMO', 'TECH'])(
    'draws the %s full-body hero at 160×240',
    (classCode) => {
      const image = render(classCode, 'LEFT').querySelector('img');
      expect(image?.getAttribute('src')).toBe(`assets/sprites/heroes/${classCode}.webp`);
      expect([image?.getAttribute('width'), image?.getAttribute('height')]).toEqual(['160', '240']);
      expect(image?.getAttribute('alt')).toBe(`Bạn · ${classCode}`);
    },
  );

  it('marks the side on the host so the right hero can face left', () => {
    expect(render('EMO', 'LEFT').getAttribute('data-side')).toBe('LEFT');
    expect(render('EMO', 'RIGHT').getAttribute('data-side')).toBe('RIGHT');
  });
});
