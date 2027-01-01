package dev.meowmeta.server.api;

import java.util.List;
import java.util.Objects;

/** {@code MetaStatsResponse} in {@code docs/API_CONTRACT.yaml}. */
public record MetaStatsResponse(
        long totalBattles,
        int minSamples,
        OpponentKind opponentKind,
        String cachedAt,
        List<ClassStat> classes,
        List<SubclassStat> subclasses,
        List<CraftedItemStat> craftedItems) {
    public enum OpponentKind {
        ALL,
        GHOST,
        BOT
    }

    public record ClassStat(
            String classCode,
            long wins,
            long losses,
            long draws,
            long battles,
            int winratePermille) {
        public ClassStat {
            Objects.requireNonNull(classCode, "classCode");
        }
    }

    public record SubclassStat(
            String subclassCode,
            String classCode,
            long wins,
            long losses,
            long draws,
            long battles,
            int winratePermille) {
        public SubclassStat {
            Objects.requireNonNull(subclassCode, "subclassCode");
            Objects.requireNonNull(classCode, "classCode");
        }
    }

    public record CraftedItemStat(
            String itemCode,
            long wins,
            long losses,
            long draws,
            long battles,
            int winratePermille) {
        public CraftedItemStat {
            Objects.requireNonNull(itemCode, "itemCode");
        }
    }

    public MetaStatsResponse {
        Objects.requireNonNull(opponentKind, "opponentKind");
        Objects.requireNonNull(cachedAt, "cachedAt");
        classes = List.copyOf(Objects.requireNonNull(classes, "classes"));
        subclasses = List.copyOf(Objects.requireNonNull(subclasses, "subclasses"));
        craftedItems = List.copyOf(Objects.requireNonNull(craftedItems, "craftedItems"));
    }

    public static int winratePermille(long wins, long battles) {
        return battles == 0 ? 0 : (int) ((wins * 1000L) / battles);
    }
}
