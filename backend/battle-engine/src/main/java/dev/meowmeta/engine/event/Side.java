package dev.meowmeta.engine.event;

public enum Side {
    LEFT, RIGHT;

    /** D1 coin toss: bit 0 of the first draw equal to 0 means LEFT acts first. */
    public static Side fromCoinToss(long firstDraw) {
        return (firstDraw & 1L) == 0 ? LEFT : RIGHT;
    }

    public Side opponent() {
        return this == LEFT ? RIGHT : LEFT;
    }
}
