package dev.meowmeta.engine.catalog;

import java.util.EnumMap;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;

/** The whole catalog; enforces the cross-file parser invariants of {@code catalog/schema/}. Recipes keep file order (D2). */
public record Catalog(List<Item> items, List<Bag> bags, List<Recipe> recipes, List<HeroClass> classes, Rules rules) {
    public Catalog {
        items = List.copyOf(items);
        bags = List.copyOf(bags);
        recipes = List.copyOf(recipes);
        classes = List.copyOf(classes);
        Set<ItemCode> itemCodes = uniqueCodes(items, Item::code, "item");
        requireUniqueAcrossItemsAndBags(itemCodes, bags);
        Map<ItemCode, Bag> bagsByCode = bags.stream().collect(Collectors.toMap(Bag::code, Function.identity()));
        requireValidRecipes(recipes, itemCodes);
        requireOneClassPerCode(classes);
        for (HeroClass heroClass : classes) {
            requireStarterLoadout(heroClass, itemCodes, bagsByCode);
        }
    }

    private static <T> Set<ItemCode> uniqueCodes(List<T> entries, Function<T, ItemCode> code, String kind) {
        Set<ItemCode> codes = new HashSet<>();
        for (T entry : entries) {
            if (!codes.add(code.apply(entry))) {
                throw new CatalogException("catalog", "duplicate " + kind + " code " + code.apply(entry));
            }
        }
        return codes;
    }

    private static void requireUniqueAcrossItemsAndBags(Set<ItemCode> itemCodes, List<Bag> bags) {
        Set<ItemCode> bagCodes = uniqueCodes(bags, Bag::code, "bag");
        for (ItemCode bagCode : bagCodes) {
            if (itemCodes.contains(bagCode)) {
                throw new CatalogException("bags.json", "code " + bagCode + " is used by both an item and a bag");
            }
        }
    }

    private static void requireValidRecipes(List<Recipe> recipes, Set<ItemCode> itemCodes) {
        Map<RecipeCode, Recipe> byCode = new HashMap<>();
        for (Recipe recipe : recipes) {
            if (byCode.putIfAbsent(recipe.code(), recipe) != null) {
                throw new CatalogException("recipes.json", "duplicate recipe code " + recipe.code());
            }
            for (ItemCode ingredient : List.of(recipe.primary(), recipe.secondary(), recipe.result())) {
                if (!itemCodes.contains(ingredient)) {
                    throw new CatalogException("recipes.json", "recipe " + recipe.code() + " references unknown item " + ingredient);
                }
            }
        }
    }

    private static void requireOneClassPerCode(List<HeroClass> classes) {
        Map<ClassCode, HeroClass> byCode = new EnumMap<>(ClassCode.class);
        for (HeroClass heroClass : classes) {
            if (byCode.putIfAbsent(heroClass.code(), heroClass) != null) {
                throw new CatalogException("classes.json", "duplicate class " + heroClass.code());
            }
        }
        for (ClassCode code : ClassCode.values()) {
            if (!byCode.containsKey(code)) {
                throw new CatalogException("classes.json", "missing class " + code);
            }
        }
    }

    private static void requireStarterLoadout(HeroClass heroClass, Set<ItemCode> itemCodes, Map<ItemCode, Bag> bagsByCode) {
        String location = "classes.json " + heroClass.code();
        Bag starterBag = bagsByCode.get(heroClass.starterBag());
        if (starterBag == null) {
            throw new CatalogException(location, "starterBag " + heroClass.starterBag() + " is not a bag");
        }
        if (starterBag.sellable()) {
            throw new CatalogException(location, "starterBag " + heroClass.starterBag() + " must have sellable false");
        }
        for (ItemCode starterItem : heroClass.starterItems()) {
            if (!itemCodes.contains(starterItem)) {
                throw new CatalogException(location, "starterItem " + starterItem + " is not an item");
            }
        }
    }
}
