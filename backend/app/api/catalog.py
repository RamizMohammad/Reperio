from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app import models as m
from app.db import get_db
from app.schemas import api
from app.services.catalog import get_by_slug, media_out, part_out, product_summary, tool_out
from app.services.manuals import manual_card

router = APIRouter(tags=["catalog"])

PUBLISHED = m.Manual.status == "published"


def _category_counts(db: Session) -> tuple[dict[int, int], dict[int, int]]:
    manuals = dict(db.execute(select(m.Manual.category_id, func.count()).where(PUBLISHED).group_by(m.Manual.category_id)).all())
    products = dict(db.execute(select(m.Product.category_id, func.count()).group_by(m.Product.category_id)).all())
    return manuals, products


def _category_out(c: m.Category, mc: dict, pc: dict) -> api.CategoryOut:
    ids = [c.id] + [ch.id for ch in c.children]
    out = api.CategoryOut.model_validate(c)
    out.manual_count = sum(mc.get(i, 0) for i in ids)
    out.product_count = sum(pc.get(i, 0) for i in ids)
    return out


@router.get("/categories", response_model=list[api.CategoryOut])
def list_categories(db: Session = Depends(get_db)):
    mc, pc = _category_counts(db)
    cats = db.scalars(select(m.Category).order_by(m.Category.parent_id.is_not(None), m.Category.sort_order)).all()
    return [_category_out(c, mc, pc) for c in cats]


@router.get("/categories/{slug}")
def category_detail(slug: str, db: Session = Depends(get_db)):
    cat = get_by_slug(db, m.Category, slug)
    mc, pc = _category_counts(db)
    ids = [cat.id] + [c.id for c in cat.children]
    products = db.scalars(select(m.Product).where(m.Product.category_id.in_(ids)).order_by(m.Product.name)).all()
    manuals = db.scalars(select(m.Manual).where(PUBLISHED, m.Manual.category_id.in_(ids))
                         .order_by(m.Manual.view_count.desc(), m.Manual.title)).all()
    problems = db.scalars(select(m.Problem).where(m.Problem.category_id.in_(ids))).all()
    flows = db.scalars(select(m.TroubleshootingFlow).where(
        m.TroubleshootingFlow.status == "published",
        or_(m.TroubleshootingFlow.category_id.in_(ids), m.TroubleshootingFlow.problem_id.in_([p.id for p in problems] or [-1])))).all()
    return {
        "category": _category_out(cat, mc, pc),
        "parent": api.CategoryRef.model_validate(cat.parent) if cat.parent else None,
        "children": [_category_out(c, mc, pc) for c in cat.children],
        "products": [product_summary(p) for p in products],
        "manuals": [manual_card(x) for x in manuals],
        "problems": [api.ProblemOut.model_validate(p) for p in problems],
        "flows": [{"slug": f.slug, "title": f.title, "summary": f.summary} for f in flows],
    }


@router.get("/manufacturers", response_model=list[api.ManufacturerOut])
def list_manufacturers(db: Session = Depends(get_db)):
    return db.scalars(select(m.Manufacturer).order_by(m.Manufacturer.name)).all()


@router.get("/products", response_model=list[api.ProductSummary])
def list_products(category: str | None = None, manufacturer: str | None = None,
                  q: str | None = Query(default=None, max_length=100), db: Session = Depends(get_db)):
    stmt = select(m.Product).order_by(m.Product.name)
    if category:
        cat = get_by_slug(db, m.Category, category)
        stmt = stmt.where(m.Product.category_id.in_([cat.id] + [c.id for c in cat.children]))
    if manufacturer:
        stmt = stmt.join(m.Manufacturer).where(m.Manufacturer.slug == manufacturer)
    if q:
        like = f"%{q}%"
        stmt = stmt.where(or_(m.Product.name.ilike(like), m.Product.model_number.ilike(like)))
    return [product_summary(p) for p in db.scalars(stmt)]


