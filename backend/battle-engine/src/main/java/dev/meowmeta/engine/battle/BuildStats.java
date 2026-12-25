package dev.meowmeta.engine.battle;
import dev.meowmeta.engine.EngineLimits;
import dev.meowmeta.engine.catalog.Action;
import dev.meowmeta.engine.catalog.Effect;
import dev.meowmeta.engine.catalog.Rules;
import dev.meowmeta.engine.catalog.Trigger;
import dev.meowmeta.engine.event.Side;
import dev.meowmeta.engine.layout.FoodCombo;
import java.util.List;
import java.util.stream.Stream;
/**
 * GDD 7.1 Live Build Stats, computed statically from the grid layout with the Tick 0 passives (stars, bags, food combo),
 * ignoring statuses, crit and accuracy. Mirrors {@code BuildStats} in {@code docs/API_CONTRACT.yaml}.
 */
public record BuildStats(int dpsMilli, int staminaUseMilliPerSec, int staminaRegenMilliPerSec) {
    private static final long MILLI = 1_000;
    private static final long HALF_MILLI = 500;
    private static final long TICKS_PER_SECOND = MILLI / EngineLimits.TICK_MS;
    public BuildStats {
        if (dpsMilli < 0 || staminaUseMilliPerSec < 0 || staminaRegenMilliPerSec < 0) {
            throw new IllegalArgumentException("build stats are non-negative: " + dpsMilli + ", "
                    + staminaUseMilliPerSec + ", " + staminaRegenMilliPerSec);
        }
    }
    public static BuildStats of(Rules rules, Loadout loadout) {
        SideRuntime side = SideRuntime.of(Side.LEFT, loadout, new FoodCombo(rules.foodCombo()));
        long dps = 0;
        long staminaUse = 0;
        long staminaRegen = Speed.staminaPerTick(Speed.NEUTRAL).value() * TICKS_PER_SECOND;
        for (ItemRuntime item : side.cooldownItems()) {
            List<Action> activation = unconditional(item.source().effects(), Trigger.OnCooldown.class).toList();
            long damage = activation.stream()
                    .flatMap(action -> action instanceof Action.Damage hit ? Stream.of(hit) : Stream.empty())
                    .mapToLong(hit -> (hit.min() + hit.max()) * HALF_MILLI + item.damageBonus().value() * MILLI)
                    .sum();
            long stamina = activation.stream()
                    .flatMap(action -> action instanceof Action.Stamina gain ? Stream.of(gain) : Stream.empty())
                    .mapToLong(gain -> gain.amount().value())
                    .sum();
            dps += perSecond(item, damage);
            staminaUse += perSecond(item, item.staminaCost().value());
            staminaRegen += perSecond(item, stamina);
        }
        for (Source source : side.scanOrder()) {
            for (Effect effect : source.effects()) {
                if (effect.trigger() instanceof Trigger.EveryMs every && effect.conditions().isEmpty()) {
                    staminaRegen += effect.actions().stream()
                            .flatMap(action -> action instanceof Action.Stamina gain ? Stream.of(gain) : Stream.empty())
                            .mapToLong(gain -> gain.amount().value() * MILLI / every.interval().value())
                            .sum();
                }
            }
        }
        return new BuildStats(Math.toIntExact(dps), Math.toIntExact(staminaUse), Math.toIntExact(staminaRegen));
    }
    private static Stream<Action> unconditional(List<Effect> effects, Class<? extends Trigger> trigger) {
        return effects.stream()
                .filter(effect -> trigger.isInstance(effect.trigger()) && effect.starTag().isEmpty() && effect.conditions().isEmpty())
                .flatMap(effect -> effect.actions().stream());
    }
    private static long perSecond(ItemRuntime item, long perActivation) {
        long progressPerTick = Speed.cooldownPerTick(item.itemSpeed(), Speed.NEUTRAL).value();
        return perActivation * progressPerTick * TICKS_PER_SECOND / item.cooldown().orElseThrow().value();
    }
}
