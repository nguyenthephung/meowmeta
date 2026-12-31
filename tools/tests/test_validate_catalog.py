import json
from pathlib import Path

import pytest

import validate_catalog

FIXTURES = validate_catalog.SCHEMA_DIR / "fixtures"


def test_schemas_conform_to_draft_2020_12() -> None:
    assert validate_catalog.schema_findings(validate_catalog.SCHEMA_DIR) == []


def test_valid_fixtures_pass() -> None:
    checked, findings = validate_catalog.validate([FIXTURES / "valid"])
    assert [path.name for path in checked] == ["bags.json", "classes.json", "items.json", "recipes.json", "rules.json"]
    assert findings == []


@pytest.mark.parametrize(
    ("case", "location", "message_fragment"),
    [
        ("unknown-status", "$[0].effects[0].actions[0].status", "'FREEZE' is not one of"),
        ("empty-cells", "$[0].cells", "should be non-empty"),
        ("recipe-missing-result", "$[0]", "'result' is a required property"),
    ],
)
def test_invalid_fixtures_fail_with_precise_location(case: str, location: str, message_fragment: str) -> None:
    _, findings = validate_catalog.validate([FIXTURES / "invalid" / case])
    assert len(findings) == 1
    assert findings[0].location == location
    assert message_fragment in findings[0].message


def test_gem_star_targets_split_by_tag() -> None:
    items = json.loads((FIXTURES / "valid" / "items.json").read_text(encoding="utf-8"))
    ruby = next(item for item in items if item["code"] == "RUBY_GEM")
    star_slots = {(slot["dx"], slot["dy"]) for slot in ruby["starSlots"]}
    assert sorted(abs(dx) + abs(dy) for dx, dy in star_slots) == [1, 1, 1, 1]
    assert {effect["starTag"] for effect in ruby["effects"]} == {"WEAPON", "ARMOR"}


def test_bag_tag_is_rejected_on_items(tmp_path: Path) -> None:
    items = json.loads((FIXTURES / "valid" / "items.json").read_text(encoding="utf-8"))
    items[0]["tags"].append("BAG")
    (tmp_path / "items.json").write_text(json.dumps(items), encoding="utf-8")
    _, findings = validate_catalog.validate([tmp_path])
    assert [finding.location for finding in findings] == ["$[0].tags"]


def test_decimal_cooldown_is_rejected(tmp_path: Path) -> None:
    items = json.loads((FIXTURES / "valid" / "items.json").read_text(encoding="utf-8"))
    items[0]["cooldownMs"] = 2000.5
    (tmp_path / "items.json").write_text(json.dumps(items), encoding="utf-8")
    _, findings = validate_catalog.validate([tmp_path])
    assert {finding.location for finding in findings} == {"$[0].cooldownMs"}
    assert any("is not of type 'integer'" in finding.message for finding in findings)


@pytest.mark.parametrize(("per_star_match", "rejected"), [(True, True), (False, False)])
def test_t1_damage_bonus_per_gold_held_excludes_per_star_match(tmp_path: Path, per_star_match: bool, rejected: bool) -> None:
    items = json.loads((FIXTURES / "valid" / "items.json").read_text(encoding="utf-8"))
    bonus = {"type": "DAMAGE_BONUS", "target": "THIS_ITEM", "amount": 2, "perGoldHeld": 10, "perStarMatch": per_star_match}
    items[0]["effects"].append({"trigger": {"type": "PASSIVE"}, "actions": [bonus]})
    (tmp_path / "items.json").write_text(json.dumps(items), encoding="utf-8")
    _, findings = validate_catalog.validate([tmp_path])
    assert bool(findings) is rejected


def test_rules_declare_a3_food_combo_of_100_permille_plus_hero_hp_fatigue_subclass_pick_round_5_economy_and_shop() -> None:
    rules = validate_catalog.load_json(validate_catalog.CATALOG_DIR / "rules.json")
    assert rules["foodCombo"] == {"speedBonusPermille": 100}
    assert rules["subclassPickRound"] == 5
    assert rules["economy"]["roundGold"] == {"base": 6, "roundCap": 4}
    assert rules["economy"]["interest"] == {"goldPerStep": 10, "cap": 0, "classCap": {"RICH": 3}}
    assert rules["economy"]["rollCost"] == {"base": 2, "step": 1, "cap": 6}
    assert rules["shop"]["baseOnSalePermille"] == 100
    assert rules["shop"]["onSaleCapPermille"] == 400
    assert [tier["maxRound"] for tier in rules["shop"]["tiers"]] == [2, 4, 7, 11, 18]
    assert [tier["bagChancePermille"] for tier in rules["shop"]["tiers"]] == [220, 200, 160, 120, 80]
    assert set(rules) == {"foodCombo", "heroHp", "fatigue", "subclassPickRound", "economy", "shop"}


