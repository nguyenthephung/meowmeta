package dev.meowmeta.engine.battle;

import static org.assertj.core.api.Assertions.assertThat;

import dev.meowmeta.engine.EngineLimits;
import dev.meowmeta.engine.catalog.Bag;
import dev.meowmeta.engine.catalog.ClassCode;
import dev.meowmeta.engine.catalog.Effect;
import dev.meowmeta.engine.catalog.Item;
import dev.meowmeta.engine.catalog.StatusType;
import dev.meowmeta.engine.catalog.Trigger;
import dev.meowmeta.engine.event.BattleEnded;
import dev.meowmeta.engine.event.BattleEvent;
import dev.meowmeta.engine.event.BattleEventJson;
import dev.meowmeta.engine.event.Hp;
import dev.meowmeta.engine.event.ItemTriggered;
import dev.meowmeta.engine.event.OutOfStamina;
import dev.meowmeta.engine.event.Side;
import dev.meowmeta.engine.event.StatusChanged;
import dev.meowmeta.engine.event.StatusTicked;
import dev.meowmeta.engine.grid.Backpack;
import dev.meowmeta.engine.grid.Cell;
import dev.meowmeta.engine.grid.PlacementResult;
import dev.meowmeta.engine.grid.Rotation;
import dev.meowmeta.engine.layout.InstanceId;
import dev.meowmeta.engine.layout.Layout;
import dev.meowmeta.engine.layout.LayoutFixtures;
import dev.meowmeta.engine.layout.PlacedBag;
import dev.meowmeta.engine.layout.PlacedItem;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Stream;
import net.jqwik.api.Arbitraries;
import net.jqwik.api.Arbitrary;
import net.jqwik.api.Combinators;
import net.jqwik.api.ForAll;
import net.jqwik.api.Property;
import net.jqwik.api.Provide;

class BattleProperties {
    record Attempt<T>(T entry, Rotation rotation, Cell anchor) {
    }

    record LoadoutSpec(ClassCode classCode, int maxHp, List<Attempt<Bag>> bags, List<Attempt<Item>> items) {
        Loadout build() {
            Backpack backpack = Backpack.empty();
            List<PlacedBag> placedBags = new ArrayList<>();
            for (Attempt<Bag> attempt : bags) {
                PlacedBag candidate = new PlacedBag(
                        new InstanceId("bag%05d".formatted(placedBags.size())), attempt.entry(), attempt.rotation(), attempt.anchor());
                if (backpack.placeBag(candidate.placement()) instanceof PlacementResult.Placed placed) {
                    backpack = placed.backpack();
                    placedBags.add(candidate);
                }
            }
            Layout layout = Layout.of(backpack);
            List<PlacedItem> placedItems = new ArrayList<>();
            for (Attempt<Item> attempt : items) {
                PlacedItem candidate = new PlacedItem(
                        new InstanceId("item%04d".formatted(placedItems.size())), attempt.entry(), attempt.rotation(), attempt.anchor());
                if (layout.fits(candidate.placement())) {
                    layout = layout.place(candidate);
                    placedItems.add(candidate);
                }
            }
            return Loadout.of(classCode, new Hp(maxHp), placedBags, placedItems);
        }
    }

    record SourceEffects(InstanceId id, List<Effect> effects) {
        boolean reactsToHitsTaken() {
            return effects.stream().anyMatch(effect -> effect.trigger() instanceof Trigger.OnHitTaken);
        }
    }

    record BattleSpec(long seed, LoadoutSpec left, LoadoutSpec right) {
        List<BattleEvent> run() {
            return BattleSimulator.simulate(LayoutFixtures.MVP.rules(), seed, left.build(), right.build());
        }

        Set<String> perHitSourceKeys() {
            Set<String> keys = new HashSet<>();
            Map.of(Side.LEFT, left.build(), Side.RIGHT, right.build()).forEach((side, loadout) -> Stream.concat(
                            loadout.bags().stream().map(bag -> new SourceEffects(bag.id(), bag.bag().effects())),
                            loadout.items().stream().map(item -> new SourceEffects(item.id(), item.item().effects())))
                    .filter(SourceEffects::reactsToHitsTaken)
                    .forEach(source -> keys.add(side + "/" + source.id())));
            return keys;
        }
    }

