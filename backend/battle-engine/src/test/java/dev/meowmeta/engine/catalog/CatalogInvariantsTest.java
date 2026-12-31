package dev.meowmeta.engine.catalog;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.Arrays;
import java.util.List;
import java.util.stream.Collectors;
import java.util.stream.IntStream;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

class CatalogInvariantsTest {
    private static final String CAT = "{'code':'%s','name':{'vi':'Mèo'},'tags':['CAT'],'rarity':'COMMON','classPool':'ALL',"
            + "'price':3,'shopEligible':true,'cells':[{'dx':0,'dy':0}],'effects':[]}";
    private static final String RELIC = "{'code':'%s','name':{'vi':'Thánh vật'},'tags':['ACCESSORY'],'rarity':'UNIQUE','classPool':'ALL',"
            + "'price':0,'shopEligible':false,'cells':[{'dx':0,'dy':0}],'effects':[]}";
    private static final String BAG = "{'code':'%s','name':{'vi':'Túi'},'rarity':'COMMON','classPool':'ALL','price':0,"
            + "'shopEligible':%s,'sellable':%s,'movable':true,'cells':[{'dx':0,'dy':0}],'effects':[]}";

    @Test
    void bagSchema_codeShared_betweenItemAndBag_isRejected() {
        assertThatThrownBy(() -> catalog(List.of("A_CAT"), List.of(bag("A_CAT", false, false)), "[]", classesUsing("A_CAT", "A_CAT", "A_CAT")))
                .isInstanceOf(CatalogException.class)
                .hasMessageContaining("A_CAT");
    }

    @Test
    void bagSchema_starterBag_notSellableButShopEligible_isRejected() {
        assertThatThrownBy(() -> CatalogLoader.parseBags(CatalogFiles.json("[" + bag("STARTER_X", true, false) + "]")))
                .isInstanceOf(CatalogException.class)
                .hasMessageContaining("$[0]")
                .hasMessageContaining("shopEligible");
    }

    @Test
    void classSchema_starterBagThatIsSellable_isRejected() {
        assertThatThrownBy(() -> catalog(List.of("A_CAT", "B_CAT"), List.of(bag("SHOP_BAG", true, true)), "[]", classesUsing("SHOP_BAG", "A_CAT", "B_CAT")))
                .isInstanceOf(CatalogException.class)
                .hasMessageContaining("SHOP_BAG");
    }

    @Test
    void classSchema_starterItemMissingFromItems_isRejected() {
        assertThatThrownBy(() -> catalog(List.of("A_CAT"), List.of(bag("HOME_BAG", false, false)), "[]", classesUsing("HOME_BAG", "A_CAT", "GHOST_CAT")))
                .isInstanceOf(CatalogException.class)
                .hasMessageContaining("GHOST_CAT");
    }

    @Test
    void classSchema_missingClassCode_isRejected() {
        String onlyChaos = "[{'code':'CHAOS','name':{'vi':'Tổ Lái'},'starterBag':'HOME_BAG','starterItems':['A_CAT','B_CAT']}]";
        assertThatThrownBy(() -> catalog(List.of("A_CAT", "B_CAT"), List.of(bag("HOME_BAG", false, false)), "[]", onlyChaos))
                .isInstanceOf(CatalogException.class)
                .hasMessageContaining("RICH");
    }

    @Test
    void recipesSchema_resultMissingFromItems_isRejected() {
        String recipes = "[{'code':'R1','primary':'A_CAT','secondary':'B_CAT','result':'GHOST_CAT'}]";
        assertThatThrownBy(() -> catalog(List.of("A_CAT", "B_CAT"), List.of(bag("HOME_BAG", false, false)), recipes, classesUsing("HOME_BAG", "A_CAT", "B_CAT")))
                .isInstanceOf(CatalogException.class)
                .hasMessageContaining("GHOST_CAT");
    }

