package dev.meowmeta.engine.battle;

import dev.meowmeta.engine.catalog.Effect;
import dev.meowmeta.engine.catalog.ItemCode;
import dev.meowmeta.engine.grid.Cell;
import dev.meowmeta.engine.layout.InstanceId;
import dev.meowmeta.engine.layout.PlacedBag;
import dev.meowmeta.engine.layout.PlacedItem;
import java.util.Comparator;
import java.util.List;

sealed interface Source {
    Comparator<Source> SCAN_ORDER = Comparator.comparing(Source::anchor, Cell.ROW_MAJOR)
            .thenComparingInt(source -> source instanceof OfBag ? 0 : 1);

    InstanceId id();

    ItemCode code();

    Cell anchor();

    List<Effect> effects();

    record OfItem(PlacedItem placed) implements Source {
        @Override
        public InstanceId id() {
            return placed.id();
        }

        @Override
        public ItemCode code() {
            return placed.code();
        }

        @Override
        public Cell anchor() {
            return placed.anchor();
        }

        @Override
        public List<Effect> effects() {
            return placed.item().effects();
        }
    }

    record OfBag(PlacedBag placed) implements Source {
        @Override
        public InstanceId id() {
            return placed.id();
        }

        @Override
        public ItemCode code() {
            return placed.bag().code();
        }

        @Override
        public Cell anchor() {
            return placed.anchor();
        }

        @Override
        public List<Effect> effects() {
            return placed.bag().effects();
        }
    }
}
