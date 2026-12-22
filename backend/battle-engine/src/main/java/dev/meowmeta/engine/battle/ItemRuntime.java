package dev.meowmeta.engine.battle;

import dev.meowmeta.engine.catalog.MilliStamina;
import dev.meowmeta.engine.catalog.Millis;
import dev.meowmeta.engine.catalog.Permille;
import dev.meowmeta.engine.layout.InstanceId;
import dev.meowmeta.engine.layout.PlacedItem;
import dev.meowmeta.engine.summary.ItemCombatStats;
import java.util.Optional;

/** Battle state of one grid item: cooldown progress, star-received modifiers and its CombatStatsSummary credit. */
final class ItemRuntime {
    static final Millis OUT_OF_STAMINA_BACKOFF = new Millis(500);
    private static final long PERMILLE_SCALE = 1_000;

    private final PlacedItem placed;
    private final int starCount;
    private int amplifyPermille;
    private int speedBonusPermille;
    private int damageBonus;
    private Millis progress = new Millis(0);
    private int triggers;
    private int damageDealt;
    private int blockGained;
    private int hpHealed;

    ItemRuntime(PlacedItem placed, int starCount, Permille foodComboBonus) {
        this.placed = placed;
        this.starCount = starCount;
        this.speedBonusPermille = foodComboBonus.value();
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

    Millis progress() {
        return progress;
    }

    int damageBonus() {
        return damageBonus;
    }

    /** GDD 6.3 SPEED_MODIFIER: {@code 1000 +} every local speed modifier on this item. */
    Permille itemSpeed() {
        return new Permille(Math.addExact(Speed.NEUTRAL.value(), speedBonusPermille));
    }

    void addAmplify(int permille) {
        amplifyPermille = Math.addExact(amplifyPermille, permille);
    }

    void addSpeedBonus(int permille) {
        speedBonusPermille = Math.addExact(speedBonusPermille, permille);
    }

    void addDamageBonus(int amount) {
        damageBonus = Math.addExact(damageBonus, amount);
    }

    /** GDD 6.3 STAR_EFFECT_AMPLIFY: {@code floor(value x (1000 + A) / 1000)} for a value this item receives through a star. */
    int amplified(int value) {
        return Math.toIntExact((long) value * (PERMILLE_SCALE + amplifyPermille) / PERMILLE_SCALE);
    }

    void advance(Permille heroSpeed) {
        progress = progress.plus(Speed.cooldownPerTick(itemSpeed(), heroSpeed));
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
}
