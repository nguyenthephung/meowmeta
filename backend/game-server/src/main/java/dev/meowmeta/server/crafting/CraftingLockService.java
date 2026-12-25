package dev.meowmeta.server.crafting;

import dev.meowmeta.engine.craft.IngredientPair;
import dev.meowmeta.engine.craft.RecipeLine;
import dev.meowmeta.server.api.CraftingLockRequest;
import dev.meowmeta.server.api.RunState;
import dev.meowmeta.server.run.RunId;
import dev.meowmeta.server.run.RunService;
import dev.meowmeta.server.run.RunStateMapper;
import dev.meowmeta.server.web.ApiProblem;
import dev.meowmeta.server.web.ErrorCode;
import java.util.HashSet;
import java.util.Set;
import org.springframework.stereotype.Service;

/** GDD 2.3: a lock keeps both ingredients of one current recipe line after the battle. */
@Service
class CraftingLockService {
    private final RunService runs;
    private final RunStateMapper mapper;

    CraftingLockService(RunService runs, RunStateMapper mapper) {
        this.runs = runs;
        this.mapper = mapper;
    }

    RunState setLock(RunId runId, CraftingLockRequest request) {
        IngredientPair pair = request.pair();
        return runs.mutate(runId, snapshot -> {
            boolean isLine = mapper.recipeLines(snapshot).stream().map(RecipeLine::pair).anyMatch(pair::equals);
            if (!isLine) {
                throw new ApiProblem(ErrorCode.RECIPE_LINK_NOT_FOUND,
                        "no recipe line has primary " + pair.primary() + " and secondary " + pair.secondary());
            }
            Set<IngredientPair> locks = new HashSet<>(snapshot.locks());
            if (request.locked()) {
                locks.add(pair);
            } else {
                locks.remove(pair);
            }
            return snapshot.withLocks(locks);
        });
    }
}
