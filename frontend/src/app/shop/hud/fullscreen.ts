export interface FullscreenHost {
  readonly fullscreenElement: Element | null;
  readonly documentElement: Pick<HTMLElement, 'requestFullscreen'>;
  exitFullscreen(): Promise<void>;
}

export type FullscreenToggle =
  | { readonly kind: 'ENTERED' }
  | { readonly kind: 'EXITED' }
  | { readonly kind: 'REFUSED'; readonly reason: string };

function refused(error: unknown): FullscreenToggle {
  return { kind: 'REFUSED', reason: error instanceof Error ? error.message : String(error) };
}

export function toggleFullscreen(host: FullscreenHost): Promise<FullscreenToggle> {
  const request =
    host.fullscreenElement === null
      ? host.documentElement.requestFullscreen().then((): FullscreenToggle => ({ kind: 'ENTERED' }))
      : host.exitFullscreen().then((): FullscreenToggle => ({ kind: 'EXITED' }));
  return request.catch(refused);
}
