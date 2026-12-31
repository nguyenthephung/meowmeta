from __future__ import annotations

import json
import re
from collections import Counter
from collections.abc import Iterator
from functools import cache
from typing import Any

import pytest

import validate_catalog

Json = dict[str, Any]
Shape = tuple[int, int]

GDD = validate_catalog.REPO_ROOT / "docs" / "GDD.md"
STATUS_TYPE_REF = "common.schema.json#/$defs/StatusType"
ORTHOGONAL_STAR_SLOTS = [(0, -1), (1, 0), (0, 1), (-1, 0)]
REQUIRED_SHAPES: list[Shape] = [(1, 1), (1, 2), (2, 1), (2, 2), (1, 3)]
APPENDIX_A_RECIPE_ROW = re.compile(r"^\| (\d+) \| (.+?) \| `(.+?)` \+ `(.+?)`", re.MULTILINE)
ENEMY_RIDER_ACTIONS = frozenset({"APPLY_STATUS", "DESTROY_ENEMY_BLOCK"})
SELF_HERO_ACTIONS = frozenset({"GAIN_STATUS", "HEAL", "STAMINA"})
GDD_DANH_TRUNG_DAMAGE_ITEMS = frozenset({"EL_GATO", "VAMPIRE_EL_GATO"})
MVP_RECIPE_COUNT = 6
APPENDIX_B_END = 52
APPENDIX_D_ITEM_MATERIAL_ROW = re.compile(r"^\| \d+ \| `([A-Z_]+)` \|(?:[^|]*\|){6} `([A-Z]+)` \|$", re.MULTILINE)
APPENDIX_D_BAG_MATERIAL_ROW = re.compile(r"^\| \d+ \| `([A-Z_]+)` \| `([A-Z]+)` \|$", re.MULTILINE)


def schema(name: str) -> Json:
    return validate_catalog.load_json(validate_catalog.SCHEMA_DIR / f"{name}.schema.json")


def schema_enum(name: str) -> list[str]:
    return schema("common")["$defs"][name]["enum"]


CLASS_CODES = schema_enum("ClassCode")


@cache
def catalog(name: str) -> list[Json]:
    return validate_catalog.load_json(validate_catalog.CATALOG_DIR / f"{name}.json")


def by_code(name: str) -> dict[str, Json]:
    return {entry["code"]: entry for entry in catalog(name)}


def vi_name(item_code: str) -> str:
    return by_code("items")[item_code]["name"]["vi"]


def filled_shape(cells: list[Json]) -> Shape | None:
    xs = [cell["dx"] for cell in cells]
    ys = [cell["dy"] for cell in cells]
    width, height = max(xs) - min(xs) + 1, max(ys) - min(ys) + 1
    return (width, height) if len(cells) == width * height else None


def ingredients(recipe: Json) -> tuple[str, str]:
    return recipe["primary"], recipe["secondary"]


def status_fields(node: Any) -> Iterator[str]:
    if isinstance(node, dict):
        for field, prop in node.get("properties", {}).items():
            if STATUS_TYPE_REF in (prop.get("$ref"), prop.get("items", {}).get("$ref")):
                yield field
        for value in node.values():
            yield from status_fields(value)
    elif isinstance(node, list):
        for value in node:
            yield from status_fields(value)


def statuses_used(node: Any, fields: frozenset[str]) -> Iterator[str]:
    if isinstance(node, dict):
        for key, value in node.items():
            if key in fields:
                yield from [value] if isinstance(value, str) else value
            else:
                yield from statuses_used(value, fields)
    elif isinstance(node, list):
        for value in node:
            yield from statuses_used(value, fields)


def trigger_types(item: Json) -> set[str]:
    return {effect["trigger"]["type"] for effect in item["effects"]}


def fires_on_own_cooldown(item: Json) -> bool:
    return any(effect["trigger"]["type"] == "ON_COOLDOWN" and "starTag" not in effect for effect in item["effects"])


def actions_by_trigger(item: Json) -> list[tuple[str, Json]]:
    return [(effect["trigger"]["type"], action) for effect in item["effects"] for action in effect["actions"]]


