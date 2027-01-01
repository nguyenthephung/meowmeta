package dev.meowmeta.server.battle;

import static org.assertj.core.api.Assertions.assertThat;

import dev.meowmeta.engine.catalog.ClassCode;
import dev.meowmeta.engine.catalog.ItemCode;
import dev.meowmeta.engine.grid.Cell;
import dev.meowmeta.engine.grid.Rotation;
import dev.meowmeta.engine.layout.InstanceId;
import dev.meowmeta.server.catalog.GameCatalog;
import dev.meowmeta.server.run.OwnedPiece;
import dev.meowmeta.server.run.Round;
import dev.meowmeta.server.run.RunId;
import java.nio.file.Path;
import java.util.List;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

class GhostSanityGateTest {
    private static final GameCatalog CATALOG = GameCatalog.load(Path.of("../../catalog"));
    private static final GhostSanityGate GATE = new GhostSanityGate(CATALOG);

    @ParameterizedTest
    @CsvSource({"1, 6", "5, 18", "10, 33", "13, 42", "18, 42"})
    void computesExpectedMinimumCatalogValuePerRound(int round, int expectedMinGold) {
        assertThat(GhostSanityGate.minCatalogValue(new Round(round))).isEqualTo(expectedMinGold);
    }

    @ParameterizedTest
    @CsvSource({"1", "5", "10", "13", "18"})
    void rejectsBoardWithFewerThanTwoGridItemsEvenWhenExpensiveOrWithStorageItems(int round) {
        List<OwnedPiece> pieces = List.of(
                gridBag("bag00001", "STARTER_BACKPACK", 2, 2),
                gridItem("itm00001", "SUPREME_GIGACHAD_CAT", 2, 2),
                storedItem("sto00001", "GALAXY_NYAN_CAT"));

        assertThat(GATE.accepts(new Round(round), pieces)).isFalse();
    }

    @ParameterizedTest
    @CsvSource({
            "1, DRIFT_KING, DRIED_FISH",
            "5, GIGACHAD_CAT, DRIED_FISH",
            "10, SUPREME_GIGACHAD_CAT, BELUGA",
            "13, SUPREME_GIGACHAD_CAT, GIGACHAD_CAT",
            "18, SUPREME_GIGACHAD_CAT, IMMORTAL_CONICAL_HAT"
    })
    void rejectsBoardBelowCatalogGoldThresholdAtSampleRounds(int round, String firstItem, String secondItem) {
        int totalPrice = price(firstItem) + price(secondItem);
        assertThat(totalPrice).isLessThan(GhostSanityGate.minCatalogValue(new Round(round)));
        List<OwnedPiece> pieces = List.of(
                gridBag("bag00001", "STARTER_BACKPACK", 2, 2),
                gridItem("itm00001", firstItem, 2, 2),
                gridItem("itm00002", secondItem, 4, 2));

        assertThat(GATE.accepts(new Round(round), pieces)).isFalse();
    }

    @ParameterizedTest
    @CsvSource({
            "1, DRIED_FISH, DRIED_FISH",
            "5, GIGACHAD_CAT, POP_CAT",
            "10, SUPREME_GIGACHAD_CAT, MIND_HACK_HUH_CAT",
            "13, SUPREME_GIGACHAD_CAT, NITRO_EXHAUST_BAZOOKA_L",
            "18, SUPREME_GIGACHAD_CAT, GALAXY_NYAN_CAT"
    })
    void acceptsBoardMeetingItemCountAndCatalogGoldThresholdAtSampleRounds(int round, String firstItem, String secondItem) {
        int totalPrice = price(firstItem) + price(secondItem);
        assertThat(totalPrice).isGreaterThanOrEqualTo(GhostSanityGate.minCatalogValue(new Round(round)));
        GhostSnapshot ghost = new GhostSnapshot(
                new GhostSnapshot.Origin.Player(RunId.random()),
                "6.5",
                ClassCode.CHAOS,
                new Round(round),
                0,
                0,
                List.of(
                        gridBag("bag00001", "STARTER_BACKPACK", 2, 2),
                        gridItem("itm00001", firstItem, 2, 2),
                        gridItem("itm00002", secondItem, 4, 2)));

        assertThat(GATE.accepts(ghost)).isTrue();
        assertThat(ghost.balanceVersion()).isEqualTo("6.5");
        assertThat(ghost.source()).isEqualTo(GhostSnapshot.Source.PLAYER);
    }

    private static int price(String itemCode) {
        return CATALOG.item(new ItemCode(itemCode)).orElseThrow().price();
    }

    private static OwnedPiece gridBag(String id, String code, int x, int y) {
        return new OwnedPiece(new InstanceId(id), OwnedPiece.Kind.BAG, new ItemCode(code),
                new OwnedPiece.Location.Grid(new Cell(x, y), Rotation.R0));
    }

    private static OwnedPiece gridItem(String id, String code, int x, int y) {
        return new OwnedPiece(new InstanceId(id), OwnedPiece.Kind.ITEM, new ItemCode(code),
                new OwnedPiece.Location.Grid(new Cell(x, y), Rotation.R0));
    }

    private static OwnedPiece storedItem(String id, String code) {
        return new OwnedPiece(new InstanceId(id), OwnedPiece.Kind.ITEM, new ItemCode(code),
                new OwnedPiece.Location.Storage());
    }
}
