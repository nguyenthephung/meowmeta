package dev.meowmeta.engine.battle;

import dev.meowmeta.engine.catalog.Action;
import dev.meowmeta.engine.catalog.Effect;
import dev.meowmeta.engine.catalog.Hero;
import dev.meowmeta.engine.catalog.MilliStamina;
import dev.meowmeta.engine.catalog.Millis;
import dev.meowmeta.engine.catalog.Permille;
import dev.meowmeta.engine.catalog.Trigger;
import dev.meowmeta.engine.event.AttackResolved;
import dev.meowmeta.engine.layout.PlacedItem;
import dev.meowmeta.engine.summary.ItemCombatStats;
import java.util.List;
import java.util.Optional;

final class CooldownItem {
    static final Millis OUT_OF_STAMINA_BACKOFF = new Millis(500);

    private final PlacedItem item;
    private final List<Action> actions;
    private final Millis cooldown;
    private final int starCount;
    private Millis progress = new Millis(0);
    private int triggers;
    private int damageDealt;
    private int blockGained;
    private int hpHealed;

    private CooldownItem(PlacedItem item, List<Action> actions, Millis cooldown, int starCount) {
        this.item = item;
        this.actions = actions;
        this.cooldown = cooldown;
        this.starCount = starCount;
    }

    static Optional<CooldownItem> of(PlacedItem item, int starCount) {
        List<Action> actions = item.item().effects().stream()
                .filter(CooldownItem::runsOnEveryOwnActivation)
                .flatMap(effect -> effect.actions().stream())
                .toList();
        return item.item().cooldown().map(cooldown -> new CooldownItem(item, actions, cooldown, starCount));
    }

    PlacedItem item() {
        return item;
    }

    List<Action> actions() {
        return actions;
    }

    boolean targetsEnemy() {
        return actions.stream().anyMatch(CooldownItem::targetsEnemy);
    }

    MilliStamina staminaCost() {
        return item.item().staminaCost();
    }

    int starCount() {
        return starCount;
    }

    Millis progress() {
        return progress;
    }

    int triggers() {
        return triggers;
    }

    void advance(Permille speed) {
        progress = progress.plus(Speed.cooldownPerTick(speed));
    }

    boolean isReady() {
        return progress.value() >= cooldown.value();
    }

    void fire() {
        progress = progress.minus(cooldown);
        triggers++;
    }

    void backOffForStamina() {
        progress = progress.minus(OUT_OF_STAMINA_BACKOFF);
    }

    void recordStrike(AttackResolved attack) {
        damageDealt = Math.addExact(damageDealt, attack.hpLost());
        hpHealed = Math.addExact(hpHealed, attack.vampirismHealed());
    }

    void recordBlockGained(int block) {
        blockGained = Math.addExact(blockGained, block);
    }

    ItemCombatStats stats() {
        return new ItemCombatStats(item.id(), item.code(), triggers, damageDealt, blockGained, hpHealed);
    }

    private static boolean runsOnEveryOwnActivation(Effect effect) {
        return effect.trigger() instanceof Trigger.OnCooldown && effect.starTag().isEmpty() && effect.conditions().isEmpty();
    }

    private static boolean targetsEnemy(Action action) {
        return switch (action) {
            case Action.Damage damage -> true;
            case Action.ApplyStatus apply -> true;
            case Action.DestroyEnemyBlock destroy -> true;
            case Action.DrainEnemyStamina drain -> true;
            case Action.FreezeItem freeze -> true;
            case Action.FreezeStamina freeze -> true;
            case Action.StealStatus steal -> true;
            case Action.Cleanse cleanse -> cleanse.from() == Hero.ENEMY;
            case Action.GainStatus gain -> false;
            case Action.Heal heal -> false;
            case Action.Stamina stamina -> false;
            case Action.SpeedModifier modifier -> false;
            case Action.CritBonus bonus -> false;
            case Action.DamageBonus bonus -> false;
            case Action.StarEffectAmplify amplify -> false;
            case Action.ReduceIncomingDamage reduce -> false;
            case Action.IncomingCritReduction reduce -> false;
            case Action.NegateIncomingStatus negate -> false;
            case Action.ReduceIncomingStatus reduce -> false;
            case Action.DivineShield shield -> false;
            case Action.Retrigger retrigger -> false;
            case Action.Gold gold -> false;
            case Action.Revive revive -> false;
        };
    }
}
