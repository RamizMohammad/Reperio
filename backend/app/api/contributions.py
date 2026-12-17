from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from app import models as m
from app.api.deps import current_user
from app.db import get_db
from app.schemas import api
from app.services.catalog import get_by_slug

router = APIRouter(prefix="/contributions", tags=["community"])


def contribution_out(c: m.Contribution) -> api.ContributionOut:
    out = api.ContributionOut.model_validate(c)
    out.manual_slug = c.manual.slug if c.manual else None
    out.product_slug = c.product.slug if c.product else None
    out.author_name = c.user.display_name if c.user else None
    return out


@router.post("", response_model=api.ContributionOut, status_code=201)
def submit(data: api.ContributionIn, user: m.User = Depends(current_user), db: Session = Depends(get_db)):
    c = m.Contribution(
        user_id=user.id, kind=data.kind, title=data.title.strip(), body=data.body, payload=data.payload,
        attachments=data.attachments, status="submitted",
        manual=get_by_slug(db, m.Manual, data.manual_slug), product=get_by_slug(db, m.Product, data.product_slug),
    )
    db.add(c)
    db.commit()
    db.refresh(c)
    return contribution_out(c)


@router.get("/mine", response_model=list[api.ContributionOut])
def mine(user: m.User = Depends(current_user), db: Session = Depends(get_db)):
    rows = db.scalars(select(m.Contribution).where(m.Contribution.user_id == user.id)
                      .order_by(m.Contribution.created_at.desc()))
    return [contribution_out(c) for c in rows]


@router.get("/public", response_model=list[api.ContributionOut])
def public(db: Session = Depends(get_db)):
    """Approved community contributions (experiences, accepted corrections)."""
    rows = db.scalars(select(m.Contribution).where(m.Contribution.status == "approved")
                      .order_by(m.Contribution.updated_at.desc()).limit(50))
    return [contribution_out(c) for c in rows]
