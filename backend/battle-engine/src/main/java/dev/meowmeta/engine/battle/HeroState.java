package dev.meowmeta.engine.battle;

import dev.meowmeta.engine.EngineLimits;
import dev.meowmeta.engine.catalog.MilliStamina;
import dev.meowmeta.engine.catalog.Permille;
import dev.meowmeta.engine.event.Hp;

final class HeroState {
    record DamageTaken(int blockAbsorbed, int hpLost) {
    }

    private int hp;
    private int milliStamina = EngineLimits.STAMINA_CAP_MILLI;
    private int block;

    HeroState(Hp maxHp) {
        this.hp = maxHp.value();
    }

    MilliStamina milliStamina() {
        return new MilliStamina(milliStamina);
    }

    void regenerateStamina(Permille speed) {
        milliStamina = Math.min(EngineLimits.STAMINA_CAP_MILLI, milliStamina + Speed.perTick(speed));
    }

    boolean canPay(MilliStamina cost) {
        return milliStamina >= cost.value();
    }

    void pay(MilliStamina cost) {
        if (!canPay(cost)) {
            throw new IllegalStateException("cannot pay " + cost.value() + " milli-stamina from " + milliStamina);
        }
        milliStamina -= cost.value();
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
        return hp == 0;
    }

    private int loseHp(int amount) {
        int removed = Math.min(hp, amount);
        hp -= removed;
        return removed;
    }
}
