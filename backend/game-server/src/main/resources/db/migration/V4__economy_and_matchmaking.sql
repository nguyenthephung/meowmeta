ALTER TABLE runs RENAME COLUMN paid_rolls TO shop_rolls;
ALTER TABLE runs
    ADD COLUMN free_rolls      integer NOT NULL DEFAULT 0 CHECK (free_rolls BETWEEN 0 AND 1),
    ADD COLUMN win_streak      integer NOT NULL DEFAULT 0 CHECK (win_streak BETWEEN 0 AND 18),
    ADD COLUMN loss_streak     integer NOT NULL DEFAULT 0 CHECK (loss_streak BETWEEN 0 AND 18),
    ADD COLUMN income_base     integer CHECK (income_base BETWEEN 0 AND 999),
    ADD COLUMN income_interest integer NOT NULL DEFAULT 0 CHECK (income_interest BETWEEN 0 AND 999),
    ADD COLUMN income_streak   integer NOT NULL DEFAULT 0 CHECK (income_streak BETWEEN 0 AND 999),
    ADD COLUMN last_bot_code   text,
    ADD CHECK (win_streak = 0 OR loss_streak = 0);
-- Runs stored before V4 were credited the V3 round gold 10 + min(round, 6) with no interest or streak.
UPDATE runs SET income_base = 10 + LEAST(round, 6);
ALTER TABLE runs ALTER COLUMN income_base SET NOT NULL;
ALTER TABLE ghosts ADD COLUMN trophies integer CHECK (trophies BETWEEN 0 AND 18);
-- A ghost of Round r was stored at FIGHT, before its result, so its trophies are the run's wins in Rounds before r.
UPDATE ghosts g SET trophies = (
    SELECT count(*) FROM battles b
    WHERE b.run_id = g.run_id AND b.round < g.round AND b.replay::jsonb ->> 'outcome' = 'WIN');
ALTER TABLE ghosts ALTER COLUMN trophies SET NOT NULL;
