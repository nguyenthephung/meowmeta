package dev.meowmeta.engine.catalog;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.List;
import java.util.Optional;
import java.util.OptionalInt;
import java.util.stream.Stream;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.MethodSource;

class EffectParserTest {
    static Stream<Arguments> triggers() {
        return Stream.of(
                Arguments.of("{'type':'PASSIVE'}", new Trigger.Passive()),
                Arguments.of("{'type':'BATTLE_START'}", new Trigger.BattleStart()),
                Arguments.of("{'type':'ON_COOLDOWN'}", new Trigger.OnCooldown()),
                Arguments.of("{'type':'EVERY_MS','intervalMs':4000}", new Trigger.EveryMs(new Millis(4000))),
                Arguments.of("{'type':'ON_HIT'}", new Trigger.OnHit()),
                Arguments.of("{'type':'ON_HIT_TAKEN'}", new Trigger.OnHitTaken(false)),
                Arguments.of("{'type':'ON_HIT_TAKEN','meleeOnly':true}", new Trigger.OnHitTaken(true)),
                Arguments.of("{'type':'ON_HP_BELOW','permille':500}", new Trigger.OnHpBelow(new Permille(500))),
                Arguments.of("{'type':'ON_BLOCK_DEPLETED_FIRST'}", new Trigger.OnBlockDepletedFirst()),
                Arguments.of("{'type':'ON_FATIGUE_START'}", new Trigger.OnFatigueStart()),
                Arguments.of("{'type':'AFTER_BATTLE_START'}", new Trigger.AfterBattleStart()),
                Arguments.of("{'type':'AT_MS','atMs':12000}", new Trigger.AtMs(new Millis(12000))),
                Arguments.of("{'type':'ON_CRIT'}", new Trigger.OnCrit()),
                Arguments.of("{'type':'ON_OWN_ITEM_TRIGGERED','scope':'STAR_TARGETS'}", new Trigger.OnOwnItemTriggered(OwnItemScope.STAR_TARGETS)),
                Arguments.of("{'type':'ON_OWN_ITEM_TRIGGERED','scope':'OWN_ITEMS'}", new Trigger.OnOwnItemTriggered(OwnItemScope.OWN_ITEMS)),
                Arguments.of("{'type':'ON_BLOCK_GAINED','per':10}", new Trigger.OnBlockGained(10)),
                Arguments.of("{'type':'ON_ENEMY_STATUS_AT_LEAST','status':'POISON','atLeast':15}",
                        new Trigger.OnEnemyStatusAtLeast(StatusType.POISON, 15)),
                Arguments.of("{'type':'SHOP_START'}", new Trigger.ShopStart()),
                Arguments.of("{'type':'SHOP_END'}", new Trigger.ShopEnd()),
                Arguments.of("{'type':'SHOP_ROLL'}", new Trigger.ShopRoll()));
    }

    @ParameterizedTest
    @MethodSource("triggers")
    void effectSchema_everyTriggerVariantParsesIntoItsSealedRecord(String json, Trigger expected) {
        assertThat(EffectParser.trigger(CatalogFiles.json(json), "$")).isEqualTo(expected);
    }

    static Stream<Arguments> conditions() {
        return Stream.of(
                Arguments.of("{'type':'HP_BELOW','permille':300}", new Condition.HpBelow(new Permille(300))),
                Arguments.of("{'type':'ENEMY_HAS_STATUS','status':'POISON','atLeast':5}", new Condition.EnemyHasStatus(StatusType.POISON, 5)),
                Arguments.of("{'type':'ENEMY_DEBUFF_COUNT_AT_LEAST','count':2}", new Condition.EnemyDebuffCountAtLeast(2)),
                Arguments.of("{'type':'EVERY_NTH_TRIGGER','n':3}", new Condition.EveryNthTrigger(3)),
                Arguments.of("{'type':'CHANCE','permille':200}", new Condition.Chance(new Permille(200))),
                Arguments.of("{'type':'BAG_ITEM_COUNT_AT_LEAST','count':3}", new Condition.BagItemCountAtLeast(3)),
                Arguments.of("{'type':'STAR_TARGET_COUNT_AT_LEAST','count':2}", new Condition.StarTargetCountAtLeast(2)));
    }

