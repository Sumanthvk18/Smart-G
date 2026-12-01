"""Submission photos in Neon Object Storage (S3-compatible).

boto3 reads AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY, AWS_ENDPOINT_URL_S3 and AWS_REGION
from the environment. Without PHOTO_BUCKET, photos are stored in Postgres as before.
"""
import uuid
from datetime import datetime, timezone

import boto3
from botocore.config import Config
from botocore.exceptions import ClientError

from scripts.constants.app_configuration import PHOTO_BUCKET
from scripts.logging.log_module import logger

EXTENSIONS = {"image/jpeg": "jpg", "image/png": "png", "image/webp": "webp"}

_client = None


def enabled():
    return bool(PHOTO_BUCKET)


def client():
    global _client
    if _client is None:
        # Neon only supports path-style addressing.
        _client = boto3.client("s3", config=Config(s3={"addressing_style": "path"}, signature_version="s3v4"))
    return _client


def new_key(mime, when=None):
    """submissions/2026/12/<random>.jpg"""
    when = when or datetime.now(timezone.utc)
    return f"submissions/{when:%Y/%m}/{uuid.uuid4().hex}.{EXTENSIONS[mime]}"


def upload(key, data, mime):
    client().put_object(Bucket=PHOTO_BUCKET, Key=key, Body=data, ContentType=mime)


def exists(key):
    try:
        client().head_object(Bucket=PHOTO_BUCKET, Key=key)
        return True
    except ClientError:
        return False


def delete_quietly(key):
    """Clean-up after a failed save; an orphaned file is harmless, so never raise."""
    try:
        client().delete_object(Bucket=PHOTO_BUCKET, Key=key)
    except Exception:
        logger.warning(f"Could not delete {key} from the photo bucket")


def signed_url(key, seconds):
    """Temporary link that lets a browser load one private photo without credentials."""
    return client().generate_presigned_url(
        "get_object", Params={"Bucket": PHOTO_BUCKET, "Key": key}, ExpiresIn=seconds
    )
