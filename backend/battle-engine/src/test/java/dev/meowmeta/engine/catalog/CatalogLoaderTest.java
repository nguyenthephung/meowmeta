package dev.meowmeta.engine.catalog;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import dev.meowmeta.engine.event.Tick;
import dev.meowmeta.engine.grid.Cell;
import dev.meowmeta.engine.grid.Polyomino;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.function.Function;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.MethodSource;

class CatalogLoaderTest {
    private static final String ECONOMY = "'economy':{'roundGold':{'base':6,'roundCap':4},'interest':{'goldPerStep':10,'cap':0,'classCap':{'RICH':3}},'streakGold':[{'minStreak':2,'gold':1},{'minStreak':4,'gold':2}],'freeRoll':{'minLossStreak':3},'rollCost':{'base':2,'step':1,'cap':6}}";
    private static final String SHOP = "'shop':{'baseOnSalePermille':100,'onSaleCapPermille':400,'tiers':["
            + "{'maxRound':2,'bagChancePermille':220,'bagRarityWeights':{'COMMON':90,'RARE':10},'itemRarityWeights':{'COMMON':82,'RARE':18,'EPIC':0,'LEGENDARY':0,'GODLY':0}},"
            + "{'maxRound':4,'bagChancePermille':200,'bagRarityWeights':{'COMMON':80,'RARE':20},'itemRarityWeights':{'COMMON':58,'RARE':34,'EPIC':8,'LEGENDARY':0,'GODLY':0}},"
            + "{'maxRound':7,'bagChancePermille':160,'bagRarityWeights':{'COMMON':70,'RARE':30},'itemRarityWeights':{'COMMON':40,'RARE':38,'EPIC':19,'LEGENDARY':3,'GODLY':0}},"
            + "{'maxRound':11,'bagChancePermille':120,'bagRarityWeights':{'COMMON':60,'RARE':40},'itemRarityWeights':{'COMMON':26,'RARE':35,'EPIC':29,'LEGENDARY':8,'GODLY':2}},"
            + "{'maxRound':18,'bagChancePermille':80,'bagRarityWeights':{'COMMON':55,'RARE':45},'itemRarityWeights':{'COMMON':16,'RARE':30,'EPIC':36,'LEGENDARY':13,'GODLY':5}}]}";
    private static final ShopRule EXPECTED_SHOP = new ShopRule(100, 400, List.of(
            new ShopRule.Tier(2, 220, Map.of(Rarity.COMMON, 90, Rarity.RARE, 10), Map.of(Rarity.COMMON, 82, Rarity.RARE, 18)),
            new ShopRule.Tier(4, 200, Map.of(Rarity.COMMON, 80, Rarity.RARE, 20), Map.of(Rarity.COMMON, 58, Rarity.RARE, 34, Rarity.EPIC, 8)),
            new ShopRule.Tier(7, 160, Map.of(Rarity.COMMON, 70, Rarity.RARE, 30),
                    Map.of(Rarity.COMMON, 40, Rarity.RARE, 38, Rarity.EPIC, 19, Rarity.LEGENDARY, 3)),
            new ShopRule.Tier(11, 120, Map.of(Rarity.COMMON, 60, Rarity.RARE, 40),
                    Map.of(Rarity.COMMON, 26, Rarity.RARE, 35, Rarity.EPIC, 29, Rarity.LEGENDARY, 8, Rarity.GODLY, 2)),
            new ShopRule.Tier(18, 80, Map.of(Rarity.COMMON, 55, Rarity.RARE, 45),
                    Map.of(Rarity.COMMON, 16, Rarity.RARE, 30, Rarity.EPIC, 36, Rarity.LEGENDARY, 13, Rarity.GODLY, 5))));
    private static Catalog catalog;

    @BeforeAll
    static void loadMvpCatalog() {
        catalog = CatalogLoader.load(CatalogFiles.CATALOG_DIR);
    }

