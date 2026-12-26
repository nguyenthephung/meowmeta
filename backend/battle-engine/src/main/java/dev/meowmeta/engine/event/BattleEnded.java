package dev.meowmeta.engine.event;
import dev.meowmeta.engine.summary.CombatStatsSummary;
public record BattleEnded(Tick tick, BattleWinner winner, HeroFinalState leftFinal, HeroFinalState rightFinal, CombatStatsSummary combatStatsSummary)
        implements BattleEvent {
    public Tick totalTicks() {
        return tick;
    }
}
