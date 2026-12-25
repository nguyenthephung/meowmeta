ALTER TABLE runs ADD COLUMN paid_rolls integer NOT NULL DEFAULT 0 CHECK (paid_rolls >= 0);

CREATE TABLE run_crafting_locks (
    run_id                uuid NOT NULL REFERENCES runs (run_id) ON DELETE CASCADE,
    primary_instance_id   text NOT NULL REFERENCES run_inventory (instance_id) ON DELETE CASCADE,
    secondary_instance_id text NOT NULL REFERENCES run_inventory (instance_id) ON DELETE CASCADE,
    PRIMARY KEY (run_id, primary_instance_id, secondary_instance_id),
    CHECK (primary_instance_id <> secondary_instance_id)
);
