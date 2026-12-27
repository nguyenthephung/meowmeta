package dev.meowmeta.engine.catalog;

import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.List;
import org.junit.jupiter.api.Test;

class CatalogInvariantsTest {
    private static final String CAT = "{'code':'%s','name':{'vi':'Mèo'},'tags':['CAT'],'rarity':'COMMON','classPool':'ALL',"
            + "'price':3,'shopEligible':true,'cells':[{'dx':0,'dy':0}],'effects':[]}";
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
    void itemSchema_codeNotUpperSnakeCase_isRejected() {
        assertThatThrownBy(() -> CatalogLoader.parseItems(CatalogFiles.json("[" + CAT.formatted("popCat") + "]")))
                .isInstanceOf(CatalogException.class)
                .hasMessageContaining("$[0].code");
    }

    private static Catalog catalog(List<String> itemCodes, List<String> bags, String recipes, String classes) {
        String items = "[" + String.join(",", itemCodes.stream().map(CAT::formatted).toList()) + "]";
        return new Catalog(
                CatalogLoader.parseItems(CatalogFiles.json(items)),
                CatalogLoader.parseBags(CatalogFiles.json("[" + String.join(",", bags) + "]")),
                CatalogLoader.parseRecipes(CatalogFiles.json(recipes)),
                CatalogLoader.parseClasses(CatalogFiles.json(classes)),
                CatalogLoader.parseRules(CatalogFiles.json(
                        "{'foodCombo':{'speedBonusPermille':100},'heroHp':{'base':35,'perRound':12},'fatigue':{'startTick':180},'economy':"
                                + "{'roundGold':{'base':6,'roundCap':5},'interest':{'goldPerStep':5,'cap':3},"
                                + "'streakGold':[{'minStreak':2,'gold':1}],'freeRoll':{'minLossStreak':3}}}")));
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
