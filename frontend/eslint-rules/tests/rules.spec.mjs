import { createRequire } from 'node:module';
import { RuleTester } from 'eslint';
import tseslint from 'typescript-eslint';
import { afterAll, describe, it } from 'vitest';

const require = createRequire(import.meta.url);
const meow = require('../index.js');
const templateParser = require('@angular-eslint/template-parser');

RuleTester.describe = describe;
RuleTester.it = it;
RuleTester.itOnly = it.only;
RuleTester.afterAll = afterAll;

const ts = new RuleTester({ languageOptions: { parser: tseslint.parser } });
const html = new RuleTester({ languageOptions: { parser: templateParser } });

ts.run('meow/no-arena-timers', meow.rules['no-arena-timers'], {
  valid: [
    'scheduler.onTick(tick => render(tick));',
    'const setTimeoutMs = 60;',
    { code: 'requestAnimationFrame(step);', options: [{ allowAnimationFrame: true }] },
  ],
  invalid: [
    {
      code: 'setTimeout(() => hit(), 60);',
      errors: [{ messageId: 'timer', data: { name: 'setTimeout' } }],
    },
    {
      code: 'window.setInterval(tick, 100);',
      errors: [{ messageId: 'timer', data: { name: 'setInterval' } }],
    },
    {
      code: 'globalThis.requestAnimationFrame(step);',
      errors: [{ messageId: 'timer', data: { name: 'requestAnimationFrame' } }],
    },
    {
      code: 'setTimeout(flash, 60);',
      options: [{ allowAnimationFrame: true }],
      errors: [{ messageId: 'timer', data: { name: 'setTimeout' } }],
    },
  ],
});

ts.run('meow/canvas-only-in-vfx', meow.rules['canvas-only-in-vfx'], {
  valid: ['const context = vfx.context;', 'getContext();', 'canvas[name]();'],
  invalid: [
    {
      code: "canvas.getContext('2d');",
      errors: [{ messageId: 'canvas' }],
    },
    {
      code: "document.querySelector('canvas')['getContext']('webgl');",
      errors: [{ messageId: 'canvas' }],
    },
    {
      code: "new OffscreenCanvas(8, 8).getContext('2d');",
      errors: [{ messageId: 'canvas' }],
    },
  ],
});
ts.run('meow/audio-only-in-audio', meow.rules['audio-only-in-audio'], {
  valid: [
    'sfx.shop("COIN");',
    'const audio = new AudioManager();',
    'const Audio = 1;',
    'const canvas = document.createElement("canvas");',
    'const label = renderer.createText("audio");',
  ],
  invalid: [
    {
      code: 'const audio = new Audio();',
      errors: [{ messageId: 'audio', data: { name: 'new Audio()' } }],
    },
    {
      code: 'new window.Audio("assets/audio/sfx/coin.ogg").play();',
      errors: [{ messageId: 'audio', data: { name: 'new Audio()' } }],
    },
    {
      code: 'const player = document.createElement("audio");',
      errors: [{ messageId: 'audio', data: { name: "createElement('audio')" } }],
    },
    {
      code: 'const player = document.createElement(`audio`);',
      errors: [{ messageId: 'audio', data: { name: "createElement('audio')" } }],
    },
    {
      code: 'this.document.createElement("AUDIO").play();',
      errors: [{ messageId: 'audio', data: { name: "createElement('audio')" } }],
    },
    {
      code: 'document.createElementNS("http://www.w3.org/1999/xhtml", "audio");',
      errors: [{ messageId: 'audio', data: { name: "createElementNS('audio')" } }],
    },
    {
      code: 'const player: HTMLAudioElement = element;',
      errors: [{ messageId: 'audio', data: { name: 'HTMLAudioElement' } }],
    },
    {
      code: 'const context = new AudioContext();',
      errors: [{ messageId: 'audio', data: { name: 'AudioContext' } }],
    },
    {
      code: 'new window.OfflineAudioContext(1, 8, 44100);',
      errors: [{ messageId: 'audio', data: { name: 'OfflineAudioContext' } }],
    },
    {
      code: 'const Context = globalThis.webkitAudioContext;',
      errors: [{ messageId: 'audio', data: { name: 'webkitAudioContext' } }],
    },
  ],
});
ts.run('meow/no-arena-effect', meow.rules['no-arena-effect'], {
  valid: [
    "import { computed } from '@angular/core'; const hp = computed(() => 1);",
    "import { effect } from './local-effect'; effect();",
  ],
  invalid: [
    {
      code: "import { effect } from '@angular/core'; effect(() => sync());",
      errors: [{ messageId: 'effect', data: { name: 'effect' } }],
    },
    {
      code: "import { effect as watch } from '@angular/core'; watch(() => sync());",
      errors: [{ messageId: 'effect', data: { name: 'effect' } }],
    },
    {
      code: "import { afterRenderEffect } from '@angular/core'; afterRenderEffect(() => paint());",
      errors: [{ messageId: 'effect', data: { name: 'afterRenderEffect' } }],
    },
  ],
});