    @ParameterizedTest
    @MethodSource("conditions")
    void effectSchema_everyConditionVariantParsesIntoItsSealedRecord(String json, Condition expected) {
        assertThat(EffectParser.condition(CatalogFiles.json(json), "$")).isEqualTo(expected);
    }

    static Stream<Arguments> actions() {
        return Stream.of(
                Arguments.of("{'type':'DAMAGE','min':3,'max':5,'delivery':'RANGED','cannotMiss':true}",
                        new Action.Damage(3, 5, Delivery.RANGED, Optional.empty(), true)),
                Arguments.of("{'type':'GAIN_STATUS','status':'HASTE','stacks':1}", new Action.GainStatus(StatusType.HASTE, 1, Optional.empty())),
                Arguments.of("{'type':'GAIN_STATUS','status':'BLOCK','stacks':3,'perGoldHeld':2,'maxStacks':45}",
                        new Action.GainStatus(StatusType.BLOCK, 3, Optional.of(new Action.GainStatus.PerGoldHeld(2, OptionalInt.of(45))))),
                Arguments.of("{'type':'GAIN_STATUS','status':'BLOCK','stacks':3,'perGoldHeld':2}",
                        new Action.GainStatus(StatusType.BLOCK, 3, Optional.of(new Action.GainStatus.PerGoldHeld(2, OptionalInt.empty())))),
                Arguments.of("{'type':'APPLY_STATUS','status':'BURN','stacks':2}", new Action.ApplyStatus(StatusType.BURN, 2)),
                Arguments.of("{'type':'HEAL','amount':3}", new Action.Heal(3)),
                Arguments.of("{'type':'STAMINA','milliStamina':500}", new Action.Stamina(new MilliStamina(500))),
                Arguments.of("{'type':'DRAIN_ENEMY_STAMINA','milliStamina':300}", new Action.DrainEnemyStamina(new MilliStamina(300))),
                Arguments.of("{'type':'SPEED_MODIFIER','target':'STAR_TARGETS','permille':150,'durationMs':3000}",
                        new Action.SpeedModifier(ModifierTarget.STAR_TARGETS, List.of(), new Permille(150), false, Optional.of(new Millis(3000)))),
                Arguments.of("{'type':'SPEED_MODIFIER','target':'OWN_ITEMS','targetTags':['FOOD','CAT'],'permille':200}",
                        new Action.SpeedModifier(ModifierTarget.OWN_ITEMS, List.of(Tag.FOOD, Tag.CAT), new Permille(200), false, Optional.empty())),
                Arguments.of("{'type':'SPEED_MODIFIER','target':'RANDOM_OWN_ITEM','permille':400,'durationMs':3000}",
                        new Action.SpeedModifier(ModifierTarget.RANDOM_OWN_ITEM, List.of(), new Permille(400), false, Optional.of(new Millis(3000)))),
                Arguments.of("{'type':'CRIT_BONUS','target':'THIS_ITEM','permille':100,'perStarMatch':true}",
                        new Action.CritBonus(ModifierTarget.THIS_ITEM, new Permille(100), true)),
                Arguments.of("{'type':'DAMAGE_BONUS','target':'STAR_TARGETS','amount':1}",
                        new Action.DamageBonus(ModifierTarget.STAR_TARGETS, List.of(), 1, new Action.DamageBonus.Flat())),
                Arguments.of("{'type':'DAMAGE_BONUS','target':'OWN_ITEMS','targetTags':['WEAPON','CAT'],'amount':1,"
                                + "'perStatusStacks':{'hero':'SELF','status':'VAMPIRISM','stacks':3}}",
                        new Action.DamageBonus(ModifierTarget.OWN_ITEMS, List.of(Tag.WEAPON, Tag.CAT), 1,
                                new Action.PerStatusStacks(Hero.SELF, StatusType.VAMPIRISM, 3))),
                Arguments.of("{'type':'DAMAGE_BONUS','target':'THIS_ITEM','amount':1,'perStarMatch':true}",
                        new Action.DamageBonus(ModifierTarget.THIS_ITEM, List.of(), 1, new Action.DamageBonus.PerStarMatch())),
                Arguments.of("{'type':'DAMAGE_BONUS','target':'THIS_ITEM','amount':2,'perGoldHeld':10}",
                        new Action.DamageBonus(ModifierTarget.THIS_ITEM, List.of(), 2, new Action.DamageBonus.PerGoldHeld(10))),
                Arguments.of("{'type':'STAR_EFFECT_AMPLIFY','target':'BAG_CONTENTS','permille':300}",
                        new Action.StarEffectAmplify(ModifierTarget.BAG_CONTENTS, new Permille(300))),
                Arguments.of("{'type':'REDUCE_INCOMING_DAMAGE','amount':2}", new Action.ReduceIncomingDamage(2)),
                Arguments.of("{'type':'INCOMING_CRIT_REDUCTION','permille':250}", new Action.IncomingCritReduction(new Permille(250))),
                Arguments.of("{'type':'NEGATE_INCOMING_STATUS','statuses':['POISON','BURN'],'stacks':3}",
                        new Action.NegateIncomingStatus(List.of(StatusType.POISON, StatusType.BURN), 3)),
                Arguments.of("{'type':'REDUCE_INCOMING_STATUS','statuses':['POISON'],'permille':200}",
                        new Action.ReduceIncomingStatus(List.of(StatusType.POISON), new Permille(200))),
                Arguments.of("{'type':'DESTROY_ENEMY_BLOCK','amount':4}", new Action.DestroyEnemyBlock(4)),
                Arguments.of("{'type':'DIVINE_SHIELD','charges':1,'minDamage':5}", new Action.DivineShield(1, 5)),
                Arguments.of("{'type':'FREEZE_ITEM','selector':'MOST_EXPENSIVE_ENEMY_ITEM','durationMs':3500}",
                        new Action.FreezeItem(FreezeSelector.MOST_EXPENSIVE_ENEMY_ITEM, new Millis(3500))),
                Arguments.of("{'type':'FREEZE_STAMINA','durationMs':2000}", new Action.FreezeStamina(new Millis(2000))),
                Arguments.of("{'type':'CLEANSE','from':'SELF','kind':'DEBUFF','count':2}",
                        new Action.Cleanse(Hero.SELF, StatusKind.DEBUFF, new CleanseCount.Groups(2))),
                Arguments.of("{'type':'CLEANSE','from':'ENEMY','kind':'BUFF','count':'ALL'}",
                        new Action.Cleanse(Hero.ENEMY, StatusKind.BUFF, new CleanseCount.All())),
                Arguments.of("{'type':'STEAL_STATUS','kind':'BUFF','stacks':2}", new Action.StealStatus(2)),
                Arguments.of("{'type':'RETRIGGER','count':1}", new Action.Retrigger(1)),
                Arguments.of("{'type':'GOLD','amount':3}", new Action.Gold(3)),
                Arguments.of("{'type':'ON_SALE_CHANCE_BONUS','permille':100}", new Action.OnSaleChanceBonus(new Permille(100))),
                Arguments.of("{'type':'REVIVE','hpPermille':300}", new Action.Revive(new Permille(300))),
                Arguments.of("{'type':'DAMAGE_AMPLIFY','target':'OWN_ITEMS','targetTags':['WEAPON','CAT'],'permille':100,"
                                + "'perStatusStacks':{'hero':'ENEMY','status':'BURN','stacks':5}}",
                        new Action.DamageAmplify(ModifierTarget.OWN_ITEMS, List.of(Tag.WEAPON, Tag.CAT), new Permille(100),
                                Optional.of(new Action.PerStatusStacks(Hero.ENEMY, StatusType.BURN, 5)))),
                Arguments.of("{'type':'DAMAGE_AMPLIFY','target':'OWN_CRAFTED_ITEMS','permille':350}",
                        new Action.DamageAmplify(ModifierTarget.OWN_CRAFTED_ITEMS, List.of(), new Permille(350), Optional.empty())),
                Arguments.of("{'type':'STATUS_GAIN_AMPLIFY','target':'OWN_CRAFTED_ITEMS','statuses':['BLOCK'],'permille':350}",
                        new Action.StatusGainAmplify(ModifierTarget.OWN_CRAFTED_ITEMS, List.of(StatusType.BLOCK), new Permille(350))),
                Arguments.of("{'type':'EFFECT_AMPLIFY','target':'STAR_TARGETS','permille':1000}",
                        new Action.EffectAmplify(ModifierTarget.STAR_TARGETS, new Permille(1000))),
                Arguments.of("{'type':'STAMINA_COST_REDUCTION','target':'STAR_TARGETS','permille':250}",
                        new Action.StaminaCostReduction(ModifierTarget.STAR_TARGETS, new Permille(250))),
                Arguments.of("{'type':'FATIGUE_DAMAGE_REDUCTION','permille':500}", new Action.FatigueDamageReduction(new Permille(500))),
                Arguments.of("{'type':'ENEMY_STATUS_TICK_INTERVAL','status':'POISON','intervalMs':1500}",
                        new Action.EnemyStatusTickInterval(StatusType.POISON, new Millis(1500))),
                Arguments.of("{'type':'STEAL_BLOCK','permille':300}", new Action.StealBlock(new Permille(300))));
    }

