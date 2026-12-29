'use strict';
const AUDIO_GLOBALS = new Set([
  'AudioContext',
  'OfflineAudioContext',
  'webkitAudioContext',
  'HTMLAudioElement',
]);
const AUDIO_ELEMENT = 'Audio';
const AUDIO_TAG = 'audio';
module.exports = {
  meta: {
    type: 'problem',
    docs: {
      description: 'Keep Web Audio and audio elements in src/app/audio/ (GDD 7.1.1 "Âm thanh").',
    },
    schema: [],
    messages: {
      audio:
        '{{name}} is only allowed in src/app/audio/. Play sounds through AudioManager (GDD 7.1.1 "Âm thanh").',
    },
  },
  create(context) {
    const report = (node, name) => context.report({ node, messageId: 'audio', data: { name } });
    return {
      Identifier(node) {
        if (AUDIO_GLOBALS.has(node.name)) report(node, node.name);
      },
      NewExpression(node) {
        const { callee } = node;
        const constructorName =
          callee.type === 'MemberExpression' && callee.property.type === 'Identifier'
            ? callee.property.name
            : callee.name;
        if (constructorName === AUDIO_ELEMENT) report(node, `new ${AUDIO_ELEMENT}()`);
      },
      Element(node) {
        if (node.name === AUDIO_TAG) report(node, `<${AUDIO_TAG}>`);
      },
    };
  },
};
