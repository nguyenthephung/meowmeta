package dev.meowmeta.engine.battle;

import dev.meowmeta.engine.catalog.BotTemplate;
import dev.meowmeta.engine.catalog.ClassCode;
import dev.meowmeta.engine.event.Hp;
import dev.meowmeta.engine.grid.Backpack;
import dev.meowmeta.engine.grid.Cell;
import dev.meowmeta.engine.grid.PlacementResult;
import dev.meowmeta.engine.layout.InstanceId;
import dev.meowmeta.engine.layout.Layout;
import dev.meowmeta.engine.layout.PlacedBag;
import dev.meowmeta.engine.layout.PlacedItem;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.stream.Stream;

/** One hero's battle input: class, max HP, and a valid backpack of bags and grid items. */
public final class Loadout {
    private static final Comparator<PlacedBag> BAGS_BY_ANCHOR = Comparator.comparing(PlacedBag::anchor, Cell.ROW_MAJOR);

    private final ClassCode classCode;
    private final Hp maxHp;
    private final List<PlacedBag> bags;
    private final Layout layout;

    private Loadout(ClassCode classCode, Hp maxHp, List<PlacedBag> bags, Layout layout) {
        this.classCode = classCode;
        this.maxHp = maxHp;
        this.bags = bags;
        this.layout = layout;
    }

    public static Loadout of(ClassCode classCode, Hp maxHp, List<PlacedBag> bags, List<PlacedItem> items) {
        requireUniqueIds(bags, items);
        Backpack backpack = Backpack.empty();
        for (PlacedBag bag : bags) {
            backpack = switch (backpack.placeBag(bag.placement())) {
                case PlacementResult.Placed placed -> placed.backpack();
                case PlacementResult.Rejected rejected -> throw new IllegalArgumentException(
                        "cannot place bag " + bag.id() + " at " + bag.anchor() + ": " + rejected.violation());
            };
        }
        Layout layout = Layout.of(backpack);
        for (PlacedItem item : items) {
            layout = layout.place(item);
        }
        return new Loadout(classCode, maxHp, bags.stream().sorted(BAGS_BY_ANCHOR).toList(), layout);
    }

    /** A BOT hero from a {@code bots.json} template; bag and item instance ids follow template order. */
    public static Loadout ofBot(BotTemplate template, Hp maxHp) {
        List<PlacedBag> bags = new ArrayList<>();
        for (BotTemplate.BotBag bag : template.bags()) {
            bags.add(new PlacedBag(new InstanceId(String.format(Locale.ROOT, "botbag%02d", bags.size())), bag.bag(), bag.rotation(), bag.anchor()));
        }
        List<PlacedItem> items = new ArrayList<>();
        for (BotTemplate.BotItem item : template.items()) {
            items.add(new PlacedItem(new InstanceId(String.format(Locale.ROOT, "botitem%02d", items.size())), item.item(), item.rotation(),
                    item.anchor()));
        }
        return of(template.classCode(), maxHp, bags, items);
    }
    public ClassCode classCode() {
        return classCode;
    }

    public Hp maxHp() {
        return maxHp;
    }

    /** Bags in anchor {@code (y, x)} order. */
    public List<PlacedBag> bags() {
        return bags;
    }

    public Layout layout() {
        return layout;
    }

    /** Grid items in anchor {@code (y, x)} order. */
    public List<PlacedItem> items() {
        return layout.items().stream().sorted(Layout.BY_ANCHOR).toList();
    }

    private static void requireUniqueIds(List<PlacedBag> bags, List<PlacedItem> items) {
        Set<InstanceId> seen = new HashSet<>();
        Stream.concat(bags.stream().map(PlacedBag::id), items.stream().map(PlacedItem::id)).forEach(id -> {
            if (!seen.add(id)) {
                throw new IllegalArgumentException("instance id " + id + " is used twice in one loadout");
            }
        });
    }
}