def actions_under(item: Json, trigger_type: str) -> list[Json]:
    return [action for trigger, action in actions_by_trigger(item) if trigger == trigger_type]


def deals_damage(item: Json) -> bool:
    return any(action["type"] == "DAMAGE" for _, action in actions_by_trigger(item))


def strikes_on_cooldown(item: Json) -> bool:
    return any(action["type"] == "DAMAGE" for action in actions_under(item, "ON_COOLDOWN"))


def gdd_appendix(heading: str, next_heading: str | None) -> str:
    appendix = GDD.read_text(encoding="utf-8").split(f"## {heading}", 1)[1]
    return appendix.split(f"## {next_heading}", 1)[0] if next_heading else appendix


CLIENT_ONLY_FIELDS = {"visual", "fx", "material"}
def without_client_only_fields(node: Any) -> Any:
    if isinstance(node, dict):
        return {key: without_client_only_fields(value) for key, value in node.items() if key not in CLIENT_ONLY_FIELDS}
    if isinstance(node, list):
        return [without_client_only_fields(value) for value in node]
    return node


def json_blocks(appendix: str) -> list[list[Json]]:
    return [json.loads(block) for block in re.findall(r"```json\n(.*?)\n```", appendix, re.DOTALL)]


def appendix_a_recipes() -> list[tuple[str, str, str]]:
    appendix = gdd_appendix("Phụ lục A", "Phụ lục B")
    return [(result, primary, secondary) for _, result, primary, secondary in APPENDIX_A_RECIPE_ROW.findall(appendix)]


def relic_codes() -> set[str]:
    return {subclass["relic"] for subclass in catalog("subclasses")}


def test_d4_1_nine_distinct_starter_items_across_four_classes() -> None:
    classes = catalog("classes")
    starters = [code for hero_class in classes for code in hero_class["starterItems"]]

    assert sorted(hero_class["code"] for hero_class in classes) == sorted(CLASS_CODES)
    assert len(starters) == len(set(starters)) == 9
    assert set(starters) <= by_code("items").keys()
    assert {hero_class["starterBag"] for hero_class in classes} <= by_code("bags").keys()


@pytest.mark.parametrize("class_code", CLASS_CODES)
def test_d4_2_class_has_recipe_using_own_starter_item(class_code: str) -> None:
    starters = set(by_code("classes")[class_code]["starterItems"])
    assert any(starters & set(ingredients(recipe)) for recipe in catalog("recipes"))


def test_d4_3_all_status_types_are_used_by_item_or_bag_effects() -> None:
    fields = frozenset(status_fields(schema("effect")))
    effects = [entry["effects"] for entry in catalog("items") + catalog("bags")]
    assert set(statuses_used(effects, fields)) == set(schema_enum("StatusType"))


@pytest.mark.parametrize("shape", REQUIRED_SHAPES, ids=lambda shape: f"{shape[0]}x{shape[1]}")
def test_d4_4_items_cover_required_w_by_h_shape(shape: Shape) -> None:
    assert shape in {filled_shape(item["cells"]) for item in catalog("items")}


def test_d4_5_recipe_result_outgrows_primary_beluga_1x1_to_2x1() -> None:
    items = by_code("items")
    growing = [
        recipe
        for recipe in catalog("recipes")
        if len(items[recipe["result"]]["cells"]) > len(items[recipe["primary"]]["cells"])
    ]
    observed = {
        (
            recipe["primary"],
            recipe["secondary"],
            filled_shape(items[recipe["primary"]]["cells"]),
            filled_shape(items[recipe["result"]]["cells"]),
        )
        for recipe in growing
    }
    assert ("BELUGA", "PIGGY_BANK", (1, 1), (2, 1)) in observed


def test_d4_6_each_mvp_ingredient_fills_exactly_one_mvp_recipe_slot() -> None:
    recipes = catalog("recipes")[:MVP_RECIPE_COUNT]
    slot_counts = Counter(code for recipe in recipes for code in ingredients(recipe))

    assert [recipe["code"] for recipe in recipes if recipe["primary"] == recipe["secondary"]] == []
    assert {code: count for code, count in slot_counts.items() if count > 1} == {}