    @Test
    void t2_realCatalogLoadsNinetySixItemsNineBagsThirtyRecipesFourClassesTwelveSubclasses() {
        assertThat(catalog.items()).hasSize(96);
        assertThat(catalog.recipes()).hasSize(30);
        assertThat(catalog.subclasses()).hasSize(12).allSatisfy(subclass -> assertThat(subclass.relic().value()).isEqualTo(subclass.code().value()));
        assertThat(catalog.bags()).hasSize(9);
        assertThat(catalog.classes()).extracting(HeroClass::code)
                .containsExactly(ClassCode.CHAOS, ClassCode.RICH, ClassCode.EMO, ClassCode.TECH);
    }

    @Test
    void d2_recipesKeepCatalogArrayOrderAsTieBreak() {
        assertThat(catalog.recipes()).extracting(recipe -> recipe.code().value()).startsWith(
                "POP_CAT_FLAMETHROWER", "SACRED_FLAME_SANDAL", "TYCOON_BELUGA",
                "SPIKED_HELMET", "VENOM_KING_BANANA_CAT", "ELECTRIC_FEATHER_DUSTER", "FROST_POP_CAT", "LEGENDARY_SANDAL");
    }

    @Test
    void t2_everyRecipeHasAClassThatCanBuyBothIngredients() {
        Map<ItemCode, Item> items = catalog.items().stream().collect(Collectors.toMap(Item::code, Function.identity()));
        assertThat(catalog.recipes()).allSatisfy(recipe -> assertThat(Arrays.stream(ClassCode.values())
                .filter(classCode -> buyable(items.get(recipe.primary()), classCode) && buyable(items.get(recipe.secondary()), classCode)))
                .as("classes able to buy both ingredients of %s", recipe.code())
                .isNotEmpty());
    }

    private static boolean buyable(Item item, ClassCode classCode) {
        return item.shopEligible() && (item.classPool() == ClassPool.ALL || item.classPool().name().equals(classCode.name()));
    }

