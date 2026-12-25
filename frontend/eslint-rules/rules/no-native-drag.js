'use strict';

const DRAG_EVENTS = new Set([
  'drag',
  'dragstart',
  'dragend',
  'dragenter',
  'dragleave',
  'dragover',
  'drop',
]);
const DRAGGABLE = 'draggable';

function isDragEventLiteral(node) {
  return (
    node?.type === 'Literal' &&
    typeof node.value === 'string' &&
    DRAG_EVENTS.has(node.value.split(':').pop())
  );
}

module.exports = {
  meta: {
    type: 'problem',
    docs: {
      description:
        'Ban HTML5 native drag and drop; the backpack uses Pointer Events and a floating layer.',
    },
    schema: [],
    messages: {
      nativeDrag:
        'HTML5 native drag ("{{name}}") is banned. Use pointerdown/pointermove/pointerup on the 48px CSS grid with a floating layer, so R / right-click can rotate the held item mid-drag.',
    },
  },
  create(context) {
    const report = (node, name) =>
      context.report({ node, messageId: 'nativeDrag', data: { name } });
    return {
      BoundEvent(node) {
        if (DRAG_EVENTS.has(node.name)) {
          report(node, `(${node.name})`);
        }
      },
      TextAttribute(node) {
        if (node.name === DRAGGABLE) {
          report(node, DRAGGABLE);
        }
      },
      BoundAttribute(node) {
        if (node.name === DRAGGABLE) {
          report(node, `[${DRAGGABLE}]`);
        }
      },
      CallExpression(node) {
        const isAddListener =
          node.callee.type === 'MemberExpression' &&
          node.callee.property.type === 'Identifier' &&
          node.callee.property.name === 'addEventListener';
        if (isAddListener && isDragEventLiteral(node.arguments[0])) {
          report(node, node.arguments[0].value);
        }
      },
      Decorator(node) {
        const call = node.expression;
        const isHostListener =
          call.type === 'CallExpression' &&
          call.callee.type === 'Identifier' &&
          call.callee.name === 'HostListener';
        if (isHostListener && isDragEventLiteral(call.arguments[0])) {
          report(node, `@HostListener('${call.arguments[0].value}')`);
        }
      },
    };
  },
};
