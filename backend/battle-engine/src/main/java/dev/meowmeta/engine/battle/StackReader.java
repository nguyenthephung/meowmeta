package dev.meowmeta.engine.battle;
import dev.meowmeta.engine.catalog.Action;
@FunctionalInterface
interface StackReader {
    StackReader BUILD_STATS = scaling -> 0;
    int steps(Action.PerStatusStacks scaling);
}
