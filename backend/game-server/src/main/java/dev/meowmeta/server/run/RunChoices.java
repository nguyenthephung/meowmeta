package dev.meowmeta.server.run;
import dev.meowmeta.engine.catalog.SubclassCode;
import dev.meowmeta.server.api.RunState;
import dev.meowmeta.server.api.VictoryChoiceRequest;
import dev.meowmeta.server.catalog.GameCatalog;
import org.springframework.stereotype.Service;
@Service
class RunChoices {
    private final GameCatalog catalog;
    private final RunService runs;
    RunChoices(GameCatalog catalog, RunService runs) {
        this.catalog = catalog;
        this.runs = runs;
    }
    RunState chooseSubclass(RunId runId, SubclassCode picked) {
        return runs.mutateIn(RunPhase.SUBCLASS_SELECT, runId, snapshot -> {
            Run run = snapshot.run();
            RunInventory withRelic = runs.withRelic(runs.inventory(snapshot), run.classCode(), picked);
            RunSnapshot picking = snapshot.with(run.afterSubclassPick(picked)).withInventory(withRelic.pieces());
            return runs.openShop(picking);
        });
    }
    RunState chooseVictoryPath(RunId runId, VictoryChoiceRequest.Choice choice) {
        return runs.mutateIn(RunPhase.VICTORY_CHOICE, runId, snapshot -> switch (choice) {
            case STOP -> snapshot.with(RoundProgression.stop(snapshot.run()));
            case SURVIVAL -> runs.openShop(snapshot.with(RoundProgression.survival(snapshot.run(), catalog.catalog().rules().economy())));
        });
    }
}
