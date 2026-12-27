package dev.meowmeta.engine.event;

import dev.meowmeta.engine.grid.Cell;
import dev.meowmeta.engine.layout.PlacedBag;
import dev.meowmeta.engine.layout.PlacedItem;
import dev.meowmeta.engine.summary.CombatStatsSummary;
import dev.meowmeta.engine.summary.ItemCombatStats;
import java.util.List;
import tools.jackson.databind.json.JsonMapper;
import tools.jackson.databind.node.ArrayNode;
import tools.jackson.databind.node.ObjectNode;

/** Writes events as the {@code BattleEvent} JSON of {@code docs/API_CONTRACT.yaml}; field order is fixed so equal battles give equal bytes. */
public final class BattleEventJson {
    private static final JsonMapper MAPPER = JsonMapper.builder().build();

    private BattleEventJson() {
    }

    public static String write(List<BattleEvent> events) {
        ArrayNode array = MAPPER.createArrayNode();
        events.forEach(event -> array.add(node(event)));
        return MAPPER.writeValueAsString(array);
    }

    public static String writeSummary(CombatStatsSummary summary) {
        return MAPPER.writeValueAsString(summary(summary));
    }

    private static ObjectNode node(BattleEvent event) {
        ObjectNode node = MAPPER.createObjectNode();
        node.put("type", event.getClass().getSimpleName());
        node.put("tick", event.tick().value());
        switch (event) {
            case BattleStarted started -> {
                node.put("seed", Long.toString(started.seed()));
                node.put("firstSide", started.firstSide().name());
                node.set("leftHero", hero(started.leftHero()));
                node.set("rightHero", hero(started.rightHero()));
                node.set("leftGrid", grid(started.leftGrid()));
                node.set("rightGrid", grid(started.rightGrid()));
            }
            case ItemTriggered triggered -> {
                node.put("side", triggered.side().name());
                node.put("itemInstanceId", triggered.itemInstanceId().value());
                node.put("itemCode", triggered.itemCode().value());
                node.put("targetSide", triggered.targetSide().name());
                node.put("triggeredStarCount", triggered.triggeredStarCount());
                node.put("milliStaminaAfter", triggered.milliStaminaAfter().value());
            }
            case AttackResolved attack -> {
                node.put("side", attack.side().name());
                node.put("itemInstanceId", attack.itemInstanceId().value());
                node.put("rawDamage", attack.rawDamage());
                node.put("isCrit", attack.isCrit());
                node.put("isMissed", attack.isMissed());
                node.put("divineShieldBroken", attack.divineShieldBroken());
                node.put("blockAbsorbed", attack.blockAbsorbed());
                node.put("hpLost", attack.hpLost());
                node.put("vampirismHealed", attack.vampirismHealed());
                node.put("thornsReflected", attack.thornsReflected());
                node.put("thornsBlockAbsorbed", attack.thornsBlockAbsorbed());
                node.put("thornsHpLost", attack.thornsHpLost());
            }
            case OutOfStamina outOfStamina -> {
                node.put("side", outOfStamina.side().name());
                node.put("itemInstanceId", outOfStamina.itemInstanceId().value());
                node.put("milliStamina", outOfStamina.milliStamina().value());
            }
            case StatusChanged changed -> {
                node.put("side", changed.side().name());
                node.put("statusType", changed.statusType().name());
                node.put("delta", changed.delta());
                node.put("newTotal", changed.newTotal());
                changed.sourceItemId().ifPresent(source -> node.put("sourceItemId", source.value()));
            }
            case StatusTicked ticked -> {
                node.put("side", ticked.side().name());
                node.put("statusType", ticked.statusType().name());
                node.put("amount", ticked.amount());
                node.put("blockAbsorbed", ticked.blockAbsorbed());
                node.put("hpLost", ticked.hpLost());
                node.put("hpHealed", ticked.hpHealed());
            }
            case HeroHealed healed -> {
                node.put("side", healed.side().name());
                node.put("sourceItemId", healed.sourceItemId().value());
                node.put("amount", healed.amount());
                node.put("hpHealed", healed.hpHealed());
            }
            case StaminaChanged changed -> {
                node.put("side", changed.side().name());
                node.put("delta", changed.delta().value());
                node.put("newTotal", changed.newTotal().value());
                node.put("sourceItemId", changed.sourceItemId().value());
            }
            case FatigueTicked fatigue -> {
                node.put("leftDamage", fatigue.leftDamage());
                node.put("rightDamage", fatigue.rightDamage());
            }
            case HeroRevived revived -> {
                node.put("side", revived.side().name());
                node.put("sourceItemId", revived.sourceItemId().value());
                node.put("restoredHp", revived.restoredHp().value());
            }
            case DivineShieldChanged shield -> {
                node.put("side", shield.side().name());
                node.put("delta", shield.delta());
                node.put("newTotal", shield.newTotal());
            }
            case ItemFrozen frozen -> {
                node.put("side", frozen.side().name());
                node.put("itemInstanceId", frozen.itemInstanceId().value());
                node.put("untilTick", frozen.untilTick());
            }
            case StaminaFrozen frozen -> {
                node.put("side", frozen.side().name());
                node.put("untilTick", frozen.untilTick());
            }
            case BattleEnded ended -> {
                node.put("winner", ended.winner().name());
                node.put("totalTicks", ended.totalTicks().value());
                node.set("leftFinal", finalState(ended.leftFinal()));
                node.set("rightFinal", finalState(ended.rightFinal()));
                node.set("combatStatsSummary", summary(ended.combatStatsSummary()));
            }
        }
        return node;
    }

