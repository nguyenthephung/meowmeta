package dev.meowmeta.server.run;
import dev.meowmeta.engine.event.BattleWinner;
public enum BattleOutcome {
    WIN, LOSS, DRAW;
    public static BattleOutcome forLeftSide(BattleWinner winner) {
        return switch (winner) {
            case LEFT -> WIN;
            case RIGHT -> LOSS;
            case DRAW -> DRAW;
        };
    }
    public int trophiesWon() {
        return this == WIN ? 1 : 0;
    }
    public int heartsLost() {
        return this == LOSS ? 1 : 0;
    }
}