def test_t2_items_are_54_base_plus_30_crafted_results_plus_12_relics() -> None:
    items = catalog("items")
    recipes = catalog("recipes")
    base = {item["code"] for item in items if item["shopEligible"]}
    crafted = {item["code"] for item in items if not item["shopEligible"]} - relic_codes()
    recipe_ingredients = {code for recipe in recipes for code in ingredients(recipe)}

    assert (len(items), len(base), len(crafted), len(relic_codes())) == (96, 54, 30, 12)
    assert len(recipes) == 30
    assert {recipe["result"] for recipe in recipes} == crafted
    assert recipe_ingredients <= base


def test_phase65_polyomino_shapes_cover_non_rectangular_footprints() -> None:
    non_rectangular = [item["code"] for item in catalog("items") if filled_shape(item["cells"]) is None]
    assert len(non_rectangular) == 12
    assert set(non_rectangular) == {
        "BOOMERANG_SANDAL",
        "BANH_CHUNG_TRIO",
        "CAT_TREE_TOWER",
        "STREET_BARRICADE_Z",
        "OVERCLOCK_CIRCUIT_Z",
        "SCOOTER_EXHAUST_L",
        "FORTUNE_CAT_SHRINE_U",
        "HOTPOT_FIVE_TOPPING_PLUS",
        "DRAGON_BOOMERANG_SANDAL",
        "TET_FEAST_PLATTER_T",
        "NITRO_EXHAUST_BAZOOKA_L",
        "ROYAL_GOLDEN_HOTPOT_PLUS",
    }


def test_t1_recipe_order_matches_gdd_appendix_a() -> None:
    actual = [
        (vi_name(recipe["result"]), vi_name(recipe["primary"]), vi_name(recipe["secondary"]))
        for recipe in catalog("recipes")
    ]

    assert actual[0][1:] == ("Pop Cat", "Ớt Chỉ Thiên")
    assert actual[:MVP_RECIPE_COUNT] == appendix_a_recipes()


def test_t1_bags_are_nine_including_unsellable_starter_backpack() -> None:
    bags = by_code("bags")

    assert len(catalog("bags")) == 9
    assert bags["STARTER_BACKPACK"]["sellable"] is False


@pytest.mark.parametrize("class_code", CLASS_CODES)
def test_t1_class_starter_bag_is_unsellable(class_code: str) -> None:
    starter_bag = by_code("classes")[class_code]["starterBag"]
    assert by_code("bags")[starter_bag]["sellable"] is False


def test_a2_every_gem_declares_four_orthogonal_star_slots() -> None:
    gems = [item for item in catalog("items") if "GEM" in item["tags"]]
    declared = {gem["code"]: sorted((slot["dx"], slot["dy"]) for slot in gem.get("starSlots", [])) for gem in gems}

    assert gems
    assert declared == {gem["code"]: sorted(ORTHOGONAL_STAR_SLOTS) for gem in gems}


def test_t1_enemy_riders_on_damage_items_use_on_hit_trigger() -> None:
    misplaced = {
        item["code"]: [
            action["type"]
            for trigger, action in actions_by_trigger(item)
            if trigger != "ON_HIT" and action["type"] in ENEMY_RIDER_ACTIONS
        ]
        for item in catalog("items")
        if strikes_on_cooldown(item)
    }
    assert {code: types for code, types in misplaced.items() if types} == {}


def test_t1_self_actions_on_damage_items_are_never_on_hit_unless_danh_trung() -> None:
    misplaced = {
        item["code"]: [
            action["type"]
            for trigger, action in actions_by_trigger(item)
            if trigger == "ON_HIT" and action["type"] in SELF_HERO_ACTIONS
        ]
        for item in catalog("items")
        if deals_damage(item) and item["code"] not in GDD_DANH_TRUNG_DAMAGE_ITEMS
    }
    assert {code: types for code, types in misplaced.items() if types} == {}


