"""Manual content engine: revisions, publishing and serialisation."""
from datetime import datetime, timezone

from fastapi import HTTPException
from pydantic import ValidationError
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app import models as m
from app.schemas import api
from app.schemas.content import ManualContent
from app.services.catalog import get_by_slug, media_out, part_out, product_summary, tool_out

STATUS_FLOW = {
    "draft": {"in_review", "published", "archived"},
    "in_review": {"draft", "published", "archived"},
    "published": {"draft", "archived", "published"},
    "archived": {"draft", "published"},
}


def validate_content(content: dict) -> ManualContent:
    try:
        return ManualContent.model_validate(content)
    except ValidationError as e:
        raise HTTPException(422, detail={"message": "Manual content is invalid", "errors": e.errors(include_url=False)})


def check_references(db: Session, content: ManualContent) -> None:
    """Every tool, part and asset referenced by a manual must exist in the catalog."""
    def missing(model, slugs: set[str]) -> list[str]:
        if not slugs:
            return []
        found = set(db.scalars(select(model.slug).where(model.slug.in_(slugs))))
        return sorted(slugs - found)

    tools = {t.tool for t in content.tools}
    parts = {p.part for p in content.parts}
    assets = {s.visual.asset for s in content.steps if s.visual} | {v.asset for s in content.steps for v in s.extra_visuals}
    errors = {}
    for name, model, slugs in (("tools", m.Tool, tools), ("parts", m.Part, parts), ("assets", m.MediaAsset, assets)):
        miss = missing(model, slugs)
        if miss:
            errors[name] = miss
    if errors:
        raise HTTPException(422, detail={"message": "Manual references unknown catalog items", "missing": errors})


def _apply_columns(manual: m.Manual, c: ManualContent) -> None:
    manual.title = c.title
    manual.summary = c.summary
    manual.kind = c.kind
    manual.difficulty = c.difficulty
    manual.safety_level = c.safety_level
    manual.est_minutes_min = c.estimated_minutes.min
    manual.est_minutes_max = c.estimated_minutes.max
    manual.step_count = len(c.steps)
    manual.tool_slugs = [t.tool for t in c.tools]


def create_manual(db: Session, data: api.ManualCreate, author: m.User | None) -> m.Manual:
    if get_by_slug(db, m.Manual, data.slug, required=False):
        raise HTTPException(409, f"Manual '{data.slug}' already exists")
    content = validate_content(data.content)
    check_references(db, content)
    product = get_by_slug(db, m.Product, data.product_slug)
    category = get_by_slug(db, m.Category, data.category_slug) or (product.category if product else None)
    manual = m.Manual(slug=data.slug, product=product, category=category, author=author,
                      featured=data.featured, status="draft")
    _apply_columns(manual, content)
    manual.problems = [get_by_slug(db, m.Problem, s) for s in data.problem_slugs]
    db.add(manual)
    db.flush()
    db.add(m.ManualRevision(manual_id=manual.id, number=1, content=content.model_dump(mode="json"),
                            change_note=data.change_note, author=author))
    db.flush()
    return manual


def add_revision(db: Session, manual: m.Manual, data: api.ManualUpdate, author: m.User | None) -> m.ManualRevision:
    content = validate_content(data.content)
    check_references(db, content)
    number = (db.scalar(select(func.max(m.ManualRevision.number)).where(m.ManualRevision.manual_id == manual.id)) or 0) + 1
    rev = m.ManualRevision(manual_id=manual.id, number=number, content=content.model_dump(mode="json"),
                           change_note=data.change_note, author=author)
    db.add(rev)
    if data.product_slug is not None:
        manual.product = get_by_slug(db, m.Product, data.product_slug) if data.product_slug else None
    if data.category_slug is not None:
        manual.category = get_by_slug(db, m.Category, data.category_slug) if data.category_slug else None
    if data.problem_slugs is not None:
        manual.problems = [get_by_slug(db, m.Problem, s) for s in data.problem_slugs]
    if data.featured is not None:
        manual.featured = data.featured
    if manual.status != "published":
        _apply_columns(manual, content)
    db.flush()
    return rev


def latest_revision(db: Session, manual: m.Manual) -> m.ManualRevision:
    rev = db.scalar(select(m.ManualRevision).where(m.ManualRevision.manual_id == manual.id)
                    .order_by(m.ManualRevision.number.desc()).limit(1))
    if rev is None:
        raise HTTPException(500, "Manual has no revisions")
    return rev


def change_status(db: Session, manual: m.Manual, change: api.StatusChange) -> m.Manual:
    same = change.status == manual.status
    if not same and change.status not in STATUS_FLOW[manual.status]:
        raise HTTPException(409, f"Cannot move a {manual.status} manual to {change.status}")
    # A review-status change on its own keeps the live revision as it is.
    verification_only = same and change.verification is not None and change.revision_number is None
    if change.status == "published" and not verification_only:
        if change.revision_number:
            rev = db.scalar(select(m.ManualRevision).where(m.ManualRevision.manual_id == manual.id,
                                                           m.ManualRevision.number == change.revision_number))
            if rev is None:
                raise HTTPException(404, "Revision not found")
        else:
            rev = latest_revision(db, manual)
        content = validate_content(rev.content)
        check_references(db, content)
        _apply_columns(manual, content)
        manual.published_revision = rev
        manual.published_at = datetime.now(timezone.utc)
    if change.verification:
        manual.verification = change.verification
    manual.status = change.status
    db.flush()
    from app.services.search import rebuild_all

    rebuild_all(db)
    return manual


def manual_card(manual: m.Manual) -> api.ManualCard:
    card = api.ManualCard.model_validate(manual)
    card.product = product_summary(manual.product)
    return card


def manual_detail(db: Session, manual: m.Manual, revision: m.ManualRevision) -> api.ManualDetail:
    content = revision.content
    tool_slugs = [t["tool"] for t in content.get("tools", [])]
    part_slugs = [p["part"] for p in content.get("parts", [])]
    asset_slugs: set[str] = set()
    for step in content.get("steps", []):
        if step.get("visual"):
            asset_slugs.add(step["visual"]["asset"])
        for v in step.get("extra_visuals", []):
            asset_slugs.add(v["asset"])
    product = manual.product
    if product and product.diagram:
        asset_slugs.add(product.diagram.slug)

    tools = {t.slug: t for t in db.scalars(select(m.Tool).where(m.Tool.slug.in_(tool_slugs)))} if tool_slugs else {}
    parts = {p.slug: p for p in db.scalars(select(m.Part).where(m.Part.slug.in_(part_slugs)))} if part_slugs else {}
    assets = list(db.scalars(select(m.MediaAsset).where(m.MediaAsset.slug.in_(asset_slugs)))) if asset_slugs else []

    base = manual_card(manual).model_dump()
    return api.ManualDetail(
        **base,
        content=content,
        revision=api.RevisionMeta(id=revision.id, number=revision.number, change_note=revision.change_note,
                                  created_at=revision.created_at,
                                  author_name=revision.author.display_name if revision.author else None),
        tools=[tool_out(tools[s]) for s in tool_slugs if s in tools],
        parts=[part_out(parts[s]) for s in part_slugs if s in parts],
        assets={a.slug: media_out(a) for a in assets},
        problems=[api.ProblemOut.model_validate(p) for p in manual.problems],
        product_components=product.components if product else [],
    )
