'use strict';

module.exports = {
  meta: { name: 'eslint-plugin-meow' },
  rules: {
    'no-arena-timers': require('./rules/no-arena-timers'),
    'no-arena-effect': require('./rules/no-arena-effect'),
    'no-justification-comments': require('./rules/no-justification-comments'),
    'no-native-drag': require('./rules/no-native-drag'),
  },
};