def test_t1_appendix_b_items_and_bags_follow_the_mvp_entries_verbatim() -> None:
    appendix_items, appendix_bags = json_blocks(gdd_appendix("Phụ lục B", "Phụ lục C"))
    assert (len(appendix_items), len(appendix_bags)) == (25, 2)
    assert without_client_only_fields(catalog("items")[APPENDIX_B_END - len(appendix_items):APPENDIX_B_END]) == appendix_items
    assert without_client_only_fields(catalog("bags")[-len(appendix_bags):]) == appendix_bags


def test_t2_appendix_c_crafted_items_relics_and_recipes_close_the_catalog_files_verbatim() -> None:
    crafted, relics, recipes = json_blocks(gdd_appendix("Phụ lục C", "Phụ lục D"))
    assert (len(crafted), len(relics), len(recipes)) == (32, 12, 24)
    assert without_client_only_fields(catalog("items")[APPENDIX_B_END:]) == crafted + relics
    assert catalog("recipes")[MVP_RECIPE_COUNT:] == recipes


@pytest.mark.parametrize("class_code", CLASS_CODES)
def test_t2_each_class_has_three_subclasses_whose_relic_shares_their_code(class_code: str) -> None:
    subclasses = [subclass for subclass in catalog("subclasses") if subclass["classCode"] == class_code]
    assert len(subclasses) == 3
    assert all(subclass["relic"] == subclass["code"] for subclass in subclasses)


def test_t2_relics_are_free_unique_one_by_one_accessories_of_their_subclass_class_in_subclass_order() -> None:
    items = by_code("items")
    subclasses = catalog("subclasses")
    relics = [items[subclass["relic"]] for subclass in subclasses]

    assert [relic["code"] for relic in relics] == [item["code"] for item in catalog("items")[-len(subclasses):]]
    assert [(relic["classPool"], relic["rarity"], relic["price"], relic["shopEligible"], relic["tags"], filled_shape(relic["cells"]))
            for relic in relics] == [(subclass["classCode"], "UNIQUE", 0, False, ["ACCESSORY"], (1, 1)) for subclass in subclasses]
    assert [relic["code"] for relic in relics if "cooldownMs" in relic] == []


def test_t1_el_gato_gains_vampirism_and_luck_on_hit() -> None:
    el_gato = by_code("items")["EL_GATO"]

    assert el_gato["cooldownMs"] == 2100
    assert trigger_types(el_gato) == {"ON_COOLDOWN", "ON_HIT"}
    assert actions_under(el_gato, "ON_HIT") == [
        {"type": "GAIN_STATUS", "status": "VAMPIRISM", "stacks": 1},
        {"type": "GAIN_STATUS", "status": "LUCK", "stacks": 1},
    ]
    assert actions_under(el_gato, "ON_COOLDOWN") == [{"type": "DAMAGE", "min": 6, "max": 9, "delivery": "MELEE"}]


@pytest.mark.parametrize(
    ("effect", "expected"),
    [
        ({"trigger": {"type": "ON_COOLDOWN"}}, True),
        ({"starTag": "WEAPON", "trigger": {"type": "ON_COOLDOWN"}}, False),
        ({"trigger": {"type": "PASSIVE"}}, False),
    ],
)
def test_fires_on_own_cooldown_ignores_star_tagged_effects(effect: Json, expected: bool) -> None:
    assert fires_on_own_cooldown({"effects": [effect]}) is expected


def test_t1_cooldown_items_have_on_cooldown_effect_without_star_tag() -> None:
    items = catalog("items")
    assert [item["code"] for item in items if "cooldownMs" in item and not fires_on_own_cooldown(item)] == []


def test_t1_on_cooldown_effects_without_star_tag_require_cooldown() -> None:
    items = catalog("items")
    assert [item["code"] for item in items if fires_on_own_cooldown(item) and "cooldownMs" not in item] == []