    @Test
    void recipesSchema_primaryEqualsSecondary_isRejected() {
        assertThatThrownBy(() -> CatalogLoader.parseRecipes(CatalogFiles.json("[{'code':'R1','primary':'A_CAT','secondary':'A_CAT','result':'B_CAT'}]")))
                .isInstanceOf(CatalogException.class)
                .hasMessageContaining("$[0]");
    }

    @Test
    void recipesSchema_duplicateRecipeCode_isRejected() {
        String recipes = "[{'code':'R1','primary':'A_CAT','secondary':'B_CAT','result':'C_CAT'},"
                + "{'code':'R1','primary':'B_CAT','secondary':'C_CAT','result':'A_CAT'}]";
        assertThatThrownBy(() -> catalog(List.of("A_CAT", "B_CAT", "C_CAT"), List.of(bag("HOME_BAG", false, false)), recipes, classesUsing("HOME_BAG", "A_CAT", "B_CAT")))
                .isInstanceOf(CatalogException.class)
                .hasMessageContaining("R1");
    }

    @Test
    void rulesSchema_zeroFoodComboBonus_isRejected() {
        assertThatThrownBy(() -> CatalogLoader.parseRules(CatalogFiles.json("{'foodCombo':{'speedBonusPermille':0}}")))
                .isInstanceOf(CatalogException.class)
                .hasMessageContaining("$.foodCombo.speedBonusPermille");
    }

    @Test
    void rulesSchema_unknownRule_isRejected() {
        assertThatThrownBy(() -> CatalogLoader.parseRules(
                        CatalogFiles.json("{'foodCombo':{'speedBonusPermille':100},'gemCombo':{}}")))
                .isInstanceOf(CatalogException.class)
                .hasMessageContaining("$.gemCombo");
    }

    @Test
    void subclassSchema_aValidRosterOfThreeRelicSubclassesPerClass_isAccepted() {
        assertThat(catalog(List.of("A_CAT", "B_CAT"), List.of(bag("HOME_BAG", false, false)), "[]", classesUsing("HOME_BAG", "A_CAT", "B_CAT"))
                .subclasses()).hasSize(12);
    }

    @ParameterizedTest
    @CsvSource({"2, needs exactly 3", "4, needs exactly 3"})
    void subclassSchema_aClassWithoutExactlyThreeSubclasses_isRejected(int perClass, String message) {
        assertThatThrownBy(() -> catalog(List.of("A_CAT", "B_CAT"), List.of(bag("HOME_BAG", false, false)), "[]",
                classesUsing("HOME_BAG", "A_CAT", "B_CAT"), RELIC, subclasses(perClass)))
                .isInstanceOf(CatalogException.class)
                .hasMessageContaining(message);
    }

    @ParameterizedTest
    @CsvSource(delimiter = '|', quoteCharacter = '"', value = {
            "'price':0,|'price':2,",
            "'rarity':'UNIQUE'|'rarity':'EPIC'",
            "'shopEligible':false|'shopEligible':true",
            "'cells':[{'dx':0,'dy':0}]|'cells':[{'dx':0,'dy':0},{'dx':1,'dy':0}]"})
    void subclassSchema_aRelicThatIsNotAOneByOneUniqueFreeNonShopItem_isRejected(String valid, String invalid) {
        assertThatThrownBy(() -> catalog(List.of("A_CAT", "B_CAT"), List.of(bag("HOME_BAG", false, false)), "[]",
                classesUsing("HOME_BAG", "A_CAT", "B_CAT"), RELIC.replace(valid, invalid), subclasses(3)))
                .isInstanceOf(CatalogException.class)
                .hasMessageContaining("RELIC_CHAOS_1")
                .hasMessageContaining("1x1 UNIQUE");
    }

