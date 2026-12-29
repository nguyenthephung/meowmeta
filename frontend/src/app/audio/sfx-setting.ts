export type SfxSetting = 'on' | 'off';
export const SFX_STORAGE_KEY = 'meowmeta.sfx';

export function parseSfxSetting(stored: string | null): SfxSetting {
  return stored === 'off' ? 'off' : 'on';
}
