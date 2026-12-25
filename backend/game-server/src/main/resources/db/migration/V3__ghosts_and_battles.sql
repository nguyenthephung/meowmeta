CREATE TABLE ghosts (
    ghost_id   bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    run_id     uuid NOT NULL REFERENCES runs (run_id) ON DELETE CASCADE,
    round      integer NOT NULL CHECK (round BETWEEN 1 AND 18),
    class_code text NOT NULL CHECK (class_code IN ('CHAOS', 'RICH', 'EMO', 'TECH')),
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (run_id, round)
);
CREATE INDEX ghosts_by_round ON ghosts (round, ghost_id);
CREATE TABLE ghost_pieces (
    ghost_id    bigint NOT NULL REFERENCES ghosts (ghost_id) ON DELETE CASCADE,
    piece_order integer NOT NULL CHECK (piece_order >= 0),
    instance_id text NOT NULL CHECK (instance_id ~ '^[a-z0-9]{8,32}$'),
    kind        text NOT NULL CHECK (kind IN ('BAG', 'ITEM')),
    code        text NOT NULL,
    anchor_x    integer NOT NULL CHECK (anchor_x BETWEEN 0 AND 8),
    anchor_y    integer NOT NULL CHECK (anchor_y BETWEEN 0 AND 6),
    rotation    integer NOT NULL CHECK (rotation IN (0, 90, 180, 270)),
    PRIMARY KEY (ghost_id, piece_order),
    UNIQUE (ghost_id, instance_id)
);
-- replay is text, not jsonb: jsonb reorders keys and whitespace, and GET /api/battles/{battleId}/replay returns the stored bytes.
CREATE TABLE battles (
    battle_id  uuid PRIMARY KEY,
    run_id     uuid NOT NULL REFERENCES runs (run_id) ON DELETE CASCADE,
    round      integer NOT NULL CHECK (round BETWEEN 1 AND 18),
    replay     text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (run_id, round)
);
