'use strict';
const WORD = /[\p{L}\p{N}]+/gu;
const LETTER = /\p{L}/u;
const DIGITS = /\p{N}/gu;
const UI_TEXT_ATTRIBUTES = new Set([
  'title',
  'alt',
  'placeholder',
  'aria-label',
  'aria-description',
  'aria-roledescription',
  'aria-valuetext',
]);
function boundAttributeName(name) {
  return name.startsWith('attr.') ? name.slice('attr.'.length) : name;
}
const SKIPPED_KEYS = new Set(['parent', 'loc', 'range', 'span', 'sourceSpan', 'nameSpan']);
function textsOf(ast, out = [], seen = new Set()) {
  if (ast === null || typeof ast !== 'object' || seen.has(ast)) {
    return out;
  }
  seen.add(ast);
  if (ast.constructor.name === 'LiteralPrimitive' && typeof ast.value === 'string') {
    out.push(ast.value);
  }
  if (ast.constructor.name === 'Interpolation' || ast.constructor.name === 'TemplateLiteral') {
    out.push(...(ast.strings ?? []).map((part) => (typeof part === 'string' ? part : part.text)));
  }
  for (const [key, child] of Object.entries(ast)) {
    if (SKIPPED_KEYS.has(key)) {
      continue;
    }
    if (Array.isArray(child)) {
      child.forEach((item) => textsOf(item, out, seen));
    } else if (child && typeof child === 'object' && 'span' in child) {
      textsOf(child, out, seen);
    }
  }
  return out;
}
module.exports = {
  meta: {
    type: 'problem',
    docs: {
      description:
        'Ban UI text written in templates; every fixed UI string lives in src/app/i18n/strings.vi.ts.',
    },
    schema: [
      {
        type: 'object',
        properties: {
          allowedWords: { type: 'array', items: { type: 'string' }, uniqueItems: true },
        },
        additionalProperties: false,
      },
    ],
    messages: {
      hardcodedText:
        'UI text "{{text}}" is written in the template. Move it to src/app/i18n/strings.vi.ts and bind it; only proper nouns in allowedWords may stay.',
    },
  },
  create(context) {
    const allowed = new Set(context.options[0]?.allowedWords ?? []);
    const isUiText = (text) =>
      (text.match(WORD) ?? []).some((word) => {
        const letters = word.replace(DIGITS, '');
        return LETTER.test(letters) && !allowed.has(word) && !allowed.has(letters);
      });
    const check = (node, text) => {
      if (typeof text === 'string' && isUiText(text)) {
        context.report({ node, messageId: 'hardcodedText', data: { text: text.trim() } });
      }
    };
    return {
      Text(node) {
        check(node, node.value);
      },
      BoundText(node) {
        textsOf(node.value.ast).forEach((text) => check(node, text));
      },
      TextAttribute(node) {
        if (UI_TEXT_ATTRIBUTES.has(node.name)) {
          check(node, node.value);
        }
      },
      BoundAttribute(node) {
        if (!UI_TEXT_ATTRIBUTES.has(boundAttributeName(node.name))) {
          return;
        }
        textsOf(node.value.ast).forEach((text) => check(node, text));
      },
    };
  },
};
