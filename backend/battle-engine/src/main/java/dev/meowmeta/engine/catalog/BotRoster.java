package dev.meowmeta.engine.catalog;

import java.util.HashSet;
import java.util.List;
import java.util.Set;

/** All {@code bots.json} templates in file order; every {@link ClassCode} and {@link BotTier} pair has at least one. */
public record BotRoster(List<BotTemplate> templates) {
    public BotRoster {
        templates = List.copyOf(templates);
        Set<BotTemplate.Code> codes = new HashSet<>();
        for (BotTemplate template : templates) {
            if (!codes.add(template.code())) {
                throw new CatalogException("bots.json", "duplicate bot code " + template.code());
            }
        }
        for (ClassCode classCode : ClassCode.values()) {
            for (BotTier tier : BotTier.values()) {
                if (templates.stream().noneMatch(template -> template.classCode() == classCode && template.tier() == tier)) {
                    throw new CatalogException("bots.json", "no bot template for " + classCode + " " + tier);
                }
            }
        }
    }

    public List<BotTemplate> templates(ClassCode classCode, BotTier tier) {
        return templates.stream().filter(template -> template.classCode() == classCode && template.tier() == tier).toList();
    }
}
