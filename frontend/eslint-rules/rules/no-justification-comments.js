'use strict';

const JUSTIFICATION = /\b(hack|workaround|temporary|for now)\b/i;

module.exports = {
  meta: {
    type: 'problem',
    docs: {
      description: 'Ban comments that justify a shortcut instead of fixing it.',
    },
    schema: [],
    messages: {
      justification:
        'Comment justifies a shortcut ("{{word}}"). Fix the code, or encode the constraint in a type, name, or test, then delete the comment. See .kiro/steering/comment-policy.md.',
    },
  },
  create(context) {
    return {
      Program() {
        for (const comment of context.sourceCode.getAllComments()) {
          const match = JUSTIFICATION.exec(comment.value);
          if (match) {
            context.report({
              loc: comment.loc,
              messageId: 'justification',
              data: { word: match[1] },
            });
          }
        }
      },
    };
  },
};
