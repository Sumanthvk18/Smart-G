-- Photos move to Neon Object Storage (bucket "uploads"); each row keeps the object key.
-- photo (bytea) becomes optional. Rows saved before the move keep their bytes until
-- move_photos.py has copied them to the bucket.
ALTER TABLE submissions ADD COLUMN IF NOT EXISTS photo_key VARCHAR(200);
ALTER TABLE submissions ALTER COLUMN photo DROP NOT NULL;
