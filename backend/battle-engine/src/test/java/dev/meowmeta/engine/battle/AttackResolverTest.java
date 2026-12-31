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
import java.util.function.IntSupplier;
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
        assertThat(roll.dealtDamage(NEVER)).isZero();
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
        assertThat(roll.dealtDamage(NEVER)).isEqualTo(expectedDamage);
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
        assertThat(roll.dealtDamage(NEVER)).isEqualTo(7);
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
        assertThat(attack.thornsBlockAbsorbed()).isEqualTo(1);
        assertThat(attack.thornsHpLost()).isEqualTo(3);
        assertThat(attacker.statuses().stacks(StatusType.BLOCK)).isZero();
        assertThat(attacker.hp()).isEqualTo(new Hp(47));
    }

    @Test
    void gdd62_thornsSplitCountsOnlyTheAttackerBlockAndHpActuallyLostWhenHpFloorsAtZero() {
        HeroState attacker = hero(2);
        attacker.statuses().add(StatusType.BLOCK, 1);
        HeroState defender = hero(50);
        defender.statuses().add(StatusType.THORNS, 6);

        AttackResolved attack = strike(WEAPON, melee(7), attacker, defender);

        assertThat(attack.thornsReflected()).isEqualTo(6);
        assertThat(attack.thornsBlockAbsorbed()).isEqualTo(1);
        assertThat(attack.thornsHpLost()).isEqualTo(2);
        assertThat(attacker.hp()).isEqualTo(new Hp(0));
    }

    @Test
    void gdd62_withoutReflectedThornsBothSplitFieldsAreZero() {
        HeroState attacker = hero(50);
        attacker.statuses().add(StatusType.BLOCK, 3);
        HeroState defender = hero(50);
        defender.statuses().add(StatusType.THORNS, 4);

        AttackResolved ranged = strike(CAT, ranged(7), attacker, defender);

        assertThat(ranged.thornsReflected()).isZero();
        assertThat(ranged.thornsBlockAbsorbed()).isZero();
        assertThat(ranged.thornsHpLost()).isZero();
        assertThat(attacker.statuses().stacks(StatusType.BLOCK)).isEqualTo(3);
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

    @Test
    void gdd63_damageBonusAddsToRawDamageOfAnyItemWhileEmpowerNeedsWeaponOrCat() {
        HeroState attacker = hero(50);
        attacker.statuses().add(StatusType.EMPOWER, 3);
        AttackResolved food = strike(swing(FOOD, melee(4), 2, NEVER, () -> 0), attacker, hero(50)).event();
        AttackResolved cat = strike(swing(CAT, melee(4), 2, NEVER, () -> 0), attacker, hero(50)).event();
        assertThat(food.rawDamage()).isEqualTo(6);
        assertThat(cat.rawDamage()).isEqualTo(9);
    }

    @Test
    void gdd63_incomingCritReductionLowersCritDamageAfterTheOnePointFiveMultiplier() {
        AttackRoll crit = new AttackRoll.Hit(11, true);
        assertThat(crit.dealtDamage(new Permille(200))).isEqualTo(12);
        assertThat(crit.dealtDamage(new Permille(1_000))).isZero();
        assertThat(new AttackRoll.Hit(11, false).dealtDamage(new Permille(200))).isEqualTo(11);
    }

    @Test
    void gdd63_ignoreBlockPermilleLetsOnlyTheUsableBlockAbsorbAndKeepsTheRest() {
        HeroState defender = hero(50);
        defender.statuses().add(StatusType.BLOCK, 5);
        Action.Damage piercing = new Action.Damage(8, 8, Delivery.MELEE, Optional.of(new Permille(500)), false);
        AttackResolved attack = strike(swing(WEAPON, piercing, 0, NEVER, () -> 0), hero(50), defender).event();
        assertThat(attack.blockAbsorbed()).isEqualTo(2);
        assertThat(attack.hpLost()).isEqualTo(6);
        assertThat(defender.statuses().stacks(StatusType.BLOCK)).isEqualTo(3);
    }

    @Test
    void gdd63_onHitTakenReductionAppliesAfterCritAndBeforeBlockAndFloorsAtZero() {
        HeroState defender = hero(50);
        defender.statuses().add(StatusType.BLOCK, 1);
        AttackResolver.Strike reduced = strike(swing(WEAPON, melee(7), 0, NEVER, () -> 5), hero(50), defender);
        AttackResolver.Strike absorbed = strike(swing(WEAPON, melee(3), 0, NEVER, () -> 5), hero(50), hero(50));
        assertThat(reduced.event().blockAbsorbed()).isEqualTo(1);
        assertThat(reduced.event().hpLost()).isEqualTo(1);
        assertThat(reduced.defenderBlockDepleted()).isTrue();
        assertThat(absorbed.event().hpLost()).isZero();
    }

    @Test
    void gdd63_missedAttackDoesNotReachOnHitTaken() {
        HeroState blinded = hero(50);
        blinded.statuses().add(StatusType.BLIND, 30);
        int[] onHitTakenCalls = new int[1];
        SeededRng rng = new SeededRng(SEED);
        int landed = 0;
        int missed = 0;
        for (int attempt = 0; attempt < 20; attempt++) {
            AttackResolved attack = AttackResolver.resolve(TICK, Side.LEFT,
                    swing(WEAPON, melee(4), 0, NEVER, () -> {
                        onHitTakenCalls[0]++;
                        return 0;
                    }), blinded, hero(50), rng).event();
            if (attack.isMissed()) {
                missed++;
            } else {
                landed++;
            }
        }
        assertThat(missed).isPositive();
        assertThat(onHitTakenCalls[0]).isEqualTo(landed);
    }

    @Test
    void gdd63_thornsThatEmptyTheAttackersBlockReportAttackerDepletion() {
        HeroState attacker = hero(50);
        attacker.statuses().add(StatusType.BLOCK, 2);
        HeroState defender = hero(50);
        defender.statuses().add(StatusType.THORNS, 4);
        AttackResolver.Strike strike = strike(swing(WEAPON, melee(7), 0, NEVER, () -> 0), attacker, defender);
        assertThat(strike.attackerBlockDepleted()).isTrue();
        assertThat(strike.defenderBlockDepleted()).isFalse();
    }

    @Test
    void phase65_2a_missedAttackConsumesOneStackOfBlind() {
        HeroState blinded = hero(50);
        blinded.statuses().add(StatusType.BLIND, 20);
        SeededRng rng = new SeededRng(SEED);
        int misses = 0;
        for (int attempt = 0; attempt < 10; attempt++) {
            int before = blinded.statuses().stacks(StatusType.BLIND);
            AttackResolver.Strike strike = AttackResolver.resolve(TICK, Side.LEFT,
                    swing(WEAPON, melee(4), 0, NEVER, () -> 0), blinded, hero(50), rng);
            if (strike.event().isMissed()) {
                misses++;
                assertThat(strike.blindConsumed()).isTrue();
                assertThat(blinded.statuses().stacks(StatusType.BLIND)).isEqualTo(before - 1);
            } else {
                assertThat(strike.blindConsumed()).isFalse();
                assertThat(blinded.statuses().stacks(StatusType.BLIND)).isEqualTo(before);
            }
        }
        assertThat(misses).isPositive();
    }

    private static AttackResolved strike(PlacedItem source, Action.Damage damage, HeroState attacker, HeroState defender) {
        return strike(swing(source, damage, 0, NEVER, () -> 0), attacker, defender).event();
    }

    private static AttackResolver.Swing swing(PlacedItem source, Action.Damage damage, int damageBonus, Permille critReduction,
            IntSupplier incomingReduction) {
        ItemRuntime item = new ItemRuntime(source, 0, new Permille(0));
        return new AttackResolver.Swing(source.id(), item.isWeaponOrCat(), damage, damageBonus, new Permille(0), item.critBonus(), critReduction, incomingReduction);
    }

    private static AttackResolver.Strike strike(AttackResolver.Swing swing, HeroState attacker, HeroState defender) {
        return AttackResolver.resolve(TICK, Side.LEFT, swing, attacker, defender, new SeededRng(SEED));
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