ts.run('meow/no-arena-web-animations', meow.rules['no-arena-web-animations'], {
  valid: [
    'scheduler.onTick(tick => render(tick));',
    'animate(frames);',
    'const animate = el.animate;',
    'el[animate](frames);',
  ],
  invalid: [
    {
      code: "el['animate'](frames);",
      errors: [{ messageId: 'webAnimation', data: { name: 'animate' } }],
    },
    {
      code: 'el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 60 });',
      errors: [{ messageId: 'webAnimation', data: { name: 'animate' } }],
    },
    {
      code: 'host.nativeElement?.animate(frames, 120);',
      errors: [{ messageId: 'webAnimation', data: { name: 'animate' } }],
    },
    {
      code: 'document.getAnimations().forEach(a => a.cancel());',
      errors: [{ messageId: 'webAnimation', data: { name: 'getAnimations' } }],
    },
    {
      code: 'el.getAnimations({ subtree: true });',
      errors: [{ messageId: 'webAnimation', data: { name: 'getAnimations' } }],
    },
  ],
});
ts.run('meow/no-justification-comments', meow.rules['no-justification-comments'], {
  valid: [
    '// Pointer capture is required by Safari for pointermove outside the element.\nconst a = 1;',
    'const temporaryBuffer = []; const hackathon = "x";',
  ],
  invalid: [
    {
      code: '// HACK: skip hitstop\nconst a = 1;',
      errors: [{ messageId: 'justification', data: { word: 'HACK' } }],
    },
    {
      code: '/* workaround for drift */ const a = 1;',
      errors: [{ messageId: 'justification', data: { word: 'workaround' } }],
    },
    {
      code: '// fine for now\nconst a = 1;',
      errors: [{ messageId: 'justification', data: { word: 'for now' } }],
    },
    {
      code: '/**\n * Temporary clamp.\n */\nconst a = 1;',
      errors: [{ messageId: 'justification', data: { word: 'Temporary' } }],
    },
  ],
});

ts.run('meow/no-native-drag (TypeScript)', meow.rules['no-native-drag'], {
  valid: [
    "el.addEventListener('pointerdown', onDown);",
    "class A { @HostListener('pointermove') move() {} }",
  ],
  invalid: [
    {
      code: "el.addEventListener('dragstart', onDrag);",
      errors: [{ messageId: 'nativeDrag', data: { name: 'dragstart' } }],
    },
    {
      code: "class A { @HostListener('drop', ['$event']) onDrop() {} }",
      errors: [{ messageId: 'nativeDrag', data: { name: "@HostListener('drop')" } }],
    },
    {
      code: "class A { @HostListener('document:dragover') over() {} }",
      errors: [{ messageId: 'nativeDrag', data: { name: "@HostListener('document:dragover')" } }],
    },
  ],
});

html.run('meow/audio-only-in-audio (template)', meow.rules['audio-only-in-audio'], {
  valid: ['<mm-sfx-toggle />', '<button type="button">Audio</button>'],
  invalid: [
    {
      code: '<audio src="assets/audio/music/shop.ogg" autoplay></audio>',
      errors: [{ messageId: 'audio', data: { name: '<audio>' } }],
    },
  ],
});
html.run('meow/no-native-drag (template)', meow.rules['no-native-drag'], {
  valid: ['<div (pointerdown)="grab($event)" (pointerup)="release()"></div>'],
  invalid: [
    {
      code: '<div draggable="true"></div>',
      errors: [{ messageId: 'nativeDrag', data: { name: 'draggable' } }],
    },
    {
      code: '<div [draggable]="canDrag"></div>',
      errors: [{ messageId: 'nativeDrag', data: { name: '[draggable]' } }],
    },
    {
      code: '<div (dragstart)="a()" (drop)="b()"></div>',
      errors: [
        { messageId: 'nativeDrag', data: { name: '(dragstart)' } },
        { messageId: 'nativeDrag', data: { name: '(drop)' } },
      ],
    },
  ],
});
const ALLOWED_WORDS = [{ allowedWords: ['MeowMeta', 'Round', 'DPS', 'x', 'g'] }];
html.run('meow/no-hardcoded-ui-text', meow.rules['no-hardcoded-ui-text'], {
  valid: [
    { code: '<button>{{ text.skip }}</button>', options: ALLOWED_WORDS },
    { code: '<h1>MeowMeta</h1><span>Round {{ round }}</span>', options: ALLOWED_WORDS },
    { code: '<span>{{ price }}g · {{ speed }}x</span><b>→ ★ ×{{ n }}</b>', options: ALLOWED_WORDS },
    {
      code: '<img alt="" [attr.aria-label]="text.close" [title]="item.name" />',
      options: ALLOWED_WORDS,
    },
    {
      code: '<div [class.on]="side === \'LEFT\'" data-testid="hud-round"></div>',
      options: ALLOWED_WORDS,
    },
  ],
  invalid: [
    {
      code: '<button>Skip</button>',
      options: ALLOWED_WORDS,
      errors: [{ messageId: 'hardcodedText', data: { text: 'Skip' } }],
    },
    {
      code: '<p>Bỏ Run hiện tại? Round {{ round }} sẽ mất.</p>',
      options: ALLOWED_WORDS,
      errors: [
        { messageId: 'hardcodedText', data: { text: 'Bỏ Run hiện tại? Round' } },
        { messageId: 'hardcodedText', data: { text: 'sẽ mất.' } },
      ],
    },
    {
      code: "<span>{{ on ? 'Bật' : 'Tắt' }}</span>",
      options: ALLOWED_WORDS,
      errors: [
        { messageId: 'hardcodedText', data: { text: 'Bật' } },
        { messageId: 'hardcodedText', data: { text: 'Tắt' } },
      ],
    },
    {
      code: '<img alt="Bát cá khô" />',
      options: ALLOWED_WORDS,
      errors: [{ messageId: 'hardcodedText', data: { text: 'Bát cá khô' } }],
    },
    {
      code: '<div [attr.aria-label]="\'Tim \' + hearts"></div>',
      options: ALLOWED_WORDS,
      errors: [{ messageId: 'hardcodedText', data: { text: 'Tim' } }],
    },
    {
      code: '<button title="Open Log"></button>',
      errors: [{ messageId: 'hardcodedText', data: { text: 'Open Log' } }],
    },
  ],
});
