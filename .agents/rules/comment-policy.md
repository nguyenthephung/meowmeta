---
trigger: always_on
---

# Code Comment Policy

Keep code self-explanatory through clear naming, types, and small functions. Keep comments strictly to these exceptions:
- Legal or license headers.
- Non-obvious constraints imposed by an external dependency, platform, or protocol that our code cannot reshape.
- Public API contract doc comments.
- Issue or RFC links explaining a constraint code cannot express.

Delete narration, section banners, commented-out code, and workaround rationalizations (`hack`, `workaround`, `temporary`, `for now`). When our own code needs a long explanation, rename, extract, or strengthen the type instead of adding prose.
