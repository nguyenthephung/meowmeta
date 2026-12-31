package dev.meowmeta.engine.battle;
import dev.meowmeta.engine.catalog.Action;
import dev.meowmeta.engine.catalog.MilliStamina;
import dev.meowmeta.engine.catalog.Millis;
import dev.meowmeta.engine.catalog.Permille;
import dev.meowmeta.engine.catalog.StatusType;
import dev.meowmeta.engine.catalog.Tag;
import dev.meowmeta.engine.event.Tick;
import dev.meowmeta.engine.layout.InstanceId;
import dev.meowmeta.engine.layout.PlacedItem;
import dev.meowmeta.engine.summary.ItemCombatStats;
import java.util.ArrayList;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
final class ItemRuntime {
    private static final Millis OUT_OF_STAMINA_BACKOFF = new Millis(700);
    private static final long PERMILLE_SCALE = 1_000;
    private static final Permille NO_BONUS = new Permille(0);
    private record TimedSpeedBonus(Permille bonus, int lastTick) {
    }
    private record ScaledDamageBonus(int amount, Action.PerStatusStacks scaling) {
    }
    private record DamageAmplifier(Permille bonus, Optional<Action.PerStatusStacks> scaling) {
    }
    private final PlacedItem placed;
    private final int starCount;
    private final List<TimedSpeedBonus> timedSpeedBonuses = new ArrayList<>();
    private final List<ScaledDamageBonus> scaledDamageBonuses = new ArrayList<>();
    private final List<DamageAmplifier> damageAmplifiers = new ArrayList<>();
    private final Map<StatusType, Permille> statusGainAmplify = new EnumMap<>(StatusType.class);
    private Permille amplify = NO_BONUS;
    private Permille effectAmplify = NO_BONUS;
    private Permille staminaCostReduction = NO_BONUS;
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
        long kept = PERMILLE_SCALE - Math.min(staminaCostReduction.value(), PERMILLE_SCALE);
        return new MilliStamina(Math.toIntExact(placed.item().staminaCost().value() * kept / PERMILLE_SCALE));
    }
    boolean isWeaponOrCat() {
        return placed.item().tags().contains(Tag.WEAPON) || placed.item().tags().contains(Tag.CAT);
    }
    boolean carriesAnyOf(List<Tag> tags) {
        return tags.isEmpty() || tags.stream().anyMatch(placed.item().tags()::contains);
    }
    int damageBonus(StackReader stacks) {
        int bonus = damageBonus.value();
        for (ScaledDamageBonus scaled : scaledDamageBonuses) {
            bonus = Math.addExact(bonus, Math.multiplyExact(scaled.amount(), stacks.steps(scaled.scaling())));
        }
        return bonus;
    }
    Permille damageAmplify(StackReader stacks) {
        int total = 0;
        for (DamageAmplifier amplifier : damageAmplifiers) {
            int steps = amplifier.scaling().map(stacks::steps).orElse(1);
            total = Math.addExact(total, Math.multiplyExact(amplifier.bonus().value(), steps));
        }
        return new Permille(total);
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
    void addEffectAmplify(Permille bonus) {
        effectAmplify = effectAmplify.plus(bonus);
    }
    void addStatusGainAmplify(List<StatusType> statuses, Permille bonus) {
        statuses.forEach(status -> statusGainAmplify.merge(status, bonus, Permille::plus));
    }
    void addStaminaCostReduction(Permille reduction) {
        staminaCostReduction = staminaCostReduction.plus(reduction);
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
    void addScaledDamageBonus(int amount, Action.PerStatusStacks scaling) {
        scaledDamageBonuses.add(new ScaledDamageBonus(amount, scaling));
    }
    void addDamageAmplifier(Permille bonus, Optional<Action.PerStatusStacks> scaling) {
        damageAmplifiers.add(new DamageAmplifier(bonus, scaling));
    }
    int amplified(int value) {
        return scaled(value, amplify);
    }
    int given(int value) {
        return scaled(value, effectAmplify);
    }
    int statusGain(StatusType status, int stacks) {
        return scaled(stacks, statusGainAmplify.getOrDefault(status, NO_BONUS));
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
    private static int scaled(int value, Permille bonus) {
        return Math.toIntExact((long) value * (PERMILLE_SCALE + bonus.value()) / PERMILLE_SCALE);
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