@pytest.mark.parametrize("missing_key", ["economy", "subclassPickRound", "shop"])
def test_rules_without_required_key_are_rejected(tmp_path: Path, missing_key: str) -> None:
    rules = validate_catalog.load_json(validate_catalog.CATALOG_DIR / "rules.json")
    del rules[missing_key]
    (tmp_path / "rules.json").write_text(json.dumps(rules), encoding="utf-8")
    _, findings = validate_catalog.validate([tmp_path])
    assert [(finding.location, finding.message) for finding in findings] == [("$", f"'{missing_key}' is a required property")]


def test_rules_reject_missing_roll_cost_and_unique_in_shop_rarity_weights(tmp_path: Path) -> None:
    rules = validate_catalog.load_json(validate_catalog.CATALOG_DIR / "rules.json")
    no_roll_cost = json.loads(json.dumps(rules))
    del no_roll_cost["economy"]["rollCost"]
    (tmp_path / "rules.json").write_text(json.dumps(no_roll_cost), encoding="utf-8")
    _, findings = validate_catalog.validate([tmp_path])
    assert [(f.location, f.message) for f in findings] == [("$.economy", "'rollCost' is a required property")]

    with_unique = json.loads(json.dumps(rules))
    with_unique["shop"]["tiers"][0]["itemRarityWeights"]["UNIQUE"] = 5
    (tmp_path / "rules.json").write_text(json.dumps(with_unique), encoding="utf-8")
    _, findings = validate_catalog.validate([tmp_path])
    assert [f.location for f in findings] == ["$.shop.tiers[0].itemRarityWeights"]


@pytest.mark.parametrize("bonus", [0, 100.5])
def test_food_combo_bonus_must_be_positive_integer_permille(tmp_path: Path, bonus: float) -> None:
    rules = validate_catalog.load_json(validate_catalog.CATALOG_DIR / "rules.json") | {"foodCombo": {"speedBonusPermille": bonus}}
    (tmp_path / "rules.json").write_text(json.dumps(rules), encoding="utf-8")
    _, findings = validate_catalog.validate([tmp_path])
    assert [finding.location for finding in findings] == ["$.foodCombo.speedBonusPermille"]


@pytest.mark.parametrize(
    ("field", "value", "location"),
    [
        ("heroHp", {"base": 90, "earlyRounds": 4, "earlyPerRound": 501, "latePerRound": 30}, "$.heroHp.earlyPerRound"),
        ("heroHp", {"base": 90, "earlyRounds": 18, "earlyPerRound": 12, "latePerRound": 30}, "$.heroHp.earlyRounds"),
        ("fatigue", {"startTick": 0}, "$.fatigue.startTick"),
    ],
)
def test_hero_hp_and_fatigue_out_of_range_are_rejected(tmp_path: Path, field: str, value: dict, location: str) -> None:
    rules = validate_catalog.load_json(validate_catalog.CATALOG_DIR / "rules.json") | {field: value}
    (tmp_path / "rules.json").write_text(json.dumps(rules), encoding="utf-8")
    _, findings = validate_catalog.validate([tmp_path])
    assert [finding.location for finding in findings] == [location]


def test_bots_json_is_checked_against_bot_schema(tmp_path: Path) -> None:
    bots = validate_catalog.load_json(validate_catalog.CATALOG_DIR / "bots.json")
    bots[0]["bags"][0]["rotation"] = 45
    (tmp_path / "bots.json").write_text(json.dumps(bots), encoding="utf-8")
    checked, findings = validate_catalog.validate([tmp_path])
    assert [path.name for path in checked] == ["bots.json"]
    assert [finding.location for finding in findings] == ["$[0].bags[0].rotation"]


def test_dangling_ref_is_reported_not_raised(tmp_path: Path) -> None:
    for schema in validate_catalog.SCHEMA_DIR.glob("*.schema.json"):
        (tmp_path / schema.name).write_text(schema.read_text(encoding="utf-8"), encoding="utf-8")
    effect = tmp_path / "effect.schema.json"
    effect.write_text(
        effect.read_text(encoding="utf-8").replace("#/$defs/GoldAction", "#/$defs/MissingAction", 1), encoding="utf-8"
    )

    checked, findings = validate_catalog.validate([FIXTURES / "valid"], schema_dir=tmp_path)

    assert checked == []
    assert [(f.file.name, f.message) for f in findings] == [("effect.schema.json", "unresolvable $ref '#/$defs/MissingAction'")]


def test_cli_reports_zero_data_files_for_empty_catalog(tmp_path: Path, capsys: pytest.CaptureFixture[str]) -> None:
    assert validate_catalog.main([str(tmp_path)]) == 0
    assert "0 data file(s) valid" in capsys.readouterr().out
def _fx(style: str, color: str, size: str, wave: str, pitch_hz: int, duration_ms: int = 100) -> dict:
    return {"style": style, "color": color, "size": size, "voice": {"wave": wave, "pitchHz": pitch_hz, "durationMs": duration_ms}}
