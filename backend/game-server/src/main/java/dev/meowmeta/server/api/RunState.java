package dev.meowmeta.server.api;
import com.fasterxml.jackson.annotation.JsonInclude;
import java.util.List;
import java.util.Objects;
/**
 * {@code RunState} in {@code docs/API_CONTRACT.yaml}, nested schemas included. {@code subclassCode} and
 * {@code subclassOffer} are optional and stay absent until Phase 5 adds subclasses.
 */
public record RunState(
        String runId,
        String classCode,
        int round,
        int hearts,
        int trophies,
        int gold,
        String status,
        String phase,
        Backpack backpack,
        ShopState shop,
        BuildStats buildStats) {
    public RunState {
        Objects.requireNonNull(runId, "runId");
        Objects.requireNonNull(backpack, "backpack");
        Objects.requireNonNull(shop, "shop");
        Objects.requireNonNull(buildStats, "buildStats");
    }
    public record GridPoint(int x, int y) {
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
    public record ShopState(List<ShopSlot> slots, int rollCost) {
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
