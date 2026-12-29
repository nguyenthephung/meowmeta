import { ESLint } from 'eslint';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const frontendRoot = fileURLToPath(new URL('../..', import.meta.url));
const eslint = new ESLint({ cwd: frontendRoot });

async function ruleIds(code, filePath) {
  const [result] = await eslint.lintText(code, { filePath });
  return result.messages.map((message) => message.ruleId);
}

const TIMER = 'setTimeout(() => flash(), 60);\n';
const RAF = 'requestAnimationFrame(() => step());\n';
const EFFECT = "import { effect } from '@angular/core';\neffect(() => sync());\n";

describe('eslint.config.js scoping', () => {
  it('bans timers and effect() inside arena/', async () => {
    expect(await ruleIds(TIMER, 'src/app/arena/hud/hp-bar.ts')).toEqual(['meow/no-arena-timers']);
    expect(await ruleIds(EFFECT, 'src/app/arena/hud/hp-bar.ts')).toEqual(['meow/no-arena-effect']);
  });

  it('allows timers and effect() outside arena/', async () => {
    expect(await ruleIds(TIMER, 'src/app/shop/toast.ts')).toEqual([]);
    expect(await ruleIds(EFFECT, 'src/app/shop/toast.ts')).toEqual([]);
  });

  it('bans the Web Animations API inside arena/ only', async () => {
    const animate = 'el.animate([{ opacity: 0 }, { opacity: 1 }], 60);\n';
    const getAnimations = 'document.getAnimations();\n';
    expect(await ruleIds(animate, 'src/app/arena/hud/hp-bar.ts')).toEqual([
      'meow/no-arena-web-animations',
    ]);
    expect(await ruleIds(getAnimations, 'src/app/arena/replay/battle-replay-scheduler.ts')).toEqual(
      ['meow/no-arena-web-animations'],
    );
    expect(await ruleIds(animate, 'src/app/shop/fx/shop-fx.ts')).toEqual([]);
    expect(await ruleIds(getAnimations, 'src/app/shop/fx/shop-fx.ts')).toEqual([]);
  });
  it('lets only the replay scheduler use requestAnimationFrame (N3)', async () => {
    expect(await ruleIds(RAF, 'src/app/arena/replay/battle-replay-scheduler.ts')).toEqual([]);
    expect(await ruleIds(TIMER, 'src/app/arena/replay/battle-replay-scheduler.ts')).toEqual([
      'meow/no-arena-timers',
    ]);
    expect(await ruleIds(RAF, 'src/app/arena/replay/other.ts')).toEqual(['meow/no-arena-timers']);
  });

  it('allows getContext() only in src/app/arena/vfx/ and keeps requestAnimationFrame there banned', async () => {
    const canvas = "document.createElement('canvas').getContext('2d');\n";
    expect(await ruleIds(canvas, 'src/app/arena/vfx/vfx-canvas.ts')).toEqual([]);
    expect(await ruleIds(canvas, 'src/app/arena/arena-screen/arena-screen.ts')).toEqual([
      'meow/canvas-only-in-vfx',
    ]);
    expect(await ruleIds(canvas, 'src/app/shop/fx/shop-fx.ts')).toEqual([
      'meow/canvas-only-in-vfx',
    ]);
    expect(await ruleIds(RAF, 'src/app/arena/vfx/vfx-canvas.ts')).toEqual(['meow/no-arena-timers']);
  });
  it('allows AudioContext only in src/app/audio/ and keeps requestAnimationFrame there banned', async () => {
    const audio = 'const context = new AudioContext();\nvoid context.resume();\n';
    const offline = 'new OfflineAudioContext(1, 8, 44100);\n';
    expect(await ruleIds(audio, 'src/app/audio/sfx.ts')).toEqual([]);
    expect(await ruleIds(audio, 'src/app/arena/arena-screen/arena-screen.ts')).toEqual([
      'meow/audio-only-in-audio',
    ]);
    expect(await ruleIds(offline, 'src/app/shop/shop-screen/shop-screen.ts')).toEqual([
      'meow/audio-only-in-audio',
    ]);
    expect(await ruleIds(RAF, 'src/app/audio/sfx.ts')).toEqual(['meow/no-arena-timers']);
    expect(await ruleIds(RAF, 'src/app/arena/vfx/vfx-canvas.ts')).toEqual(['meow/no-arena-timers']);
  });
  it('allows new Audio() and <audio> only in src/app/audio/', async () => {
    const element = 'void new Audio("assets/audio/sfx/coin.ogg").play();\n';
    const tag = '<audio src="assets/audio/music/shop.ogg"></audio>\n';
    expect(await ruleIds(element, 'src/app/audio/audio-manager.ts')).toEqual([]);
    expect(await ruleIds(element, 'src/app/shop/shop-screen/shop-screen.ts')).toEqual([
      'meow/audio-only-in-audio',
    ]);
    expect(await ruleIds(tag, 'src/app/audio/audio-settings/audio-settings.html')).toEqual([]);
    expect(await ruleIds(tag, 'src/app/shop/hud/hud.html')).toEqual(['meow/audio-only-in-audio']);
  });
  it('rejects CDK drag-drop imports with an instructive message', async () => {
    const [result] = await eslint.lintText(
      "import { CdkDrag } from '@angular/cdk/drag-drop';\nexport { CdkDrag };\n",
      {
        filePath: 'src/app/shop/grid.ts',
      },
    );
    expect(result.messages.map((m) => m.ruleId)).toEqual(['no-restricted-imports']);
    expect(result.messages[0].message).toContain('Pointer Events');
  });

  it('rejects native drag in templates', async () => {
    expect(await ruleIds('<div draggable="true"></div>\n', 'src/app/shop/grid.html')).toEqual([
      'meow/no-native-drag',
    ]);
  });

  it('rejects UI text written in templates but keeps the proper-noun exceptions', async () => {
    expect(await ruleIds('<button>Skip</button>\n', 'src/app/arena/x.html')).toEqual([
      'meow/no-hardcoded-ui-text',
    ]);
    expect(
      await ruleIds('<h1>MeowMeta</h1><p>Round {{ n }} · DPS</p>\n', 'src/app/x.html'),
    ).toEqual([]);
    const inline =
      "import { ChangeDetectionStrategy, Component } from '@angular/core';\n@Component({ selector: 'mm-x', template: '<p>Bỏ qua</p>', changeDetection: ChangeDetectionStrategy.OnPush })\nexport class X {}\n";
    expect(await ruleIds(inline, 'src/app/shop/x.ts')).toEqual(['meow/no-hardcoded-ui-text']);
  });
  it('rejects eslint-disable comments instead of honouring them', async () => {
    const ids = await ruleIds(
      '// eslint-disable-next-line meow/no-arena-timers\nsetTimeout(() => flash(), 60);\n',
      'src/app/arena/hud/hp-bar.ts',
    );
    expect(ids).toContain('meow/no-arena-timers');
  });

  it('requires OnPush components', async () => {
    const component =
      "import { Component } from '@angular/core';\n@Component({ selector: 'mm-x', template: '' })\nexport class X {}\n";
    expect(await ruleIds(component, 'src/app/shop/x.ts')).toEqual([
      '@angular-eslint/prefer-on-push-component-change-detection',
    ]);
  });
});
