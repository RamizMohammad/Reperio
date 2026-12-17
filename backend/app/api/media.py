from fastapi import APIRouter, HTTPException
from fastapi.responses import Response

from app.services.storage import get_storage

router = APIRouter(tags=["media"])


@router.get("/media/{key:path}")
def get_media(key: str):
    try:
        data, content_type = get_storage().get(key)
    except (FileNotFoundError, ValueError):
        raise HTTPException(404, "Media not found")
    return Response(content=data, media_type=content_type,
                    headers={"Cache-Control": "public, max-age=31536000, immutable",
                             "X-Content-Type-Options": "nosniff",
                             "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'"})
