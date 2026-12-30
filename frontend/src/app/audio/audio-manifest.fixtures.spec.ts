import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { readAudioManifest } from './audio-manifest';

const FIXTURES = join(process.cwd(), '../tools/tests/fixtures/audio-manifest');

function fixtures(verdict: 'valid' | 'invalid'): [string, unknown][] {
  const directory = join(FIXTURES, verdict);
  return readdirSync(directory)
    .filter((name) => name.endsWith('.json'))
    .map((name): [string, unknown] => [
      name,
      JSON.parse(readFileSync(join(directory, name), 'utf8')),
    ]);
}

describe('the audio manifest fixtures shared with tools/tests/test_audio_manifest.py', () => {
  it('finds fixtures in both directories', () => {
    expect(fixtures('valid').length).toBeGreaterThan(0);
    expect(fixtures('invalid').length).toBeGreaterThan(0);
  });

  it.each(fixtures('valid'))('parses valid/%s', (_, json) => {
    expect(readAudioManifest(json)).toMatchObject({ kind: 'OK' });
  });

  it.each(fixtures('invalid'))('rejects invalid/%s', (_, json) => {
    expect(readAudioManifest(json).kind).toBe('BROKEN');
  });
});