    @ParameterizedTest
    @MethodSource("actions")
    void effectSchema_everyActionVariantParsesIntoItsSealedRecord(String json, Action expected) {
        assertThat(EffectParser.action(CatalogFiles.json(json), "$")).isEqualTo(expected);
    }

    @Test
    void effectSchema_unknownTriggerType_isRejected() {
        assertThatThrownBy(() -> EffectParser.trigger(CatalogFiles.json("{'type':'ON_DEATH'}"), "$.trigger"))
                .isInstanceOf(CatalogException.class)
                .hasMessageContaining("$.trigger.type")
                .hasMessageContaining("ON_DEATH");
    }

    @Test
    void effectSchema_propertyFromAnotherVariant_isRejected() {
        assertThatThrownBy(() -> EffectParser.trigger(CatalogFiles.json("{'type':'PASSIVE','intervalMs':1000}"), "$"))
                .isInstanceOf(CatalogException.class)
                .hasMessageContaining("intervalMs");
    }

    @Test
    void effectSchema_damageMinAboveMax_isRejected() {
        assertThatThrownBy(() -> EffectParser.action(CatalogFiles.json("{'type':'DAMAGE','min':6,'max':5,'delivery':'MELEE'}"), "$"))
                .isInstanceOf(CatalogException.class)
                .hasMessageContaining("min");
    }

