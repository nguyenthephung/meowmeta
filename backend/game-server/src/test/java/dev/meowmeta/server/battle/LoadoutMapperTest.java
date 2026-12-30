package dev.meowmeta.server.battle;

import static org.assertj.core.api.Assertions.assertThat;

import dev.meowmeta.engine.catalog.ClassCode;
import dev.meowmeta.server.catalog.GameCatalog;
import dev.meowmeta.server.run.Round;
import dev.meowmeta.server.run.RunId;
import java.nio.file.Path;
import java.util.List;
import org.junit.jupiter.api.Test;

class LoadoutMapperTest {
    private static final LoadoutMapper LOADOUTS = new LoadoutMapper(GameCatalog.load(Path.of("../../catalog")));

    @Test
    void t1_gdd1_3_aGhostEntersBattleHoldingTheGoldItsSnapshotStored() {
        GhostSnapshot ghost = new GhostSnapshot(RunId.random(), ClassCode.RICH, new Round(5), 2, 23, List.of());

        assertThat(LOADOUTS.ghost(ghost).goldHeld()).isEqualTo(23);
    }
}
