ALTER TABLE runs ADD COLUMN paid_shop_rolls INTEGER NOT NULL DEFAULT 0 CHECK (paid_shop_rolls >= 0);
