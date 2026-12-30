'use strict';
const GET_CONTEXT = 'getContext';
function calledName(callee) {
  if (callee.type !== 'MemberExpression') return undefined;
  if (!callee.computed && callee.property.type === 'Identifier') return callee.property.name;
  if (callee.computed && callee.property.type === 'Literal') return callee.property.value;
  return undefined;
}
module.exports = {
  meta: {
    type: 'problem',
    docs: {
      description: 'Keep Canvas drawing in src/app/arena/vfx/ (GDD 7.1.1 "Lớp FX").',
    },
    schema: [],
    messages: {
      canvas:
        'getContext() is only allowed in src/app/arena/vfx/. The one Canvas of the game is the Battle VFX canvas (GDD 7.1 "Canvas VFX theo hệ"); every other effect is DOM, CSS or Web Animations.',
    },
  },
  create(context) {
    return {
      CallExpression(node) {
        if (calledName(node.callee) === GET_CONTEXT) context.report({ node, messageId: 'canvas' });
      },
    };
  },
};
