import { DOCUMENT, InjectionToken, inject, signal, type Signal } from '@angular/core';

const REDUCE_QUERY = '(prefers-reduced-motion: reduce)';

function viewOf(document: Document): Window {
  const view = document.defaultView;
  if (view === null) throw new Error('prefers-reduced-motion needs a document with a window');
  return view;
}

/** `prefers-reduced-motion: reduce`, read once when first injected. */
export const REDUCED_MOTION = new InjectionToken<Signal<boolean>>('REDUCED_MOTION', {
  providedIn: 'root',
  factory: () => signal(viewOf(inject(DOCUMENT)).matchMedia(REDUCE_QUERY).matches).asReadonly(),
});
