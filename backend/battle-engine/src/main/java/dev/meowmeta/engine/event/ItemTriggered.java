package dev.meowmeta.engine.event;
import dev.meowmeta.engine.catalog.ItemCode;
import dev.meowmeta.engine.catalog.MilliStamina;
import dev.meowmeta.engine.layout.InstanceId;
public record ItemTriggered(
        Tick tick, Side side, InstanceId itemInstanceId, ItemCode itemCode, Side targetSide, int triggeredStarCount, MilliStamina milliStaminaAfter)
        implements BattleEvent {
    public static final int MAX_STAR_COUNT = 8;
    public ItemTriggered {
        if (triggeredStarCount < 0 || triggeredStarCount > MAX_STAR_COUNT) {
            throw new IllegalArgumentException("triggeredStarCount must be in 0.." + MAX_STAR_COUNT + ": " + triggeredStarCount);
        }
    }
}
