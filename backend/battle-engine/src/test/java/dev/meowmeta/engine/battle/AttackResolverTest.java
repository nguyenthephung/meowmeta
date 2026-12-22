package dev.meowmeta.engine.battle;

import static dev.meowmeta.engine.battle.HeroStateTest.hero;
import static dev.meowmeta.engine.layout.LayoutFixtures.placed;
import static org.assertj.core.api.Assertions.assertThat;

import dev.meowmeta.engine.catalog.Action;
import dev.meowmeta.engine.catalog.Delivery;
import dev.meowmeta.engine.catalog.Permille;
import dev.meowmeta.engine.catalog.StatusType;
import dev.meowmeta.engine.event.AttackResolved;
import dev.meowmeta.engine.event.Hp;
import dev.meowmeta.engine.event.Side;
import dev.meowmeta.engine.event.Tick;
import dev.meowmeta.engine.layout.PlacedItem;
import dev.meowmeta.engine.rng.SeededRng;
import java.util.Optional;
import org.junit.jupiter.api.Test;

class AttackResolverTest {
    private static final long SEED = 42L;
    private static final Permille ALWAYS = new Permille(1_000);
    private static final Permille NEVER = new Permille(0);
    private static final Tick TICK = new Tick(7);
    private static final PlacedItem WEAPON = placed("duster01", "FEATHER_DUSTER", 0, 0);
    private static final PlacedItem CAT = placed("elgato01", "EL_GATO", 0, 0);
    private static final PlacedItem FOOD = placed("chili001", "BIRD_EYE_CHILI", 0, 0);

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

    @Test
    void gdd4_luckAddsFiftyAndBlindRemovesFiftyHitPermillePerStack() {
        StatusBook attacker = new StatusBook();
        attacker.add(StatusType.LUCK, 2);
        attacker.add(StatusType.BLIND, 4);

        assertThat(AttackResolver.hitChance(new StatusBook())).isEqualTo(new Permille(1_000));
        assertThat(AttackResolver.hitChance(attacker)).isEqualTo(new Permille(900));
    }

    @Test
    void gdd4_blindFloorsTheHitChanceAtTwentyPercent() {
        StatusBook attacker = new StatusBook();
        attacker.add(StatusType.BLIND, 30);

        assertThat(AttackResolver.hitChance(attacker)).isEqualTo(new Permille(200));
    }

    @Test
    void gdd4_luckAddsThirtyCritPermillePerStackOnTopOfTheItemCritBonus() {
        StatusBook attacker = new StatusBook();
        attacker.add(StatusType.LUCK, 5);

        assertThat(AttackResolver.critChance(attacker, new Permille(40))).isEqualTo(new Permille(190));
        assertThat(AttackResolver.critChance(new StatusBook(), NEVER)).isEqualTo(NEVER);
    }

    @Test
    void gdd4_empowerAddsOneRawDamagePerStackToWeaponAndCatAttacks() {
        HeroState attacker = hero(50);
        attacker.statuses().add(StatusType.EMPOWER, 3);

        assertThat(strike(WEAPON, melee(4), attacker, hero(50)).rawDamage()).isEqualTo(7);
        assertThat(strike(CAT, melee(4), attacker, hero(50)).rawDamage()).isEqualTo(7);
    }

    @Test
    void gdd4_empowerDoesNotApplyToDamageFromItemsWithoutWeaponOrCatTag() {
        HeroState attacker = hero(50);
        attacker.statuses().add(StatusType.EMPOWER, 3);

        assertThat(strike(FOOD, melee(4), attacker, hero(50)).rawDamage()).isEqualTo(4);
    }

    @Test
    void gdd4_defenderBlockAbsorbsTheHitBeforeHp() {
        HeroState defender = hero(50);
        defender.statuses().add(StatusType.BLOCK, 5);

        AttackResolved attack = strike(WEAPON, melee(7), hero(50), defender);

        assertThat(attack.blockAbsorbed()).isEqualTo(5);
        assertThat(attack.hpLost()).isEqualTo(2);
        assertThat(defender.hp()).isEqualTo(new Hp(48));
    }

    @Test
    void gdd4_vampirismHealsTheAttackerByDamageOnBlockAndHpCappedAtItsStacks() {
        HeroState attacker = hero(50);
        attacker.takePiercingDamage(20);
        attacker.statuses().add(StatusType.VAMPIRISM, 3);
        HeroState defender = hero(50);
        defender.statuses().add(StatusType.BLOCK, 1);

        AttackResolved small = strike(WEAPON, melee(2), attacker, defender);
        AttackResolved large = strike(WEAPON, melee(7), attacker, defender);

        assertThat(small.vampirismHealed()).isEqualTo(2);
        assertThat(large.vampirismHealed()).isEqualTo(3);
        assertThat(attacker.hp()).isEqualTo(new Hp(35));
    }

