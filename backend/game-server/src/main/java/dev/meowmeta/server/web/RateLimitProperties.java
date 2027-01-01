package dev.meowmeta.server.web;

import java.time.Duration;
import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "meowmeta.rate-limit")
public record RateLimitProperties(
        boolean enabled,
        long createRunPerMinute,
        long mutationsPerMinute,
        long publicReadPerMinute,
        boolean trustForwardedFor,
        long keyTtlMinutes) {
    public RateLimitProperties {
        if (createRunPerMinute <= 0 || mutationsPerMinute <= 0 || publicReadPerMinute <= 0) {
            throw new IllegalArgumentException("rate limits must be positive");
        }
        if (keyTtlMinutes <= 0) {
            throw new IllegalArgumentException("keyTtlMinutes must be positive");
        }
    }

    public Duration keyTtl() {
        return Duration.ofMinutes(keyTtlMinutes);
    }
}
