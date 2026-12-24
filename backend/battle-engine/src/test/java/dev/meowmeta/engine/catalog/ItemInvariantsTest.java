package dev.meowmeta.engine.catalog;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import org.junit.jupiter.api.Test;

class ItemInvariantsTest {
    private static final String ON_COOLDOWN_DAMAGE =
            "{'trigger':{'type':'ON_COOLDOWN'},'actions':[{'type':'DAMAGE','min':1,'max':2,'delivery':'MELEE'}]}";
    private static final String STAR_ON_COOLDOWN_DAMAGE =
            "{'starTag':'WEAPON','trigger':{'type':'ON_COOLDOWN'},'actions':[{'type':'DAMAGE','min':1,'max':2,'delivery':'MELEE'}]}";
    private static final String PASSIVE_SPEED =
            "{'trigger':{'type':'PASSIVE'},'actions':[{'type':'SPEED_MODIFIER','target':'THIS_ITEM','permille':100}]}";
    private static final String ORTHOGONAL_STARS = "["
            + "{'dx':0,'dy':-1,'accepts':['WEAPON']},{'dx':1,'dy':0,'accepts':['WEAPON']},"
            + "{'dx':0,'dy':1,'accepts':['WEAPON']},{'dx':-1,'dy':0,'accepts':['WEAPON']}]";

    @Test
    void itemSchema_cooldownWithOnCooldownEffect_isAccepted() {
        assertThat(CatalogLoader.parseItems(items("'cooldownMs':2000,", "WEAPON", "[{'dx':0,'dy':0}]", "", ON_COOLDOWN_DAMAGE)))
                .singleElement()
                .satisfies(item -> assertThat(item.cooldown()).contains(new Millis(2000)));
    }

    @Test
    void itemSchema_cooldownWithoutOnCooldownEffect_isRejected() {
        assertThatThrownBy(() -> CatalogLoader.parseItems(items("'cooldownMs':2000,", "WEAPON", "[{'dx':0,'dy':0}]", "", PASSIVE_SPEED)))
                .isInstanceOf(CatalogException.class)
                .hasMessageContaining("$[0]")
                .hasMessageContaining("cooldownMs");
    }

    @Test
    void itemSchema_onCooldownEffectWithoutCooldown_isRejected() {
        assertThatThrownBy(() -> CatalogLoader.parseItems(items("", "WEAPON", "[{'dx':0,'dy':0}]", "", ON_COOLDOWN_DAMAGE)))
                .isInstanceOf(CatalogException.class)
                .hasMessageContaining("an ON_COOLDOWN effect without starTag needs the item to declare cooldownMs");
    }

    @Test
    void itemSchema_starTaggedOnCooldownEffectWithoutCooldown_isAccepted() {
        assertThat(CatalogLoader.parseItems(items("", "CAT", "[{'dx':0,'dy':0}]", "", STAR_ON_COOLDOWN_DAMAGE)))
                .singleElement()
                .satisfies(item -> assertThat(item.cooldown()).isEmpty());
    }

    @Test
    void itemSchema_cooldownWithOnlyStarTaggedOnCooldownEffect_isRejected() {
        assertThatThrownBy(() -> CatalogLoader.parseItems(items("'cooldownMs':2000,", "CAT", "[{'dx':0,'dy':0}]", "", STAR_ON_COOLDOWN_DAMAGE)))
                .isInstanceOf(CatalogException.class)
                .hasMessageContaining("$[0]")
                .hasMessageContaining("cooldownMs is declared but no effect without starTag uses the ON_COOLDOWN trigger");
    }

    @Test
    void itemSchema_starSlotOnOwnCell_isRejected() {
        String stars = "'starSlots':[{'dx':0,'dy':1,'accepts':['FOOD']}],";
        assertThatThrownBy(() -> CatalogLoader.parseItems(items("", "CAT", "[{'dx':0,'dy':0},{'dx':0,'dy':1}]", stars, PASSIVE_SPEED)))
                .isInstanceOf(CatalogException.class)
                .hasMessageContaining("star slot");
    }

