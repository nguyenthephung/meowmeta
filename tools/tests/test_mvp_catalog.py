from __future__ import annotations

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


def appendix_a_recipes() -> list[tuple[str, str, str]]:
    appendix = GDD.read_text(encoding="utf-8").split("## Phụ lục A", 1)[1]
    return [(result, primary, secondary) for _, result, primary, secondary in APPENDIX_A_RECIPE_ROW.findall(appendix)]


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
            vi_name(recipe["primary"]),
            vi_name(recipe["secondary"]),
            filled_shape(items[recipe["primary"]]["cells"]),
            filled_shape(items[recipe["result"]]["cells"]),
        )
        for recipe in growing
    }
    assert ("Beluga", "Heo Đất Tiết Kiệm", (1, 1), (2, 1)) in observed


def test_d4_6_each_ingredient_fills_exactly_one_recipe_slot() -> None:
    recipes = catalog("recipes")
    slot_counts = Counter(code for recipe in recipes for code in ingredients(recipe))

    assert [recipe["code"] for recipe in recipes if recipe["primary"] == recipe["secondary"]] == []
    assert {code: count for code, count in slot_counts.items() if count > 1} == {}


def test_t1_items_are_20_base_plus_6_crafted_results() -> None:
    items = catalog("items")
    recipes = catalog("recipes")
    base = {item["code"] for item in items if item["shopEligible"]}
    crafted = {item["code"] for item in items if not item["shopEligible"]}
    recipe_ingredients = {code for recipe in recipes for code in ingredients(recipe)}

    assert (len(items), len(base), len(crafted)) == (26, 20, 6)
    assert {recipe["result"] for recipe in recipes} == crafted
    assert len(recipe_ingredients) == 12
    assert recipe_ingredients <= base


def test_t1_recipe_order_matches_gdd_appendix_a() -> None:
    actual = [
        (vi_name(recipe["result"]), vi_name(recipe["primary"]), vi_name(recipe["secondary"]))
        for recipe in catalog("recipes")
    ]

    assert len(actual) == 6
    assert actual[0][1:] == ("Pop Cat", "Ớt Chỉ Thiên")
    assert actual == appendix_a_recipes()


def test_t1_bags_are_seven_including_unsellable_starter_backpack() -> None:
    bags = by_code("bags")

    assert len(catalog("bags")) == 7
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


def test_t1_catalog_passes_schema_validator() -> None:
    checked, findings = validate_catalog.validate([validate_catalog.CATALOG_DIR])

    assert [path.name for path in checked] == ["bags.json", "classes.json", "items.json", "recipes.json"]
    assert findings == []
