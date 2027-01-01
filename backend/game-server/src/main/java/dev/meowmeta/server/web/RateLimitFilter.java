package dev.meowmeta.server.web;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.Optional;
import org.redisson.api.RRateLimiter;
import org.redisson.api.RateType;
import org.redisson.api.RedissonClient;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;
import tools.jackson.databind.json.JsonMapper;

@Component
@Order(Ordered.HIGHEST_PRECEDENCE + 20)
@EnableConfigurationProperties(RateLimitProperties.class)
public class RateLimitFilter extends OncePerRequestFilter {
    private static final Duration WINDOW = Duration.ofMinutes(1);
    private static final long RETRY_AFTER_SECONDS = WINDOW.toSeconds();
    private static final String RUNS_PATH = "/api/runs";
    private static final String RUNS_PREFIX = "/api/runs/";
    private static final String META_STATS_PATH = "/api/meta/stats";
    private static final String BATTLES_PREFIX = "/api/battles/";
    private static final String REPLAY_SUFFIX = "/replay";

    private enum Bucket {
        CREATE_RUN("create-run", "POST /api/runs"),
        MUTATIONS("mutations", "run mutations"),
        PUBLIC_READ("public-read", "public read endpoints");

        private final String keyName;
        private final String label;

        Bucket(String keyName, String label) {
            this.keyName = keyName;
            this.label = label;
        }
    }

    private record RateLimitProblem(
            String type, String title, int status, String detail, String instance, String code) {
    }

    private final RedissonClient redisson;
    private final RateLimitProperties properties;
    private final JsonMapper json;

    RateLimitFilter(RedissonClient redisson, RateLimitProperties properties, JsonMapper json) {
        this.redisson = redisson;
        this.properties = properties;
        this.json = json;
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        return !properties.enabled();
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request, HttpServletResponse response, FilterChain filterChain)
            throws ServletException, IOException {
        Optional<Bucket> bucket = matchBucket(request.getMethod(), request.getRequestURI());
        if (bucket.isEmpty()) {
            filterChain.doFilter(request, response);
            return;
        }

        Bucket matched = bucket.get();
        long limit = limitFor(matched);
        String limiterKey = "meowmeta:rl:" + matched.keyName + ":" + clientKey(request);
        RRateLimiter limiter = redisson.getRateLimiter(limiterKey);
        limiter.trySetRate(RateType.OVERALL, limit, WINDOW, properties.keyTtl());
        if (!limiter.tryAcquire(1)) {
            writeRateLimited(request, response, matched);
            return;
        }
        filterChain.doFilter(request, response);
    }

    private long limitFor(Bucket bucket) {
        return switch (bucket) {
            case CREATE_RUN -> properties.createRunPerMinute();
            case MUTATIONS -> properties.mutationsPerMinute();
            case PUBLIC_READ -> properties.publicReadPerMinute();
        };
    }

    private String clientKey(HttpServletRequest request) {
        return GuestId.parseOptional(request.getHeader(GuestId.HEADER))
                .map(guest -> "guest:" + guest.value())
                .orElseGet(() -> "ip:" + clientIp(request));
    }

    private String clientIp(HttpServletRequest request) {
        if (properties.trustForwardedFor()) {
            String forwarded = request.getHeader("X-Forwarded-For");
            if (forwarded != null && !forwarded.isBlank()) {
                int comma = forwarded.indexOf(',');
                String first = (comma >= 0 ? forwarded.substring(0, comma) : forwarded).trim();
                if (!first.isEmpty()) {
                    return first;
                }
            }
        }
        String remote = request.getRemoteAddr();
        return remote == null || remote.isBlank() ? "unknown" : remote;
    }

    private static Optional<Bucket> matchBucket(String method, String path) {
        if (path == null) {
            return Optional.empty();
        }
        if ("POST".equalsIgnoreCase(method) && RUNS_PATH.equals(path)) {
            return Optional.of(Bucket.CREATE_RUN);
        }
        if (!isReadMethod(method) && isRunMutationPath(path)) {
            return Optional.of(Bucket.MUTATIONS);
        }
        if ("GET".equalsIgnoreCase(method) && (META_STATS_PATH.equals(path) || isBattleReplayPath(path))) {
            return Optional.of(Bucket.PUBLIC_READ);
        }
        return Optional.empty();
    }

    private static boolean isReadMethod(String method) {
        return "GET".equalsIgnoreCase(method)
                || "HEAD".equalsIgnoreCase(method)
                || "OPTIONS".equalsIgnoreCase(method);
    }

    private static boolean isRunMutationPath(String path) {
        return path.startsWith(RUNS_PREFIX) && path.indexOf('/', RUNS_PREFIX.length()) > 0;
    }

    private static boolean isBattleReplayPath(String path) {
        return path.startsWith(BATTLES_PREFIX)
                && path.endsWith(REPLAY_SUFFIX)
                && path.length() > BATTLES_PREFIX.length() + REPLAY_SUFFIX.length();
    }

    private void writeRateLimited(HttpServletRequest request, HttpServletResponse response, Bucket bucket) throws IOException {
        HttpStatus status = ErrorCode.RATE_LIMITED.status();
        RateLimitProblem body = new RateLimitProblem(
                ProblemDetailsAdvice.ABOUT_BLANK.toString(),
                status.getReasonPhrase(),
                status.value(),
                "Rate limit exceeded for " + bucket.label + "; retry after " + RETRY_AFTER_SECONDS + " seconds",
                request.getRequestURI(),
                ErrorCode.RATE_LIMITED.name());
        response.setStatus(status.value());
        response.setContentType(MediaType.APPLICATION_PROBLEM_JSON_VALUE);
        response.setCharacterEncoding(StandardCharsets.UTF_8.name());
        response.setHeader(HttpHeaders.RETRY_AFTER, String.valueOf(RETRY_AFTER_SECONDS));
        json.writeValue(response.getWriter(), body);
    }
}
