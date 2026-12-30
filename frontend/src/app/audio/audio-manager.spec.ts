import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AUDIO_CONTEXT_FACTORY, AudioManager, MANIFEST_URL } from './audio-manager';
import { AUDIO_STORAGE_KEY, LEGACY_SFX_STORAGE_KEY, isVolume } from './audio-settings';
import { synthManifest, withoutCue } from './testing/manifest-fixture';

async function settled(): Promise<void> {
  await new Promise<void>((resolve) => queueMicrotask(resolve));
  await new Promise<void>((resolve) => queueMicrotask(resolve));
}

describe('AudioManager', () => {
  let contexts: number;

  beforeEach(() => {
    localStorage.clear();
    contexts = 0;
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: AUDIO_CONTEXT_FACTORY,
          useValue: () => {
            contexts += 1;
            throw new Error('no AudioContext may be created in this test');
          },
        },
      ],
    });
  });

  const manifestRequest = () => TestBed.inject(HttpTestingController).expectOne(MANIFEST_URL);

  it('reads the manifest once and creates no AudioContext before a gesture', async () => {
    const audio = TestBed.inject(AudioManager);
    expect(audio.manifest().kind).toBe('LOADING');
    manifestRequest().flush(synthManifest());
    await settled();
    expect(audio.manifest().kind).toBe('OK');
    expect(audio.brokenReason()).toBeUndefined();
    expect(contexts).toBe(0);
    TestBed.inject(HttpTestingController).verify();
  });

  it('reports a manifest that misses a cue id and never opens audio, even after a gesture', async () => {
    const audio = TestBed.inject(AudioManager);
    manifestRequest().flush(withoutCue(synthManifest(), 'sfx.misplace'));
    await settled();
    document.dispatchEvent(new Event('pointerdown'));
    expect(audio.brokenReason()).toContain('sfx.misplace');
    expect(contexts).toBe(0);
    expect(audio.channelOutput('sfx')).toBeUndefined();
  });

  it('reports a manifest that cannot be fetched', async () => {
    const audio = TestBed.inject(AudioManager);
    manifestRequest().flush('missing', { status: 404, statusText: 'Not Found' });
    await settled();
    expect(audio.brokenReason()).toBe('không tải được file');
  });

  it('writes every change to meowmeta.audio.v1 at once', () => {
    const audio = TestBed.inject(AudioManager);
    const volume = 20;
    if (!isVolume(volume)) throw new Error('20 is a volume');
    audio.setVolume('music', volume);
    audio.toggleChannel('voice');
    audio.toggleMaster();
    expect(JSON.parse(localStorage.getItem(AUDIO_STORAGE_KEY) ?? '')).toEqual({
      masterMuted: true,
      channels: {
        music: { volume: 20, muted: false },
        sfx: { volume: 80, muted: false },
        voice: { volume: 80, muted: true },
      },
    });
    expect(audio.masterMuted()).toBe(true);
  });

  it('starts master muted from the old meowmeta.sfx = "off" and drops that key', () => {
    localStorage.setItem(LEGACY_SFX_STORAGE_KEY, 'off');
    expect(TestBed.inject(AudioManager).masterMuted()).toBe(true);
    expect(localStorage.getItem(LEGACY_SFX_STORAGE_KEY)).toBeNull();
  });
});
