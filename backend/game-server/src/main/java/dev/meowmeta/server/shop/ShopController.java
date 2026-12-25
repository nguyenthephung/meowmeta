package dev.meowmeta.server.shop;

import dev.meowmeta.server.api.BuyRequest;
import dev.meowmeta.server.api.ReserveRequest;
import dev.meowmeta.server.api.SellRequest;
import dev.meowmeta.server.run.RunId;
import dev.meowmeta.server.web.IdempotencyKey;
import dev.meowmeta.server.web.RunMutations;
import jakarta.servlet.http.HttpServletRequest;
import java.util.Map;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/runs/{runId}/shop")
class ShopController {
    private final ShopService shop;
    private final RunMutations mutations;

    ShopController(ShopService shop, RunMutations mutations) {
        this.shop = shop;
        this.mutations = mutations;
    }

    @PostMapping("/buy")
    ResponseEntity<String> buy(
            @PathVariable RunId runId,
            @RequestHeader("Idempotency-Key") IdempotencyKey key,
            @RequestBody BuyRequest body,
            HttpServletRequest request) {
        return mutations.apply(runId, key, request, body, () -> shop.buy(runId, body));
    }

    @PostMapping("/sell")
    ResponseEntity<String> sell(
            @PathVariable RunId runId,
            @RequestHeader("Idempotency-Key") IdempotencyKey key,
            @RequestBody SellRequest body,
            HttpServletRequest request) {
        return mutations.apply(runId, key, request, body, () -> shop.sell(runId, body));
    }

    @PostMapping("/roll")
    ResponseEntity<String> roll(
            @PathVariable RunId runId,
            @RequestHeader("Idempotency-Key") IdempotencyKey key,
            HttpServletRequest request) {
        return mutations.apply(runId, key, request, Map.of(), () -> shop.roll(runId));
    }

    @PostMapping("/reserve")
    ResponseEntity<String> reserve(
            @PathVariable RunId runId,
            @RequestHeader("Idempotency-Key") IdempotencyKey key,
            @RequestBody ReserveRequest body,
            HttpServletRequest request) {
        return mutations.apply(runId, key, request, body, () -> shop.reserve(runId, body));
    }
}
