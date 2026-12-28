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
