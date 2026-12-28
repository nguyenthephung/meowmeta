package dev.meowmeta.engine.golden;

import static dev.meowmeta.engine.layout.LayoutFixtures.CATALOG;
import static dev.meowmeta.engine.layout.LayoutFixtures.bag;
import static dev.meowmeta.engine.layout.LayoutFixtures.placed;
import static org.assertj.core.api.Assertions.assertThat;

import dev.meowmeta.engine.battle.BattleRules;
import dev.meowmeta.engine.battle.BattleSimulator;
import dev.meowmeta.engine.battle.Loadout;
import dev.meowmeta.engine.catalog.ClassCode;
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
import java.util.stream.StreamSupport;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

class EndGameGoldenTest {
    private static final Hp ROUND_FIFTEEN_MAX_HP = CATALOG.rules().heroHp().maxHp(15);
    private static final List<Cell> BACKPACK_ANCHORS = List.of(new Cell(0, 0), new Cell(4, 0), new Cell(0, 3), new Cell(4, 3));

    enum GoldenBattle {
        OVERCLOCKER_VS_IMMORTAL_HAT(5_005L,
                hero(ClassCode.TECH, "tech", List.of(
                        placed("techitm1", "GALAXY_NYAN_CAT", 0, 0), placed("techitm2", "ELECTRIC_FEATHER_DUSTER", 2, 0),
                        placed("techitm3", "FEATHER_DUSTER", 3, 0), placed("techitm4", "MIND_HACK_HUH_CAT", 4, 0),
                        placed("techitm5", "DRIED_FISH", 5, 0), placed("techrelc", "OVERCLOCKER", 6, 0))),
                hero(ClassCode.RICH, "rich", List.of(
                        placed("richitm1", "IMMORTAL_CONICAL_HAT", 0, 0), placed("richitm2", "GODFATHER_MAFIA_CAT", 2, 0),
                        placed("richitm3", "BELUGA", 4, 0), placed("richitm4", "FOUR_LEAF_CLOVER", 5, 0),
                        placed("richrelc", "GODFATHER", 6, 0))),
                List.of("DivineShieldChanged", "Laser")),
        ZERO_DAY_VS_SUPREME_GIGACHAD(6_006L,
                hero(ClassCode.TECH, "tech", List.of(
                        placed("techitm1", "GALAXY_NYAN_CAT", 0, 0), placed("techitm2", "ELECTRIC_FEATHER_DUSTER", 2, 0),
                        placed("techitm3", "VAMPIRE_EL_GATO", 3, 0), placed("techitm4", "SPICY_BANH_MI", 4, 0),
                        placed("techitm5", "DRIED_FISH", 6, 0), placed("techrelc", "ZERO_DAY_CAT", 7, 0))),
                hero(ClassCode.CHAOS, "chaos", List.of(
                        placed("chaositm1", "SUPREME_GIGACHAD_CAT", 0, 0), placed("chaositm2", "POP_CAT_FLAMETHROWER", 2, 0),
                        placed("chaositm3", "SACRED_FLAME_SANDAL", 3, 0), placed("chaosrelc", "PYRO_CAT", 4, 0))),
                List.of("ItemFrozen", "HeroRevived"));

        private final long seed;
        private final Loadout left;
        private final Loadout right;
        private final List<String> showcased;

        GoldenBattle(long seed, Loadout left, Loadout right, List<String> showcased) {
            this.seed = seed;
            this.left = left;
            this.right = right;
            this.showcased = showcased;
        }

        String snapshotName() {
            return name().toLowerCase(Locale.ROOT).replace('_', '-') + ".json";
        }

        byte[] replay() {
            return BattleEventJson.write(BattleSimulator.simulate(BattleRules.of(CATALOG), seed, left, right)).getBytes(StandardCharsets.UTF_8);
        }
    }

    @ParameterizedTest
    @EnumSource(GoldenBattle.class)
    void gdd61_endGameBattleReplaysByteIdenticalToItsCommittedSnapshot(GoldenBattle battle) throws IOException {
        try (InputStream snapshot = EndGameGoldenTest.class.getResourceAsStream(battle.snapshotName())) {
            assertThat(snapshot).as("committed snapshot %s", battle.snapshotName()).isNotNull();
            assertThat(battle.replay()).isEqualTo(snapshot.readAllBytes());
        }
    }

    @ParameterizedTest
    @EnumSource(GoldenBattle.class)
    void t2_endGameSnapshotShowsItsLateGameMechanicsAndFoldsToBattleEndedFinals(GoldenBattle battle) throws IOException {
        JsonNode events = snapshot(battle);
        List<String> types = StreamSupport.stream(events.spliterator(), false)
                .map(event -> event.path("type").asString().equals("AttackResolved") && event.path("itemInstanceId").asString().equals("techrelc")
                        ? "Laser" : event.path("type").asString())
                .toList();
        assertThat(types).containsAll(battle.showcased);
        Map<Side, ReplayHeroFold.HpAndBlock> folded = ReplayHeroFold.fold(events);
        JsonNode ended = events.get(events.size() - 1);
        assertThat(folded.get(Side.LEFT)).isEqualTo(ReplayHeroFold.finalOf(ended, Side.LEFT));
        assertThat(folded.get(Side.RIGHT)).isEqualTo(ReplayHeroFold.finalOf(ended, Side.RIGHT));
    }

    private static JsonNode snapshot(GoldenBattle battle) throws IOException {
        try (InputStream snapshot = EndGameGoldenTest.class.getResourceAsStream(battle.snapshotName())) {
            return JsonMapper.builder().build().readTree(snapshot);
        }
    }

    private static Loadout hero(ClassCode classCode, String prefix, List<PlacedItem> items) {
        List<PlacedBag> bags = new ArrayList<>();
        for (Cell anchor : BACKPACK_ANCHORS) {
            bags.add(new PlacedBag(new InstanceId(prefix + "bag" + bags.size()), bag("STARTER_BACKPACK"), Rotation.R0, anchor));
        }
        return Loadout.of(classCode, ROUND_FIFTEEN_MAX_HP, bags, items);
    }
}
