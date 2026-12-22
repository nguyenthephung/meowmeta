'use strict';

const TIMERS = new Set(['setTimeout', 'setInterval', 'requestAnimationFrame']);
const GLOBAL_OBJECTS = new Set(['window', 'globalThis', 'self']);
const ANIMATION_FRAME = 'requestAnimationFrame';

function timerName(callee) {
  if (callee.type === 'Identifier' && TIMERS.has(callee.name)) {
    return callee.name;
  }
  const isGlobalMember =
    callee.type === 'MemberExpression' &&
    !callee.computed &&
    callee.object.type === 'Identifier' &&
    GLOBAL_OBJECTS.has(callee.object.name) &&
    callee.property.type === 'Identifier' &&
    TIMERS.has(callee.property.name);
  return isGlobalMember ? callee.property.name : undefined;
}

module.exports = {
  meta: {
    type: 'problem',
    docs: {
      description: 'Route arena timing through BattleReplayScheduler instead of raw timers.',
    },
    schema: [
      {
        type: 'object',
        properties: { allowAnimationFrame: { type: 'boolean' } },
        additionalProperties: false,
      },
    ],
    messages: {
      timer:
        '{{name}}() is banned in arena/. Replay timing, hitstop (60ms), cooldown sweeps and 1x/2x/4x/Skip must be driven by BattleReplayScheduler (src/app/arena/replay/battle-replay-scheduler.ts). Inject the scheduler and derive state from its tick signal with computed().',
    },
  },
  create(context) {
    const allowAnimationFrame = context.options[0]?.allowAnimationFrame === true;
    return {
      CallExpression(node) {
        const name = timerName(node.callee);
        if (name === undefined || (allowAnimationFrame && name === ANIMATION_FRAME)) {
          return;
        }
        context.report({ node, messageId: 'timer', data: { name } });
      },
    };
  },
};