    @Test
    void subclassSchema_aRelicMissingFromItems_isRejected() {
        String subclasses = subclasses(3).replace("'relic':'RELIC_TECH_3'", "'relic':'GHOST_RELIC'");
        assertThatThrownBy(() -> catalog(List.of("A_CAT", "B_CAT"), List.of(bag("HOME_BAG", false, false)), "[]",
                classesUsing("HOME_BAG", "A_CAT", "B_CAT"), RELIC, subclasses))
                .isInstanceOf(CatalogException.class)
                .hasMessageContaining("GHOST_RELIC");
    }

    @Test
    void itemSchema_codeNotUpperSnakeCase_isRejected() {
        assertThatThrownBy(() -> CatalogLoader.parseItems(CatalogFiles.json("[" + CAT.formatted("popCat") + "]")))
                .isInstanceOf(CatalogException.class)
                .hasMessageContaining("$[0].code");
    }

    private static Catalog catalog(List<String> itemCodes, List<String> bags, String recipes, String classes) {
        return catalog(itemCodes, bags, recipes, classes, RELIC, subclasses(3));
    }

    private static Catalog catalog(List<String> itemCodes, List<String> bags, String recipes, String classes, String relic, String subclasses) {
        String relics = Arrays.stream(ClassCode.values())
                .flatMap(code -> IntStream.rangeClosed(1, 4).mapToObj(index -> relic.formatted(relicCode(code, index))))
                .collect(Collectors.joining(","));
        String items = "[" + String.join(",", itemCodes.stream().map(CAT::formatted).toList()) + "," + relics + "]";
        return new Catalog(
                CatalogLoader.parseItems(CatalogFiles.json(items)),
                CatalogLoader.parseBags(CatalogFiles.json("[" + String.join(",", bags) + "]")),
                CatalogLoader.parseRecipes(CatalogFiles.json(recipes)),
                CatalogLoader.parseClasses(CatalogFiles.json(classes)),
                CatalogLoader.parseSubclasses(CatalogFiles.json(subclasses)),
                CatalogLoader.parseRules(CatalogFiles.json(
                        "{'foodCombo':{'speedBonusPermille':100},'heroHp':{'base':90,'earlyRounds':4,'earlyPerRound':12,'latePerRound':30},'fatigue':{'startTick':210},'subclassPickRound':5,'economy':"
                                + "{'roundGold':{'base':6,'roundCap':4},'interest':{'goldPerStep':10,'cap':0},"
                                + "'streakGold':[{'minStreak':2,'gold':1}],'freeRoll':{'minLossStreak':3},'rollCost':{'base':2,'step':1,'cap':6}},"
                                + "'shop':{'baseOnSalePermille':100,'onSaleCapPermille':400,'tiers':[{'maxRound':18,'bagChancePermille':200,"
                                + "'bagRarityWeights':{'COMMON':100},'itemRarityWeights':{'COMMON':100}}]}}")));
    }

    private static String subclasses(int perClass) {
        return Arrays.stream(ClassCode.values())
                .flatMap(code -> IntStream.rangeClosed(1, perClass).mapToObj(index -> "{'code':'" + relicCode(code, index) + "','classCode':'"
                        + code + "','name':{'vi':'Chuyển chức'},'relic':'" + relicCode(code, index) + "'}"))
                .collect(Collectors.joining(",", "[", "]"));
    }

    private static String relicCode(ClassCode code, int index) {
        return "RELIC_" + code + "_" + index;
    }

    private static String bag(String code, boolean shopEligible, boolean sellable) {
        return BAG.formatted(code, shopEligible, sellable);
    }

    private static String classesUsing(String starterBag, String first, String second) {
        StringBuilder json = new StringBuilder("[");
        for (ClassCode code : ClassCode.values()) {
            if (json.length() > 1) {
                json.append(',');
            }
            json.append("{'code':'").append(code).append("','name':{'vi':'Lớp'},'starterBag':'").append(starterBag)
                    .append("','starterItems':['").append(first).append("','").append(second).append("']}");
        }
        return json.append(']').toString();
    }
}
