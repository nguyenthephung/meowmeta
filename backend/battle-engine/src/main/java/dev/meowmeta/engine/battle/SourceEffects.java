package dev.meowmeta.engine.battle;

import dev.meowmeta.engine.catalog.Effect;
import dev.meowmeta.engine.catalog.Trigger;
import java.util.ArrayList;
import java.util.List;

record SourceEffects(List<PassiveEffect> passives, List<TriggeredEffect> triggered) {
    SourceEffects {
        passives = List.copyOf(passives);
        triggered = List.copyOf(triggered);
    }

    static SourceEffects of(Source source) {
        List<PassiveEffect> passives = new ArrayList<>();
        List<TriggeredEffect> triggered = new ArrayList<>();
        List<Effect> effects = source.effects();
        for (int index = 0; index < effects.size(); index++) {
            Effect effect = effects.get(index);
            switch (effect.trigger()) {
                case Trigger.Passive passive -> passives.add(EffectInterpreter.passive(index, effect));
                case Trigger.BattleStart start -> triggered.add(triggered(source, index, effect));
                case Trigger.OnCooldown cooldown -> triggered.add(triggered(source, index, effect));
                case Trigger.EveryMs every -> triggered.add(triggered(source, index, effect));
                case Trigger.OnHit hit -> triggered.add(triggered(source, index, effect));
                case Trigger.OnHitTaken taken -> triggered.add(triggered(source, index, effect));
                case Trigger.OnBlockDepletedFirst depleted -> triggered.add(triggered(source, index, effect));
                case Trigger.OnHpBelow below -> triggered.add(triggered(source, index, effect));
                case Trigger.OnFatigueStart fatigue -> triggered.add(triggered(source, index, effect));
                case Trigger.AfterBattleStart start -> triggered.add(triggered(source, index, effect));
                case Trigger.AtMs at -> triggered.add(triggered(source, index, effect));
                case Trigger.OnCrit crit -> triggered.add(triggered(source, index, effect));
                case Trigger.OnOwnItemTriggered own -> triggered.add(triggered(source, index, effect));
                case Trigger.OnBlockGained gained -> triggered.add(triggered(source, index, effect));
                case Trigger.OnEnemyStatusAtLeast reached -> triggered.add(triggered(source, index, effect));
                case Trigger.ShopStart shop -> {
                }
                case Trigger.ShopEnd shop -> {
                }
                case Trigger.ShopRoll shop -> {
                }
            }
        }
        return new SourceEffects(passives, triggered);
    }

    private static TriggeredEffect triggered(Source source, int index, Effect effect) {
        return new TriggeredEffect(index, effect.trigger(), effect.starTag(),
                effect.actions().stream().anyMatch(TriggerDispatcher::targetsEnemy),
                effect.conditions().stream().map(condition -> EffectInterpreter.condition(source, condition)).toList(),
                effect.actions().stream().map(action -> ActionHandlers.step(action)).toList());
    }
}
