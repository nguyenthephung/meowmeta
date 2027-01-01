package dev.meowmeta.server.meta;

import dev.meowmeta.server.api.MetaStatsResponse;
import dev.meowmeta.server.api.MetaStatsResponse.OpponentKind;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
class MetaStatsController {
    private final MetaStatsService service;

    MetaStatsController(MetaStatsService service) {
        this.service = service;
    }

    @GetMapping("/api/meta/stats")
    MetaStatsResponse stats(@RequestParam(name = "opponentKind", defaultValue = "ALL") OpponentKind opponentKind) {
        return service.stats(opponentKind);
    }
}
