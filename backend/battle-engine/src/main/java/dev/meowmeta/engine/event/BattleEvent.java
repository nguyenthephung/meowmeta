package dev.meowmeta.engine.event;

/** Engine events in emission order (D1); JSON shapes follow {@code BattleEvent} in {@code docs/API_CONTRACT.yaml}. */
public sealed interface BattleEvent permits BattleStarted, ItemTriggered, AttackResolved, OutOfStamina, StatusChanged, StatusTicked, HeroHealed,
        StaminaChanged, FatigueTicked, HeroRevived, BattleEnded, DivineShieldChanged, ItemFrozen, StaminaFrozen {
    Tick tick();
}
