package dev.meowmeta.server.meta;

import dev.meowmeta.server.api.MetaStatsResponse;
import dev.meowmeta.server.api.MetaStatsResponse.OpponentKind;
import java.time.Clock;
import java.time.Duration;
import org.redisson.api.RBucket;
import org.redisson.api.RedissonClient;
import org.redisson.client.codec.StringCodec;
import org.springframework.stereotype.Service;
import tools.jackson.databind.json.JsonMapper;

@Service
public class MetaStatsService {
    static final int MIN_SAMPLES = 10;
    static final Duration CACHE_TTL = Duration.ofSeconds(60);

    private final MetaStatsRepository repository;
    private final RedissonClient redisson;
    private final JsonMapper json;
    private final Clock clock;

    MetaStatsService(MetaStatsRepository repository, RedissonClient redisson, JsonMapper json, Clock clock) {
        this.repository = repository;
        this.redisson = redisson;
        this.json = json;
        this.clock = clock;
    }

    public MetaStatsResponse stats(OpponentKind opponentKind) {
        RBucket<String> bucket = redisson.getBucket(cacheKey(opponentKind), StringCodec.INSTANCE);
        String cached = bucket.get();
        if (cached != null) {
            return json.readValue(cached, MetaStatsResponse.class);
        }
        MetaStatsResponse fresh = repository.aggregate(opponentKind, MIN_SAMPLES, clock.instant());
        bucket.set(json.writeValueAsString(fresh), CACHE_TTL);
        return fresh;
    }

    public static String cacheKey(OpponentKind opponentKind) {
        return "meta:stats:" + opponentKind.name();
    }
}
