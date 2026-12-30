package dev.meowmeta.engine.catalog;

/** When an effect fires; one variant per {@code Trigger} branch of {@code catalog/schema/effect.schema.json}. */
public sealed interface Trigger {
    record Passive() implements Trigger {
    }

    record BattleStart() implements Trigger {
    }

    record OnCooldown() implements Trigger {
    }

    record EveryMs(Millis interval) implements Trigger {
    }

    record OnHit() implements Trigger {
    }

    record OnHitTaken(boolean meleeOnly) implements Trigger {
    }

    record OnHpBelow(Permille threshold) implements Trigger {
    }

    record OnBlockDepletedFirst() implements Trigger {
    }

    record OnFatigueStart() implements Trigger {
    }
    record AfterBattleStart() implements Trigger {
    }
    record AtMs(Millis at) implements Trigger {
    }
    record OnCrit() implements Trigger {
    }
    record OnOwnItemTriggered(OwnItemScope scope) implements Trigger {
    }
    record OnBlockGained(int per) implements Trigger {
        public OnBlockGained {
            if (per < 1) {
                throw new IllegalArgumentException("ON_BLOCK_GAINED per must be positive: " + per);
            }
        }
    }
    record OnEnemyStatusAtLeast(StatusType status, int atLeast) implements Trigger {
    }

    record ShopStart() implements Trigger {
    }

    record ShopEnd() implements Trigger {
    }

    record ShopRoll() implements Trigger {
    }
}
