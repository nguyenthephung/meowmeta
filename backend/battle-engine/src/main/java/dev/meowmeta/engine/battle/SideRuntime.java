package dev.meowmeta.engine.battle;

import dev.meowmeta.engine.catalog.ModifierTarget;
import dev.meowmeta.engine.catalog.Trigger;
import dev.meowmeta.engine.event.Side;
import dev.meowmeta.engine.layout.FoodCombo;
import dev.meowmeta.engine.layout.InstanceId;
import dev.meowmeta.engine.layout.Layout;
import dev.meowmeta.engine.layout.PlacedBag;
import dev.meowmeta.engine.layout.PlacedItem;
import dev.meowmeta.engine.layout.StarLink;
import dev.meowmeta.engine.layout.StarMatrix;
import dev.meowmeta.engine.layout.StarSolver;
import dev.meowmeta.engine.summary.ItemCombatStats;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.function.ObjIntConsumer;
import java.util.function.Predicate;
import java.util.stream.Stream;

/** One side's hero, its effect sources in scan order, the Tick 0 star matrix and every per-item and per-effect battle state. */
final class SideRuntime {
    private final Side side;
    private final HeroState hero;
    private final List<Source> scanOrder;
    private final StarMatrix stars;
    private final Map<InstanceId, ItemRuntime> items;
    private final Map<InstanceId, List<ItemRuntime>> bagContents;
    private final Map<InstanceId, SourceEffects> effects = new HashMap<>();
    private final Map<InstanceId, List<EffectInstance<TriggeredEffect>>> activationInstances = new HashMap<>();
    private final Map<EffectInstance.Key, Integer> triggerCounts = new HashMap<>();
    private final DefenseModifiers defense = new DefenseModifiers();
    private boolean blockDepletionSeen;

    private SideRuntime(Side side, Loadout loadout, FoodCombo foodCombo) {
        this.side = side;
        this.hero = new HeroState(loadout.maxHp());
        Layout layout = loadout.layout();
        this.stars = StarSolver.solve(layout);
        this.items = new LinkedHashMap<>();
        for (PlacedItem item : loadout.items()) {
            items.put(item.id(), new ItemRuntime(item, stars.linksFrom(item.id()).size(), foodCombo.speedBonus(layout, item)));
        }
        this.bagContents = new HashMap<>();
        for (PlacedBag bag : loadout.bags()) {
            bagContents.put(bag.id(), items.values().stream().filter(item -> bag.placement().cells().contains(item.placed().anchor())).toList());
        }
        this.scanOrder = Stream.concat(
                        loadout.bags().stream().map(Source.OfBag::new),
                        loadout.items().stream().map(Source.OfItem::new))
                .map(Source.class::cast)
                .sorted(Source.SCAN_ORDER)
                .toList();
        scanOrder.forEach(source -> effects.put(source.id(), SourceEffects.of(source)));
        items.values().forEach(item -> activationInstances.put(item.id(), collectActivationInstances(item)));
    }

    /** Builds the side and applies every PASSIVE effect, as GDD 6.3 does at Tick 0 before BATTLE_START. */
    static SideRuntime of(Side side, Loadout loadout, FoodCombo foodCombo) {
        SideRuntime runtime = new SideRuntime(side, loadout, foodCombo);
        EffectInterpreter.applyPassives(runtime);
        return runtime;
    }

    Side side() {
        return side;
    }

    HeroState hero() {
        return hero;
    }

    DefenseModifiers defense() {
        return defense;
    }

    List<Source> scanOrder() {
        return scanOrder;
    }

    ItemRuntime item(InstanceId id) {
        return items.get(id);
    }

    List<ItemCombatStats> combatStats() {
        return items.values().stream().map(ItemRuntime::stats).toList();
    }

    List<ItemRuntime> cooldownItems() {
        return items.values().stream().filter(item -> item.cooldown().isPresent()).toList();
    }

    /** The item a source's results are credited to; bags are not in CombatStatsSummary (GDD 6.2). */
    Optional<ItemRuntime> credited(Source source) {
        return switch (source) {
            case Source.OfItem item -> Optional.of(items.get(item.id()));
            case Source.OfBag bag -> Optional.empty();
        };
    }

    int starCount(Source source) {
        return switch (source) {
            case Source.OfItem item -> items.get(item.id()).starCount();
            case Source.OfBag bag -> 0;
        };
    }