@router.get("/products/{slug}")
def product_detail(slug: str, db: Session = Depends(get_db)):
    p = get_by_slug(db, m.Product, slug)
    manuals = db.scalars(select(m.Manual).where(PUBLISHED, m.Manual.product_id == p.id).order_by(m.Manual.title)).all()
    manual_problem_ids = {pb.id for man in manuals for pb in man.problems}
    problems = db.scalars(select(m.Problem).where(m.Problem.id.in_(manual_problem_ids or {-1}))).all()
    flows = db.scalars(select(m.TroubleshootingFlow).where(
        m.TroubleshootingFlow.status == "published", m.TroubleshootingFlow.product_id == p.id)).all()
    related = db.scalars(select(m.Product).where(m.Product.category_id == p.category_id, m.Product.id != p.id).limit(6)).all()
    summary = product_summary(p).model_dump()
    return {
        **summary,
        "overview": p.overview,
        "specifications": p.specifications,
        "components": p.components,
        "aliases": p.aliases,
        "diagram": media_out(p.diagram) if p.diagram else None,
        "manuals": [manual_card(x) for x in manuals],
        "problems": [api.ProblemOut.model_validate(x) for x in problems],
        "flows": [{"slug": f.slug, "title": f.title, "summary": f.summary} for f in flows],
        "related": [product_summary(x) for x in related],
    }


@router.get("/tools", response_model=list[api.ToolOut])
def list_tools(db: Session = Depends(get_db)):
    return [tool_out(t) for t in db.scalars(select(m.Tool).order_by(m.Tool.name))]


@router.get("/parts", response_model=list[api.PartOut])
def list_parts(db: Session = Depends(get_db)):
    return [part_out(p) for p in db.scalars(select(m.Part).order_by(m.Part.name))]


@router.get("/problems", response_model=list[api.ProblemOut])
def list_problems(db: Session = Depends(get_db)):
    return db.scalars(select(m.Problem).order_by(m.Problem.title)).all()


@router.get("/problems/{slug}")
def problem_detail(slug: str, db: Session = Depends(get_db)):
    pb = get_by_slug(db, m.Problem, slug)
    manuals = db.scalars(select(m.Manual).join(m.ManualProblem).where(
        PUBLISHED, m.ManualProblem.problem_id == pb.id)).all()
    flows = db.scalars(select(m.TroubleshootingFlow).where(
        m.TroubleshootingFlow.status == "published", m.TroubleshootingFlow.problem_id == pb.id)).all()
    return {
        "problem": api.ProblemOut.model_validate(pb),
        "manuals": [manual_card(x) for x in manuals],
        "flows": [{"slug": f.slug, "title": f.title, "summary": f.summary} for f in flows],
    }


@router.get("/assets/{slug}", response_model=api.MediaOut)
def get_asset(slug: str, db: Session = Depends(get_db)):
    a = get_by_slug(db, m.MediaAsset, slug)
    return media_out(a)


@router.get("/home")
def home(db: Session = Depends(get_db)):
    """Everything the homepage needs in one request."""
    mc, pc = _category_counts(db)
    top = db.scalars(select(m.Category).where(m.Category.parent_id.is_(None)).order_by(m.Category.sort_order)).all()
    popular = db.scalars(select(m.Manual).where(PUBLISHED).order_by(m.Manual.view_count.desc(), m.Manual.title).limit(8)).all()
    featured = db.scalars(select(m.Manual).where(PUBLISHED, m.Manual.featured.is_(True)).limit(4)).all()
    recent = db.scalars(select(m.Manual).where(PUBLISHED).order_by(m.Manual.published_at.desc()).limit(6)).all()
    problems = db.scalars(select(m.Problem).order_by(m.Problem.title).limit(8)).all()
    community = db.scalars(select(m.Contribution).where(m.Contribution.status == "approved")
                           .order_by(m.Contribution.updated_at.desc()).limit(4)).all()
    stats = {
        "manuals": db.scalar(select(func.count()).select_from(m.Manual).where(PUBLISHED)) or 0,
        "products": db.scalar(select(func.count()).select_from(m.Product)) or 0,
        "flows": db.scalar(select(func.count()).select_from(m.TroubleshootingFlow).where(
            m.TroubleshootingFlow.status == "published")) or 0,
    }
    if not top:
        raise HTTPException(503, "Content library is empty. Run `reperio seed`.")
    return {
        "categories": [_category_out(c, mc, pc) for c in top],
        "popular": [manual_card(x) for x in popular],
        "featured": [manual_card(x) for x in featured],
        "recent": [manual_card(x) for x in recent],
        "problems": [api.ProblemOut.model_validate(p) for p in problems],
        "community": [{"id": c.id, "kind": c.kind, "title": c.title, "author": c.user.display_name,
                       "updated_at": c.updated_at} for c in community],
        "stats": stats,
    }
