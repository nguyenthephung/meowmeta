'use strict';
const AUDIO_CONTEXTS = new Set(['AudioContext', 'OfflineAudioContext', 'webkitAudioContext']);
module.exports = {
  meta: {
    type: 'problem',
    docs: {
      description: 'Keep Web Audio in src/app/audio/ (GDD 7.1 "Web Audio SFX").',
    },
    schema: [],
    messages: {
      audio:
        '{{name}} is only allowed in src/app/audio/. Play sounds through the Sfx service (GDD 7.1 "Web Audio SFX").',
    },
  },
  create(context) {
    return {
      Identifier(node) {
        if (AUDIO_CONTEXTS.has(node.name)) {
          context.report({ node, messageId: 'audio', data: { name: node.name } });
        }
      },
    };
  },
};