    @Test
    void a3_realRulesDeclareFoodComboOfOneHundredPermille() {
        assertThat(catalog.rules().foodCombo()).isEqualTo(new FoodComboRule(new Permille(100)));
    }
    @Test
    void gdd1_1_gdd6_1_rulesParseTheHeroHpCurveAndTheFatigueStartTick() {
        Rules rules = CatalogLoader.parseRules(CatalogFiles.json(
                "{'foodCombo':{'speedBonusPermille':100},'heroHp':{'base':90,'earlyRounds':4,'earlyPerRound':12,'latePerRound':30},'fatigue':{'startTick':210},'subclassPickRound':6,"
                        + ECONOMY + "," + SHOP + "}"));
        assertThat(rules).isEqualTo(new Rules(
                new FoodComboRule(new Permille(100)), new HeroHpCurve(90, 4, 12, 30), new FatigueRule(new Tick(210)), 6,
                EconomyRuleTest.GDD, EXPECTED_SHOP));
    }
    @Test
    void gdd1_2_realRulesPickTheSubclassInRoundFive() {
        assertThat(catalog.rules().subclassPickRound()).isEqualTo(5);
    }
    @ParameterizedTest
    @CsvSource({"1", "11"})
    void rulesSchema_subclassPickRoundOutsideTwoToTenIsRejected(int round) {
        assertThatThrownBy(() -> CatalogLoader.parseRules(CatalogFiles.json(
                "{'foodCombo':{'speedBonusPermille':100},'heroHp':{'base':90,'earlyRounds':4,'earlyPerRound':12,'latePerRound':30},'fatigue':{'startTick':210},'subclassPickRound':"
                        + round + "," + ECONOMY + "," + SHOP + "}")))
                .isInstanceOf(CatalogException.class)
                .hasMessageContaining("$.subclassPickRound");
    }
    @Test
    void gdd1_2_realRulesDeclareThePhase65EconomyAndShopOdds() {
        assertThat(catalog.rules().economy()).isEqualTo(EconomyRuleTest.GDD);
        assertThat(catalog.rules().shop()).isEqualTo(EXPECTED_SHOP);
        assertThat(catalog.rules().shop().saleThresholdPermille(new Permille(0))).isEqualTo(100);
        assertThat(catalog.rules().shop().saleThresholdPermille(new Permille(100))).isEqualTo(200);
        assertThat(catalog.rules().shop().saleThresholdPermille(new Permille(950))).isEqualTo(400);
        assertThat(catalog.rules().shop().tierFor(1).bagChancePermille()).isEqualTo(220);
        assertThat(catalog.rules().shop().tierFor(14).bagChancePermille()).isEqualTo(80);
    }
    @ParameterizedTest
    @CsvSource(delimiter = '|', value = {
        "{'roundGold':{'base':6,'roundCap':4},'interest':{'goldPerStep':10,'cap':0},'streakGold':[{'minStreak':2,'gold':1}],'rollCost':{'base':2,'step':1,'cap':6}}|freeRoll",
        "{'roundGold':{'base':6,'roundCap':4},'interest':{'goldPerStep':10,'cap':0},'streakGold':[{'minStreak':2,'gold':1}],'freeRoll':{'minLossStreak':3}}|rollCost",
        "{'roundGold':{'base':6,'roundCap':4},'interest':{'goldPerStep':10,'cap':0},'streakGold':[{'minStreak':2,'gold':1}],'freeRoll':{'minLossStreak':3},'rollCost':{'base':4,'step':1,'cap':3}}|rollCost",
        "{'roundGold':{'base':6,'roundCap':4},'interest':{'goldPerStep':0,'cap':0},'streakGold':[{'minStreak':2,'gold':1}],'freeRoll':{'minLossStreak':3},'rollCost':{'base':2,'step':1,'cap':6}}|$.economy.interest.goldPerStep",
        "{'roundGold':{'base':6,'roundCap':4},'interest':{'goldPerStep':10,'cap':0,'classCap':{'BOSS':3}},'streakGold':[{'minStreak':2,'gold':1}],'freeRoll':{'minLossStreak':3},'rollCost':{'base':2,'step':1,'cap':6}}|BOSS",
        "{'roundGold':{'base':6,'roundCap':4},'interest':{'goldPerStep':10,'cap':0},'streakGold':[],'freeRoll':{'minLossStreak':3},'rollCost':{'base':2,'step':1,'cap':6}}|$.economy.streakGold",
        "{'roundGold':{'base':6,'roundCap':4},'interest':{'goldPerStep':10,'cap':0},'streakGold':[{'minStreak':4,'gold':2},{'minStreak':2,'gold':1}],'freeRoll':{'minLossStreak':3},'rollCost':{'base':2,'step':1,'cap':6}}|minStreak",
    })
    void rulesSchema_invalidEconomyIsRejected(String economy, String messageFragment) {
        assertThatThrownBy(() -> CatalogLoader.parseRules(CatalogFiles.json(
                "{'foodCombo':{'speedBonusPermille':100},'heroHp':{'base':90,'earlyRounds':4,'earlyPerRound':12,'latePerRound':30},'fatigue':{'startTick':210},'subclassPickRound':5,'economy':"
                        + economy + "," + SHOP + "}")))
                .isInstanceOf(CatalogException.class)
                .hasMessageContaining(messageFragment);
    }
    @ParameterizedTest
    @CsvSource(delimiter = '|', value = {
        "{'baseOnSalePermille':200,'onSaleCapPermille':100,'tiers':[{'maxRound':18,'bagChancePermille':100,'bagRarityWeights':{'COMMON':100},'itemRarityWeights':{'COMMON':100}}]}|onSaleCapPermille",
        "{'baseOnSalePermille':100,'onSaleCapPermille':400,'tiers':[{'maxRound':12,'bagChancePermille':100,'bagRarityWeights':{'COMMON':100},'itemRarityWeights':{'COMMON':100}}]}|18",
        "{'baseOnSalePermille':100,'onSaleCapPermille':400,'tiers':[{'maxRound':5,'bagChancePermille':100,'bagRarityWeights':{'COMMON':100},'itemRarityWeights':{'COMMON':100}},{'maxRound':5,'bagChancePermille':80,'bagRarityWeights':{'COMMON':100},'itemRarityWeights':{'COMMON':100}}]}|strictly increase",
        "{'baseOnSalePermille':100,'onSaleCapPermille':400,'tiers':[{'maxRound':18,'bagChancePermille':100,'bagRarityWeights':{'COMMON':100},'itemRarityWeights':{'UNIQUE':100}}]}|UNIQUE",
        "{'baseOnSalePermille':100,'onSaleCapPermille':400,'tiers':[{'maxRound':18,'bagChancePermille':100,'bagRarityWeights':{'COMMON':0},'itemRarityWeights':{'COMMON':100}}]}|positive weight",
    })
    void rulesSchema_invalidShopIsRejected(String shop, String messageFragment) {
        assertThatThrownBy(() -> CatalogLoader.parseRules(CatalogFiles.json(
                "{'foodCombo':{'speedBonusPermille':100},'heroHp':{'base':90,'earlyRounds':4,'earlyPerRound':12,'latePerRound':30},'fatigue':{'startTick':210},'subclassPickRound':5,"
                        + ECONOMY + ",'shop':" + shop + "}")))
                .isInstanceOf(CatalogException.class)
                .hasMessageContaining(messageFragment);
    }
    @Test
    void gdd2_5_q3_piggyBankIsNeverOnSaleWhileOtherItemsDefaultToOnSaleEligible() {
        assertThat(item("PIGGY_BANK").onSaleEligible()).isFalse();
        assertThat(item("POP_CAT").onSaleEligible()).isTrue();
    }
    @ParameterizedTest
    @CsvSource(delimiter = '|', value = {
        "{'foodCombo':{'speedBonusPermille':100},'fatigue':{'startTick':210}}|heroHp",
        "{'foodCombo':{'speedBonusPermille':100},'heroHp':{'base':90,'earlyRounds':4,'earlyPerRound':12,'latePerRound':30},'fatigue':{'startTick':210},'subclassPickRound':5}|economy",
        "{'foodCombo':{'speedBonusPermille':100},'heroHp':{'base':90,'earlyRounds':4,'earlyPerRound':12,'latePerRound':30},'fatigue':{'startTick':210},'subclassPickRound':5," + ECONOMY + "}|shop",
        "{'foodCombo':{'speedBonusPermille':100},'heroHp':{'base':90,'earlyRounds':4,'earlyPerRound':12,'latePerRound':30},'fatigue':{'startTick':210}}|subclassPickRound",
        "{'foodCombo':{'speedBonusPermille':100},'heroHp':{'base':90,'earlyRounds':4,'earlyPerRound':12,'latePerRound':30}}|fatigue",
        "{'foodCombo':{'speedBonusPermille':100},'heroHp':{'base':90,'earlyRounds':4,'earlyPerRound':501,'latePerRound':30},'fatigue':{'startTick':210}}|$.heroHp.earlyPerRound",
        "{'foodCombo':{'speedBonusPermille':100},'heroHp':{'base':90,'earlyRounds':4,'earlyPerRound':12,'latePerRound':501},'fatigue':{'startTick':210}}|$.heroHp.latePerRound",
        "{'foodCombo':{'speedBonusPermille':100},'heroHp':{'base':90,'earlyRounds':18,'earlyPerRound':12,'latePerRound':30},'fatigue':{'startTick':210}}|$.heroHp.earlyRounds",
        "{'foodCombo':{'speedBonusPermille':100},'heroHp':{'base':0,'earlyRounds':4,'earlyPerRound':12,'latePerRound':30},'fatigue':{'startTick':210}}|$.heroHp.base",
        "{'foodCombo':{'speedBonusPermille':100},'heroHp':{'base':90,'earlyRounds':4,'earlyPerRound':12,'latePerRound':30},'fatigue':{'startTick':0}}|$.fatigue.startTick",
        "{'foodCombo':{'speedBonusPermille':100},'heroHp':{'base':90,'earlyRounds':4,'earlyPerRound':12,'latePerRound':30},'fatigue':{'startTick':210,'every':10}}|every",
    })
    void rulesSchema_missingOrOutOfRangeHeroHpAndFatigueAreRejected(String json, String messageFragment) {
        assertThatThrownBy(() -> CatalogLoader.parseRules(CatalogFiles.json(json)))
                .isInstanceOf(CatalogException.class)
                .hasMessageContaining(messageFragment);
    }
    @Test
    void gdd5_5_fourLeafCloverIsAnAccessoryThatGivesLuckAtBattleStartAndAnOnSaleBonusOnEveryShopRoll() {
        Item clover = item("FOUR_LEAF_CLOVER");
        assertThat(clover.tags()).containsExactly(Tag.ACCESSORY);
        assertThat(clover.classPool()).isEqualTo(ClassPool.RICH);
        assertThat(clover.cooldown()).isEmpty();
        assertThat(clover.starSlots()).isEmpty();
        assertThat(clover.effects()).containsExactly(
                new Effect(new Trigger.BattleStart(), List.of(), Optional.empty(), List.of(new Action.GainStatus(StatusType.LUCK, 2, Optional.empty()))),
                new Effect(new Trigger.ShopRoll(), List.of(), Optional.empty(), List.of(new Action.OnSaleChanceBonus(new Permille(100)))));
    }