    @ParameterizedTest
    @CsvSource({"LASER", "LIGHTNING"})
    void gdd71_damageVisual_isParsedAndIgnored(String visual) {
        assertThat(EffectParser.action(CatalogFiles.json("{'type':'DAMAGE','min':3,'max':5,'delivery':'RANGED','visual':'" + visual + "'}"), "$"))
                .isEqualTo(new Action.Damage(3, 5, Delivery.RANGED, Optional.empty(), false));
    }

    @Test
    void gdd71_damageVisualOutsideLaserAndLightning_isRejected() {
        assertThatThrownBy(() -> EffectParser.action(
                CatalogFiles.json("{'type':'DAMAGE','min':3,'max':5,'delivery':'RANGED','visual':'FIREBALL'}"), "$"))
                .isInstanceOf(CatalogException.class)
                .hasMessageContaining("$.visual")
                .hasMessageContaining("FIREBALL");
    }

    @Test
    void effectSchema_amountOutOfRange_isRejected() {
        assertThatThrownBy(() -> EffectParser.action(CatalogFiles.json("{'type':'HEAL','amount':0}"), "$"))
                .isInstanceOf(CatalogException.class)
                .hasMessageContaining("$.amount");
    }

    @Test
    void effectSchema_duplicateStatusInList_isRejected() {
        assertThatThrownBy(() -> EffectParser.action(
                CatalogFiles.json("{'type':'REDUCE_INCOMING_STATUS','statuses':['POISON','POISON'],'permille':200}"), "$"))
                .isInstanceOf(CatalogException.class)
                .hasMessageContaining("$.statuses");
    }

