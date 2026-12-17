from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app import models as m
from app.api.deps import current_user_optional
from app.db import get_db
from app.schemas import api
from app.services.catalog import get_by_slug
from app.services.manuals import manual_card, manual_detail

router = APIRouter(prefix="/manuals", tags=["manuals"])

SORTS = {
    "popular": (m.Manual.view_count.desc(), m.Manual.title),
    "recent": (m.Manual.published_at.desc(),),
    "title": (m.Manual.title,),
    "quickest": (m.Manual.est_minutes_max, m.Manual.title),
}


@router.get("")
def list_manuals(
    category: str | None = None,
    manufacturer: str | None = None,
    product: str | None = None,
    difficulty: list[str] = Query(default=[]),
    kind: list[str] = Query(default=[]),
    verification: list[str] = Query(default=[]),
    tool: str | None = None,
    sort: str = "popular",
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=24, ge=1, le=100),
    db: Session = Depends(get_db),
):
    stmt = select(m.Manual).where(m.Manual.status == "published")
    if category:
        cat = get_by_slug(db, m.Category, category)
        stmt = stmt.where(m.Manual.category_id.in_([cat.id] + [c.id for c in cat.children]))
    if product:
        stmt = stmt.where(m.Manual.product_id == get_by_slug(db, m.Product, product).id)
    if manufacturer:
        mf = get_by_slug(db, m.Manufacturer, manufacturer)
        stmt = stmt.where(m.Manual.product_id.in_(select(m.Product.id).where(m.Product.manufacturer_id == mf.id)))
    if difficulty:
        stmt = stmt.where(m.Manual.difficulty.in_(difficulty))
    if kind:
        stmt = stmt.where(m.Manual.kind.in_(kind))
    if verification:
        stmt = stmt.where(m.Manual.verification.in_(verification))
    items = list(db.scalars(stmt.order_by(*SORTS.get(sort, SORTS["popular"]))))
    if tool:  # JSON containment differs by engine; filter in Python (small result sets)
        items = [x for x in items if tool in (x.tool_slugs or [])]
    total = len(items)
    start = (page - 1) * page_size
    return {"total": total, "page": page, "page_size": page_size,
            "items": [manual_card(x) for x in items[start:start + page_size]]}


@router.get("/{slug}", response_model=api.ManualDetail)
def get_manual(slug: str, revision: int | None = None, db: Session = Depends(get_db),
               user: m.User | None = Depends(current_user_optional)):
    manual = get_by_slug(db, m.Manual, slug)
    is_editor = user is not None and user.role in ("editor", "admin")
    if revision is not None:
        if not is_editor:
            raise HTTPException(403, "Only editors can view unpublished revisions")
        rev = db.scalar(select(m.ManualRevision).where(m.ManualRevision.manual_id == manual.id,
                                                       m.ManualRevision.number == revision))
        if rev is None:
            raise HTTPException(404, "Revision not found")
    else:
        if manual.status != "published" or manual.published_revision is None:
            raise HTTPException(404, "Manual not published")
        rev = manual.published_revision
    return manual_detail(db, manual, rev)


@router.post("/{slug}/view", status_code=204)
def record_view(slug: str, db: Session = Depends(get_db), user: m.User | None = Depends(current_user_optional)):
    manual = get_by_slug(db, m.Manual, slug)
    manual.view_count = (manual.view_count or 0) + 1
    if user is not None:
        db.add(m.ViewHistory(user_id=user.id, manual_id=manual.id))
    db.commit()


@router.get("/{slug}/related", response_model=list[api.ManualCard])
def related(slug: str, db: Session = Depends(get_db)):
    manual = get_by_slug(db, m.Manual, slug)
    stmt = select(m.Manual).where(m.Manual.status == "published", m.Manual.id != manual.id,
                                  m.Manual.category_id == manual.category_id).order_by(func.random()).limit(4)
    return [manual_card(x) for x in db.scalars(stmt)]
