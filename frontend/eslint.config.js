// @ts-check
const eslint = require('@eslint/js');
const { defineConfig } = require('eslint/config');
const tseslint = require('typescript-eslint');
const angular = require('angular-eslint');
const meow = require('./eslint-rules');

const ARENA_TS = 'src/app/arena/**/*.ts';
const REPLAY_SCHEDULER = 'src/app/arena/replay/battle-replay-scheduler.ts';
const APP_TS = 'src/**/*.ts';
const VFX_TS = 'src/app/arena/vfx/**/*.ts';
const AUDIO_TS = 'src/app/audio/**/*.ts';
const AUDIO_HTML = 'src/app/audio/**/*.html';
const GENERATED_API = 'src/app/api/generated/**/*.ts';
const UI_TEXT_ALLOWED_WORDS = ['MeowMeta', 'Dì', 'Tư', 'Round', 'Survival', 'DPS', 'x', 'g'];

module.exports = defineConfig([
  {
    ignores: ['dist/**', '.angular/**', 'eslint-rules/tests/fixtures/**'],
  },
  {
    linterOptions: {
      noInlineConfig: true,
      reportUnusedDisableDirectives: 'error',
    },
  },
  {
    files: ['**/*.ts'],
    extends: [
      eslint.configs.recommended,
      tseslint.configs.recommended,
      tseslint.configs.stylistic,
      angular.configs.tsRecommended,
    ],
    processor: angular.processInlineTemplates,
    plugins: { meow },
    rules: {
      '@angular-eslint/directive-selector': [
        'error',
        { type: 'attribute', prefix: 'mm', style: 'camelCase' },
      ],
      '@angular-eslint/component-selector': [
        'error',
        { type: 'element', prefix: 'mm', style: 'kebab-case' },
      ],
      '@angular-eslint/prefer-on-push-component-change-detection': 'error',
      'meow/no-justification-comments': 'error',
      'meow/no-native-drag': 'error',
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: '@angular/cdk/drag-drop',
              message:
                'CDK DragDrop cannot rotate a held item mid-drag. Build drag/drop/rotate with Pointer Events on the 64px grid plus a floating layer.',
            },
          ],
        },
      ],
    },
  },
  {
    files: [ARENA_TS],
    rules: {
      'meow/no-arena-timers': 'error',
      'meow/no-arena-effect': 'error',
      'meow/no-arena-web-animations': 'error',
    },
  },
  {
    files: [APP_TS],
    ignores: [VFX_TS],
    rules: {
      'meow/canvas-only-in-vfx': 'error',
    },
  },
  {
    files: [APP_TS],
    ignores: [AUDIO_TS],
    rules: {
      'meow/audio-only-in-audio': 'error',
    },
  },
  {
    files: [AUDIO_TS],
    rules: {
      'meow/no-arena-timers': 'error',
    },
  },
  {
    files: [REPLAY_SCHEDULER],
    rules: {
      'meow/no-arena-timers': ['error', { allowAnimationFrame: true }],
    },
  },
  {
    files: [GENERATED_API],
    rules: {
      '@typescript-eslint/consistent-indexed-object-style': 'off',
    },
  },
  {
    files: ['**/*.html'],
    extends: [angular.configs.templateRecommended, angular.configs.templateAccessibility],
    plugins: { meow },
    rules: {
      'meow/no-native-drag': 'error',
      'meow/no-hardcoded-ui-text': ['error', { allowedWords: UI_TEXT_ALLOWED_WORDS }],
    },
  },
  {
    files: ['**/*.html'],
    ignores: [AUDIO_HTML],
    rules: {
      'meow/audio-only-in-audio': 'error',
    },
  },
  {
    files: ['eslint-rules/**/*.js'],
    languageOptions: {
      sourceType: 'commonjs',
      globals: { module: 'writable', require: 'readonly' },
    },
  },
]);
