package dev.meowmeta.engine.catalog;

import dev.meowmeta.engine.grid.Backpack;
import dev.meowmeta.engine.grid.Cell;
import dev.meowmeta.engine.grid.Placement;
import dev.meowmeta.engine.grid.PlacementResult;
import dev.meowmeta.engine.grid.Rotation;
import java.util.List;
import java.util.regex.Pattern;

/** One {@code bots.json} backpack; enforces the per-template parser invariants of {@code catalog/schema/bot.schema.json}. */
public record BotTemplate(Code code, ClassCode classCode, BotTier tier, List<BotBag> bags, List<BotItem> items) {
    public record Code(String value) {
        private static final Pattern UPPER_SNAKE_CASE = Pattern.compile("[A-Z][A-Z0-9_]*");
        private static final int MAX_LENGTH = 48;

        public Code {
            if (value.length() > MAX_LENGTH || !UPPER_SNAKE_CASE.matcher(value).matches()) {
                throw new IllegalArgumentException("BotCode must be UPPER_SNAKE_CASE of at most " + MAX_LENGTH + " characters: " + value);
            }
        }

        @Override
        public String toString() {
            return value;
        }
    }

    public record BotBag(Bag bag, Rotation rotation, Cell anchor) {
        public Placement placement() {
            return new Placement(bag.cells(), rotation, anchor);
        }
    }

    public record BotItem(Item item, Rotation rotation, Cell anchor) {
        public Placement placement() {
            return new Placement(item.cells(), rotation, anchor);
        }
    }

    public BotTemplate {
        bags = List.copyOf(bags);
        items = List.copyOf(items);
        if (bags.isEmpty() || items.isEmpty()) {
            throw new IllegalArgumentException("a bot template needs at least one bag and one item");
        }
        bags.forEach(bag -> requireOffered(bag.bag().code(), bag.bag().classPool(), classCode));
        items.forEach(item -> requireOffered(item.item().code(), item.item().classPool(), classCode));
        requireLegalLayout(bags, items);
    }

    private static void requireOffered(ItemCode code, ClassPool classPool, ClassCode classCode) {
        if (classPool != ClassPool.ALL && !classPool.name().equals(classCode.name())) {
            throw new IllegalArgumentException(code + " has classPool " + classPool + ", not ALL or " + classCode);
        }
    }

    private static void requireLegalLayout(List<BotBag> bags, List<BotItem> items) {
        Backpack backpack = Backpack.empty();
        for (BotBag bag : bags) {
            backpack = placed(backpack.placeBag(bag.placement()), "bag " + bag.bag().code() + " at " + bag.anchor());
        }
        for (BotItem item : items) {
            backpack = placed(backpack.placeItem(item.placement()), "item " + item.item().code() + " at " + item.anchor());
        }
    }

    private static Backpack placed(PlacementResult result, String piece) {
        return switch (result) {
            case PlacementResult.Placed placed -> placed.backpack();
            case PlacementResult.Rejected rejected -> throw new IllegalArgumentException(piece + " is illegal: " + rejected.violation());
        };
    }
}
