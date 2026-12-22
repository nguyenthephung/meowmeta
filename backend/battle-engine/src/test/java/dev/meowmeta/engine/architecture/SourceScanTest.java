package dev.meowmeta.engine.architecture;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.stream.Stream;
import org.junit.jupiter.api.Test;

class SourceScanTest {

    private static final Path BACKEND_ROOT = Path.of(System.getProperty("meowmeta.backendRoot"));
    private static final Path ENGINE_MAIN = BACKEND_ROOT.resolve("battle-engine/src/main");
    private static final Path FIXTURE = Path.of("Fixture.java");

    @Test
    void engineMainSourcesHaveNoFloatingPointTokens() {
        List<SourceScanner.Finding> findings = SourceScanner.javaSources(ENGINE_MAIN).stream()
                .flatMap(file -> SourceScanner.floatingPointTokens(file, SourceScanner.read(file)).stream())
                .toList();

        assertThat(findings)
                .as("battle-engine combat math is fixed-point. Replace double/float with int/long in ms, milli-stamina, or permille (1000 = 100%%)")
                .isEmpty();
    }

    @Test
    void backendMainSourcesHaveNoJustificationComments() {
        List<SourceScanner.Finding> findings = backendMainRoots()
                .flatMap(root -> SourceScanner.javaSources(root).stream())
                .flatMap(file -> SourceScanner.justificationComments(file, SourceScanner.read(file)).stream())
                .toList();

        assertThat(findings)
                .as("Comments justifying a hack/workaround/temporary/for-now hide a design problem. Fix the code or encode the constraint in types/tests, then delete the comment")
                .isEmpty();
    }

    @Test
    void engineMainSourcesExist() {
        assertThat(SourceScanner.javaSources(ENGINE_MAIN)).isNotEmpty();
    }

    @Test
    void floatingPointScanCatchesLocalVariables() {
        String source = "class Fixture {\n  int heal() {\n    double ratio = 0.5;\n    return (int) (ratio * 10);\n  }\n}\n";

        assertThat(SourceScanner.floatingPointTokens(FIXTURE, source))
                .extracting(SourceScanner.Finding::line)
                .containsExactly(3);
    }

    @Test
    void floatingPointScanIgnoresIdentifiersContainingTheWord() {
        String source = "class Fixture {\n  int doubledDamage;\n  int floatingTextId;\n}\n";

        assertThat(SourceScanner.floatingPointTokens(FIXTURE, source)).isEmpty();
    }

    @Test
    void justificationScanCatchesLineAndBlockComments() {
        String source = "class Fixture {\n  // HACK: skip crit\n  int a;\n  /* temporary\n     clamp */\n  int b;\n  // For now we clamp\n}\n";

        assertThat(SourceScanner.justificationComments(FIXTURE, source))
                .extracting(SourceScanner.Finding::line)
                .containsExactly(2, 4, 7);
    }

    @Test
    void justificationScanIgnoresCodeOutsideComments() {
        String source = "class Fixture {\n  int temporaryBuffer;\n  String hackathon = \"x\";\n}\n";

        assertThat(SourceScanner.justificationComments(FIXTURE, source)).isEmpty();
    }

    private static Stream<Path> backendMainRoots() {
        try (Stream<Path> modules = Files.list(BACKEND_ROOT)) {
            return modules.map(module -> module.resolve("src/main")).filter(Files::isDirectory).toList().stream();
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }
}
