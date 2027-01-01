ALTER TABLE ghosts
    ALTER COLUMN run_id DROP NOT NULL,
    ADD COLUMN balance_version text NOT NULL DEFAULT '6.5',
    ADD COLUMN source          text NOT NULL DEFAULT 'PLAYER' CHECK (source IN ('PLAYER', 'SEED_BOT')),
    ADD COLUMN seed_key        text,
    DROP CONSTRAINT ghosts_run_id_round_key,
    ADD CONSTRAINT ghosts_source_identity_check CHECK (
        (source = 'PLAYER' AND run_id IS NOT NULL AND seed_key IS NULL)
        OR (source = 'SEED_BOT' AND run_id IS NULL AND seed_key IS NOT NULL)
    );

CREATE UNIQUE INDEX ghosts_player_run_round_uidx
    ON ghosts (run_id, round)
    WHERE run_id IS NOT NULL;

CREATE UNIQUE INDEX ghosts_seed_key_uidx
    ON ghosts (seed_key)
    WHERE seed_key IS NOT NULL;

CREATE INDEX ghosts_by_version_round
    ON ghosts (balance_version, round, trophies, ghost_id);