def _items_with_fx(tmp_path: Path, *fxs: dict | None) -> Path:
    items = json.loads((FIXTURES / "valid" / "items.json").read_text(encoding="utf-8"))[: len(fxs)]
    for item, fx in zip(items, fxs):
        item.pop("fx", None)
        if fx is not None:
            item["fx"] = fx
    (tmp_path / "items.json").write_text(json.dumps(items), encoding="utf-8")
    return tmp_path
def test_t6b_item_without_fx_is_rejected(tmp_path: Path) -> None:
    _, findings = validate_catalog.validate([_items_with_fx(tmp_path, _fx("BUBBLE", "#ead4aa", "SMALL", "SINE", 880), None)])
    assert [(f.location, f.message) for f in findings] == [("$[1]", "'fx' is required on every item (GDD Phụ lục D)")]
def test_t6b_items_sharing_all_four_fx_parts_are_rejected(tmp_path: Path) -> None:
    same = _fx("BUBBLE", "#ead4aa", "SMALL", "SINE", 880)
    _, findings = validate_catalog.validate([_items_with_fx(tmp_path, same, same)])
    assert [(f.location, f.message) for f in findings] == [("$[1].fx", "same style, color, size and voice as $[0].fx")]
@pytest.mark.parametrize(
    ("second", "rejected"),
    [
        (_fx("BUBBLE", "#e43b44", "SMALL", "SINE", 880), True),
        (_fx("BUBBLE", "#ead4aa", "MEDIUM", "SINE", 880), True),
        (_fx("BUBBLE", "#ead4aa", "SMALL", "SINE", 881), True),
        (_fx("BUBBLE", "#e43b44", "MEDIUM", "SINE", 880), False),
        (_fx("BUBBLE", "#e43b44", "SMALL", "SINE", 881), False),
        (_fx("BURST", "#ead4aa", "SMALL", "SINE", 881), False),
    ],
)
def test_t6b_items_with_same_style_differ_in_at_least_two_of_color_size_voice(tmp_path: Path, second: dict, rejected: bool) -> None:
    first = _fx("BUBBLE", "#ead4aa", "SMALL", "SINE", 880)
    _, findings = validate_catalog.validate([_items_with_fx(tmp_path, first, second)])
    expected = [("$[1].fx", "same style as $[0].fx and differs in only 1 of color, size, voice")] if rejected else []
    assert [(f.location, f.message) for f in findings] == expected
def test_t6b_every_catalog_item_has_a_distinct_fx() -> None:
    checked, findings = validate_catalog.validate([validate_catalog.CATALOG_DIR])
    items = validate_catalog.load_json(validate_catalog.CATALOG_DIR / "items.json")
    assert findings == []
    assert sum("fx" in item for item in items) == len(items) == 96
def _fixture_with(tmp_path: Path, file: str, index: int, material: str | None) -> Path:
    entries = json.loads((FIXTURES / "valid" / file).read_text(encoding="utf-8"))
    if material is None:
        del entries[index]["material"]
    else:
        entries[index]["material"] = material
    (tmp_path / file).write_text(json.dumps(entries), encoding="utf-8")
    return tmp_path
def test_v3_item_without_material_is_rejected(tmp_path: Path) -> None:
    _, findings = validate_catalog.validate([_fixture_with(tmp_path, "items.json", 1, None)])
    assert [(f.location, f.message) for f in findings] == [("$[1]", "'material' is a required property")]
def test_v3_item_tagged_cat_must_have_material_cat(tmp_path: Path) -> None:
    _, findings = validate_catalog.validate([_fixture_with(tmp_path, "items.json", 0, "METAL")])
    assert [(f.location, f.message) for f in findings] == [
        ("$[0].material", "'METAL' on an item tagged CAT; expected 'CAT' (GDD 7.1.1 Foley)")
    ]
def test_v3_item_tagged_food_must_have_material_food(tmp_path: Path) -> None:
    items = json.loads((FIXTURES / "valid" / "items.json").read_text(encoding="utf-8"))
    items[1]["tags"] = ["FOOD"]
    items[1]["material"] = "CAT"
    (tmp_path / "items.json").write_text(json.dumps(items), encoding="utf-8")
    _, findings = validate_catalog.validate([tmp_path])
    assert [(f.location, f.message) for f in findings] == [
        ("$[1].material", "'CAT' on an item tagged FOOD; expected 'FOOD' (GDD 7.1.1 Foley)")
    ]
def test_v3_bag_material_outside_cloth_and_leather_is_rejected(tmp_path: Path) -> None:
    _, findings = validate_catalog.validate([_fixture_with(tmp_path, "bags.json", 0, "METAL")])
    assert [f.location for f in findings] == ["$[0].material"]
    assert "'METAL' is not one of ['CLOTH', 'LEATHER']" in findings[0].message