    @Test
    void gdd4_burnReducesVampirismHealing() {
        HeroState attacker = hero(50);
        attacker.takePiercingDamage(20);
        attacker.statuses().add(StatusType.VAMPIRISM, 3);
        attacker.statuses().add(StatusType.BURN, 10);

        assertThat(strike(WEAPON, melee(7), attacker, hero(50)).vampirismHealed()).isEqualTo(2);
    }

    @Test
    void d1_vampirismHealsNothingForAnAttackerAtZeroHp() {
        HeroState attacker = hero(5);
        attacker.takePiercingDamage(5);
        attacker.statuses().add(StatusType.VAMPIRISM, 3);

        assertThat(strike(WEAPON, melee(7), attacker, hero(50)).vampirismHealed()).isZero();
        assertThat(attacker.hp()).isEqualTo(new Hp(0));
    }

    @Test
    void gdd4_vampirismDoesNotApplyToDamageFromItemsWithoutWeaponOrCatTag() {
        HeroState attacker = hero(50);
        attacker.takePiercingDamage(20);
        attacker.statuses().add(StatusType.VAMPIRISM, 3);

        assertThat(strike(FOOD, melee(7), attacker, hero(50)).vampirismHealed()).isZero();
    }

    @Test
    void gdd4_thornsReflectsReceivedDamageCappedAtItsStacksIntoTheAttackersBlockThenHp() {
        HeroState attacker = hero(50);
        attacker.statuses().add(StatusType.BLOCK, 1);
        HeroState defender = hero(50);
        defender.statuses().add(StatusType.THORNS, 4);
        defender.statuses().add(StatusType.BLOCK, 5);

        AttackResolved attack = strike(CAT, melee(7), attacker, defender);

        assertThat(attack.thornsReflected()).isEqualTo(4);
        assertThat(attacker.statuses().stacks(StatusType.BLOCK)).isZero();
        assertThat(attacker.hp()).isEqualTo(new Hp(47));
    }

    @Test
    void gdd4_thornsReflectsAtMostTheDamageTheDefenderReceived() {
        HeroState attacker = hero(50);
        HeroState defender = hero(50);
        defender.statuses().add(StatusType.THORNS, 4);

        assertThat(strike(WEAPON, melee(2), attacker, defender).thornsReflected()).isEqualTo(2);
        assertThat(attacker.hp()).isEqualTo(new Hp(48));
    }

    @Test
    void gdd4_thornsIgnoresRangedHitsAndNonWeaponOrCatItems() {
        HeroState attacker = hero(50);
        HeroState defender = hero(50);
        defender.statuses().add(StatusType.THORNS, 4);

        assertThat(strike(CAT, ranged(7), attacker, defender).thornsReflected()).isZero();
        assertThat(strike(FOOD, melee(7), attacker, defender).thornsReflected()).isZero();
        assertThat(attacker.hp()).isEqualTo(new Hp(50));
    }

    @Test
    void gdd4_vampirismResolvesBeforeThornsSoAFullHpAttackerHealsNothing() {
        HeroState attacker = hero(10);
        attacker.statuses().add(StatusType.VAMPIRISM, 3);
        HeroState defender = hero(50);
        defender.statuses().add(StatusType.THORNS, 4);

        AttackResolved attack = strike(WEAPON, melee(7), attacker, defender);

        assertThat(attack.vampirismHealed()).isZero();
        assertThat(attack.thornsReflected()).isEqualTo(4);
        assertThat(attacker.hp()).isEqualTo(new Hp(6));
    }

    @Test
    void gdd4_thornsDamageIsNotReflectedBackByTheAttackersThorns() {
        HeroState attacker = hero(50);
        attacker.statuses().add(StatusType.THORNS, 9);
        HeroState defender = hero(50);
        defender.statuses().add(StatusType.THORNS, 4);

        strike(WEAPON, melee(7), attacker, defender);

        assertThat(defender.hp()).isEqualTo(new Hp(43));
        assertThat(attacker.hp()).isEqualTo(new Hp(46));
    }

    private static AttackResolved strike(PlacedItem source, Action.Damage damage, HeroState attacker, HeroState defender) {
        return AttackResolver.resolve(TICK, Side.LEFT, source, damage, attacker, defender, new SeededRng(SEED));
    }

    private static Action.Damage melee(int amount) {
        return new Action.Damage(amount, amount, Delivery.MELEE, Optional.empty(), false);
    }

    private static Action.Damage ranged(int amount) {
        return new Action.Damage(amount, amount, Delivery.RANGED, Optional.empty(), false);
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
