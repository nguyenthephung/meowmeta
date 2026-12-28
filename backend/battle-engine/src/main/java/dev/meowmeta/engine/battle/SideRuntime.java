package dev.meowmeta.engine.battle;

import dev.meowmeta.engine.catalog.Action;
import dev.meowmeta.engine.catalog.ItemCode;
import dev.meowmeta.engine.catalog.Millis;
import dev.meowmeta.engine.catalog.ModifierTarget;
import dev.meowmeta.engine.catalog.OwnItemScope;
import dev.meowmeta.engine.catalog.Permille;
import dev.meowmeta.engine.catalog.StatusType;
import dev.meowmeta.engine.catalog.Tag;
import dev.meowmeta.engine.catalog.Trigger;
import dev.meowmeta.engine.event.Side;
import dev.meowmeta.engine.grid.Cell;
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
import java.util.Comparator;
import java.util.EnumMap;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.function.Predicate;
import java.util.stream.Stream;

final class SideRuntime {
    private static final Comparator<ItemRuntime> BY_ANCHOR = Comparator.comparing(item -> item.placed().anchor(), Cell.ROW_MAJOR);

    static final class ReviveSource {
        private final Source source;
        private final Permille hp;
        private boolean used;

        private ReviveSource(Source source, Permille hp) {
            this.source = source;
            this.hp = hp;
        }

        Source source() {
            return source;
        }

        Permille hp() {
            return hp;
        }

        void use() {
            used = true;
        }
    }

    private final Side side;
    private final HeroState hero;
    private final int goldHeld;
    private final List<Source> scanOrder;
    private final StarMatrix stars;
    private final Map<InstanceId, ItemRuntime> items;
    private final Map<InstanceId, List<ItemRuntime>> bagContents;
    private final Map<InstanceId, SourceEffects> effects = new HashMap<>();
    private final Map<InstanceId, List<EffectInstance<TriggeredEffect>>> activationInstances = new HashMap<>();
    private final Map<EffectInstance.Key, Integer> triggerCounts = new HashMap<>();
    private final Set<EffectInstance.Key> firedOnce = new HashSet<>();
    private final List<ReviveSource> revives = new ArrayList<>();
    private final DefenseModifiers defense = new DefenseModifiers();
    private final Set<ItemCode> craftedItems;
    private final Map<StatusType, Millis> enemyTickIntervals = new EnumMap<>(StatusType.class);
    private boolean blockDepletionSeen;
    private int blockGainedTotal;

