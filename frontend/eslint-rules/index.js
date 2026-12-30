'use strict';

module.exports = {
  meta: { name: 'eslint-plugin-meow' },
  rules: {
    'no-arena-timers': require('./rules/no-arena-timers'),
    'no-arena-effect': require('./rules/no-arena-effect'),
    'no-arena-web-animations': require('./rules/no-arena-web-animations'),
    'no-justification-comments': require('./rules/no-justification-comments'),
    'no-native-drag': require('./rules/no-native-drag'),
    'no-hardcoded-ui-text': require('./rules/no-hardcoded-ui-text'),
    'canvas-only-in-vfx': require('./rules/canvas-only-in-vfx'),
    'audio-only-in-audio': require('./rules/audio-only-in-audio'),
  },
};
