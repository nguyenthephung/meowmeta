package dev.meowmeta.engine.event;

public record BattleStarted(long seed, Side firstSide, HeroInit leftHero, HeroInit rightHero, GridSnapshot leftGrid, GridSnapshot rightGrid)
        implements BattleEvent {
    @Override
    public Tick tick() {
        return Tick.START;
    }
}
