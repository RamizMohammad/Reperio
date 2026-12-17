from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app import models as m
from app.api.deps import current_user
from app.db import get_db
from app.schemas import api
from app.services.catalog import get_by_slug
from app.services.manuals import manual_card

router = APIRouter(prefix="/me", tags=["me"])


def _progress_out(p: m.RepairProgress) -> api.ProgressOut:
    out = api.ProgressOut.model_validate(p)
    out.manual = manual_card(p.manual)
    return out


@router.get("/dashboard")
def dashboard(user: m.User = Depends(current_user), db: Session = Depends(get_db)):
    progress = db.scalars(select(m.RepairProgress).where(m.RepairProgress.user_id == user.id)
                          .order_by(m.RepairProgress.updated_at.desc())).all()
    saved = db.scalars(select(m.SavedManual).where(m.SavedManual.user_id == user.id)
                       .order_by(m.SavedManual.created_at.desc())).all()
    history = db.scalars(select(m.ViewHistory).where(m.ViewHistory.user_id == user.id)
                         .order_by(m.ViewHistory.viewed_at.desc()).limit(50)).all()
    seen: set[int] = set()
    recent = []
    for h in history:
        if h.manual_id not in seen:
            seen.add(h.manual_id)
            recent.append({"viewed_at": h.viewed_at, "manual": manual_card(h.manual)})
    return {
        "ongoing": [_progress_out(p) for p in progress if p.status == "in_progress"],
        "completed": [_progress_out(p) for p in progress if p.status == "completed"],
        "saved": [manual_card(s.manual) for s in saved],
        "recent": recent[:12],
        "contribution_count": len(db.scalars(select(m.Contribution.id).where(m.Contribution.user_id == user.id)).all()),
    }


# ---------------------------------------------------------------- saved
@router.get("/saved", response_model=list[str])
def saved_slugs(user: m.User = Depends(current_user), db: Session = Depends(get_db)):
    return list(db.scalars(select(m.Manual.slug).join(m.SavedManual).where(m.SavedManual.user_id == user.id)))


@router.put("/saved/{slug}", status_code=204)
def save(slug: str, user: m.User = Depends(current_user), db: Session = Depends(get_db)):
    manual = get_by_slug(db, m.Manual, slug)
    if not db.get(m.SavedManual, (user.id, manual.id)):
        db.add(m.SavedManual(user_id=user.id, manual_id=manual.id))
        db.commit()


@router.delete("/saved/{slug}", status_code=204)
def unsave(slug: str, user: m.User = Depends(current_user), db: Session = Depends(get_db)):
    manual = get_by_slug(db, m.Manual, slug)
    db.execute(delete(m.SavedManual).where(m.SavedManual.user_id == user.id, m.SavedManual.manual_id == manual.id))
    db.commit()


# ---------------------------------------------------------------- progress
@router.get("/progress/{slug}", response_model=api.ProgressOut | None)
def get_progress(slug: str, user: m.User = Depends(current_user), db: Session = Depends(get_db)):
    manual = get_by_slug(db, m.Manual, slug)
    p = db.scalar(select(m.RepairProgress).where(m.RepairProgress.user_id == user.id,
                                                 m.RepairProgress.manual_id == manual.id))
    return _progress_out(p) if p else None


@router.put("/progress/{slug}", response_model=api.ProgressOut)
def put_progress(slug: str, data: api.ProgressIn, user: m.User = Depends(current_user), db: Session = Depends(get_db)):
    manual = get_by_slug(db, m.Manual, slug)
    if manual.published_revision is None:
        raise HTTPException(409, "Manual is not published")
    steps = sorted({s for s in data.completed_steps if 1 <= s <= manual.step_count})
    if data.current_step > manual.step_count + 1:
        raise HTTPException(422, "current_step is out of range")
    p = db.scalar(select(m.RepairProgress).where(m.RepairProgress.user_id == user.id,
                                                 m.RepairProgress.manual_id == manual.id))
    if p is None:
        p = m.RepairProgress(user_id=user.id, manual_id=manual.id)
        db.add(p)
    p.revision_number = manual.published_revision.number
    p.completed_steps = steps
    p.current_step = data.current_step
    p.acknowledged_gates = sorted(set(data.acknowledged_gates))
    if data.status == "completed" and len(steps) < manual.step_count:
        raise HTTPException(422, "All steps must be completed before marking the repair complete")
    if data.status == "completed" and p.status != "completed":
        p.completed_at = datetime.now(timezone.utc)
    if data.status == "in_progress":
        p.completed_at = None
    p.status = data.status
    db.commit()
    db.refresh(p)
    return _progress_out(p)


@router.delete("/progress/{slug}", status_code=204)
def reset_progress(slug: str, user: m.User = Depends(current_user), db: Session = Depends(get_db)):
    manual = get_by_slug(db, m.Manual, slug)
    db.execute(delete(m.RepairProgress).where(m.RepairProgress.user_id == user.id,
                                              m.RepairProgress.manual_id == manual.id))
    db.commit()


# ---------------------------------------------------------------- collections
def _collection_out(c: m.Collection) -> api.CollectionOut:
    out = api.CollectionOut.model_validate(c)
    out.manuals = [manual_card(i.manual) for i in c.items]
    return out


def _own_collection(db: Session, user: m.User, cid: int) -> m.Collection:
    c = db.get(m.Collection, cid)
    if c is None or c.user_id != user.id:
        raise HTTPException(404, "Collection not found")
    return c


@router.get("/collections", response_model=list[api.CollectionOut])
def list_collections(user: m.User = Depends(current_user), db: Session = Depends(get_db)):
    return [_collection_out(c) for c in db.scalars(select(m.Collection).where(m.Collection.user_id == user.id)
                                                   .order_by(m.Collection.created_at))]


@router.post("/collections", response_model=api.CollectionOut, status_code=201)
def create_collection(data: api.CollectionIn, user: m.User = Depends(current_user), db: Session = Depends(get_db)):
    c = m.Collection(user_id=user.id, name=data.name.strip(), description=data.description)
    db.add(c)
    db.commit()
    return _collection_out(c)


@router.delete("/collections/{cid}", status_code=204)
def delete_collection(cid: int, user: m.User = Depends(current_user), db: Session = Depends(get_db)):
    db.delete(_own_collection(db, user, cid))
    db.commit()


@router.put("/collections/{cid}/manuals/{slug}", response_model=api.CollectionOut)
def add_to_collection(cid: int, slug: str, user: m.User = Depends(current_user), db: Session = Depends(get_db)):
    c = _own_collection(db, user, cid)
    manual = get_by_slug(db, m.Manual, slug)
    if not db.get(m.CollectionItem, (c.id, manual.id)):
        db.add(m.CollectionItem(collection_id=c.id, manual_id=manual.id))
        db.commit()
        db.refresh(c)
    return _collection_out(c)


@router.delete("/collections/{cid}/manuals/{slug}", response_model=api.CollectionOut)
def remove_from_collection(cid: int, slug: str, user: m.User = Depends(current_user), db: Session = Depends(get_db)):
    c = _own_collection(db, user, cid)
    manual = get_by_slug(db, m.Manual, slug)
    db.execute(delete(m.CollectionItem).where(m.CollectionItem.collection_id == c.id,
                                              m.CollectionItem.manual_id == manual.id))
    db.commit()
    db.refresh(c)
    return _collection_out(c)
