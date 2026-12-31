package dev.meowmeta.engine.catalog;

import java.util.Collections;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;

/** Shop offer draw odds and On Sale probabilities from {@code catalog/rules.json} {@code shop}. */
public record ShopRule(int baseOnSalePermille, int onSaleCapPermille, List<Tier> tiers) {
    private static final int MAX_ROUND = 18;
    private static final int MAX_PERMILLE = 1_000;

    public record Tier(
            int maxRound,
            int bagChancePermille,
            Map<Rarity, Integer> bagRarityWeights,
            Map<Rarity, Integer> itemRarityWeights) {
        public Tier {
            if (maxRound < 1 || maxRound > MAX_ROUND) {
                throw new IllegalArgumentException("maxRound must be 1.." + MAX_ROUND + ": " + maxRound);
            }
            if (bagChancePermille < 0 || bagChancePermille > MAX_PERMILLE) {
                throw new IllegalArgumentException("bagChancePermille must be 0.." + MAX_PERMILLE + ": " + bagChancePermille);
            }
            bagRarityWeights = normalizedWeights("bagRarityWeights", bagRarityWeights);
            itemRarityWeights = normalizedWeights("itemRarityWeights", itemRarityWeights);
        }

        private static Map<Rarity, Integer> normalizedWeights(String field, Map<Rarity, Integer> raw) {
            Objects.requireNonNull(raw, field);
            EnumMap<Rarity, Integer> positive = new EnumMap<>(Rarity.class);
            for (Map.Entry<Rarity, Integer> entry : raw.entrySet()) {
                Rarity rarity = Objects.requireNonNull(entry.getKey(), field + " key");
                int weight = Objects.requireNonNull(entry.getValue(), field + " weight");
                if (rarity == Rarity.UNIQUE) {
                    throw new IllegalArgumentException(field + " cannot include UNIQUE");
                }
                if (weight < 0 || weight > MAX_PERMILLE) {
                    throw new IllegalArgumentException(field + " weight for " + rarity + " must be 0.." + MAX_PERMILLE + ": " + weight);
                }
                if (weight > 0) {
                    positive.put(rarity, weight);
                }
            }
            if (positive.isEmpty()) {
                throw new IllegalArgumentException(field + " must have at least one positive weight");
            }
            return Collections.unmodifiableMap(positive);
        }
    }

    public ShopRule {
        if (baseOnSalePermille < 0 || baseOnSalePermille > MAX_PERMILLE) {
            throw new IllegalArgumentException("baseOnSalePermille must be 0.." + MAX_PERMILLE + ": " + baseOnSalePermille);
        }
        if (onSaleCapPermille < baseOnSalePermille || onSaleCapPermille > MAX_PERMILLE) {
            throw new IllegalArgumentException(
                    "onSaleCapPermille must be " + baseOnSalePermille + ".." + MAX_PERMILLE + ": " + onSaleCapPermille);
        }
        tiers = List.copyOf(Objects.requireNonNull(tiers, "tiers"));
        if (tiers.isEmpty()) {
            throw new IllegalArgumentException("shop.tiers must be non-empty");
        }
        for (int index = 1; index < tiers.size(); index++) {
            if (tiers.get(index).maxRound() <= tiers.get(index - 1).maxRound()) {
                throw new IllegalArgumentException("shop.tiers maxRound must strictly increase: " + tiers);
            }
        }
        if (tiers.getLast().maxRound() != MAX_ROUND) {
            throw new IllegalArgumentException("last shop.tiers maxRound must be " + MAX_ROUND + ": " + tiers.getLast().maxRound());
        }
    }

    public int saleThresholdPermille(Permille onSaleBonus) {
        return Math.min(onSaleCapPermille, baseOnSalePermille + onSaleBonus.value());
    }

    public Tier tierFor(int round) {
        if (round < 1 || round > MAX_ROUND) {
            throw new IllegalArgumentException("round must be 1.." + MAX_ROUND + ": " + round);
        }
        for (Tier tier : tiers) {
            if (round <= tier.maxRound()) {
                return tier;
            }
        }
        throw new IllegalStateException("no shop tier covers round " + round);
    }
}
