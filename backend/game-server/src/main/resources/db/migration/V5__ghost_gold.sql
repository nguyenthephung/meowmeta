-- Ghosts stored before V5 did not record their gold at FIGHT; they enter battle holding 0, like a BOT (GDD 1.3).
ALTER TABLE ghosts ADD COLUMN gold integer NOT NULL DEFAULT 0 CHECK (gold BETWEEN 0 AND 999);
ALTER TABLE ghosts ALTER COLUMN gold DROP DEFAULT;
