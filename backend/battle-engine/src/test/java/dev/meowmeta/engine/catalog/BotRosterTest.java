package dev.meowmeta.engine.catalog;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import dev.meowmeta.engine.grid.Cell;
import dev.meowmeta.engine.grid.Rotation;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import java.util.stream.Collectors;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.EnumSource;

class BotRosterTest {
    private static final String STARTER = "{'bagCode':'STARTER_BACKPACK','anchor':{'x':2,'y':2},'rotation':0}";
    private static final String SUITCASE = "{'bagCode':'RICH_CASH_SUITCASE','anchor':{'x':6,'y':2},'rotation':0}";
    private static Catalog catalog;
    private static BotRoster roster;
    @BeforeAll
    static void loadRealCatalog() {
        catalog = CatalogLoader.load(CatalogFiles.CATALOG_DIR);
        roster = CatalogLoader.loadBots(CatalogFiles.CATALOG_DIR, catalog);
    }

    @ParameterizedTest
    @EnumSource(ClassCode.class)
    void botSchema_realRosterHasATemplateForEveryClassAndTier(ClassCode classCode) {
        for (BotTier tier : BotTier.values()) {
            assertThat(roster.templates(classCode, tier)).isNotEmpty()
                    .allSatisfy(template -> assertThat(template.classCode()).isEqualTo(classCode))
                    .allSatisfy(template -> assertThat(template.tier()).isEqualTo(tier));
        }
    }

    @Test
    void botSchema_realRosterKeepsFileOrderAndParsesAnchorsAndRotations() {
        assertThat(roster.templates()).hasSize(12);
        BotTemplate chaosLate = roster.templates().get(2);
        assertThat(chaosLate.code()).isEqualTo(new BotTemplate.Code("CHAOS_LATE"));
        assertThat(chaosLate.items()).filteredOn(item -> item.item().code().value().equals("SPIKED_HELMET"))
                .singleElement()
                .satisfies(item -> {
                    assertThat(item.anchor()).isEqualTo(new Cell(4, 0));
                    assertThat(item.rotation()).isEqualTo(Rotation.R90);
                });
    }

    @ParameterizedTest
    @EnumSource(BotTier.class)
    void balanceNotes4_realRosterHasExactlyOneTemplatePerClassAtEachTier(BotTier tier) {
        for (ClassCode classCode : ClassCode.values()) {
            assertThat(roster.templates(classCode, tier)).as("%s %s", classCode, tier).hasSize(1);
        }
    }
    @ParameterizedTest
    @EnumSource(BotTier.class)
    void balanceNotes4_sameTierTemplatesShareTheItemCountTheRarityMixAndTheBagsApartFromTheClassBag(BotTier tier) {
        List<BotTemplate> templates = roster.templates().stream().filter(template -> template.tier() == tier).toList();
        assertThat(templates).extracting(BotRosterTest::rarityMix).containsOnly(rarityMix(templates.getFirst()));
        assertThat(templates).extracting(BotRosterTest::bagsWithTheClassBagAsWildcard)
                .containsOnly(bagsWithTheClassBagAsWildcard(templates.getFirst()));
    }
    @Test
    void balanceNotes4_eachClassCarriesMoreItemsFromEarlyToMidToLate() {
        for (ClassCode classCode : ClassCode.values()) {
            List<Integer> itemCounts = Arrays.stream(BotTier.values())
                    .map(tier -> roster.templates(classCode, tier).getFirst().items().size())
                    .toList();
            assertThat(itemCounts).as("%s item counts EARLY, MID, LATE", classCode).isSorted().doesNotHaveDuplicates();
        }
    }
    private static Map<Rarity, Long> rarityMix(BotTemplate template) {
        return template.items().stream().collect(Collectors.groupingBy(item -> item.item().rarity(), TreeMap::new, Collectors.counting()));
    }
    private static List<String> bagsWithTheClassBagAsWildcard(BotTemplate template) {
        ItemCode classBag = catalog.classes().stream().filter(heroClass -> heroClass.code() == template.classCode())
                .findFirst().orElseThrow().starterBag();
        return template.bags().stream()
                .map(bag -> (bag.bag().code().equals(classBag) ? "CLASS_BAG" : bag.bag().code().value()) + "@" + bag.anchor())
                .sorted()
                .toList();
    }
    @ParameterizedTest
    @CsvSource({"1, EARLY", "4, EARLY", "5, MID", "10, MID", "11, LATE", "18, LATE"})
    void botSchema_tierCoversItsRoundBand(int round, BotTier expected) {
        assertThat(BotTier.forRound(round)).isEqualTo(expected);
    }

