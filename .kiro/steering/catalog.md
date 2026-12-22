---
inclusion: fileMatch
fileMatchPattern: "catalog/**"
---

# Catalog Rules

- `catalog/` is JSON validated by `catalog/schema/*.schema.json` (draft 2020-12). Enums (`StatusType`, `Rarity`, `Tag`, `ClassCode`, `ItemCode`) are defined once in `common.schema.json`; `docs/API_CONTRACT.yaml` references them.
- Validate with `tools/.venv/bin/python tools/validate_catalog.py`; never commit data the validator rejects.
- Shapes are `W×H` (columns × rows). `cells` lists normalized `(dx, dy)` with min `dx` = min `dy` = 0, no duplicates. No shape enums.
- Rotation is clockwise `(dx, dy) → (-dy, dx)` then re-normalize; star slots rotate with the item. Anchor is the item cell with the smallest `(y, x)`.
- Star slots are relative to the item and may be negative. A star slot must not overlap the item's own cells. It matches a neighbour carrying any tag in `accepts`. Off-grid or locked-cell stars are ignored.
- Tags: `CAT, WEAPON, FOOD, ARMOR, GEM, ACCESSORY, BAG`. Damage-dealing cats carry both `CAT` and `WEAPON`.
- Every `GEM` declares the 4 orthogonal star slots and splits effects by `starTag` (`WEAPON` attack, `ARMOR` defense); each group applies once per target item.
- Food combo is a global orthogonal-adjacency rule: +10% speed once per distinct adjacent food `itemCode`. It is not a star slot.
- `recipes.json` is an ordered array; order is the D2 tie-break after the primary ingredient's `(y, x)`. Each recipe consumes exactly 2 items and yields exactly 1.
- Values are integers in fixed-point units: `Millis`, `MilliStamina`, `Permille`. No decimals.
