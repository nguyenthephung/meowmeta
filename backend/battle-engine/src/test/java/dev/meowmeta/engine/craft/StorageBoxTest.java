package dev.meowmeta.engine.craft;

import static dev.meowmeta.engine.layout.LayoutFixtures.bag;
import static dev.meowmeta.engine.layout.LayoutFixtures.item;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatIllegalArgumentException;

import dev.meowmeta.engine.catalog.ItemCode;
import dev.meowmeta.engine.layout.InstanceId;
import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.Test;

class StorageBoxTest {
    @Test
    void gdd2_1_aStoredBagKeepsItsIdAndBagCode() {
        StorageBox box = StorageBox.empty().add(new StoredBag(new InstanceId("leather1"), bag("LEATHER_POUCH")));

        assertThat(box.entries()).singleElement().satisfies(entry -> {
            assertThat(entry.id()).isEqualTo(new InstanceId("leather1"));
            assertThat(entry.code()).isEqualTo(new ItemCode("LEATHER_POUCH"));
        });
    }

    @Test
    void gdd2_1_bagsAndItemsShareTheTwelveEntryLimit() {
        List<StoredEntry> entries = new ArrayList<>(huhCats(StorageBox.CAPACITY - 1));
        entries.add(new StoredBag(new InstanceId("leather1"), bag("LEATHER_POUCH")));

        StorageBox full = new StorageBox(entries);

        assertThat(full.isFull()).isTrue();
        assertThatIllegalArgumentException().isThrownBy(() -> full.add(new StoredBag(new InstanceId("belt0001"), bag("BELT_POUCH"))));
    }

    @Test
    void gdd2_1_anInstanceIdIsStoredOnceAcrossItemsAndBags() {
        InstanceId shared = new InstanceId("shared01");

        assertThatIllegalArgumentException().isThrownBy(() -> new StorageBox(List.of(
                new StoredItem(shared, item("HUH_CAT")),
                new StoredBag(shared, bag("BELT_POUCH")))));
    }

    private static List<StoredEntry> huhCats(int count) {
        List<StoredEntry> entries = new ArrayList<>();
        for (int index = 0; index < count; index++) {
            entries.add(new StoredItem(new InstanceId("stored%02d".formatted(index)), item("HUH_CAT")));
        }
        return entries;
    }
}