    @ParameterizedTest
    @CsvSource({"SHOP_START", "SHOP_END"})
    void effectSchema_goldUnderAShopTrigger_isAccepted(String trigger) {
        assertThat(effect(trigger, "{'type':'GOLD','amount':1}").actions()).containsExactly(new Action.Gold(1));
    }

    @ParameterizedTest
    @CsvSource({"PASSIVE", "BATTLE_START", "ON_COOLDOWN", "ON_HIT", "ON_HIT_TAKEN", "ON_BLOCK_DEPLETED_FIRST"})
    void effectSchema_goldOutsideTheShopTriggers_isRejected(String trigger) {
        assertThatThrownBy(() -> effect(trigger, "{'type':'GOLD','amount':1}"))
                .isInstanceOf(CatalogException.class)
                .hasMessageContaining("$.effects[0]")
                .hasMessageContaining("GOLD");
    }

    @ParameterizedTest
    @CsvSource({"SHOP_START", "SHOP_END", "BATTLE_START", "PASSIVE"})
    void gdd2_5_onSaleChanceBonusOutsideShopRoll_isRejected(String trigger) {
        assertThatThrownBy(() -> effect(trigger, "{'type':'ON_SALE_CHANCE_BONUS','permille':100}"))
                .isInstanceOf(CatalogException.class)
                .hasMessageContaining("$.effects[0]")
                .hasMessageContaining("ON_SALE_CHANCE_BONUS");
    }
    @ParameterizedTest
    @CsvSource(delimiter = '|', value = {"{'type':'GOLD','amount':1}", "{'type':'GAIN_STATUS','status':'LUCK','stacks':2}"})
    void gdd2_5_shopRollWithAnActionOtherThanOnSaleChanceBonus_isRejected(String action) {
        assertThatThrownBy(() -> effect("SHOP_ROLL", action))
                .isInstanceOf(CatalogException.class)
                .hasMessageContaining("$.effects[0]")
                .hasMessageContaining("SHOP_ROLL");
    }
    @Test
    void effectSchema_onSaleChanceBonusAboveOneThousandPermille_isRejected() {
        assertThatThrownBy(() -> EffectParser.action(CatalogFiles.json("{'type':'ON_SALE_CHANCE_BONUS','permille':1001}"), "$"))
                .isInstanceOf(CatalogException.class)
                .hasMessageContaining("$.permille");
    }
    @Test
    void effectSchema_reduceIncomingDamageUnderOnHitTaken_isAccepted() {
        assertThat(effect("ON_HIT_TAKEN", "{'type':'REDUCE_INCOMING_DAMAGE','amount':5}").actions())
                .containsExactly(new Action.ReduceIncomingDamage(5));
    }

    @ParameterizedTest
    @CsvSource({"PASSIVE", "BATTLE_START", "ON_COOLDOWN", "ON_HIT", "SHOP_START"})
    void effectSchema_reduceIncomingDamageOutsideOnHitTaken_isRejected(String trigger) {
        assertThatThrownBy(() -> effect(trigger, "{'type':'REDUCE_INCOMING_DAMAGE','amount':5}"))
                .isInstanceOf(CatalogException.class)
                .hasMessageContaining("$.effects[0]")
                .hasMessageContaining("REDUCE_INCOMING_DAMAGE");
    }

