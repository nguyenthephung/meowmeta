package dev.meowmeta.engine.catalog;

import static dev.meowmeta.engine.catalog.JsonObject.UNBOUNDED;

import java.util.List;
import java.util.Optional;
import java.util.OptionalInt;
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
    private static final String MAX_STACKS = "maxStacks";
    private static final String TARGET_TAGS = "targetTags";
    private static final String PER_STATUS_STACKS = "perStatusStacks";
    private static final String VISUAL = "visual";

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
            case "AFTER_BATTLE_START" -> json.with(Trigger.AfterBattleStart::new, TYPE);
            case "AT_MS" -> json.with(() -> new Trigger.AtMs(json.millis("atMs")), TYPE, "atMs");
            case "ON_CRIT" -> json.with(Trigger.OnCrit::new, TYPE);
            case "ON_OWN_ITEM_TRIGGERED" -> json.with(
                    () -> new Trigger.OnOwnItemTriggered(json.enumValue("scope", OwnItemScope.class)), TYPE, "scope");
            case "ON_BLOCK_GAINED" -> json.with(() -> new Trigger.OnBlockGained(json.amount("per")), TYPE, "per");
            case "ON_ENEMY_STATUS_AT_LEAST" -> json.with(
                    () -> new Trigger.OnEnemyStatusAtLeast(json.enumValue(STATUS, StatusType.class), json.amount("atLeast")),
                    TYPE, STATUS, "atLeast");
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
            case "DAMAGE" -> json.with(() -> damage(json), TYPE, "min", "max", "delivery", "ignoreBlockPermille", "cannotMiss", VISUAL);
            case "GAIN_STATUS" -> json.with(
                    () -> new Action.GainStatus(json.enumValue(STATUS, StatusType.class), json.amount(STACKS), gainPerGoldHeld(json)),
                    TYPE, STATUS, STACKS, PER_GOLD_HELD, MAX_STACKS);
            case "APPLY_STATUS" -> json.with(
                    () -> new Action.ApplyStatus(json.enumValue(STATUS, StatusType.class), json.amount(STACKS)), TYPE, STATUS, STACKS);
            case "HEAL" -> json.with(() -> new Action.Heal(json.amount(AMOUNT)), TYPE, AMOUNT);
            case "STAMINA" -> json.with(() -> new Action.Stamina(json.milliStamina(MILLI_STAMINA)), TYPE, MILLI_STAMINA);
            case "DRAIN_ENEMY_STAMINA" -> json.with(
                    () -> new Action.DrainEnemyStamina(json.milliStamina(MILLI_STAMINA)), TYPE, MILLI_STAMINA);
            case "SPEED_MODIFIER" -> json.with(() -> new Action.SpeedModifier(
                    json.enumValue(TARGET, ModifierTarget.class), targetTags(json), json.permille(PERMILLE),
                    json.bool(PER_STAR_MATCH, false), json.optionalMillis(DURATION_MS)),
                    TYPE, TARGET, TARGET_TAGS, PERMILLE, PER_STAR_MATCH, DURATION_MS);
            case "CRIT_BONUS" -> json.with(() -> new Action.CritBonus(
                    json.enumValue(TARGET, ModifierTarget.class), json.chance(PERMILLE), json.bool(PER_STAR_MATCH, false)),
                    TYPE, TARGET, PERMILLE, PER_STAR_MATCH);
            case "DAMAGE_BONUS" -> json.with(() -> new Action.DamageBonus(
                    json.enumValue(TARGET, ModifierTarget.class), targetTags(json), json.amount(AMOUNT), damageBonusScaling(json)),
                    TYPE, TARGET, TARGET_TAGS, AMOUNT, PER_STAR_MATCH, PER_GOLD_HELD, PER_STATUS_STACKS);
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
            case "DAMAGE_AMPLIFY" -> json.with(() -> new Action.DamageAmplify(
                    json.enumValue(TARGET, ModifierTarget.class), targetTags(json), json.permille(PERMILLE),
                    json.optional(PER_STATUS_STACKS).map(scaling -> perStatusStacks(scaling, json.at(PER_STATUS_STACKS)))),
                    TYPE, TARGET, TARGET_TAGS, PERMILLE, PER_STATUS_STACKS);
            case "STATUS_GAIN_AMPLIFY" -> json.with(() -> new Action.StatusGainAmplify(
                    json.enumValue(TARGET, ModifierTarget.class), statuses(json), json.permille(PERMILLE)), TYPE, TARGET, STATUSES, PERMILLE);
            case "EFFECT_AMPLIFY" -> json.with(() -> new Action.EffectAmplify(
                    json.enumValue(TARGET, ModifierTarget.class), json.permille(PERMILLE)), TYPE, TARGET, PERMILLE);
            case "STAMINA_COST_REDUCTION" -> json.with(() -> new Action.StaminaCostReduction(
                    json.enumValue(TARGET, ModifierTarget.class), json.chance(PERMILLE)), TYPE, TARGET, PERMILLE);
            case "FATIGUE_DAMAGE_REDUCTION" -> json.with(() -> new Action.FatigueDamageReduction(json.chance(PERMILLE)), TYPE, PERMILLE);
            case "ENEMY_STATUS_TICK_INTERVAL" -> json.with(() -> enemyStatusTickInterval(json), TYPE, STATUS, "intervalMs");
            case "STEAL_BLOCK" -> json.with(() -> new Action.StealBlock(json.chance(PERMILLE)), TYPE, PERMILLE);
            default -> throw unknownType(json, "action");
        };
    }

    private static Action.Damage damage(JsonObject json) {
        json.optionalEnum(VISUAL, Action.Damage.Visual.class);
        return new Action.Damage(json.amount("min"), json.amount("max"), json.enumValue("delivery", Delivery.class),
                json.optionalChance("ignoreBlockPermille"), json.bool("cannotMiss", false));
    }

    private static List<StatusType> statuses(JsonObject json) {
        return json.distinctList(STATUSES, 1, UNBOUNDED, (node, path) -> JsonObject.enumOf(node, path, StatusType.class));
    }

    private static Action.DamageBonus.Scaling damageBonusScaling(JsonObject json) {
        boolean perStarMatch = json.bool(PER_STAR_MATCH, false);
        if (json.optional(PER_STATUS_STACKS).isPresent()) {
            if (perStarMatch || json.optional(PER_GOLD_HELD).isPresent()) {
                throw new CatalogException(json.at(PER_STATUS_STACKS), "perStatusStacks excludes perStarMatch and perGoldHeld");
            }
            return perStatusStacks(json.required(PER_STATUS_STACKS), json.at(PER_STATUS_STACKS));
        }
        return json.optional(PER_GOLD_HELD).<Action.DamageBonus.Scaling>map(gold -> {
            if (perStarMatch) {
                throw new CatalogException(json.at(PER_GOLD_HELD), "perGoldHeld excludes perStarMatch");
            }
            return new Action.DamageBonus.PerGoldHeld(json.amount(PER_GOLD_HELD));
        }).orElse(perStarMatch ? new Action.DamageBonus.PerStarMatch() : new Action.DamageBonus.Flat());
    }
    private static Action.PerStatusStacks perStatusStacks(JsonNode node, String path) {
        JsonObject json = JsonObject.of(node, path);
        return json.with(() -> new Action.PerStatusStacks(
                json.enumValue("hero", Hero.class), json.enumValue(STATUS, StatusType.class), json.amount(STACKS)), "hero", STATUS, STACKS);
    }
    private static Optional<Action.GainStatus.PerGoldHeld> gainPerGoldHeld(JsonObject json) {
        Optional<Integer> maxStacks = json.optionalInteger(MAX_STACKS, 1, 999);
        if (maxStacks.isPresent() && json.optional(PER_GOLD_HELD).isEmpty()) {
            throw new CatalogException(json.at(MAX_STACKS), "maxStacks requires perGoldHeld");
        }
        return json.optional(PER_GOLD_HELD).map(gold -> new Action.GainStatus.PerGoldHeld(
                json.amount(PER_GOLD_HELD), maxStacks.map(OptionalInt::of).orElse(OptionalInt.empty())));
    }
    private static List<Tag> targetTags(JsonObject json) {
        return json.optional(TARGET_TAGS)
                .map(tags -> json.distinctList(TARGET_TAGS, 1, UNBOUNDED, (tag, at) -> JsonObject.enumOf(tag, at, Tag.class)))
                .orElse(List.of());
    }
    private static Action.EnemyStatusTickInterval enemyStatusTickInterval(JsonObject json) {
        StatusType status = json.enumValue(STATUS, StatusType.class);
        Millis interval = json.millis("intervalMs");
        return JsonObject.construct(json.at(STATUS), () -> new Action.EnemyStatusTickInterval(status, interval));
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
