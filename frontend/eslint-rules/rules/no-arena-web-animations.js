'use strict';
const WEB_ANIMATION_METHODS = new Set(['animate', 'getAnimations']);
function memberName(callee) {
  if (callee.type !== 'MemberExpression') {
    return undefined;
  }
  if (!callee.computed && callee.property.type === 'Identifier') {
    return callee.property.name;
  }
  if (callee.computed && callee.property.type === 'Literal') {
    return String(callee.property.value);
  }
  return undefined;
}
module.exports = {
  meta: {
    type: 'problem',
    docs: {
      description:
        'Drive arena animation through BattleReplayScheduler instead of the Web Animations API.',
    },
    schema: [],
    messages: {
      webAnimation:
        '.{{name}}() is banned in arena/. Web Animations run on the browser clock and drift from the replay at 1x/2x/4x/Skip. Derive animation state from BattleReplayScheduler ticks with computed() and bind it to CSS.',
    },
  },
  create(context) {
    return {
      CallExpression(node) {
        const name = memberName(node.callee);
        if (name !== undefined && WEB_ANIMATION_METHODS.has(name)) {
          context.report({ node, messageId: 'webAnimation', data: { name } });
        }
      },
    };
  },
};
