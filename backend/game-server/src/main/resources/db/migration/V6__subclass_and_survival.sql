ALTER TABLE runs
    ADD COLUMN subclass_code text CHECK (subclass_code ~ '^[A-Z][A-Z0-9_]{0,47}$'),
    ADD CHECK (phase <> 'SUBCLASS_SELECT' OR subclass_code IS NULL),
    ADD CHECK (phase <> 'VICTORY_CHOICE' OR (status = 'IN_PROGRESS' AND trophies = 10)),
    ADD CHECK ((phase = 'ENDED') = (status IN ('VICTORY', 'GAME_OVER')));
