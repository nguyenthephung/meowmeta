package dev.meowmeta.engine.battle;

import static dev.meowmeta.engine.layout.LayoutFixtures.placed;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import dev.meowmeta.engine.EngineLimits;
import dev.meowmeta.engine.catalog.Action;
import dev.meowmeta.engine.catalog.Delivery;
import dev.meowmeta.engine.catalog.MilliStamina;
import dev.meowmeta.engine.catalog.Permille;
import dev.meowmeta.engine.catalog.StatusType;
import dev.meowmeta.engine.event.Hp;
import dev.meowmeta.engine.event.Side;
import dev.meowmeta.engine.event.Tick;
import dev.meowmeta.engine.layout.PlacedItem;
import dev.meowmeta.engine.rng.SeededRng;
import java.util.ArrayList;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import net.jqwik.api.Arbitraries;
import net.jqwik.api.Arbitrary;
import net.jqwik.api.Combinators;
import net.jqwik.api.ForAll;
import net.jqwik.api.Property;
import net.jqwik.api.Provide;
import net.jqwik.api.constraints.IntRange;

class StatusProperties {
    private static final List<PlacedItem> SOURCES = List.of(
            placed("elgato01", "EL_GATO", 0, 0),
            placed("duster01", "FEATHER_DUSTER", 0, 0),
            placed("chili001", "BIRD_EYE_CHILI", 0, 0));

    sealed interface Step {
    }

    record Gain(Side side, StatusType status, int stacks) implements Step {
    }

    record Strike(Side attacker, PlacedItem source, int damage, Delivery delivery) implements Step {
    }

    record Pierce(Side side, int amount) implements Step {
    }

    record Heal(Side side, int amount) implements Step {
    }

    record PeriodicTick(int tick) implements Step {
    }

    record Stamina(Side side, int cost) implements Step {
    }

    @Property
    void p4_hpBlockStaminaAndStacksStayNonNegativeAndBounded(
            @ForAll @IntRange(min = 1, max = Hp.MAX) int leftMaxHp,
            @ForAll @IntRange(min = 1, max = Hp.MAX) int rightMaxHp,
            @ForAll long seed,
            @ForAll("steps") List<Step> steps) {
        Map<Side, HeroState> heroes = new EnumMap<>(Side.class);
        heroes.put(Side.LEFT, new HeroState(new Hp(leftMaxHp)));
        heroes.put(Side.RIGHT, new HeroState(new Hp(rightMaxHp)));
        SeededRng rng = new SeededRng(seed);
        for (Step step : steps) {
            apply(step, heroes, rng);
            heroes.values().forEach(StatusProperties::assertBounded);
        }
    }

    @Property
    void p4_stackTotalsPastIntMaxThrowInsteadOfWrapping(
            @ForAll StatusType status,
            @ForAll @IntRange(min = 1) int first,
            @ForAll @IntRange(min = 1) int second) {
        StatusBook book = new StatusBook();
        book.add(status, first);
        if ((long) first + second > Integer.MAX_VALUE) {
            assertThatThrownBy(() -> book.add(status, second)).isInstanceOf(ArithmeticException.class);
            assertThat(book.stacks(status)).isEqualTo(first);
        } else {
            assertThat(book.add(status, second)).isEqualTo(first + second);
        }
    }

    private static void apply(Step step, Map<Side, HeroState> heroes, SeededRng rng) {
        switch (step) {
            case Gain gain -> heroes.get(gain.side()).statuses().add(gain.status(), gain.stacks());
            case Strike strike -> AttackResolver.resolve(new Tick(1), strike.attacker(), new AttackResolver.Swing(strike.source().id(),
                            new ItemRuntime(strike.source(), 0, new Permille(0)).isWeaponOrCat(), new Action.Damage(strike.damage(), strike.damage(), strike.delivery(), Optional.empty(), false), 0,
                            new Permille(0), new Permille(0), new Permille(0), () -> 0),
                    heroes.get(strike.attacker()), heroes.get(strike.attacker().opponent()), rng);
            case Pierce pierce -> heroes.get(pierce.side()).takePiercingDamage(pierce.amount());
            case Heal heal -> heroes.get(heal.side()).heal(heal.amount());
            case PeriodicTick periodic -> {
                for (Side side : Side.values()) {
                    StatusTicker.tick(new Tick(periodic.tick()), side, heroes.get(side), status -> Optional.empty(), new ArrayList<>(), () -> {
                    }, () -> {
                    });
                }
            }
            case Stamina stamina -> {
                HeroState hero = heroes.get(stamina.side());
                MilliStamina cost = new MilliStamina(stamina.cost());
                if (hero.canPay(cost)) {
                    hero.pay(cost);
                }
                hero.regenerateStamina(new Tick(1));
            }
        }
    }

    private static void assertBounded(HeroState hero) {
        assertThat(hero.hp().value()).isBetween(0, hero.maxHp().value());
        assertThat(hero.milliStamina().value()).isBetween(0, EngineLimits.STAMINA_CAP_MILLI);
        for (StatusType status : StatusType.values()) {
            assertThat(hero.statuses().stacks(status)).isNotNegative();
        }
    }

    @Provide
    Arbitrary<List<Step>> steps() {
        Arbitrary<Side> sides = Arbitraries.of(Side.class);
        Arbitrary<Step> gain = Combinators.combine(sides, Arbitraries.of(StatusType.class), Arbitraries.integers().between(1, 999))
                .as(Gain::new);
        Arbitrary<Step> strike = Combinators.combine(sides, Arbitraries.of(SOURCES), Arbitraries.integers().between(0, 60),
                Arbitraries.of(Delivery.class)).as(Strike::new);
        Arbitrary<Step> pierce = Combinators.combine(sides, Arbitraries.integers().between(0, 200)).as(Pierce::new);
        Arbitrary<Step> heal = Combinators.combine(sides, Arbitraries.integers().between(0, 999)).as(Heal::new);
        Arbitrary<Step> tick = Arbitraries.integers().between(1, EngineLimits.MAX_TICKS).map(PeriodicTick::new);
        Arbitrary<Step> stamina = Combinators.combine(sides, Arbitraries.integers().between(0, 6_000)).as(Stamina::new);
        return Arbitraries.oneOf(gain, strike, pierce, heal, tick, stamina).list().ofMaxSize(80);
    }
}