    @Test
    void botSchema_tierRejectsRoundsOutsideOneToEighteen() {
        assertThatThrownBy(() -> BotTier.forRound(0)).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> BotTier.forRound(19)).isInstanceOf(IllegalArgumentException.class);
    }

    @ParameterizedTest
    @CsvSource(delimiter = '|', value = {
        "{'itemCode':'BELUGA','anchor':{'x':6,'y':2},'rotation':0},{'itemCode':'FOUR_LEAF_CLOVER','anchor':{'x':6,'y':2},'rotation':0}|OVERLAP",
        "{'itemCode':'BELUGA','anchor':{'x':0,'y':0},'rotation':0}|ON_LOCKED_CELL",
        "{'itemCode':'HONEYCOMB_SANDAL','anchor':{'x':7,'y':6},'rotation':0}|OUT_OF_BOUNDS",
        "{'itemCode':'POP_CAT','anchor':{'x':2,'y':2},'rotation':0}|classPool CHAOS",
        "{'itemCode':'NOT_AN_ITEM','anchor':{'x':2,'y':2},'rotation':0}|NOT_AN_ITEM",
        "{'itemCode':'BELUGA','anchor':{'x':2,'y':2},'rotation':45}|rotation",
    })
    void botSchema_illegalItemLayoutIsRejectedAtParseTime(String items, String messageFragment) {
        String json = "[" + template("RICH_EARLY", "RICH", "EARLY", STARTER + "," + SUITCASE, items) + "]";
        assertThatThrownBy(() -> CatalogLoader.parseBotTemplates(CatalogFiles.json(json), catalog))
                .isInstanceOf(CatalogException.class)
                .hasMessageContaining("$[0]")
                .hasMessageContaining(messageFragment);
    }

    @Test
    void botSchema_overlappingBagsAreRejected() {
        String overlapping = "{'bagCode':'STARTER_BACKPACK','anchor':{'x':3,'y':2},'rotation':0}";
        String json = "[" + template("RICH_EARLY", "RICH", "EARLY", STARTER + "," + overlapping,
                "{'itemCode':'BELUGA','anchor':{'x':2,'y':2},'rotation':0}") + "]";
        assertThatThrownBy(() -> CatalogLoader.parseBotTemplates(CatalogFiles.json(json), catalog))
                .isInstanceOf(CatalogException.class)
                .hasMessageContaining("BAG_OVERLAP");
    }

    @Test
    void botSchema_anItemCodeUsedAsBagIsRejected() {
        String json = "[" + template("RICH_EARLY", "RICH", "EARLY", "{'bagCode':'BELUGA','anchor':{'x':2,'y':2},'rotation':0}",
                "{'itemCode':'BELUGA','anchor':{'x':2,'y':2},'rotation':0}") + "]";
        assertThatThrownBy(() -> CatalogLoader.parseBotTemplates(CatalogFiles.json(json), catalog))
                .isInstanceOf(CatalogException.class)
                .hasMessageContaining("$[0].bags[0].bagCode");
    }

    @Test
    void botSchema_duplicateCodeIsRejected() {
        String one = template("RICH_EARLY", "RICH", "EARLY", STARTER, "{'itemCode':'BELUGA','anchor':{'x':2,'y':2},'rotation':0}");
        assertThatThrownBy(() -> new BotRoster(CatalogLoader.parseBotTemplates(CatalogFiles.json("[" + one + "," + one + "]"), catalog)))
                .isInstanceOf(CatalogException.class)
                .hasMessageContaining("duplicate bot code RICH_EARLY");
    }

    @Test
    void botSchema_aClassAndTierWithoutTemplateIsRejected() {
        String only = template("RICH_EARLY", "RICH", "EARLY", STARTER, "{'itemCode':'BELUGA','anchor':{'x':2,'y':2},'rotation':0}");
        assertThatThrownBy(() -> new BotRoster(CatalogLoader.parseBotTemplates(CatalogFiles.json("[" + only + "]"), catalog)))
                .isInstanceOf(CatalogException.class)
                .hasMessageContaining("no bot template for CHAOS EARLY");
    }

    @Test
    void botSchema_unknownPropertyIsRejected() {
        String json = "[" + template("RICH_EARLY", "RICH", "EARLY", STARTER,
                "{'itemCode':'BELUGA','anchor':{'x':2,'y':2},'rotation':0,'stars':1}") + "]";
        assertThatThrownBy(() -> CatalogLoader.parseBotTemplates(CatalogFiles.json(json), catalog))
                .isInstanceOf(CatalogException.class)
                .hasMessageContaining("stars");
    }

    private static String template(String code, String classCode, String tier, String bags, String... items) {
        return "{'code':'" + code + "','classCode':'" + classCode + "','tier':'" + tier + "','bags':[" + bags + "],'items':["
                + String.join(",", Arrays.asList(items)) + "]}";
    }
}