    @Test
    void gdd63_damageBonusWithBothPerGoldHeldAndPerStarMatch_isRejected() {
        assertThatThrownBy(() -> EffectParser.action(CatalogFiles.json(
                "{'type':'DAMAGE_BONUS','target':'THIS_ITEM','amount':2,'perGoldHeld':10,'perStarMatch':true}"), "$"))
                .isInstanceOf(CatalogException.class)
                .hasMessageContaining("perGoldHeld");
    }
    @Test
    void gdd63_damageBonusWithPerGoldHeldAndPerStarMatchFalse_isAccepted() {
        assertThat(EffectParser.action(CatalogFiles.json(
                "{'type':'DAMAGE_BONUS','target':'THIS_ITEM','amount':2,'perGoldHeld':10,'perStarMatch':false}"), "$"))
                .isEqualTo(new Action.DamageBonus(ModifierTarget.THIS_ITEM, List.of(), 2, new Action.DamageBonus.PerGoldHeld(10)));
    }
    @ParameterizedTest
    @CsvSource(delimiter = '|', value = {
            "{'type':'SPEED_MODIFIER','target':'THIS_ITEM','permille':100}",
            "{'type':'DAMAGE_BONUS','target':'THIS_ITEM','amount':1}",
            "{'type':'CRIT_BONUS','target':'THIS_ITEM','permille':100}",
            "{'type':'STAR_EFFECT_AMPLIFY','target':'THIS_ITEM','permille':100}",
            "{'type':'INCOMING_CRIT_REDUCTION','permille':100}",
            "{'type':'NEGATE_INCOMING_STATUS','statuses':['POISON'],'stacks':1}",
            "{'type':'REDUCE_INCOMING_STATUS','statuses':['BLIND'],'permille':1000}",
            "{'type':'REVIVE','hpPermille':200}",
            "{'type':'DAMAGE_AMPLIFY','target':'OWN_ITEMS','permille':100}",
            "{'type':'STATUS_GAIN_AMPLIFY','target':'OWN_ITEMS','statuses':['BLOCK'],'permille':100}",
            "{'type':'EFFECT_AMPLIFY','target':'STAR_TARGETS','permille':1000}",
            "{'type':'STAMINA_COST_REDUCTION','target':'STAR_TARGETS','permille':250}",
            "{'type':'FATIGUE_DAMAGE_REDUCTION','permille':500}",
            "{'type':'ENEMY_STATUS_TICK_INTERVAL','status':'POISON','intervalMs':1500}"})
    void gdd63_passiveAcceptsOnlyTheStandingActions(String action) {
        assertThat(effect("PASSIVE", action).actions()).hasSize(1);
    }
    @ParameterizedTest
    @CsvSource(delimiter = '|', value = {
            "{'type':'GAIN_STATUS','status':'BLOCK','stacks':1}",
            "{'type':'DAMAGE','min':1,'max':2,'delivery':'MELEE'}",
            "{'type':'DIVINE_SHIELD','charges':1,'minDamage':5}",
            "{'type':'RETRIGGER','count':1}",
            "{'type':'STEAL_BLOCK','permille':300}"})
    void gdd63_passiveWithAnActionOutsideTheStandingSet_isRejected(String action) {
        assertThatThrownBy(() -> effect("PASSIVE", action))
                .isInstanceOf(CatalogException.class)
                .hasMessageContaining("$.effects[0]")
                .hasMessageContaining("PASSIVE");
    }
    @ParameterizedTest
    @CsvSource({"THIS_ITEM", "BAG_CONTENTS"})
    void a2_aModifierUnderStarTagTargetingAnythingButStarTargets_isRejected(String target) {
        String json = "[{'starTag':'WEAPON','trigger':{'type':'PASSIVE'},"
                + "'actions':[{'type':'SPEED_MODIFIER','target':'" + target + "','permille':100}]}]";
        assertThatThrownBy(() -> EffectParser.effects(CatalogFiles.json(json), "$.effects"))
                .isInstanceOf(CatalogException.class)
                .hasMessageContaining("$.effects[0]")
                .hasMessageContaining("starTag");
    }
    @Test
    void gdd63_passiveWithConditions_isRejected() {
        String json = "[{'trigger':{'type':'PASSIVE'},'conditions':[{'type':'CHANCE','permille':500}],"
                + "'actions':[{'type':'INCOMING_CRIT_REDUCTION','permille':100}]}]";
        assertThatThrownBy(() -> EffectParser.effects(CatalogFiles.json(json), "$.effects"))
                .isInstanceOf(CatalogException.class)
                .hasMessageContaining("$.effects[0]")
                .hasMessageContaining("PASSIVE");
    }
    @ParameterizedTest
    @CsvSource({"BATTLE_START", "ON_COOLDOWN", "ON_HP_BELOW", "ON_FATIGUE_START"})
    void gdd63_reviveOutsidePassive_isRejected(String trigger) {
        String triggerJson = trigger.equals("ON_HP_BELOW") ? "{'type':'ON_HP_BELOW','permille':500}" : "{'type':'" + trigger + "'}";
        String json = "[{'trigger':" + triggerJson + ",'actions':[{'type':'REVIVE','hpPermille':200}]}]";
        assertThatThrownBy(() -> EffectParser.effects(CatalogFiles.json(json), "$.effects"))
                .isInstanceOf(CatalogException.class)
                .hasMessageContaining("$.effects[0]")
                .hasMessageContaining("REVIVE");
    }
    @ParameterizedTest
    @CsvSource(delimiter = '|', value = {
            "{'type':'DAMAGE_AMPLIFY','target':'OWN_ITEMS','permille':100}|DAMAGE_AMPLIFY",
            "{'type':'STATUS_GAIN_AMPLIFY','target':'OWN_ITEMS','statuses':['BLOCK'],'permille':100}|STATUS_GAIN_AMPLIFY",
            "{'type':'EFFECT_AMPLIFY','target':'STAR_TARGETS','permille':1000}|EFFECT_AMPLIFY",
            "{'type':'STAMINA_COST_REDUCTION','target':'STAR_TARGETS','permille':250}|STAMINA_COST_REDUCTION",
            "{'type':'FATIGUE_DAMAGE_REDUCTION','permille':500}|FATIGUE_DAMAGE_REDUCTION",
            "{'type':'ENEMY_STATUS_TICK_INTERVAL','status':'POISON','intervalMs':1500}|ENEMY_STATUS_TICK_INTERVAL"})
    void gdd63_passiveOnlyActionUnderAnotherTrigger_isRejected(String action, String name) {
        assertThatThrownBy(() -> effect("BATTLE_START", action))
                .isInstanceOf(CatalogException.class)
                .hasMessageContaining("$.effects[0]")
                .hasMessageContaining(name);
    }
    @ParameterizedTest
    @CsvSource(delimiter = '|', value = {
            "{'type':'ON_CRIT'}|{'type':'DAMAGE','min':1,'max':2,'delivery':'RANGED'}|ON_CRIT",
            "{'type':'ON_OWN_ITEM_TRIGGERED','scope':'OWN_ITEMS'}|{'type':'RETRIGGER','count':1}|ON_OWN_ITEM_TRIGGERED",
            "{'type':'ON_BLOCK_GAINED','per':10}|{'type':'GAIN_STATUS','status':'BLOCK','stacks':2}|ON_BLOCK_GAINED",
            "{'type':'ON_BLOCK_GAINED','per':10}|{'type':'STEAL_BLOCK','permille':300}|ON_BLOCK_GAINED"})
    void gdd63_actionThatWouldLoopOnItsOwnTrigger_isRejected(String trigger, String action, String name) {
        String json = "[{'trigger':" + trigger + ",'actions':[" + action + "]}]";
        assertThatThrownBy(() -> EffectParser.effects(CatalogFiles.json(json), "$.effects"))
                .isInstanceOf(CatalogException.class)
                .hasMessageContaining("$.effects[0]")
                .hasMessageContaining(name);
    }
    @Test
    void gdd63_onBlockGainedWithAGainThatIsNotBlock_isAccepted() {
        String json = "[{'trigger':{'type':'ON_BLOCK_GAINED','per':10},'actions':[{'type':'GAIN_STATUS','status':'THORNS','stacks':2}]}]";
        assertThat(EffectParser.effects(CatalogFiles.json(json), "$.effects")).hasSize(1);
    }
    @ParameterizedTest
    @CsvSource(delimiter = '|', value = {
            "PASSIVE|{'type':'SPEED_MODIFIER','target':'RANDOM_OWN_ITEM','permille':100}",
            "BATTLE_START|{'type':'DAMAGE_BONUS','target':'RANDOM_OWN_ITEM','amount':1}",
            "BATTLE_START|{'type':'CRIT_BONUS','target':'RANDOM_OWN_ITEM','permille':100}",
            "PASSIVE|{'type':'DAMAGE_AMPLIFY','target':'RANDOM_OWN_ITEM','permille':100}"})
    void gdd63_randomOwnItemOutsideATriggeredSpeedModifier_isRejected(String trigger, String action) {
        assertThatThrownBy(() -> effect(trigger, action))
                .isInstanceOf(CatalogException.class)
                .hasMessageContaining("$.effects[0]")
                .hasMessageContaining("RANDOM_OWN_ITEM");
    }
    @Test
    void effectSchema_maxStacksWithoutPerGoldHeld_isRejected() {
        assertThatThrownBy(() -> EffectParser.action(CatalogFiles.json("{'type':'GAIN_STATUS','status':'BLOCK','stacks':3,'maxStacks':45}"), "$"))
                .isInstanceOf(CatalogException.class)
                .hasMessageContaining("maxStacks");
    }
    @Test
    void effectSchema_damageBonusWithPerStatusStacksAndPerGoldHeld_isRejected() {
        assertThatThrownBy(() -> EffectParser.action(CatalogFiles.json("{'type':'DAMAGE_BONUS','target':'THIS_ITEM','amount':1,'perGoldHeld':10,"
                + "'perStatusStacks':{'hero':'SELF','status':'LUCK','stacks':2}}"), "$"))
                .isInstanceOf(CatalogException.class)
                .hasMessageContaining("perStatusStacks");
    }
    @Test
    void effectSchema_enemyStatusTickIntervalForAStatusOtherThanPoison_isRejected() {
        assertThatThrownBy(() -> EffectParser.action(CatalogFiles.json("{'type':'ENEMY_STATUS_TICK_INTERVAL','status':'BURN','intervalMs':1000}"), "$"))
                .isInstanceOf(CatalogException.class)
                .hasMessageContaining("$.status");
    }
    @Test
    void effectSchema_emptyTargetTags_isRejected() {
        assertThatThrownBy(() -> EffectParser.action(CatalogFiles.json("{'type':'SPEED_MODIFIER','target':'OWN_ITEMS','targetTags':[],'permille':100}"), "$"))
                .isInstanceOf(CatalogException.class)
                .hasMessageContaining("$.targetTags");
    }
    @Test
    void effectSchema_effectWithoutActions_isRejected() {
        assertThatThrownBy(() -> EffectParser.effects(CatalogFiles.json("[{'trigger':{'type':'PASSIVE'},'actions':[]}]"), "$.effects"))
                .isInstanceOf(CatalogException.class)
                .hasMessageContaining("$.effects[0].actions");
    }

    private static Effect effect(String trigger, String action) {
        String json = "[{'trigger':{'type':'" + trigger + "'},'actions':[" + action + "]}]";
        return EffectParser.effects(CatalogFiles.json(json), "$.effects").getFirst();
    }
}
