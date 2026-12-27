package dev.meowmeta.engine.catalog;

import static dev.meowmeta.engine.catalog.JsonObject.UNBOUNDED;

import java.util.List;
import tools.jackson.databind.JsonNode;

final class EffectParser {
    private static final String TYPE = "type";
    private static final String STATUS = "status";
    private static final String STACKS = "stacks";
    private static final String AMOUNT = "amount";
    private static final String COUNT = "count";
    private static final String PERMILLE = "permille";
    private static final String TARGET = "target";
    private static final String PER_STAR_MATCH = "perStarMatch";
    private static final String MILLI_STAMINA = "milliStamina";
    private static final String DURATION_MS = "durationMs";
    private static final String STATUSES = "statuses";
    private static final String PER_GOLD_HELD = "perGoldHeld";

    private EffectParser() {
    }

    static List<Effect> effects(JsonNode node, String path) {
        return JsonObject.listOf(node, path, 0, UNBOUNDED, EffectParser::effect);
    }

    static Effect effect(JsonNode node, String path) {
        JsonObject json = JsonObject.of(node, path);
        return json.with(() -> new Effect(
                trigger(json.required("trigger"), json.at("trigger")),
                json.optional("conditions")
                        .map(conditions -> JsonObject.listOf(conditions, json.at("conditions"), 0, UNBOUNDED, EffectParser::condition))
                        .orElse(List.of()),
                json.optionalEnum("starTag", Tag.class),
                json.list("actions", 1, UNBOUNDED, EffectParser::action)),
                "trigger", "conditions", "starTag", "actions");
    }

    static Trigger trigger(JsonNode node, String path) {
        JsonObject json = JsonObject.of(node, path);
        return switch (json.text(TYPE)) {
            case "PASSIVE" -> json.with(Trigger.Passive::new, TYPE);
            case "BATTLE_START" -> json.with(Trigger.BattleStart::new, TYPE);
            case "ON_COOLDOWN" -> json.with(Trigger.OnCooldown::new, TYPE);
            case "EVERY_MS" -> json.with(() -> new Trigger.EveryMs(json.millis("intervalMs")), TYPE, "intervalMs");
            case "ON_HIT" -> json.with(Trigger.OnHit::new, TYPE);
            case "ON_HIT_TAKEN" -> json.with(() -> new Trigger.OnHitTaken(json.bool("meleeOnly", false)), TYPE, "meleeOnly");
            case "ON_HP_BELOW" -> json.with(() -> new Trigger.OnHpBelow(json.chance(PERMILLE)), TYPE, PERMILLE);
            case "ON_BLOCK_DEPLETED_FIRST" -> json.with(Trigger.OnBlockDepletedFirst::new, TYPE);
            case "ON_FATIGUE_START" -> json.with(Trigger.OnFatigueStart::new, TYPE);
            case "SHOP_START" -> json.with(Trigger.ShopStart::new, TYPE);
            case "SHOP_END" -> json.with(Trigger.ShopEnd::new, TYPE);
            case "SHOP_ROLL" -> json.with(Trigger.ShopRoll::new, TYPE);
            default -> throw unknownType(json, "trigger");
        };
    }

    static Condition condition(JsonNode node, String path) {
        JsonObject json = JsonObject.of(node, path);
        return switch (json.text(TYPE)) {
            case "HP_BELOW" -> json.with(() -> new Condition.HpBelow(json.chance(PERMILLE)), TYPE, PERMILLE);
            case "ENEMY_HAS_STATUS" -> json.with(
                    () -> new Condition.EnemyHasStatus(json.enumValue(STATUS, StatusType.class), json.amount("atLeast")),
                    TYPE, STATUS, "atLeast");
            case "ENEMY_DEBUFF_COUNT_AT_LEAST" -> json.with(() -> new Condition.EnemyDebuffCountAtLeast(json.amount(COUNT)), TYPE, COUNT);
            case "EVERY_NTH_TRIGGER" -> json.with(() -> new Condition.EveryNthTrigger(json.integer("n", 2, 20)), TYPE, "n");
            case "CHANCE" -> json.with(() -> new Condition.Chance(json.chance(PERMILLE)), TYPE, PERMILLE);
            case "BAG_ITEM_COUNT_AT_LEAST" -> json.with(() -> new Condition.BagItemCountAtLeast(json.amount(COUNT)), TYPE, COUNT);
            case "STAR_TARGET_COUNT_AT_LEAST" -> json.with(() -> new Condition.StarTargetCountAtLeast(json.amount(COUNT)), TYPE, COUNT);
            default -> throw unknownType(json, "condition");
        };
    }

