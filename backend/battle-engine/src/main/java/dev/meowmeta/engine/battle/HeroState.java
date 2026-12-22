package dev.meowmeta.engine.battle;

import dev.meowmeta.engine.EngineLimits;
import dev.meowmeta.engine.catalog.MilliStamina;
import dev.meowmeta.engine.catalog.Permille;
import dev.meowmeta.engine.event.Hp;

final class HeroState {
    private static final MilliStamina STAMINA_CAP = new MilliStamina(EngineLimits.STAMINA_CAP_MILLI);

    record DamageTaken(int blockAbsorbed, int hpLost) {
    }

    private Hp hp;
    private MilliStamina milliStamina = STAMINA_CAP;
    private int block;

    HeroState(Hp maxHp) {
        this.hp = maxHp;
    }

    MilliStamina milliStamina() {
        return milliStamina;
    }

    void regenerateStamina(Permille speed) {
        MilliStamina regenerated = milliStamina.plus(Speed.staminaPerTick(speed));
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
        int blockAbsorbed = Math.min(block, amount);
        block -= blockAbsorbed;
        return new DamageTaken(blockAbsorbed, loseHp(amount - blockAbsorbed));
    }

    int takeFatigue(int amount) {
        return loseHp(amount);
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
