package dev.meowmeta.engine.golden;

import static dev.meowmeta.engine.layout.LayoutFixtures.CATALOG;
import static org.assertj.core.api.Assertions.assertThat;

import dev.meowmeta.engine.battle.BattleRules;
import dev.meowmeta.engine.battle.BattleSimulator;
import dev.meowmeta.engine.battle.Loadout;
import dev.meowmeta.engine.catalog.Bag;
import dev.meowmeta.engine.catalog.ClassCode;
import dev.meowmeta.engine.catalog.HeroClass;
import dev.meowmeta.engine.catalog.Item;
import dev.meowmeta.engine.catalog.ItemCode;
import dev.meowmeta.engine.event.BattleEventJson;
import dev.meowmeta.engine.event.Hp;
import dev.meowmeta.engine.event.ReplayHeroFold;
import dev.meowmeta.engine.event.Side;
import dev.meowmeta.engine.grid.Cell;
import dev.meowmeta.engine.grid.Rotation;
import dev.meowmeta.engine.layout.InstanceId;
import dev.meowmeta.engine.layout.PlacedBag;
import dev.meowmeta.engine.layout.PlacedItem;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

class ClassStarterGoldenTest {
    private static final Hp ROUND_ONE_MAX_HP = CATALOG.rules().heroHp().maxHp(1);
    private static final Cell STARTER_BACKPACK_ANCHOR = new Cell(2, 2);
    private static final Cell CLASS_BAG_ANCHOR = new Cell(6, 2);
    private static final Map<ClassCode, List<Cell>> STARTER_ITEM_ANCHORS = Map.of(
            ClassCode.CHAOS, List.of(new Cell(6, 2), new Cell(7, 2)),
            ClassCode.RICH, List.of(new Cell(6, 2), new Cell(7, 2)),
            ClassCode.EMO, List.of(new Cell(6, 2), new Cell(7, 2)),
            ClassCode.TECH, List.of(new Cell(6, 2), new Cell(7, 2), new Cell(2, 2)));

    enum GoldenBattle {
        CHAOS_VS_RICH(ClassCode.CHAOS, ClassCode.RICH, 1_001L),
        RICH_VS_EMO(ClassCode.RICH, ClassCode.EMO, 2_002L),
        EMO_VS_TECH(ClassCode.EMO, ClassCode.TECH, 3_003L),
        TECH_VS_CHAOS(ClassCode.TECH, ClassCode.CHAOS, 4_004L);

        private final ClassCode left;
        private final ClassCode right;
        private final long seed;

        GoldenBattle(ClassCode left, ClassCode right, long seed) {
            this.left = left;
            this.right = right;
            this.seed = seed;
        }

        String snapshotName() {
            return name().toLowerCase(Locale.ROOT).replace('_', '-') + ".json";
        }

        byte[] replay() {
            return BattleEventJson.write(BattleSimulator.simulate(BattleRules.of(CATALOG), seed, starter(left), starter(right)))
                    .getBytes(StandardCharsets.UTF_8);
        }
    }

    @ParameterizedTest
    @EnumSource(GoldenBattle.class)
    void gdd61_classStarterBattleReplaysByteIdenticalToItsCommittedSnapshot(GoldenBattle battle) throws IOException {
        try (InputStream snapshot = ClassStarterGoldenTest.class.getResourceAsStream(battle.snapshotName())) {
            assertThat(snapshot).as("committed snapshot %s", battle.snapshotName()).isNotNull();
            assertThat(battle.replay()).isEqualTo(snapshot.readAllBytes());
        }
    }

    @ParameterizedTest
    @EnumSource(GoldenBattle.class)
    void gdd62_summingHpAndBlockOfTheCommittedSnapshotYieldsBattleEndedFinals(GoldenBattle battle) throws IOException {
        JsonNode events;
        try (InputStream snapshot = ClassStarterGoldenTest.class.getResourceAsStream(battle.snapshotName())) {
            events = JsonMapper.builder().build().readTree(snapshot);
        }

        Map<Side, ReplayHeroFold.HpAndBlock> folded = ReplayHeroFold.fold(events);

        JsonNode ended = events.get(events.size() - 1);
        assertThat(folded.get(Side.LEFT)).isEqualTo(ReplayHeroFold.finalOf(ended, Side.LEFT));
        assertThat(folded.get(Side.RIGHT)).isEqualTo(ReplayHeroFold.finalOf(ended, Side.RIGHT));
    }

    static Loadout starter(ClassCode code) {
        HeroClass heroClass = CATALOG.classes().stream().filter(candidate -> candidate.code() == code).findFirst().orElseThrow();
        String prefix = code.name().toLowerCase(Locale.ROOT);
        List<PlacedBag> bags = List.of(
                new PlacedBag(new InstanceId(prefix + "starter"), bag(new ItemCode("STARTER_BACKPACK")), Rotation.R0, STARTER_BACKPACK_ANCHOR),
                new PlacedBag(new InstanceId(prefix + "classbag"), bag(heroClass.starterBag()), Rotation.R0, CLASS_BAG_ANCHOR));
        List<Cell> anchors = STARTER_ITEM_ANCHORS.get(code);
        List<PlacedItem> items = new ArrayList<>();
        for (int index = 0; index < heroClass.starterItems().size(); index++) {
            items.add(new PlacedItem(new InstanceId(prefix + "item" + (index + 1)), item(heroClass.starterItems().get(index)), Rotation.R0,
                    anchors.get(index)));
        }
        return Loadout.of(code, ROUND_ONE_MAX_HP, bags, items);
    }

    private static Bag bag(ItemCode code) {
        return CATALOG.bags().stream().filter(bag -> bag.code().equals(code)).findFirst().orElseThrow();
    }

    private static Item item(ItemCode code) {
        return CATALOG.items().stream().filter(item -> item.code().equals(code)).findFirst().orElseThrow();
    }
}
