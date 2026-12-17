from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app import models as m
from app.db import get_db
from app.schemas import api
from app.services.catalog import get_by_slug, product_summary
from app.services.manuals import manual_card

router = APIRouter(prefix="/troubleshooting", tags=["troubleshooting"])


def flow_summary(f: m.TroubleshootingFlow) -> api.FlowSummary:
    out = api.FlowSummary.model_validate(f)
    out.product = product_summary(f.product)
    return out


@router.get("", response_model=list[api.FlowSummary])
def list_flows(db: Session = Depends(get_db)):
    flows = db.scalars(select(m.TroubleshootingFlow).where(m.TroubleshootingFlow.status == "published")
                       .order_by(m.TroubleshootingFlow.title))
    return [flow_summary(f) for f in flows]


@router.get("/{slug}", response_model=api.FlowDetail)
def get_flow(slug: str, db: Session = Depends(get_db)):
    f = get_by_slug(db, m.TroubleshootingFlow, slug)
    if f.status != "published":
        raise HTTPException(404, "Flow not published")
    slugs = {s for node in f.spec["nodes"].values() for s in node.get("manuals", [])}
    manuals = db.scalars(select(m.Manual).where(m.Manual.slug.in_(slugs), m.Manual.status == "published")) if slugs else []
    base = flow_summary(f).model_dump()
    return api.FlowDetail(**base, spec=f.spec, manuals={x.slug: manual_card(x) for x in manuals})