    @Property
    void p1_sameInputAndSeedGiveByteIdenticalEventJson(@ForAll("battles") BattleSpec battle) {
        byte[] first = BattleEventJson.write(battle.run()).getBytes(StandardCharsets.UTF_8);
        byte[] second = BattleEventJson.write(battle.run()).getBytes(StandardCharsets.UTF_8);

        assertThat(second).isEqualTo(first);
    }

    @Property
    void p2_everyBattleEndsExactlyOnceWithinSixHundredTicks(@ForAll("battles") BattleSpec battle) {
        List<BattleEvent> events = battle.run();

        assertThat(events.getLast()).isInstanceOf(BattleEnded.class);
        assertThat(events.getLast().tick().value()).isLessThanOrEqualTo(EngineLimits.MAX_TICKS);
        assertThat(events.stream().filter(BattleEnded.class::isInstance)).hasSize(1);
        assertThat(events).extracting(event -> event.tick().value()).isSorted();
    }

    @Property
    void d1_eachItemActivatesAtMostOncePerTick(@ForAll("battles") BattleSpec battle) {
        Set<String> perHitSources = battle.perHitSourceKeys();
        List<String> activations = battle.run().stream()
                .flatMap(event -> switch (event) {
                    case ItemTriggered triggered when !perHitSources.contains(triggered.side() + "/" + triggered.itemInstanceId()) ->
                            Stream.of(triggered.tick().value() + "/" + triggered.side() + "/" + triggered.itemInstanceId());
                    case OutOfStamina outOfStamina -> Stream.of(outOfStamina.tick().value() + "/" + outOfStamina.side() + "/" + outOfStamina.itemInstanceId());
                    default -> Stream.<String>empty();
                })
                .toList();

        assertThat(activations).doesNotHaveDuplicates();
    }

    @Property
    void p4_statusEventsReplayToNonNegativeStackTotalsThatMatchEveryTick(@ForAll("battles") BattleSpec battle) {
        Map<String, Integer> stacks = new HashMap<>();
        for (BattleEvent event : battle.run()) {
            switch (event) {
                case StatusChanged changed -> {
                    assertThat(changed.newTotal()).isNotNegative();
                    if (changed.statusType() != StatusType.BLOCK) {
                        String key = changed.side() + "/" + changed.statusType();
                        assertThat(Math.addExact(stacks.getOrDefault(key, 0), changed.delta())).isEqualTo(changed.newTotal());
                        stacks.put(key, changed.newTotal());
                    }
                }
                case StatusTicked ticked -> {
                    assertThat(List.of(ticked.amount(), ticked.blockAbsorbed(), ticked.hpLost(), ticked.hpHealed())).allMatch(value -> value >= 0);
                    assertThat(ticked.amount()).isPositive()
                            .isEqualTo(stacks.getOrDefault(ticked.side() + "/" + ticked.statusType().statusType(), 0));
                }
                default -> {
                }
            }
        }
    }

    @Provide
    Arbitrary<BattleSpec> battles() {
        return Combinators.combine(Arbitraries.longs(), loadouts(), loadouts()).as(BattleSpec::new);
    }

    private static Arbitrary<LoadoutSpec> loadouts() {
        return Combinators.combine(
                        Arbitraries.of(ClassCode.class),
                        Arbitraries.integers().between(1, 200),
                        attempts(LayoutFixtures.MVP.bags()).list().ofMinSize(1).ofMaxSize(6),
                        attempts(LayoutFixtures.MVP.items()).list().ofMaxSize(16))
                .as(LoadoutSpec::new);
    }

    private static <T> Arbitrary<Attempt<T>> attempts(List<T> pool) {
        return Combinators.combine(
                        Arbitraries.of(pool),
                        Arbitraries.of(Rotation.class),
                        Arbitraries.integers().between(0, EngineLimits.GRID_COLUMNS - 1),
                        Arbitraries.integers().between(0, EngineLimits.GRID_ROWS - 1))
                .as((entry, rotation, x, y) -> new Attempt<>(entry, rotation, new Cell(x, y)));
    }
}
