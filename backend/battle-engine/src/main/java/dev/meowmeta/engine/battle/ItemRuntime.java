package dev.meowmeta.engine.battle;

import dev.meowmeta.engine.catalog.MilliStamina;
import dev.meowmeta.engine.catalog.Millis;
import dev.meowmeta.engine.catalog.Permille;
import dev.meowmeta.engine.catalog.Tag;
import dev.meowmeta.engine.event.Tick;
import dev.meowmeta.engine.layout.InstanceId;
import dev.meowmeta.engine.layout.PlacedItem;
import dev.meowmeta.engine.summary.ItemCombatStats;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

final class ItemRuntime {
    private static final Millis OUT_OF_STAMINA_BACKOFF = new Millis(500);
    private static final long PERMILLE_SCALE = 1_000;
    private static final Permille NO_BONUS = new Permille(0);

    private record TimedSpeedBonus(Permille bonus, int lastTick) {
    }

    private final PlacedItem placed;
    private final int starCount;
    private final List<TimedSpeedBonus> timedSpeedBonuses = new ArrayList<>();
    private Permille amplify = NO_BONUS;
    private Permille speedBonus;
    private Permille critBonus = NO_BONUS;
    private FlatDamage damageBonus = FlatDamage.NONE;
    private Millis progress = new Millis(0);
    private int frozenUntilTick;
    private int triggers;
    private int damageDealt;
    private int blockGained;
    private int hpHealed;

    ItemRuntime(PlacedItem placed, int starCount, Permille foodComboBonus) {
        this.placed = placed;
        this.starCount = starCount;
        this.speedBonus = foodComboBonus;
    }

    InstanceId id() {
        return placed.id();
    }

    PlacedItem placed() {
        return placed;
    }

    Source.OfItem source() {
        return new Source.OfItem(placed);
    }

    int starCount() {
        return starCount;
    }

    Optional<Millis> cooldown() {
        return placed.item().cooldown();
    }

    MilliStamina staminaCost() {
        return placed.item().staminaCost();
    }

    boolean isWeaponOrCat() {
        return placed.item().tags().contains(Tag.WEAPON) || placed.item().tags().contains(Tag.CAT);
    }

    FlatDamage damageBonus() {
        return damageBonus;
    }

    Permille critBonus() {
        return placed.item().critBonus().orElse(NO_BONUS).plus(critBonus);
    }

    Permille itemSpeed() {
        return Speed.NEUTRAL.plus(speedBonus);
    }

    void addAmplify(Permille bonus) {
        amplify = amplify.plus(bonus);
    }

    void addSpeedBonus(Permille bonus) {
        speedBonus = speedBonus.plus(bonus);
    }

    void addTimedSpeedBonus(Permille bonus, int lastTick) {
        timedSpeedBonuses.add(new TimedSpeedBonus(bonus, lastTick));
    }

    void addCritBonus(Permille bonus) {
        critBonus = critBonus.plus(bonus);
    }

    void addDamageBonus(FlatDamage bonus) {
        damageBonus = damageBonus.plus(bonus);
    }

    int amplified(int value) {
        return Math.toIntExact((long) value * (PERMILLE_SCALE + amplify.value()) / PERMILLE_SCALE);
    }

    void advance(Tick tick, Permille heroSpeed) {
        if (tick.value() < frozenUntilTick) {
            return;
        }
        progress = progress.plus(Speed.cooldownPerTick(itemSpeedAt(tick), heroSpeed));
    }

    int freezeUntil(int untilTick) {
        frozenUntilTick = Math.max(frozenUntilTick, untilTick);
        return frozenUntilTick;
    }

    boolean isReady() {
        return cooldown().map(cooldown -> progress.value() >= cooldown.value()).orElse(false);
    }

    void fire() {
        progress = progress.minus(cooldown().orElseThrow());
    }

    void backOffForStamina() {
        progress = progress.minus(OUT_OF_STAMINA_BACKOFF);
    }

    void recordTrigger() {
        triggers++;
    }

    void recordDamage(int hpLost) {
        damageDealt = Math.addExact(damageDealt, hpLost);
    }

    void recordBlockGained(int block) {
        blockGained = Math.addExact(blockGained, block);
    }

    void recordHealed(int healed) {
        hpHealed = Math.addExact(hpHealed, healed);
    }

    ItemCombatStats stats() {
        return new ItemCombatStats(placed.id(), placed.code(), triggers, damageDealt, blockGained, hpHealed);
    }

    private Permille itemSpeedAt(Tick tick) {
        Permille speed = itemSpeed();
        for (TimedSpeedBonus timed : timedSpeedBonuses) {
            if (tick.value() <= timed.lastTick()) {
                speed = speed.plus(timed.bonus());
            }
        }
        return speed;
    }
}
