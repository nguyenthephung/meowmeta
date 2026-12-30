package dev.meowmeta.engine.event;
import java.util.EnumMap;
import java.util.Map;
import tools.jackson.databind.JsonNode;
/** Rebuilds hero HP and Block from replay JSON with only the GDD 6.2 "State Hero trong Replay" rules, as the client does. */
public final class ReplayHeroFold {
    public record HpAndBlock(int hp, int block) {
        HpAndBlock hp(int delta) {
            return new HpAndBlock(hp + delta, block);
        }
        HpAndBlock block(int delta) {
            return new HpAndBlock(hp, block + delta);
        }
    }
    public interface Observer {
        void beforeEvent(JsonNode event, Map<Side, HpAndBlock> heroes);
    }
    private final Map<Side, HpAndBlock> heroes = new EnumMap<>(Side.class);
    private ReplayHeroFold() {
    }
    public static Map<Side, HpAndBlock> fold(JsonNode events) {
        return fold(events, (event, heroes) -> {
        });
    }
    public static Map<Side, HpAndBlock> fold(JsonNode events, Observer observer) {
        ReplayHeroFold fold = new ReplayHeroFold();
        for (JsonNode event : events) {
            observer.beforeEvent(event, Map.copyOf(fold.heroes));
            fold.apply(event);
        }
        return Map.copyOf(fold.heroes);
    }
    public static HpAndBlock finalOf(JsonNode battleEnded, Side side) {
        JsonNode hero = battleEnded.path(side == Side.LEFT ? "leftFinal" : "rightFinal");
        return new HpAndBlock(hero.path("hp").asInt(), hero.path("block").asInt());
    }
    private void apply(JsonNode event) {
        Side side = event.has("side") ? Side.valueOf(event.path("side").asString()) : null;
        switch (event.path("type").asString()) {
            case "BattleStarted" -> {
                heroes.put(Side.LEFT, new HpAndBlock(event.path("leftHero").path("maxHp").asInt(), 0));
                heroes.put(Side.RIGHT, new HpAndBlock(event.path("rightHero").path("maxHp").asInt(), 0));
            }
            case "AttackResolved" -> {
                Side defender = side.opponent();
                change(defender, -amount(event, "hpLost"), -amount(event, "blockAbsorbed"));
                change(side, amount(event, "vampirismHealed"), 0);
                change(side, -amount(event, "thornsHpLost"), -amount(event, "thornsBlockAbsorbed"));
            }
            case "StatusTicked" -> change(side, amount(event, "hpHealed") - amount(event, "hpLost"), -amount(event, "blockAbsorbed"));
            case "HeroHealed" -> change(side, amount(event, "hpHealed"), 0);
            case "HeroRevived" -> heroes.put(side, new HpAndBlock(amount(event, "restoredHp"), heroes.get(side).block()));
            case "StatusChanged" -> {
                if (event.path("statusType").asString().equals("BLOCK")) {
                    heroes.put(side, new HpAndBlock(heroes.get(side).hp(), amount(event, "newTotal")));
                }
            }
            case "FatigueTicked" -> {
                change(Side.LEFT, -amount(event, "leftDamage"), 0);
                change(Side.RIGHT, -amount(event, "rightDamage"), 0);
            }
            default -> {
            }
        }
    }
    private void change(Side side, int hpDelta, int blockDelta) {
        heroes.put(side, heroes.get(side).hp(hpDelta).block(blockDelta));
    }
    private static int amount(JsonNode event, String field) {
        return event.path(field).asInt();
    }
}