    List<TriggeredEffect> triggeredEffects(Source source) {
        return effects.get(source.id()).triggered();
    }

    List<EffectInstance<TriggeredEffect>> instances(Source source, Predicate<Trigger> due) {
        return triggeredEffects(source).stream().filter(effect -> due.test(effect.trigger())).flatMap(effect -> expand(source, effect).stream()).toList();
    }

    List<EffectInstance<PassiveEffect>> passiveInstances() {
        return scanOrder.stream().flatMap(source -> effects.get(source.id()).passives().stream().flatMap(effect -> expand(source, effect).stream())).toList();
    }

    /** D1 order of one ON_COOLDOWN activation: own ON_COOLDOWN and ON_HIT effects, then star-granted ones by source anchor. */
    List<EffectInstance<TriggeredEffect>> activationInstances(ItemRuntime item) {
        return activationInstances.get(item.id());
    }

    List<ItemRuntime> ownedItems(Source source) {
        return switch (source) {
            case Source.OfItem item -> List.of(items.get(item.id()));
            case Source.OfBag bag -> bagContents.get(bag.id());
        };
    }

    /** Items a modifier action reaches: the item itself, its star targets, or the items whose anchor lies on the bag. */
    List<ItemRuntime> modifierTargets(Source source, ModifierTarget target) {
        return switch (target) {
            case THIS_ITEM, BAG_CONTENTS -> ownedItems(source);
            case STAR_TARGETS -> stars.linksFrom(source.id()).stream().map(link -> items.get(link.target().id())).toList();
        };
    }

    /**
     * Applies an item-local modifier value to each target: times the source's star links when {@code perStarMatch}, then
     * amplified by the target for STAR_TARGETS or by the star target of a starTag instance (GDD 6.3 STAR_EFFECT_AMPLIFY).
     */
    void applyItemModifier(EffectInstance<?> instance, ModifierTarget target, boolean perStarMatch, int value, ObjIntConsumer<ItemRuntime> apply) {
        int base = perStarMatch ? Math.multiplyExact(value, starCount(instance.source())) : value;
        for (ItemRuntime item : modifierTargets(instance.source(), target)) {
            apply.accept(item, target == ModifierTarget.STAR_TARGETS ? item.amplified(base) : instance.amplified(base));
        }
    }

    void countTrigger(EffectInstance<TriggeredEffect> instance) {
        triggerCounts.merge(instance.key(), 1, Math::addExact);
    }

    int triggerCount(EffectInstance.Key key) {
        return triggerCounts.getOrDefault(key, 0);
    }

    boolean markFirstBlockDepletion() {
        if (blockDepletionSeen) {
            return false;
        }
        blockDepletionSeen = true;
        return true;
    }

    private <E extends BattleEffect> List<EffectInstance<E>> expand(Source source, E effect) {
        return effect.starTag()
                .map(tag -> stars.targetsFrom(source.id(), tag).stream()
                        .map(target -> new EffectInstance<>(source, effect, Optional.of(items.get(target.id()))))
                        .toList())
                .orElseGet(() -> List.of(new EffectInstance<>(source, effect, Optional.empty())));
    }

    private List<EffectInstance<TriggeredEffect>> collectActivationInstances(ItemRuntime item) {
        Source.OfItem own = item.source();
        List<EffectInstance<TriggeredEffect>> instances = new ArrayList<>();
        for (TriggeredEffect effect : triggeredEffects(own)) {
            if (effect.starTag().isEmpty() && runsInActivation(effect)) {
                instances.add(new EffectInstance<>(own, effect, Optional.empty()));
            }
        }
        for (StarLink link : stars.links()) {
            if (link.target().id().equals(item.id())) {
                Source.OfItem granter = new Source.OfItem(link.source());
                for (TriggeredEffect effect : triggeredEffects(granter)) {
                    if (effect.starTag().filter(link.matchedTags()::contains).isPresent() && runsInActivation(effect)) {
                        instances.add(new EffectInstance<>(granter, effect, Optional.of(item)));
                    }
                }
            }
        }
        return List.copyOf(instances);
    }

    private static boolean runsInActivation(TriggeredEffect effect) {
        return effect.trigger() instanceof Trigger.OnCooldown || effect.trigger() instanceof Trigger.OnHit;
    }
}
