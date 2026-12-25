package dev.meowmeta.server.run;
import dev.meowmeta.engine.event.BattleWinner;
/** {@code BattleOutcome} in {@code docs/API_CONTRACT.yaml}: the battle seen from the requesting player, who is always LEFT (GDD 6.2). */
public enum BattleOutcome {
    WIN, LOSS, DRAW;
    public static BattleOutcome of(BattleWinner winner) {
        return switch (winner) {
            case LEFT -> WIN;
            case RIGHT -> LOSS;
            case DRAW -> DRAW;
        };
    }
    /** GDD 1.1: a win is {@code +1} trophy. */
    public int trophiesWon() {
        return this == WIN ? 1 : 0;
    }
    /** GDD 1.1: a loss is {@code -1} heart. */
    public int heartsLost() {
        return this == LOSS ? 1 : 0;
    }
}
