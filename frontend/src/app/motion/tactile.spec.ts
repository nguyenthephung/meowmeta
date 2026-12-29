import { installTactile } from './tactile';
function button(html: string): HTMLButtonElement {
  document.body.innerHTML = html;
  const found = document.querySelector('button');
  if (found === null) throw new Error('no button in the fixture');
  return found;
}
function press(target: Element, type: string, init: PointerEventInit = {}): void {
  target.dispatchEvent(new PointerEvent(type, { bubbles: true, button: 0, ...init }));
}
function key(target: Element, type: 'keydown' | 'keyup', name: string): void {
  target.dispatchEvent(new KeyboardEvent(type, { bubbles: true, key: name }));
}
describe('installTactile', () => {
  let uninstall: () => void;
  let vibrate: ReturnType<typeof vi.fn>;
  let onPress: ReturnType<typeof vi.fn<() => void>>;
  beforeEach(() => {
    vibrate = vi.fn(() => true);
    onPress = vi.fn<() => void>();
    Object.defineProperty(navigator, 'vibrate', { configurable: true, value: vibrate });
    uninstall = installTactile(document, () => false, onPress);
  });
  afterEach(() => {
    uninstall();
    document.body.innerHTML = '';
  });
  it('presses a btn-pixel on pointerdown, before any click, and vibrates 8ms once', () => {
    const target = button('<button class="btn-pixel"><span>FIGHT!</span></button>');
    press(target.querySelector('span') ?? target, 'pointerdown');
    expect(target.dataset['pressed']).toBe('');
    expect(vibrate).toHaveBeenCalledExactlyOnceWith(8);
    expect(onPress).toHaveBeenCalledOnce();
  });
  it('springs back on pointerup, pointercancel or the pointer leaving the button', () => {
    const target = button('<button class="btn-pixel">Roll</button>');
    for (const release of ['pointerup', 'pointercancel']) {
      press(target, 'pointerdown');
      press(target, release);
      expect(target.dataset['pressed'], release).toBeUndefined();
      expect(target.dataset['released'], release).toBe('');
    }
    press(target, 'pointerdown');
    press(target, 'pointerout', { relatedTarget: document.body });
    expect(target.dataset['pressed']).toBeUndefined();
  });
  it('stays pressed while the pointer moves between parts of the same button', () => {
    const target = button('<button class="btn-pixel"><img alt="" /><span>Log</span></button>');
    press(target, 'pointerdown');
    press(target, 'pointerout', { relatedTarget: target.querySelector('span') });
    expect(target.dataset['pressed']).toBe('');
  });
  it('presses on Enter or Space while focused and releases on keyup', () => {
    const target = button('<button class="btn-pixel">Đóng</button>');
    for (const name of ['Enter', ' ']) {
      key(target, 'keydown', name);
      expect(target.dataset['pressed'], name).toBe('');
      key(target, 'keyup', name);
      expect(target.dataset['pressed'], name).toBeUndefined();
    }
    key(target, 'keydown', 'r');
    expect(target.dataset['pressed']).toBeUndefined();
  });
  it('keeps an Enter press while the pointer leaves some other element', () => {
    document.body.innerHTML =
      '<div id="elsewhere"></div><button class="btn-pixel">Công thức</button>';
    const target = document.querySelector('button');
    const elsewhere = document.getElementById('elsewhere');
    if (target === null || elsewhere === null) throw new Error('fixture missing');
    key(target, 'keydown', 'Enter');
    press(elsewhere, 'pointerout', { relatedTarget: document.body });
    expect(target.dataset['pressed']).toBe('');
  });
  it('never presses a disabled button or with a non-primary button', () => {
    const target = button('<button class="btn-pixel" disabled>FIGHT!</button>');
    press(target, 'pointerdown');
    key(target, 'keydown', 'Enter');
    expect(target.dataset['pressed']).toBeUndefined();
    const enabled = button('<button class="btn-pixel">FIGHT!</button>');
    press(enabled, 'pointerdown', { button: 2 });
    expect(enabled.dataset['pressed']).toBeUndefined();
    expect(vibrate).not.toHaveBeenCalled();
  });
  it('presses the rope, which opts in with data-tactile', () => {
    const rope = button('<button class="roll-rope" data-tactile>Bày lại</button>');
    press(rope, 'pointerdown');
    expect(rope.dataset['pressed']).toBe('');
  });
  it('presses a button that stops its own pointerdown from bubbling', () => {
    const target = button('<button class="btn-pixel">Reserve</button>');
    target.addEventListener('pointerdown', (event) => event.stopPropagation());
    press(target, 'pointerdown');
    expect(target.dataset['pressed']).toBe('');
  });
  it('ignores elements that are not tactile', () => {
    const plain = button('<button>plain</button>');
    press(plain, 'pointerdown');
    expect(plain.dataset['pressed']).toBeUndefined();
  });
  it('skips the bounce under reduced motion but still presses', () => {
    uninstall();
    uninstall = installTactile(
      document,
      () => true,
      () => undefined,
    );
    const target = button('<button class="btn-pixel">Roll</button>');
    press(target, 'pointerdown');
    expect(target.dataset['pressed']).toBe('');
    press(target, 'pointerup');
    expect(target.dataset['released']).toBeUndefined();
  });
  it('presses without vibrating where navigator.vibrate does not exist', () => {
    Reflect.deleteProperty(navigator, 'vibrate');
    const target = button('<button class="btn-pixel">Roll</button>');
    press(target, 'pointerdown');
    expect(target.dataset['pressed']).toBe('');
  });
});