    @Test
    void a2_gemWithFourOrthogonalStarSlots_isAccepted() {
        assertThat(CatalogLoader.parseItems(items("", "GEM", "[{'dx':0,'dy':0}]", "'starSlots':" + ORTHOGONAL_STARS + ",", PASSIVE_SPEED)))
                .singleElement()
                .satisfies(gem -> assertThat(gem.starSlots()).hasSize(4));
    }

    @Test
    void a2_gemMissingAnOrthogonalStarSlot_isRejected() {
        String threeStars = "'starSlots':[{'dx':0,'dy':-1,'accepts':['WEAPON']},{'dx':1,'dy':0,'accepts':['WEAPON']},"
                + "{'dx':0,'dy':1,'accepts':['WEAPON']}],";
        assertThatThrownBy(() -> CatalogLoader.parseItems(items("", "GEM", "[{'dx':0,'dy':0}]", threeStars, PASSIVE_SPEED)))
                .isInstanceOf(CatalogException.class)
                .hasMessageContaining("GEM");
    }

    @Test
    void itemSchema_bagTagOnItem_isRejected() {
        assertThatThrownBy(() -> CatalogLoader.parseItems(items("", "BAG", "[{'dx':0,'dy':0}]", "", PASSIVE_SPEED)))
                .isInstanceOf(CatalogException.class)
                .hasMessageContaining("$[0]")
                .hasMessageContaining("BAG");
    }

    @Test
    void itemSchema_unknownProperty_isRejected() {
        assertThatThrownBy(() -> CatalogLoader.parseItems(items("'speed':3,", "CAT", "[{'dx':0,'dy':0}]", "", PASSIVE_SPEED)))
                .isInstanceOf(CatalogException.class)
                .hasMessageContaining("speed");
    }

    @Test
    void itemSchema_cooldownNotMultipleOfTick_isRejected() {
        assertThatThrownBy(() -> CatalogLoader.parseItems(items("'cooldownMs':2050,", "WEAPON", "[{'dx':0,'dy':0}]", "", ON_COOLDOWN_DAMAGE)))
                .isInstanceOf(CatalogException.class)
                .hasMessageContaining("$[0].cooldownMs");
    }

    @Test
    void effectSchema_bagContentsTargetOnAnItem_isRejected() {
        String bagContentsSpeed = "{'trigger':{'type':'PASSIVE'},'actions':[{'type':'SPEED_MODIFIER','target':'BAG_CONTENTS','permille':100}]}";
        assertThatThrownBy(() -> CatalogLoader.parseItems(items("", "CAT", "[{'dx':0,'dy':0}]", "", bagContentsSpeed)))
                .isInstanceOf(CatalogException.class)
                .hasMessageContaining("$[0]")
                .hasMessageContaining("BAG_CONTENTS");
    }

    @Test
    void effectSchema_bagItemCountConditionOnAnItem_isRejected() {
        String counted = "{'trigger':{'type':'BATTLE_START'},'conditions':[{'type':'BAG_ITEM_COUNT_AT_LEAST','count':2}],"
                + "'actions':[{'type':'GAIN_STATUS','status':'BLOCK','stacks':1}]}";
        assertThatThrownBy(() -> CatalogLoader.parseItems(items("", "CAT", "[{'dx':0,'dy':0}]", "", counted)))
                .isInstanceOf(CatalogException.class)
                .hasMessageContaining("$[0]")
                .hasMessageContaining("BAG_ITEM_COUNT_AT_LEAST");
    }

    private static tools.jackson.databind.JsonNode items(String extra, String tag, String cells, String stars, String effect) {
        return CatalogFiles.json("[{'code':'TEST_ITEM','name':{'vi':'Thử'},'tags':['" + tag + "'],'rarity':'COMMON',"
                + "'classPool':'ALL','price':3,'shopEligible':true," + extra + stars
                + "'cells':" + cells + ",'effects':[" + effect + "]}]");
    }
}
