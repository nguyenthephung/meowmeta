CREATE TABLE analytics_outbox (
    outbox_id    bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    battle_id    uuid NOT NULL UNIQUE REFERENCES battles (battle_id) ON DELETE CASCADE,
    topic        text NOT NULL,
    payload      text NOT NULL,
    status       text NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'PUBLISHED')),
    attempts     integer NOT NULL DEFAULT 0 CHECK (attempts >= 0),
    last_error   text,
    created_at   timestamptz NOT NULL DEFAULT now(),
    published_at timestamptz,
    CHECK (
        (status = 'PENDING' AND published_at IS NULL)
        OR (status = 'PUBLISHED' AND published_at IS NOT NULL AND last_error IS NULL)
    )
);

CREATE INDEX analytics_outbox_pending ON analytics_outbox (created_at, outbox_id) WHERE status = 'PENDING';
