package dev.meowmeta.server.battle;
import dev.meowmeta.engine.battle.Loadout;
import dev.meowmeta.engine.catalog.ClassCode;
import dev.meowmeta.server.catalog.GameCatalog;
import dev.meowmeta.server.run.OwnedPiece;
import dev.meowmeta.server.run.Round;
import dev.meowmeta.server.run.RunInventory;
import dev.meowmeta.server.run.RunSnapshot;
import java.util.List;
import org.springframework.stereotype.Component;
/** Battle-engine {@link Loadout}s of a run or a stored ghost: their grid pieces, with the GDD 1.1 Max HP of the round. */
@Component
class LoadoutMapper {
    private final GameCatalog catalog;
    LoadoutMapper(GameCatalog catalog) {
        this.catalog = catalog;
    }
    Loadout player(RunSnapshot snapshot) {
        return loadout(snapshot.run().classCode(), snapshot.run().round(), snapshot.inventory());
    }
    Loadout ghost(GhostSnapshot ghost) {
        return loadout(ghost.classCode(), ghost.round(), ghost.pieces());
    }
    private Loadout loadout(ClassCode classCode, Round round, List<OwnedPiece> pieces) {
        RunInventory inventory = new RunInventory(catalog, pieces);
        return Loadout.of(classCode, round.heroMaxHp(), inventory.gridBags(), inventory.gridItems());
    }
}
