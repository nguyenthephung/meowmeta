package dev.meowmeta.engine.architecture;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Stream;

final class SourceScanner {

    record Finding(Path file, int line, String excerpt) {
        @Override
        public String toString() {
            return file + ":" + line + " -> " + excerpt;
        }
    }

    private static final Pattern FLOATING_POINT_TOKEN = Pattern.compile("\\b(double|float|Double|Float)\\b");
    private static final Pattern COMMENT = Pattern.compile("//[^\\n]*|/\\*.*?\\*/", Pattern.DOTALL);
    private static final Pattern JUSTIFICATION = Pattern.compile("\\b(hack|workaround|temporary|for now)\\b", Pattern.CASE_INSENSITIVE);

    private SourceScanner() {
    }

    static List<Finding> floatingPointTokens(Path file, String source) {
        return findAll(file, source, FLOATING_POINT_TOKEN.matcher(source));
    }

    static List<Finding> justificationComments(Path file, String source) {
        List<Finding> findings = new ArrayList<>();
        Matcher comment = COMMENT.matcher(source);
        while (comment.find()) {
            Matcher justification = JUSTIFICATION.matcher(comment.group());
            if (justification.find()) {
                findings.add(new Finding(file, lineOf(source, comment.start() + justification.start()), comment.group().strip()));
            }
        }
        return findings;
    }

    static List<Path> javaSources(Path root) {
        if (!Files.isDirectory(root)) {
            return List.of();
        }
        try (Stream<Path> paths = Files.walk(root)) {
            return paths.filter(path -> path.toString().endsWith(".java")).sorted().toList();
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    static String read(Path file) {
        try {
            return Files.readString(file);
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    private static List<Finding> findAll(Path file, String source, Matcher matcher) {
        List<Finding> findings = new ArrayList<>();
        while (matcher.find()) {
            findings.add(new Finding(file, lineOf(source, matcher.start()), lineText(source, matcher.start())));
        }
        return findings;
    }

    private static int lineOf(String source, int offset) {
        int line = 1;
        for (int i = 0; i < offset; i++) {
            if (source.charAt(i) == '\n') {
                line++;
            }
        }
        return line;
    }

    private static String lineText(String source, int offset) {
        int start = source.lastIndexOf('\n', offset - 1) + 1;
        int end = source.indexOf('\n', offset);
        return source.substring(start, end == -1 ? source.length() : end).strip();
    }
}
