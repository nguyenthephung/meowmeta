package dev.meowmeta.engine.craft;

import static dev.meowmeta.engine.layout.LayoutFixtures.CATALOG;
import static dev.meowmeta.engine.layout.LayoutFixtures.item;
import static org.assertj.core.api.Assertions.assertThat;

import dev.meowmeta.engine.catalog.Item;
import dev.meowmeta.engine.catalog.ItemCode;
import dev.meowmeta.engine.catalog.Recipe;
import dev.meowmeta.engine.catalog.RecipeCode;
import dev.meowmeta.engine.grid.Backpack;
import dev.meowmeta.engine.grid.Cell;
import dev.meowmeta.engine.layout.InstanceId;
import dev.meowmeta.engine.layout.Layout;
import dev.meowmeta.engine.layout.LayoutArbitraries;
import dev.meowmeta.engine.layout.LayoutFixtures;
import dev.meowmeta.engine.layout.PlacedItem;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import net.jqwik.api.Arbitraries;
import net.jqwik.api.Arbitrary;
import net.jqwik.api.ForAll;
import net.jqwik.api.Property;
import net.jqwik.api.Provide;
import net.jqwik.api.statistics.Statistics;

class CraftProperties {
    private static final RecipeCrafter CRAFTER = new RecipeCrafter(CATALOG);
    private static final Map<RecipeCode, Recipe> RECIPES =
            CATALOG.recipes().stream().collect(Collectors.toMap(Recipe::code, Function.identity()));

    @Property
    void p6_eachGoldLineConsumesExactlyTwoAndProducesExactlyOne(
            @ForAll("craftLayouts") Layout layout,
            @ForAll("storedCounts") int storedCount,
            @ForAll("lockMasks") List<Boolean> lockMask) {
        StorageBox storage = storageOf(storedCount);
        Set<IngredientPair> locks = locksFrom(layout, storage, lockMask);

        CraftOutcome outcome = CRAFTER.craft(layout, storage, locks, RecipeCrafterTest.ids());

        Map<InstanceId, ItemCode> before = codesById(layout, storage);
        Map<InstanceId, ItemCode> after = codesById(outcome.layout(), outcome.storage());
        List<RecipeLine> gold = outcome.lines().stream().filter(line -> line.color() == LineColor.GOLD).toList();
        List<InstanceId> consumed = gold.stream()
                .flatMap(line -> Stream.of(line.pair().primary(), line.pair().secondary()))
                .toList();
        Set<InstanceId> minted = new HashSet<>(after.keySet());
        minted.removeAll(before.keySet());

        assertThat(consumed).doesNotHaveDuplicates().hasSize(2 * gold.size()).allMatch(before::containsKey);
        Set<InstanceId> kept = new HashSet<>(before.keySet());
        consumed.forEach(kept::remove);
        assertThat(consumed).noneMatch(after::containsKey);
        assertThat(after.keySet()).containsAll(kept);
        assertThat(after).hasSize(before.size() - gold.size());
        assertThat(minted).hasSize(gold.size());
        assertThat(minted.stream().map(after::get).toList())
                .containsExactlyInAnyOrderElementsOf(gold.stream().map(line -> resultOf(line.recipe())).toList());
        assertThat(outcome.storage().entries()).hasSizeLessThanOrEqualTo(StorageBox.CAPACITY);
    }

