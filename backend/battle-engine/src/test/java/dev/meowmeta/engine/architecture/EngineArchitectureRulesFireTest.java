package dev.meowmeta.engine.architecture;

import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.tngtech.archunit.core.domain.JavaClasses;
import com.tngtech.archunit.core.importer.ClassFileImporter;
import com.tngtech.archunit.lang.ArchRule;
import dev.meowmeta.engine.architecture.violations.DoubleDamageFormula;
import dev.meowmeta.engine.architecture.violations.FrameworkAwareEngine;
import dev.meowmeta.engine.architecture.violations.UnseededDiceRoll;
import dev.meowmeta.engine.architecture.violations.WallClockCooldown;
import java.util.stream.Stream;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;

class EngineArchitectureRulesFireTest {

    static Stream<Arguments> violations() {
        return Stream.of(
                Arguments.of(EngineArchitectureRules.NO_FRAMEWORK_DEPENDENCIES, FrameworkAwareEngine.class, "Move framework code to backend/game-server"),
                Arguments.of(EngineArchitectureRules.NO_UNSEEDED_RANDOMNESS, UnseededDiceRoll.class, "SeededRng(battleSeed)"),
                Arguments.of(EngineArchitectureRules.NO_WALL_CLOCK, WallClockCooldown.class, "Derive time from the tick index"),
                Arguments.of(EngineArchitectureRules.NO_FLOATING_POINT_SIGNATURES, DoubleDamageFormula.class, "permille (1000 = 100%)"));
    }

    @ParameterizedTest(name = "{1} violates its rule")
    @MethodSource("violations")
    void ruleRejectsViolationWithInstructiveMessage(ArchRule rule, Class<?> violation, String instruction) {
        JavaClasses imported = new ClassFileImporter().importClasses(violation);

        assertThatThrownBy(() -> rule.check(imported))
                .isInstanceOf(AssertionError.class)
                .hasMessageContaining(violation.getSimpleName())
                .hasMessageContaining(instruction);
    }
}
