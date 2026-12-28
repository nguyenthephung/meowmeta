package dev.meowmeta.server.run;
import static org.assertj.core.api.Assertions.assertThat;
import dev.meowmeta.engine.catalog.ClassCode;
import dev.meowmeta.engine.catalog.ItemCode;
import dev.meowmeta.engine.grid.Cell;
import dev.meowmeta.engine.grid.Rotation;
import dev.meowmeta.engine.layout.InstanceId;
import dev.meowmeta.server.api.RunState;
import dev.meowmeta.server.catalog.GameCatalog;
import dev.meowmeta.server.shop.ShopRoller;
import dev.meowmeta.server.shop.ShopSlot;
import java.nio.file.Path;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.stream.IntStream;
import org.junit.jupiter.api.Test;
class RunStateMapperTest {
    private static final GameCatalog CATALOG = GameCatalog.load(Path.of("../../catalog"));
    private static final RunStateMapper MAPPER = new RunStateMapper(CATALOG);
    @Test
    void t2_gdd2_3_recipeLinksComeFromTheEngineRecipeCrafter() {
        RunState state = MAPPER.toState(popCatNextToChili());
        assertThat(state.backpack().recipeLinks()).containsExactly(
                new RunState.RecipeLink("POP_CAT_FLAMETHROWER", "popcat01", "chili001", "GOLD", false));
    }
    @Test
    void t2_gdd7_1_buildStatsComeFromTheEngineWithTheChiliOnAPopCatStar() {
        RunState state = MAPPER.toState(popCatNextToChili());
        assertThat(state.buildStats()).isEqualTo(new RunState.BuildStats(2_200, 440, 1_000));
    }
    private static RunSnapshot popCatNextToChili() {
        Run run = new Run(RunId.random(), new RunSeed(1L), ClassCode.CHAOS, Round.FIRST, 5, 0, 7, RunStatus.IN_PROGRESS, RunPhase.SHOP,
                RunEconomy.START, 0, 0, Optional.empty(), Optional.empty());
        List<OwnedPiece> inventory = List.of(
                grid("backpak1", OwnedPiece.Kind.BAG, "STARTER_BACKPACK", 2, 2),
                grid("popcat01", OwnedPiece.Kind.ITEM, "POP_CAT", 2, 2),
                grid("chili001", OwnedPiece.Kind.ITEM, "BIRD_EYE_CHILI", 3, 2));
        List<ShopSlot> shop = IntStream.range(0, ShopRoller.SLOT_COUNT).mapToObj(ShopSlot::bought).toList();
        return new RunSnapshot(run, inventory, shop, Set.of());
    }
    private static OwnedPiece grid(String id, OwnedPiece.Kind kind, String code, int x, int y) {
        return new OwnedPiece(new InstanceId(id), kind, new ItemCode(code), new OwnedPiece.Location.Grid(new Cell(x, y), Rotation.R0));
    }
}
