package dev.meowmeta.engine.architecture;

import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.noClasses;

import com.tngtech.archunit.core.domain.JavaClass;
import com.tngtech.archunit.core.domain.JavaCodeUnit;
import com.tngtech.archunit.core.domain.JavaField;
import com.tngtech.archunit.core.domain.JavaMethodCall;
import com.tngtech.archunit.lang.ArchCondition;
import com.tngtech.archunit.lang.ArchRule;
import com.tngtech.archunit.lang.ConditionEvents;
import com.tngtech.archunit.lang.SimpleConditionEvent;
import java.security.SecureRandom;
import java.time.Clock;
import java.time.InstantSource;
import java.util.Random;
import java.util.Set;
import java.util.concurrent.ThreadLocalRandom;

final class EngineArchitectureRules {

    private static final Set<String> FLOATING_POINT_TYPES =
            Set.of("double", "float", Double.class.getName(), Float.class.getName());

    static final ArchRule NO_FRAMEWORK_DEPENDENCIES = noClasses()
            .should().dependOnClassesThat().resideInAnyPackage("org.springframework..", "jakarta..", "javax.persistence..")
            .because("battle-engine is pure Java 21. Move framework code to backend/game-server and pass plain records into the engine.");

    static final ArchRule NO_UNSEEDED_RANDOMNESS = noClasses()
            .should().callMethod(Math.class, "random")
            .orShould().callMethod(StrictMath.class, "random")
            .orShould().dependOnClassesThat().belongToAnyOf(Random.class, SecureRandom.class, ThreadLocalRandom.class)
            .because("every random decision must come from SeededRng(battleSeed) so the same seed replays byte-identical events.");

    static final ArchRule NO_WALL_CLOCK = noClasses()
            .should().callMethod(System.class, "currentTimeMillis")
            .orShould().callMethod(System.class, "nanoTime")
            .orShould(callTimeNow())
            .orShould().dependOnClassesThat().belongToAnyOf(Clock.class, InstantSource.class)
            .because("engine time is the tick counter (TICK_MS = 100). Derive time from the tick index, never from the wall clock.");

    static final ArchRule NO_FLOATING_POINT_SIGNATURES = noClasses()
            .should(declareFloatingPointMembers())
            .because("combat math is fixed-point. Use int/long in ms, milli-stamina, or permille (1000 = 100%) instead of double/float.");

    static final ArchRule[] ALL = {
        NO_FRAMEWORK_DEPENDENCIES, NO_UNSEEDED_RANDOMNESS, NO_WALL_CLOCK, NO_FLOATING_POINT_SIGNATURES
    };

    private EngineArchitectureRules() {
    }

    private static ArchCondition<JavaClass> callTimeNow() {
        return new ArchCondition<>("call java.time.*.now()") {
            @Override
            public void check(JavaClass javaClass, ConditionEvents events) {
                for (JavaMethodCall call : javaClass.getMethodCallsFromSelf()) {
                    boolean isNow = call.getName().equals("now")
                            && call.getTargetOwner().getPackageName().equals("java.time");
                    if (isNow) {
                        events.add(SimpleConditionEvent.satisfied(call, call.getDescription()));
                    }
                }
            }
        };
    }

    private static ArchCondition<JavaClass> declareFloatingPointMembers() {
        return new ArchCondition<>("declare double/float fields, parameters, or return types") {
            @Override
            public void check(JavaClass javaClass, ConditionEvents events) {
                for (JavaField field : javaClass.getFields()) {
                    if (isFloatingPoint(field.getRawType())) {
                        events.add(SimpleConditionEvent.satisfied(field, field.getFullName() + " has type " + field.getRawType().getName()));
                    }
                }
                for (JavaCodeUnit codeUnit : javaClass.getCodeUnits()) {
                    if (isFloatingPoint(codeUnit.getRawReturnType())) {
                        events.add(SimpleConditionEvent.satisfied(codeUnit, codeUnit.getFullName() + " returns " + codeUnit.getRawReturnType().getName()));
                    }
                    for (JavaClass parameterType : codeUnit.getRawParameterTypes()) {
                        if (isFloatingPoint(parameterType)) {
                            events.add(SimpleConditionEvent.satisfied(codeUnit, codeUnit.getFullName() + " takes " + parameterType.getName()));
                        }
                    }
                }
            }
        };
    }

    private static boolean isFloatingPoint(JavaClass type) {
        return FLOATING_POINT_TYPES.contains(type.getName());
    }
}