    @Property
    void p6_blueLinesAreLockedLostAConflictOrHadNoRoom(
            @ForAll("craftLayouts") Layout layout,
            @ForAll("storedCounts") int storedCount,
            @ForAll("lockMasks") List<Boolean> lockMask) {
        StorageBox storage = storageOf(storedCount);
        Set<IngredientPair> locks = locksFrom(layout, storage, lockMask);

        CraftOutcome outcome = CRAFTER.craft(layout, storage, locks, RecipeCrafterTest.ids());

        Set<InstanceId> consumed = outcome.lines().stream()
                .filter(line -> line.color() == LineColor.GOLD)
                .flatMap(line -> Stream.of(line.pair().primary(), line.pair().secondary()))
                .collect(Collectors.toSet());
        for (RecipeLine line : outcome.lines()) {
            assertThat(line.locked()).isEqualTo(locks.contains(line.pair()));
            boolean lostConflict = consumed.contains(line.pair().primary()) || consumed.contains(line.pair().secondary());
            boolean noRoom = line.color() == LineColor.BLUE && !line.locked() && !lostConflict;
            if (noRoom) {
                assertThat(outcome.storage().isFull()).isTrue();
            }
            Statistics.label("line").collect(kindOf(line, noRoom));
        }
        Statistics.label("toStorage").collect(outcome.storage().entries().size() > storage.entries().size());
        Statistics.label("line").coverage(lines -> {
            for (String kind : List.of("gold", "locked", "conflict", "noRoom")) {
                lines.check(kind).count(count -> count > 0);
            }
        });
        Statistics.label("toStorage").coverage(toStorage -> toStorage.check(true).count(count -> count > 0));
    }

    @Provide
    Arbitrary<Layout> craftLayouts() {
        List<Item> pool = new ArrayList<>();
        for (Recipe recipe : CATALOG.recipes()) {
            pool.add(item(recipe.primary().value()));
            pool.add(item(recipe.secondary().value()));
        }
        for (String weighted : List.of("POP_CAT", "BIRD_EYE_CHILI", "BELUGA", "PIGGY_BANK", "HUH_CAT")) {
            for (int extra = 0; extra < 3; extra++) {
                pool.add(item(weighted));
            }
        }
        Arbitrary<Backpack> bags = Arbitraries.oneOf(Arbitraries.just(LayoutFixtures.fullGrid()), LayoutArbitraries.openAreas());
        return LayoutArbitraries.layouts(bags, pool, 30, new Cell(4, 3));
    }

    @Provide
    Arbitrary<Integer> storedCounts() {
        return Arbitraries.oneOf(Arbitraries.just(StorageBox.CAPACITY), Arbitraries.integers().between(0, StorageBox.CAPACITY));
    }

    @Provide
    Arbitrary<List<Boolean>> lockMasks() {
        return Arbitraries.of(true, false).list().ofMaxSize(12);
    }

    private static Set<IngredientPair> locksFrom(Layout layout, StorageBox storage, List<Boolean> lockMask) {
        List<RecipeLine> lines = CRAFTER.craft(layout, storage, Set.of(), RecipeCrafterTest.ids()).lines();
        Set<IngredientPair> locks = new HashSet<>();
        for (int index = 0; index < Math.min(lines.size(), lockMask.size()); index++) {
            if (lockMask.get(index)) {
                locks.add(lines.get(index).pair());
            }
        }
        return locks;
    }

    private static StorageBox storageOf(int count) {
        List<StoredEntry> stored = new ArrayList<>();
        for (int index = 0; index < count; index++) {
            stored.add(new StoredItem(new InstanceId("stored%02d".formatted(index)), item("HUH_CAT")));
        }
        return new StorageBox(stored);
    }

    private static Map<InstanceId, ItemCode> codesById(Layout layout, StorageBox storage) {
        Map<InstanceId, ItemCode> codes = new HashMap<>(
                layout.items().stream().collect(Collectors.toMap(PlacedItem::id, PlacedItem::code)));
        storage.entries().forEach(stored -> assertThat(codes.put(stored.id(), stored.code())).isNull());
        return codes;
    }

    private static ItemCode resultOf(RecipeCode code) {
        return RECIPES.get(code).result();
    }

    private static String kindOf(RecipeLine line, boolean noRoom) {
        if (line.locked()) {
            return "locked";
        }
        if (line.color() == LineColor.GOLD) {
            return "gold";
        }
        return noRoom ? "noRoom" : "conflict";
    }
}
