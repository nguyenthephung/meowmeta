const TACTILE = '.btn-pixel, [data-tactile]';
const PRIMARY_BUTTON = 0;
const PRESS_KEYS: ReadonlySet<string> = new Set(['Enter', ' ']);
const VIBRATE_MS = 8;
const BOUNCE = 'tactile-bounce';
function tactileAt(target: EventTarget | null): HTMLElement | undefined {
  if (!(target instanceof Element)) return undefined;
  const found = target.closest<HTMLElement>(TACTILE);
  return found === null || found.matches(':disabled') ? undefined : found;
}
export function installTactile(
  document: Document,
  reducedMotion: () => boolean,
  onPress: () => void,
): () => void {
  let pressed: HTMLElement | undefined;
  const press = (element: HTMLElement) => {
    if (pressed !== undefined) release();
    pressed = element;
    delete element.dataset['released'];
    element.dataset['pressed'] = '';
    onPress();
    const navigator = document.defaultView?.navigator;
    if (typeof navigator?.vibrate === 'function') navigator.vibrate(VIBRATE_MS);
  };
  const release = () => {
    const element = pressed;
    if (element === undefined) return;
    pressed = undefined;
    delete element.dataset['pressed'];
    if (!reducedMotion()) element.dataset['released'] = '';
  };
  const onPointerDown = (event: PointerEvent) => {
    if (event.button !== PRIMARY_BUTTON) return;
    const element = tactileAt(event.target);
    if (element !== undefined) press(element);
  };
  const onPointerOut = (event: PointerEvent) => {
    if (pressed === undefined || !(event.target instanceof Node)) return;
    if (!pressed.contains(event.target)) return;
    const related = event.relatedTarget;
    if (!(related instanceof Node && pressed.contains(related))) release();
  };
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.repeat || !PRESS_KEYS.has(event.key)) return;
    const element = tactileAt(event.target);
    if (element !== undefined) press(element);
  };
  const onKeyUp = (event: KeyboardEvent) => {
    if (PRESS_KEYS.has(event.key)) release();
  };
  const onAnimationEnd = (event: AnimationEvent) => {
    if (event.animationName !== BOUNCE || !(event.target instanceof Element)) return;
    const bounced = event.target.closest<HTMLElement>('[data-released]');
    if (bounced !== null) delete bounced.dataset['released'];
  };
  const listening = new AbortController();
  const options = { capture: true, signal: listening.signal };
  document.addEventListener('pointerdown', onPointerDown, options);
  document.addEventListener('pointerup', release, options);
  document.addEventListener('pointercancel', release, options);
  document.addEventListener('pointerout', onPointerOut, options);
  document.addEventListener('keydown', onKeyDown, options);
  document.addEventListener('keyup', onKeyUp, options);
  document.addEventListener('animationend', onAnimationEnd, options);
  return () => listening.abort();
}
