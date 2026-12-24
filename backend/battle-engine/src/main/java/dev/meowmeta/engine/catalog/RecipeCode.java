package dev.meowmeta.engine.catalog;

import java.util.regex.Pattern;

public record RecipeCode(String value) {
    private static final Pattern UPPER_SNAKE_CASE = Pattern.compile("[A-Z][A-Z0-9_]*");
    private static final int MAX_LENGTH = 48;

    public RecipeCode {
        if (value.length() > MAX_LENGTH || !UPPER_SNAKE_CASE.matcher(value).matches()) {
            throw new IllegalArgumentException("RecipeCode must be UPPER_SNAKE_CASE of at most " + MAX_LENGTH + " characters: " + value);
        }
    }

    @Override
    public String toString() {
        return value;
    }
}