    private static ObjectNode hero(HeroInit hero) {
        ObjectNode node = MAPPER.createObjectNode();
        node.put("classCode", hero.classCode().name());
        node.put("maxHp", hero.maxHp().value());
        node.put("milliStamina", hero.milliStamina().value());
        return node;
    }

    private static ObjectNode finalState(HeroFinalState hero) {
        ObjectNode node = MAPPER.createObjectNode();
        node.put("hp", hero.hp().value());
        node.put("block", hero.block());
        node.put("milliStamina", hero.milliStamina().value());
        return node;
    }
    private static ObjectNode grid(GridSnapshot grid) {
        ObjectNode node = MAPPER.createObjectNode();
        ArrayNode bags = node.putArray("bags");
        for (PlacedBag bag : grid.bags()) {
            ObjectNode bagNode = bags.addObject();
            bagNode.put("bagInstanceId", bag.id().value());
            bagNode.put("bagCode", bag.bag().code().value());
            bagNode.set("anchor", point(bag.anchor()));
            bagNode.put("rotation", bag.rotation().degrees());
        }
        ArrayNode items = node.putArray("items");
        for (PlacedItem item : grid.items()) {
            ObjectNode itemNode = items.addObject();
            itemNode.put("itemInstanceId", item.id().value());
            itemNode.put("itemCode", item.code().value());
            itemNode.set("anchor", point(item.anchor()));
            itemNode.put("rotation", item.rotation().degrees());
        }
        return node;
    }

    private static ObjectNode point(Cell cell) {
        ObjectNode node = MAPPER.createObjectNode();
        node.put("x", cell.x());
        node.put("y", cell.y());
        return node;
    }

    private static ObjectNode summary(CombatStatsSummary summary) {
        ObjectNode node = MAPPER.createObjectNode();
        node.set("left", itemStats(summary.left()));
        node.set("right", itemStats(summary.right()));
        return node;
    }

    private static ArrayNode itemStats(List<ItemCombatStats> stats) {
        ArrayNode array = MAPPER.createArrayNode();
        for (ItemCombatStats item : stats) {
            ObjectNode node = array.addObject();
            node.put("itemInstanceId", item.itemInstanceId().value());
            node.put("itemCode", item.itemCode().value());
            node.put("triggers", item.triggers());
            node.put("damageDealt", item.damageDealt());
            node.put("blockGained", item.blockGained());
            node.put("hpHealed", item.hpHealed());
        }
        return array;
    }
}