    @Test
    void popCatParsesBrandedUnitsStarSlotsAndSealedEffects() {
        Item popCat = item("POP_CAT");

        assertThat(popCat.tags()).containsExactly(Tag.CAT, Tag.WEAPON);
        assertThat(popCat.cooldown()).contains(new Millis(2000));
        assertThat(popCat.staminaCost()).isEqualTo(new MilliStamina(800));
        assertThat(popCat.sellRefund()).isEqualTo(new Permille(500));
        assertThat(popCat.cells()).isEqualTo(new Polyomino(List.of(new Cell(0, 0), new Cell(0, 1))));
        assertThat(popCat.starSlots()).first().isEqualTo(new StarSlot(new Cell(-1, 0), List.of(Tag.FOOD)));
        assertThat(popCat.effects()).containsExactly(
                new Effect(new Trigger.OnCooldown(), List.of(), Optional.empty(),
                        List.of(new Action.Damage(3, 5, Delivery.RANGED, Optional.empty(), false))),
                new Effect(new Trigger.Passive(), List.of(), Optional.empty(),
                        List.of(new Action.SpeedModifier(ModifierTarget.THIS_ITEM, List.of(), new Permille(100), true, Optional.empty()))));
    }

    @Test
    void gemEffectsCarryStarTagAndIntervalTrigger() {
        Item ruby = item("RUBY_GEM");

        assertThat(ruby.cooldown()).isEmpty();
        assertThat(ruby.effects()).extracting(Effect::starTag).containsExactly(Optional.of(Tag.WEAPON), Optional.of(Tag.ARMOR));
        assertThat(ruby.effects().get(1).trigger()).isEqualTo(new Trigger.EveryMs(new Millis(4000)));
    }

