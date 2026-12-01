-- Number of people in the household. Empty for households registered before this was asked.
ALTER TABLE households ADD COLUMN IF NOT EXISTS family_size SMALLINT;
