"""Copy photos stored in Postgres into the photo bucket: python move_photos.py [--clear]

Safe to run more than once: only rows without a photo_key are copied. Each file is
confirmed in the bucket before the row points at it.

The bytes stay in Postgres unless you pass --clear, which empties them for rows whose
file is confirmed in the bucket. Run --clear only after checking the photos in the dashboard.
"""
import sys

from scripts.constants.app_configuration import DATABASE_URL
from scripts.utils import storage
from scripts.utils.db import get_cursor, run_migrations


def copy_photos():
    with get_cursor() as cur:
        cur.execute("SELECT id FROM submissions WHERE photo_key IS NULL AND photo IS NOT NULL ORDER BY id")
        ids = [r["id"] for r in cur.fetchall()]
    print(f"{len(ids)} photo(s) to copy")

    for submission_id in ids:
        with get_cursor() as cur:
            cur.execute(
                """SELECT photo, photo_mime, created_at FROM submissions
                   WHERE id = %s AND photo_key IS NULL FOR UPDATE""",
                (submission_id,),
            )
            row = cur.fetchone()
            if not row:
                continue
            key = storage.new_key(row["photo_mime"], row["created_at"])
            storage.upload(key, bytes(row["photo"]), row["photo_mime"])
            if not storage.exists(key):
                sys.exit(f"Could not confirm the upload for submission {submission_id}; stopped")
            cur.execute("UPDATE submissions SET photo_key = %s WHERE id = %s", (key, submission_id))
        print(f"  submission {submission_id} -> {key}")


def clear_copied_bytes():
    with get_cursor() as cur:
        cur.execute("SELECT id, photo_key FROM submissions WHERE photo_key IS NOT NULL AND photo IS NOT NULL")
        rows = cur.fetchall()
    cleared = 0
    for row in rows:
        if not storage.exists(row["photo_key"]):
            print(f"  submission {row['id']}: file missing from the bucket, keeping its bytes")
            continue
        with get_cursor() as cur:
            cur.execute("UPDATE submissions SET photo = NULL WHERE id = %s", (row["id"],))
        cleared += 1
    print(f"Cleared the Postgres copy of {cleared} photo(s)")


if __name__ == "__main__":
    if not DATABASE_URL:
        sys.exit("DATABASE_URL is not set")
    if not storage.enabled():
        sys.exit("PHOTO_BUCKET is not set")
    run_migrations()
    copy_photos()
    if "--clear" in sys.argv[1:]:
        clear_copied_bytes()
