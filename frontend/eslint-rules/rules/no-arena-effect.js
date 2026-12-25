'use strict';

const ANGULAR_CORE = '@angular/core';
const BANNED_EXPORTS = new Set(['effect', 'afterRenderEffect']);

module.exports = {
  meta: {
    type: 'problem',
    docs: {
      description: 'Express derived arena state with computed() instead of effect().',
    },
    schema: [],
    messages: {
      effect:
        '{{name}}() is banned in arena/. Derive replay UI state with computed() from BattleReplayScheduler signals; side effects belong inside the scheduler, not in effect() chains.',
    },
  },
  create(context) {
    const bannedLocals = new Map();
    return {
      ImportDeclaration(node) {
        if (node.source.value !== ANGULAR_CORE) {
          return;
        }
        for (const specifier of node.specifiers) {
          if (specifier.type === 'ImportSpecifier' && BANNED_EXPORTS.has(specifier.imported.name)) {
            bannedLocals.set(specifier.local.name, specifier.imported.name);
          }
        }
      },
      CallExpression(node) {
        if (node.callee.type === 'Identifier' && bannedLocals.has(node.callee.name)) {
          context.report({
            node,
            messageId: 'effect',
            data: { name: bannedLocals.get(node.callee.name) },
          });
        }
      },
    };
  },
};