    @Test
    void damageParsesOptionalIgnoreBlockPermille() {
        assertThat(item("PIXEL_PIG_SPEAR").effects().get(0).actions())
                .containsExactly(new Action.Damage(8, 11, Delivery.MELEE, Optional.of(new Permille(500)), false));
    }

    @Test
    void bagParsesSellableMovableAndBagContentsModifier() {
        Bag charger = catalog.bags().stream().filter(bag -> bag.code().value().equals("TECH_CHARGER_BACKPACK")).findFirst().orElseThrow();

        assertThat(charger.sellable()).isFalse();
        assertThat(charger.shopEligible()).isFalse();
        assertThat(charger.cells().cells()).hasSize(4);
        assertThat(charger.effects().get(1).actions())
                .containsExactly(new Action.StarEffectAmplify(ModifierTarget.BAG_CONTENTS, new Permille(300)));
    }

    static Stream<Path> invalidFixtures() {
        try (Stream<Path> cases = Files.list(CatalogFiles.INVALID_FIXTURES)) {
            return cases.flatMap(CatalogLoaderTest::jsonFiles).toList().stream();
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    @ParameterizedTest
    @MethodSource("invalidFixtures")
    void everyInvalidSchemaFixtureIsRejectedAtParseTime(Path fixture) {
        assertThatThrownBy(() -> CatalogLoader.parseFile(fixture)).isInstanceOf(CatalogException.class);
    }

    @ParameterizedTest
    @CsvSource({
        "empty-cells/items.json, $[0].cells",
        "unknown-status/items.json, FREEZE",
        "recipe-missing-result/recipes.json, $[0].result",
    })
    void invalidFixtureRejectionNamesTheOffendingLocation(String fixture, String messageFragment) {
        assertThatThrownBy(() -> CatalogLoader.parseFile(CatalogFiles.INVALID_FIXTURES.resolve(fixture)))
                .isInstanceOf(CatalogException.class)
                .hasMessageContaining(messageFragment);
    }

    @ParameterizedTest
    @CsvSource({"items.json", "bags.json", "recipes.json", "classes.json", "rules.json"})
    void validSchemaFixturesParseFileByFile(String file) {
        assertThat(CatalogLoader.parseFile(CatalogFiles.VALID_FIXTURES.resolve(file))).isNotEmpty();
    }

    @Test
    void gdd71_itemFx_isAcceptedAndIgnoredByTheEngine() {
        String item = "[{'code':'POP_CAT','name':{'vi':'Pop Cat','en':'Pop Cat'},'tags':['CAT'],'rarity':'COMMON',"
                + "'classPool':'CHAOS','price':4,'shopEligible':true,'cells':[{'dx':0,'dy':0}],'effects':[]%s}]";
        String fx = ",'fx':{'style':'BUBBLE','color':'#ead4aa','size':'SMALL','voice':{'wave':'SINE','pitchHz':880,'durationMs':60}}";
        assertThat(CatalogLoader.parseItems(CatalogFiles.json(item.formatted(fx))))
                .isEqualTo(CatalogLoader.parseItems(CatalogFiles.json(item.formatted(""))));
    }

    @Test
    void gdd711_itemMaterial_isAcceptedAndIgnoredByTheEngine() {
        String item = "[{'code':'POP_CAT','name':{'vi':'Pop Cat','en':'Pop Cat'},'tags':['CAT']%s,'rarity':'COMMON',"
                + "'classPool':'CHAOS','price':4,'shopEligible':true,'cells':[{'dx':0,'dy':0}],'effects':[]}]";
        assertThat(CatalogLoader.parseItems(CatalogFiles.json(item.formatted(",'material':'CAT'"))))
                .isEqualTo(CatalogLoader.parseItems(CatalogFiles.json(item.formatted(""))));
    }

    @Test
    void gdd711_bagMaterial_isAcceptedAndIgnoredByTheEngine() {
        String bag = "[{'code':'BELT_POUCH','name':{'vi':'Túi Đeo Hông','en':'Belt Pouch'}%s,'rarity':'COMMON',"
                + "'classPool':'ALL','price':3,'shopEligible':true,'sellable':true,'movable':true,"
                + "'cells':[{'dx':0,'dy':0}],'effects':[]}]";
        assertThat(CatalogLoader.parseBags(CatalogFiles.json(bag.formatted(",'material':'LEATHER'"))))
                .isEqualTo(CatalogLoader.parseBags(CatalogFiles.json(bag.formatted(""))));
    }

    private static Item item(String code) {
        return catalog.items().stream().filter(item -> item.code().value().equals(code)).findFirst().orElseThrow();
    }

    private static Stream<Path> jsonFiles(Path directory) {
        try (Stream<Path> files = Files.list(directory)) {
            return files.filter(file -> file.toString().endsWith(".json")).toList().stream();
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }
}
