from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.db import get_db
from app.schemas import api
from app.services import search as search_service

router = APIRouter(prefix="/search", tags=["search"])


@router.get("", response_model=api.SearchOut)
def search(q: str = Query(min_length=1, max_length=200), kind: list[str] = Query(default=[]),
           db: Session = Depends(get_db)):
    return search_service.search(db, q, per_group=12, kinds=set(kind) or None)


@router.get("/suggest", response_model=list[api.SearchHit])
def suggest(q: str = Query(min_length=1, max_length=200), db: Session = Depends(get_db)):
    return search_service.suggest(db, q)
