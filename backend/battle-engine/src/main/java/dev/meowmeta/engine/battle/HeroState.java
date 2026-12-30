package dev.meowmeta.engine.battle;

import dev.meowmeta.engine.EngineLimits;
import dev.meowmeta.engine.catalog.MilliStamina;
import dev.meowmeta.engine.catalog.Permille;
import dev.meowmeta.engine.catalog.StatusType;
import dev.meowmeta.engine.event.HeroFinalState;
import dev.meowmeta.engine.event.Hp;
import dev.meowmeta.engine.event.Tick;
import java.util.ArrayList;
import java.util.List;

final class HeroState {
    private static final MilliStamina STAMINA_CAP = new MilliStamina(EngineLimits.STAMINA_CAP_MILLI);
    private static final long HEAL_SCALE = 1_000;
    private static final long PERMILLE_SCALE = 1_000;
    private static final Permille NO_IGNORED_BLOCK = new Permille(0);
    private static final long HEAL_LOSS_PER_BURN = 30;

    record DamageTaken(int blockAbsorbed, int hpLost, boolean blockDepleted) {
        int total() {
            return blockAbsorbed + hpLost;
        }
    }

    private final Hp maxHp;
    private final StatusBook statuses = new StatusBook();
    private Hp hp;
    private MilliStamina milliStamina = STAMINA_CAP;
    private final List<Integer> divineShieldMinDamages = new ArrayList<>();
    private int staminaFrozenUntilTick;

    HeroState(Hp maxHp) {
        this.maxHp = maxHp;
        this.hp = maxHp;
    }

    Hp hp() {
        return hp;
    }

    Hp maxHp() {
        return maxHp;
    }

    StatusBook statuses() {
        return statuses;
    }

    MilliStamina milliStamina() {
        return milliStamina;
    }

    void regenerateStamina(Tick tick) {
        if (tick.value() < staminaFrozenUntilTick) {
            return;
        }
        MilliStamina regenerated = milliStamina.plus(Speed.staminaPerTick(Speed.of(statuses)));
        milliStamina = regenerated.value() < STAMINA_CAP.value() ? regenerated : STAMINA_CAP;
    }

    boolean canPay(MilliStamina cost) {
        return milliStamina.value() >= cost.value();
    }

    void pay(MilliStamina cost) {
        if (!canPay(cost)) {
            throw new IllegalStateException("cannot pay " + cost.value() + " milli-stamina from " + milliStamina.value());
        }
        milliStamina = milliStamina.minus(cost);
    }

    DamageTaken takeDamage(int amount) {
        return takeDamage(amount, NO_IGNORED_BLOCK);
    }

    DamageTaken takeDamage(int amount, Permille ignoreBlock) {
        long usableBlock = (long) statuses.stacks(StatusType.BLOCK) * (PERMILLE_SCALE - ignoreBlock.value()) / PERMILLE_SCALE;
        int blockAbsorbed = statuses.remove(StatusType.BLOCK, (int) Math.min(amount, usableBlock));
        boolean blockDepleted = blockAbsorbed > 0 && statuses.stacks(StatusType.BLOCK) == 0;
        return new DamageTaken(blockAbsorbed, loseHp(amount - blockAbsorbed), blockDepleted);
    }

    MilliStamina addStamina(MilliStamina amount) {
        MilliStamina added = new MilliStamina(Math.min(amount.value(), STAMINA_CAP.value() - milliStamina.value()));
        milliStamina = milliStamina.plus(added);
        return added;
    }

    MilliStamina drainStamina(MilliStamina amount) {
        MilliStamina removed = new MilliStamina(Math.min(amount.value(), milliStamina.value()));
        milliStamina = milliStamina.minus(removed);
        return removed;
    }

    int takePiercingDamage(int amount) {
        return loseHp(amount);
    }

    int heal(int amount) {
        if (isDown()) {
            return 0;
        }
        long keptPermille = Math.max(0, HEAL_SCALE - HEAL_LOSS_PER_BURN * statuses.stacks(StatusType.BURN));
        int reduced = (int) (amount * keptPermille / HEAL_SCALE);
        int healed = Math.min(reduced, maxHp.value() - hp.value());
        hp = new Hp(hp.value() + healed);
        return healed;
    }

    HeroFinalState finalState() {
        return new HeroFinalState(hp, statuses.stacks(StatusType.BLOCK), milliStamina);
    }
    boolean hpBelow(Permille threshold) {
        return (long) hp.value() * PERMILLE_SCALE < (long) maxHp.value() * threshold.value();
    }

    int addDivineShield(int charges, int minDamage) {
        for (int charge = 0; charge < charges; charge++) {
            divineShieldMinDamages.add(minDamage);
        }
        return divineShieldMinDamages.size();
    }

    boolean breakDivineShield(int damage) {
        for (int index = 0; index < divineShieldMinDamages.size(); index++) {
            if (divineShieldMinDamages.get(index) <= damage) {
                divineShieldMinDamages.remove(index);
                return true;
            }
        }
        return false;
    }

    int divineShieldCharges() {
        return divineShieldMinDamages.size();
    }

    int freezeStaminaUntil(int untilTick) {
        staminaFrozenUntilTick = Math.max(staminaFrozenUntilTick, untilTick);
        return staminaFrozenUntilTick;
    }

    Hp revive(Permille hpPermille) {
        if (!isDown()) {
            throw new IllegalStateException("only a hero at 0 HP revives, not one at " + hp.value());
        }
        hp = new Hp((int) Math.max(1, (long) maxHp.value() * hpPermille.value() / PERMILLE_SCALE));
        return hp;
    }

    boolean isDown() {
        return hp.value() == 0;
    }

    private int loseHp(int amount) {
        int removed = Math.min(hp.value(), amount);
        hp = new Hp(hp.value() - removed);
        return removed;
    }
}
