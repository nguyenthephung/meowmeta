package dev.meowmeta.server.web;
import dev.meowmeta.server.run.RunId;
import java.util.function.Supplier;
import org.redisson.api.RLock;
import org.redisson.api.RedissonClient;
import org.springframework.stereotype.Component;
/** GDD 7.3: one Redisson lock per run, taken with {@code tryLock} and no wait; contention is {@code 409 RUN_LOCKED}. */
@Component
public class RunLock {
    private final RedissonClient redisson;
    RunLock(RedissonClient redisson) {
        this.redisson = redisson;
    }
    public static String key(RunId runId) {
        return "meowmeta:run-lock:" + runId;
    }
    public <T> T hold(RunId runId, Supplier<T> mutation) {
        RLock lock = redisson.getLock(key(runId));
        if (!lock.tryLock()) {
            throw new ApiProblem(ErrorCode.RUN_LOCKED, "run " + runId + " is being changed by another request");
        }
        try {
            return mutation.get();
        } finally {
            lock.unlock();
        }
    }
}
