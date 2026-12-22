package dev.meowmeta.engine.battle;

import static org.assertj.core.api.Assertions.assertThat;

import dev.meowmeta.engine.catalog.Action;
import dev.meowmeta.engine.catalog.Delivery;
import dev.meowmeta.engine.catalog.Permille;
import dev.meowmeta.engine.rng.SeededRng;
import java.util.Optional;
import org.junit.jupiter.api.Test;

class AttackResolverTest {
    private static final long SEED = 42L;
    private static final Permille ALWAYS = new Permille(1_000);
    private static final Permille NEVER = new Permille(0);

    @Test
    void n1_failedAccuracyRollIsAMissThatStillConsumesThreeDraws() {
        SeededRng rng = new SeededRng(SEED);

        AttackRoll roll = AttackResolver.roll(damage(3, 5), NEVER, ALWAYS, rng);

        assertThat(roll).isEqualTo(new AttackRoll.Miss());
        assertThat(roll.rawDamage()).isZero();
        assertThat(roll.isCrit()).isFalse();
        assertThat(roll.dealtDamage()).isZero();
        assertThat(rng.next()).isEqualTo(drawAfter(3));
    }

    @Test
    void gdd61_hitRollsAccuracyThenCritThenDamageInThatOrder() {
        SeededRng reference = new SeededRng(SEED);
        reference.next();
        reference.next();
        int expectedDamage = 3 + reference.below(5 - 3 + 1);
        SeededRng rng = new SeededRng(SEED);

        AttackRoll roll = AttackResolver.roll(damage(3, 5), ALWAYS, NEVER, rng);

        assertThat(roll).isEqualTo(new AttackRoll.Hit(expectedDamage, false));
        assertThat(roll.dealtDamage()).isEqualTo(expectedDamage);
        assertThat(rng.next()).isEqualTo(drawAfter(3));
    }

    @Test
    void gdd61_accuracyAndCritCompareTheDrawModuloOneThousandAgainstPermille() {
        SeededRng reference = new SeededRng(SEED);
        int accuracyDraw = reference.below(1_000);
        int critDraw = reference.below(1_000);

        AttackRoll justMissed = AttackResolver.roll(damage(4, 4), new Permille(accuracyDraw), NEVER, new SeededRng(SEED));
        AttackRoll justHit = AttackResolver.roll(damage(4, 4), new Permille(accuracyDraw + 1), new Permille(critDraw + 1), new SeededRng(SEED));
        AttackRoll hitWithoutCrit = AttackResolver.roll(damage(4, 4), new Permille(accuracyDraw + 1), new Permille(critDraw), new SeededRng(SEED));

        assertThat(justMissed).isEqualTo(new AttackRoll.Miss());
        assertThat(justHit).isEqualTo(new AttackRoll.Hit(4, true));
        assertThat(hitWithoutCrit).isEqualTo(new AttackRoll.Hit(4, false));
    }

    @Test
    void gdd61_critDealsRawDamageTimesOnePointFiveRoundedDown() {
        AttackRoll roll = AttackResolver.roll(damage(5, 5), ALWAYS, ALWAYS, new SeededRng(SEED));

        assertThat(roll.rawDamage()).isEqualTo(5);
        assertThat(roll.isCrit()).isTrue();
        assertThat(roll.dealtDamage()).isEqualTo(7);
    }

    private static Action.Damage damage(int min, int max) {
        return new Action.Damage(min, max, Delivery.MELEE, Optional.empty(), false);
    }

    private static long drawAfter(int consumed) {
        SeededRng reference = new SeededRng(SEED);
        for (int draw = 0; draw < consumed; draw++) {
            reference.next();
        }
        return reference.next();
    }
}
