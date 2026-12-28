package dev.meowmeta.server.api;
import com.fasterxml.jackson.annotation.JsonInclude;
import dev.meowmeta.engine.grid.Cell;
import java.util.List;
import java.util.Objects;
/**
 * {@code RunState} in {@code docs/API_CONTRACT.yaml}, nested schemas included. {@code subclassCode} is absent until the
 * GDD 1.2 pick and {@code subclassOffer} is present exactly in phase {@code SUBCLASS_SELECT}.
 */
@JsonInclude(JsonInclude.Include.NON_NULL)
public record RunState(
        String runId,
        String classCode,
        String subclassCode,
        int round,
        int hearts,
        int trophies,
        int gold,
        Economy economy,
        String status,
        String phase,
        List<String> subclassOffer,
        Backpack backpack,
        ShopState shop,
        BuildStats buildStats) {
    public RunState {
        Objects.requireNonNull(runId, "runId");
        Objects.requireNonNull(economy, "economy");
        Objects.requireNonNull(backpack, "backpack");
        Objects.requireNonNull(shop, "shop");
        Objects.requireNonNull(buildStats, "buildStats");
        subclassOffer = subclassOffer == null ? null : List.copyOf(subclassOffer);
    }
    /** {@code GridPoint}: x is the column 0-8, y is the row 0-6. */
    public record GridPoint(int x, int y) {
        public GridPoint {
            if (!dev.meowmeta.engine.grid.Backpack.isOnGrid(new Cell(x, y))) {
                throw new IllegalArgumentException("a GridPoint is a cell of the 7x9 grid: (" + x + "," + y + ")");
            }
        }

        public Cell cell() {
            return new Cell(x, y);
        }
    }
    public record Backpack(List<BagPlacement> bags, List<ItemPlacement> items, List<StoredItem> storage, List<RecipeLink> recipeLinks) {
        public Backpack {
            bags = List.copyOf(bags);
            items = List.copyOf(items);
            storage = List.copyOf(storage);
            recipeLinks = List.copyOf(recipeLinks);
        }
    }
    public record BagPlacement(String bagInstanceId, String bagCode, GridPoint anchor, int rotation) {
    }
    public record ItemPlacement(String itemInstanceId, String itemCode, GridPoint anchor, int rotation) {
    }
    public record StoredItem(String instanceId, String itemCode) {
    }
    public record RecipeLink(String recipeCode, String primaryInstanceId, String secondaryInstanceId, String color, boolean locked) {
    }
    /** {@code RunEconomy}. */
    public record Economy(int winStreak, int lossStreak, RoundIncome lastIncome) {
        public Economy {
            Objects.requireNonNull(lastIncome, "lastIncome");
        }
    }
    public record RoundIncome(int base, int interest, int streak) {
    }
    public record ShopState(List<ShopSlot> slots, int rollCost, int freeRolls) {
        public ShopState {
            slots = List.copyOf(slots);
        }
    }
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record ShopSlot(int slotIndex, ShopOffer offer, boolean reserved) {
    }
    public record ShopOffer(String itemCode, String rarity, int price, boolean onSale) {
    }
    public record BuildStats(int dpsMilli, int staminaUseMilliPerSec, int staminaRegenMilliPerSec) {
    }
}
