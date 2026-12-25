CREATE TABLE runs (
    run_id     uuid PRIMARY KEY,
    run_seed   bigint NOT NULL,
    class_code text NOT NULL CHECK (class_code IN ('CHAOS', 'RICH', 'EMO', 'TECH')),
    round      integer NOT NULL CHECK (round BETWEEN 1 AND 18),
    hearts     integer NOT NULL CHECK (hearts BETWEEN 0 AND 5),
    trophies   integer NOT NULL CHECK (trophies BETWEEN 0 AND 18),
    gold       integer NOT NULL CHECK (gold BETWEEN 0 AND 999),
    status     text NOT NULL CHECK (status IN ('IN_PROGRESS', 'SURVIVAL', 'VICTORY', 'GAME_OVER')),
    phase      text NOT NULL CHECK (phase IN ('SHOP', 'SUBCLASS_SELECT', 'VICTORY_CHOICE', 'ENDED')),
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE run_inventory (
    instance_id    text PRIMARY KEY CHECK (instance_id ~ '^[a-z0-9]{8,32}$'),
    run_id         uuid NOT NULL REFERENCES runs (run_id) ON DELETE CASCADE,
    kind           text NOT NULL CHECK (kind IN ('BAG', 'ITEM')),
    code           text NOT NULL,
    location       text NOT NULL CHECK (location IN ('GRID', 'STORAGE')),
    anchor_x       integer CHECK (anchor_x BETWEEN 0 AND 8),
    anchor_y       integer CHECK (anchor_y BETWEEN 0 AND 6),
    rotation       integer CHECK (rotation IN (0, 90, 180, 270)),
    acquired_order bigint GENERATED ALWAYS AS IDENTITY,
    CHECK (
        (location = 'GRID' AND anchor_x IS NOT NULL AND anchor_y IS NOT NULL AND rotation IS NOT NULL)
        OR (location = 'STORAGE' AND anchor_x IS NULL AND anchor_y IS NULL AND rotation IS NULL)
    )
);

CREATE INDEX run_inventory_by_run ON run_inventory (run_id, acquired_order);

CREATE TABLE run_shop_slots (
    run_id     uuid NOT NULL REFERENCES runs (run_id) ON DELETE CASCADE,
    slot_index integer NOT NULL CHECK (slot_index BETWEEN 0 AND 4),
    item_code  text,
    on_sale    boolean,
    reserved   boolean NOT NULL,
    PRIMARY KEY (run_id, slot_index),
    CHECK ((item_code IS NULL) = (on_sale IS NULL)),
    CHECK (NOT reserved OR item_code IS NOT NULL)
);

CREATE TABLE idempotency_records (
    idempotency_key     text PRIMARY KEY CHECK (idempotency_key ~ '^[A-Za-z0-9_-]{8,128}$'),
    request_fingerprint text NOT NULL,
    response_status     integer NOT NULL,
    response_body       text NOT NULL,
    created_at          timestamptz NOT NULL DEFAULT now()
);
