package dev.meowmeta.engine.event;

import dev.meowmeta.engine.catalog.ClassCode;
import dev.meowmeta.engine.catalog.MilliStamina;

public record HeroInit(ClassCode classCode, Hp maxHp, MilliStamina milliStamina) {
}