def test_q2_beluga_is_a_cat_weapon_that_strikes_melee_then_gains_luck_and_block_on_3200ms_cooldown() -> None:
    beluga = by_code("items")["BELUGA"]
    assert beluga["tags"] == ["CAT", "WEAPON"]
    assert beluga["cooldownMs"] == 3200
    assert beluga["staminaCostMilli"] == 500
    assert trigger_types(beluga) == {"SHOP_END", "ON_COOLDOWN"}
    strike, *gains = actions_under(beluga, "ON_COOLDOWN")
    assert (strike["type"], strike["delivery"]) == ("DAMAGE", "MELEE")
    assert 1 <= strike["min"] <= strike["max"]
    assert gains == [
        {"type": "GAIN_STATUS", "status": "LUCK", "stacks": 2},
        {"type": "GAIN_STATUS", "status": "BLOCK", "stacks": 3},
    ]
    assert actions_under(beluga, "SHOP_END") == [{"type": "GOLD", "amount": 1}]


def test_q2_rich_starts_with_beluga_and_clover_and_the_suitcase_pays_from_two_items() -> None:
    assert by_code("classes")["RICH"]["starterItems"] == ["BELUGA", "FOUR_LEAF_CLOVER"]
    suitcase = by_code("bags")["RICH_CASH_SUITCASE"]
    shop_start = [effect for effect in suitcase["effects"] if effect["trigger"]["type"] == "SHOP_START"]
    assert [effect["conditions"] for effect in shop_start] == [[{"type": "BAG_ITEM_COUNT_AT_LEAST", "count": 2}]]


def test_q4_medical_mask_is_in_every_class_pool() -> None:
    assert by_code("items")["MEDICAL_MASK"]["classPool"] == "ALL"


def test_gdd5_5_four_leaf_clover_raises_the_on_sale_chance_on_every_shop_roll() -> None:
    clover = by_code("items")["FOUR_LEAF_CLOVER"]
    assert (clover["tags"], clover["classPool"], "cooldownMs" in clover, "starSlots" in clover) == (
        ["ACCESSORY"],
        "RICH",
        False,
        False,
    )
    assert actions_under(clover, "SHOP_ROLL") == [{"type": "ON_SALE_CHANCE_BONUS", "permille": 100}]
    assert actions_under(clover, "BATTLE_START") == [{"type": "GAIN_STATUS", "status": "LUCK", "stacks": 2}]


def test_t1_bongo_cat_star_buffs_are_passive_without_cooldown() -> None:
    bongo = by_code("items")["BONGO_CAT"]

    assert "cooldownMs" not in bongo
    assert trigger_types(bongo) == {"PASSIVE"}
    assert sorted(actions_under(bongo, "PASSIVE"), key=lambda action: action["type"]) == [
        {"type": "DAMAGE_BONUS", "target": "STAR_TARGETS", "amount": 1},
        {"type": "SPEED_MODIFIER", "target": "STAR_TARGETS", "permille": 100},
    ]


@pytest.mark.parametrize("recipe", catalog("recipes"), ids=lambda recipe: recipe["code"])
def test_t1_crafted_price_is_sum_of_ingredient_prices(recipe: Json) -> None:
    prices = {code: item["price"] for code, item in by_code("items").items()}
    assert prices[recipe["result"]] == prices[recipe["primary"]] + prices[recipe["secondary"]]


def test_t1_catalog_passes_schema_validator() -> None:
    checked, findings = validate_catalog.validate([validate_catalog.CATALOG_DIR])

    assert [path.name for path in checked] == [
        "bags.json",
        "bots.json",
        "classes.json",
        "items.json",
        "recipes.json",
        "rules.json",
        "subclasses.json",
    ]
    assert findings == []
@pytest.mark.parametrize(
    ("file", "row", "count"),
    [("items", APPENDIX_D_ITEM_MATERIAL_ROW, 96), ("bags", APPENDIX_D_BAG_MATERIAL_ROW, 9)],
)
def test_v3_every_item_and_bag_carries_the_material_of_gdd_appendix_d(file: str, row: re.Pattern[str], count: int) -> None:
    appendix_rows = row.findall(gdd_appendix("Phụ lục D", None))
    assert len(appendix_rows) == count
    assert [(entry["code"], entry["material"]) for entry in catalog(file)] == appendix_rows