    private SideRuntime(Side side, Loadout loadout, FoodCombo foodCombo, Set<ItemCode> craftedItems) {
        this.side = side;
        this.hero = new HeroState(loadout.maxHp());
        this.goldHeld = loadout.goldHeld();
        this.craftedItems = craftedItems;
        Layout layout = loadout.layout();
        this.stars = StarSolver.solve(layout);
        this.items = new LinkedHashMap<>();
        for (PlacedItem item : loadout.items()) {
            items.put(item.id(), new ItemRuntime(item, stars.linksFrom(item.id()).size(), foodCombo.speedBonus(layout, item)));
        }
        this.bagContents = new HashMap<>();
        for (PlacedBag bag : loadout.bags()) {
            bagContents.put(bag.id(), items.values().stream().filter(item -> bag.holds(item.placed())).toList());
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

    static SideRuntime of(Side side, Loadout loadout, BattleRules rules) {
        SideRuntime runtime = new SideRuntime(side, loadout, new FoodCombo(rules.rules().foodCombo()), rules.craftedItems());
        EffectInterpreter.applyPassives(runtime, runtime.passiveInstances());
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
    int goldHeld() {
        return goldHeld;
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

    List<ItemRuntime> starLinkedCooldownItems(Source source) {
        return stars.linksFrom(source.id()).stream()
                .map(link -> items.get(link.target().id()))
                .filter(item -> item.cooldown().isPresent())
                .sorted(BY_ANCHOR)
                .toList();
    }

    List<TriggeredEffect> triggeredEffects(Source source) {
        return effects.get(source.id()).triggered();
    }

    List<EffectInstance<TriggeredEffect>> instances(Source source, Predicate<Trigger> due) {
        return triggeredEffects(source).stream()
                .filter(effect -> due.test(effect.trigger()))
                .flatMap(effect -> expand(source, effect).stream())
                .toList();
    }

    List<EffectInstance<PassiveEffect>> passiveInstances() {
        return scanOrder.stream()
                .flatMap(source -> effects.get(source.id()).passives().stream().flatMap(effect -> expand(source, effect).stream()))
                .toList();
    }

    List<EffectInstance<TriggeredEffect>> activationInstances(ItemRuntime item) {
        return activationInstances.get(item.id());
    }

    List<ItemRuntime> ownedItems(Source source) {
        return switch (source) {
            case Source.OfItem item -> List.of(items.get(item.id()));
            case Source.OfBag bag -> bagContents.get(bag.id());
        };
    }

    List<ItemRuntime> modifierTargets(Source source, ModifierTarget target) {
        return switch (target) {
            case THIS_ITEM, BAG_CONTENTS -> ownedItems(source);
            case STAR_TARGETS -> stars.linksFrom(source.id()).stream().map(link -> items.get(link.target().id())).toList();
            case OWN_ITEMS -> itemsByAnchor().toList();
            case OWN_CRAFTED_ITEMS -> itemsByAnchor().filter(item -> craftedItems.contains(item.placed().code())).toList();
            case RANDOM_OWN_ITEM -> itemsByAnchor().filter(item -> item.cooldown().isPresent()).toList();
        };
    }

    /** For {@code RANDOM_OWN_ITEM} these are the candidates of its draw, already narrowed by {@code targetTags}. */
    List<ItemRuntime> modifierTargets(EffectInstance<?> instance, ModifierTarget target, List<Tag> targetTags) {
        return instance.starTarget().map(List::of).orElseGet(() -> modifierTargets(instance.source(), target)).stream()
                .filter(item -> item.carriesAnyOf(targetTags))
                .toList();
    }

    boolean listensTo(Source source, OwnItemScope scope, ItemRuntime triggered) {
        if (source.id().equals(triggered.id())) {
            return false;
        }
        return switch (scope) {
            case OWN_ITEMS -> true;
            case STAR_TARGETS -> stars.linksFrom(source.id()).stream().anyMatch(link -> link.target().id().equals(triggered.id()));
        };
    }

    void applySpeedModifier(EffectInstance<?> instance, Action.SpeedModifier speed, Optional<Integer> lastTick, List<ItemRuntime> targets) {
        int given = given(instance.source(), speed.bonus().value());
        int base = speed.perStarMatch() ? timesStarLinks(instance.source(), given) : given;
        for (ItemRuntime item : targets) {
            Permille bonus = new Permille(received(instance, speed.target(), item, base));
            lastTick.ifPresentOrElse(last -> item.addTimedSpeedBonus(bonus, last), () -> item.addSpeedBonus(bonus));
        }
    }

    void applyDamageBonus(EffectInstance<?> instance, Action.DamageBonus bonus) {
        int given = given(instance.source(), bonus.amount());
        for (ItemRuntime item : modifierTargets(instance, bonus.target(), bonus.targetTags())) {
            switch (bonus.scaling()) {
                case Action.DamageBonus.Flat flat -> item.addDamageBonus(new FlatDamage(received(instance, bonus.target(), item, given)));
                case Action.DamageBonus.PerStarMatch perStar -> item.addDamageBonus(
                        new FlatDamage(received(instance, bonus.target(), item, timesStarLinks(instance.source(), given))));
                case Action.DamageBonus.PerGoldHeld perGold -> item.addDamageBonus(
                        new FlatDamage(received(instance, bonus.target(), item, Math.multiplyExact(given, goldHeld / perGold.gold()))));
                case Action.PerStatusStacks perStatus -> item.addScaledDamageBonus(received(instance, bonus.target(), item, given), perStatus);
            }
        }
    }

    void applyCritBonus(EffectInstance<?> instance, Action.CritBonus crit) {
        int given = given(instance.source(), crit.bonus().value());
        int base = crit.perStarMatch() ? timesStarLinks(instance.source(), given) : given;
        for (ItemRuntime item : modifierTargets(instance, crit.target(), List.of())) {
            item.addCritBonus(new Permille(received(instance, crit.target(), item, base)));
        }
    }

    void applyStarEffectAmplify(EffectInstance<?> instance, Action.StarEffectAmplify amplify) {
        Permille bonus = new Permille(given(instance.source(), amplify.bonus().value()));
        modifierTargets(instance, amplify.target(), List.of()).forEach(item -> item.addAmplify(bonus));
    }

    void applyEffectAmplify(EffectInstance<?> instance, Action.EffectAmplify amplify) {
        modifierTargets(instance, amplify.target(), List.of()).forEach(item -> item.addEffectAmplify(amplify.bonus()));
    }

    void applyDamageAmplify(EffectInstance<?> instance, Action.DamageAmplify amplify) {
        int given = given(instance.source(), amplify.bonus().value());
        for (ItemRuntime item : modifierTargets(instance, amplify.target(), amplify.targetTags())) {
            item.addDamageAmplifier(new Permille(received(instance, amplify.target(), item, given)), amplify.perStatusStacks());
        }
    }

    void applyStatusGainAmplify(EffectInstance<?> instance, Action.StatusGainAmplify amplify) {
        int given = given(instance.source(), amplify.bonus().value());
        for (ItemRuntime item : modifierTargets(instance, amplify.target(), List.of())) {
            item.addStatusGainAmplify(amplify.statuses(), new Permille(received(instance, amplify.target(), item, given)));
        }
    }

    void applyStaminaCostReduction(EffectInstance<?> instance, Action.StaminaCostReduction reduction) {
        int given = given(instance.source(), reduction.reduction().value());
        for (ItemRuntime item : modifierTargets(instance, reduction.target(), List.of())) {
            item.addStaminaCostReduction(new Permille(received(instance, reduction.target(), item, given)));
        }
    }

    void retimeEnemyStatus(Action.EnemyStatusTickInterval retime) {
        enemyTickIntervals.merge(retime.status(), retime.interval(), (kept, added) -> kept.value() <= added.value() ? kept : added);
    }

    /** GDD 6.3 {@code ENEMY_STATUS_TICK_INTERVAL}: the shortest interval this side imposes on the enemy's {@code status}. */
    Optional<Millis> enemyTickInterval(StatusType status) {
        return Optional.ofNullable(enemyTickIntervals.get(status));
    }

    /** GDD 6.3 {@code EFFECT_AMPLIFY} on what {@code source} gives, before the receiver's {@code STAR_EFFECT_AMPLIFY}. */
    int given(Source source, int value) {
        return credited(source).map(item -> item.given(value)).orElse(value);
    }

    int amplified(EffectInstance<?> instance, int value) {
        return instance.amplified(given(instance.source(), value));
    }

    /** Counts {@code delta} toward {@code ON_BLOCK_GAINED} and returns the Block gained before it. */
    int recordBlockGained(int delta) {
        int before = blockGainedTotal;
        blockGainedTotal = Math.addExact(blockGainedTotal, delta);
        return before;
    }

    void addRevive(Source source, Permille hp) {
        revives.add(new ReviveSource(source, hp));
    }

    Optional<ReviveSource> unusedRevive() {
        return revives.stream().filter(revive -> !revive.used).findFirst();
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

    boolean markFiredOnce(EffectInstance<TriggeredEffect> instance) {
        return firedOnce.add(instance.key());
    }

    private Stream<ItemRuntime> itemsByAnchor() {
        return items.values().stream().sorted(BY_ANCHOR);
    }

    private int timesStarLinks(Source source, int value) {
        return Math.multiplyExact(value, starCount(source));
    }

    private static int received(EffectInstance<?> instance, ModifierTarget target, ItemRuntime item, int value) {
        return target == ModifierTarget.STAR_TARGETS ? item.amplified(value) : instance.amplified(value);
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
