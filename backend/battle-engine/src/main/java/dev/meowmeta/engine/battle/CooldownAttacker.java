package dev.meowmeta.engine.battle;

import dev.meowmeta.engine.catalog.Action;
import dev.meowmeta.engine.catalog.Effect;
import dev.meowmeta.engine.catalog.MilliStamina;
import dev.meowmeta.engine.catalog.Millis;
import dev.meowmeta.engine.catalog.Permille;
import dev.meowmeta.engine.catalog.Trigger;
import dev.meowmeta.engine.layout.PlacedItem;
import java.util.List;
import java.util.Optional;

final class CooldownAttacker {
    static final Millis OUT_OF_STAMINA_BACKOFF = new Millis(500);

    private final PlacedItem item;
    private final Action.Damage damage;
    private final Millis cooldown;
    private final int starCount;
    private Millis progress = new Millis(0);
    private int triggers;
    private int damageDealt;

    private CooldownAttacker(PlacedItem item, Action.Damage damage, Millis cooldown, int starCount) {
        this.item = item;
        this.damage = damage;
        this.cooldown = cooldown;
        this.starCount = starCount;
    }

    static Optional<CooldownAttacker> attacker(PlacedItem item, int starCount) {
        List<Action.Damage> damages = item.item().effects().stream()
                .filter(CooldownAttacker::firesOnOwnCooldown)
                .flatMap(effect -> effect.actions().stream())
                .flatMap(action -> action instanceof Action.Damage damage ? Optional.of(damage).stream() : Optional.<Action.Damage>empty().stream())
                .toList();
        if (damages.size() > 1) {
            throw new IllegalArgumentException(item.code() + " declares more than one ON_COOLDOWN DAMAGE action");
        }
        return item.item().cooldown().flatMap(cooldown -> damages.stream().findFirst()
                .map(damage -> new CooldownAttacker(item, damage, cooldown, starCount)));
    }

    PlacedItem item() {
        return item;
    }

    Action.Damage damage() {
        return damage;
    }

    MilliStamina staminaCost() {
        return item.item().staminaCost();
    }

    Permille critChance() {
        return item.item().critBonus().orElse(new Permille(0));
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

    int damageDealt() {
        return damageDealt;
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

    void recordDamage(int hpLost) {
        damageDealt += hpLost;
    }

    private static boolean firesOnOwnCooldown(Effect effect) {
        return effect.trigger() instanceof Trigger.OnCooldown && effect.starTag().isEmpty();
    }
}