    static Action action(JsonNode node, String path) {
        JsonObject json = JsonObject.of(node, path);
        return switch (json.text(TYPE)) {
            case "DAMAGE" -> json.with(() -> new Action.Damage(
                    json.amount("min"), json.amount("max"), json.enumValue("delivery", Delivery.class),
                    json.optionalChance("ignoreBlockPermille"), json.bool("cannotMiss", false)),
                    TYPE, "min", "max", "delivery", "ignoreBlockPermille", "cannotMiss");
            case "GAIN_STATUS" -> json.with(
                    () -> new Action.GainStatus(json.enumValue(STATUS, StatusType.class), json.amount(STACKS)), TYPE, STATUS, STACKS);
            case "APPLY_STATUS" -> json.with(
                    () -> new Action.ApplyStatus(json.enumValue(STATUS, StatusType.class), json.amount(STACKS)), TYPE, STATUS, STACKS);
            case "HEAL" -> json.with(() -> new Action.Heal(json.amount(AMOUNT)), TYPE, AMOUNT);
            case "STAMINA" -> json.with(() -> new Action.Stamina(json.milliStamina(MILLI_STAMINA)), TYPE, MILLI_STAMINA);
            case "DRAIN_ENEMY_STAMINA" -> json.with(
                    () -> new Action.DrainEnemyStamina(json.milliStamina(MILLI_STAMINA)), TYPE, MILLI_STAMINA);
            case "SPEED_MODIFIER" -> json.with(() -> new Action.SpeedModifier(
                    json.enumValue(TARGET, ModifierTarget.class), json.permille(PERMILLE),
                    json.bool(PER_STAR_MATCH, false), json.optionalMillis(DURATION_MS)),
                    TYPE, TARGET, PERMILLE, PER_STAR_MATCH, DURATION_MS);
            case "CRIT_BONUS" -> json.with(() -> new Action.CritBonus(
                    json.enumValue(TARGET, ModifierTarget.class), json.chance(PERMILLE), json.bool(PER_STAR_MATCH, false)),
                    TYPE, TARGET, PERMILLE, PER_STAR_MATCH);
            case "DAMAGE_BONUS" -> json.with(() -> new Action.DamageBonus(
                    json.enumValue(TARGET, ModifierTarget.class), json.amount(AMOUNT), damageBonusScaling(json)),
                    TYPE, TARGET, AMOUNT, PER_STAR_MATCH, PER_GOLD_HELD);
            case "STAR_EFFECT_AMPLIFY" -> json.with(() -> new Action.StarEffectAmplify(
                    json.enumValue(TARGET, ModifierTarget.class), json.permille(PERMILLE)), TYPE, TARGET, PERMILLE);
            case "REDUCE_INCOMING_DAMAGE" -> json.with(() -> new Action.ReduceIncomingDamage(json.amount(AMOUNT)), TYPE, AMOUNT);
            case "INCOMING_CRIT_REDUCTION" -> json.with(
                    () -> new Action.IncomingCritReduction(json.chance(PERMILLE)), TYPE, PERMILLE);
            case "NEGATE_INCOMING_STATUS" -> json.with(
                    () -> new Action.NegateIncomingStatus(statuses(json), json.amount(STACKS)), TYPE, STATUSES, STACKS);
            case "REDUCE_INCOMING_STATUS" -> json.with(
                    () -> new Action.ReduceIncomingStatus(statuses(json), json.chance(PERMILLE)), TYPE, STATUSES, PERMILLE);
            case "DESTROY_ENEMY_BLOCK" -> json.with(() -> new Action.DestroyEnemyBlock(json.amount(AMOUNT)), TYPE, AMOUNT);
            case "DIVINE_SHIELD" -> json.with(
                    () -> new Action.DivineShield(json.amount("charges"), json.amount("minDamage")), TYPE, "charges", "minDamage");
            case "FREEZE_ITEM" -> json.with(() -> new Action.FreezeItem(
                    json.enumValue("selector", FreezeSelector.class), json.millis(DURATION_MS)), TYPE, "selector", DURATION_MS);
            case "FREEZE_STAMINA" -> json.with(() -> new Action.FreezeStamina(json.millis(DURATION_MS)), TYPE, DURATION_MS);
            case "CLEANSE" -> json.with(() -> new Action.Cleanse(
                    json.enumValue("from", Hero.class), json.enumValue("kind", StatusKind.class), cleanseCount(json)),
                    TYPE, "from", "kind", COUNT);
            case "STEAL_STATUS" -> json.with(() -> stealStatus(json), TYPE, "kind", STACKS);
            case "RETRIGGER" -> json.with(() -> new Action.Retrigger(json.amount(COUNT)), TYPE, COUNT);
            case "GOLD" -> json.with(() -> new Action.Gold(json.amount(AMOUNT)), TYPE, AMOUNT);
            case "ON_SALE_CHANCE_BONUS" -> json.with(() -> new Action.OnSaleChanceBonus(json.chance(PERMILLE)), TYPE, PERMILLE);
            case "REVIVE" -> json.with(() -> new Action.Revive(json.chance("hpPermille")), TYPE, "hpPermille");
            default -> throw unknownType(json, "action");
        };
    }

    private static List<StatusType> statuses(JsonObject json) {
        return json.distinctList(STATUSES, 1, UNBOUNDED, (node, path) -> JsonObject.enumOf(node, path, StatusType.class));
    }

    private static Action.DamageBonus.Scaling damageBonusScaling(JsonObject json) {
        boolean perStarMatch = json.bool(PER_STAR_MATCH, false);
        return json.optional(PER_GOLD_HELD).<Action.DamageBonus.Scaling>map(gold -> {
            if (perStarMatch) {
                throw new CatalogException(json.at(PER_GOLD_HELD), "perGoldHeld excludes perStarMatch");
            }
            return new Action.DamageBonus.PerGoldHeld(json.amount(PER_GOLD_HELD));
        }).orElse(perStarMatch ? new Action.DamageBonus.PerStarMatch() : new Action.DamageBonus.Flat());
    }
    private static CleanseCount cleanseCount(JsonObject json) {
        JsonNode count = json.required(COUNT);
        if (count.isString() && count.stringValue().equals("ALL")) {
            return new CleanseCount.All();
        }
        return new CleanseCount.Groups(JsonObject.integerOf(count, json.at(COUNT), 1, 999));
    }

    private static Action.StealStatus stealStatus(JsonObject json) {
        if (json.enumValue("kind", StatusKind.class) != StatusKind.BUFF) {
            throw new CatalogException(json.at("kind"), "STEAL_STATUS only steals BUFF stacks");
        }
        return new Action.StealStatus(json.amount(STACKS));
    }

    private static CatalogException unknownType(JsonObject json, String kind) {
        return new CatalogException(json.at(TYPE), "unknown " + kind + " type '" + json.text(TYPE) + "'");
    }
}
