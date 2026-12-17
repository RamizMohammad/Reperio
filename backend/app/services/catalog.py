from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app import models as m
from app.schemas import api
from app.services.storage import media_url


def get_by_slug(db: Session, model, slug: str | None, *, required: bool = True):
    if slug is None:
        return None
    obj = db.scalar(select(model).where(model.slug == slug))
    if obj is None and required:
        raise HTTPException(404, f"{model.__name__} '{slug}' not found")
    return obj


def product_summary(p: m.Product | None) -> api.ProductSummary | None:
    if p is None:
        return None
    out = api.ProductSummary.model_validate(p)
    out.image_url = media_url(p.image_key)
    return out


def tool_out(t: m.Tool) -> api.ToolOut:
    out = api.ToolOut.model_validate(t)
    out.image_url = media_url(t.image_key)
    return out


def part_out(p: m.Part) -> api.PartOut:
    out = api.PartOut.model_validate(p)
    out.image_url = media_url(p.image_key)
    return out


def media_out(a: m.MediaAsset) -> api.MediaOut:
    out = api.MediaOut.model_validate(a)
    out.url = media_url(a.storage_key)
    return out
