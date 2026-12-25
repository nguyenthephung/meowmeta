package dev.meowmeta.engine.catalog;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import org.junit.jupiter.api.Test;

class BagInvariantsTest {
    @Test
    void effectSchema_bagContentsTargetAndBagItemCountOnABag_areAccepted() {
        String effect = "{'trigger':{'type':'PASSIVE'},'actions':[{'type':'SPEED_MODIFIER','target':'BAG_CONTENTS','permille':100}]},"
                + "{'trigger':{'type':'SHOP_START'},'conditions':[{'type':'BAG_ITEM_COUNT_AT_LEAST','count':2}],"
                + "'actions':[{'type':'GOLD','amount':1}]}";
        assertThat(CatalogLoader.parseBags(bags(effect))).singleElement().satisfies(bag -> assertThat(bag.effects()).hasSize(2));
    }

    @Test
    void effectSchema_thisItemTargetOnABag_isRejected() {
        String effect = "{'trigger':{'type':'PASSIVE'},'actions':[{'type':'DAMAGE_BONUS','target':'THIS_ITEM','amount':1}]}";
        assertThatThrownBy(() -> CatalogLoader.parseBags(bags(effect)))
                .isInstanceOf(CatalogException.class)
                .hasMessageContaining("$[0]")
                .hasMessageContaining("THIS_ITEM");
    }

    @Test
    void gdd6_3_starTargetCountConditionOnABag_isRejected() {
        String counted = "{'trigger':{'type':'SHOP_START'},'conditions':[{'type':'STAR_TARGET_COUNT_AT_LEAST','count':2}],"
                + "'actions':[{'type':'GOLD','amount':1}]}";
        assertThatThrownBy(() -> CatalogLoader.parseBags(bags(counted)))
                .isInstanceOf(CatalogException.class)
                .hasMessageContaining("$[0]")
                .hasMessageContaining("STAR_TARGET_COUNT_AT_LEAST");
    }

    private static tools.jackson.databind.JsonNode bags(String effects) {
        return CatalogFiles.json("[{'code':'TEST_BAG','name':{'vi':'Thử'},'rarity':'COMMON','classPool':'ALL','price':3,"
                + "'shopEligible':true,'sellable':true,'movable':true,'cells':[{'dx':0,'dy':0}],'effects':[" + effects + "]}]");
    }
}
