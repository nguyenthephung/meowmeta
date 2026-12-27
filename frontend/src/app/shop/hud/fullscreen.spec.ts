import { toggleFullscreen, type FullscreenHost } from './fullscreen';

function host(options: {
  readonly active: boolean;
  readonly request?: () => Promise<void>;
  readonly exit?: () => Promise<void>;
}): FullscreenHost & { readonly calls: string[] } {
  const calls: string[] = [];
  return {
    calls,
    fullscreenElement: options.active ? ({} as Element) : null,
    documentElement: {
      requestFullscreen: () => {
        calls.push('request');
        return (options.request ?? (() => Promise.resolve()))();
      },
    },
    exitFullscreen: () => {
      calls.push('exit');
      return (options.exit ?? (() => Promise.resolve()))();
    },
  };
}

describe('toggleFullscreen', () => {
  it('asks the root element for fullscreen when nothing is fullscreen', async () => {
    const page = host({ active: false });
    expect(await toggleFullscreen(page)).toEqual({ kind: 'ENTERED' });
    expect(page.calls).toEqual(['request']);
  });

  it('leaves fullscreen when an element is already fullscreen', async () => {
    const page = host({ active: true });
    expect(await toggleFullscreen(page)).toEqual({ kind: 'EXITED' });
    expect(page.calls).toEqual(['exit']);
  });

  it('reports a refused request with the browser reason instead of throwing', async () => {
    const page = host({
      active: false,
      request: () => Promise.reject(new TypeError('Permissions check failed')),
    });
    expect(await toggleFullscreen(page)).toEqual({
      kind: 'REFUSED',
      reason: 'Permissions check failed',
    });
  });

  it('reports a refused exit the same way', async () => {
    const page = host({ active: true, exit: () => Promise.reject(new TypeError('Not active')) });
    expect(await toggleFullscreen(page)).toEqual({ kind: 'REFUSED', reason: 'Not active' });
  });
});
