"""Administration API: content authoring, catalog management, media, flows and moderation."""
from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from pydantic import ValidationError
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app import models as m
from app.api.contributions import contribution_out
from app.api.deps import require_admin, require_editor
from app.api.troubleshooting import flow_summary
from app.config import get_settings
from app.db import get_db
from app.schemas import api
from app.schemas.content import FlowSpec, validate_asset_spec
from app.services import manuals as manual_service
from app.services.catalog import get_by_slug, media_out, part_out, product_summary, tool_out
from app.services.search import rebuild_all
from app.services.storage import ALLOWED_MIME, get_storage, new_key

router = APIRouter(prefix="/admin", tags=["admin"], dependencies=[Depends(require_editor)])


def _invalid(e: ValidationError):
    raise HTTPException(422, detail={"message": "Invalid document", "errors": e.errors(include_url=False)})


@router.get("/overview")
def overview(db: Session = Depends(get_db)):
    def count(model, *where):
        return db.scalar(select(func.count()).select_from(model).where(*where)) or 0

    return {
        "manuals": {s: count(m.Manual, m.Manual.status == s) for s in ("draft", "in_review", "published", "archived")},
        "contributions": {s: count(m.Contribution, m.Contribution.status == s)
                          for s in ("submitted", "in_review", "approved", "rejected")},
        "products": count(m.Product),
        "flows": count(m.TroubleshootingFlow),
        "assets": count(m.MediaAsset),
        "users": count(m.User),
    }


# ---------------------------------------------------------------- manuals
@router.get("/manuals")
def list_manuals(status: str | None = None, db: Session = Depends(get_db)):
    stmt = select(m.Manual).order_by(m.Manual.updated_at.desc())
    if status:
        stmt = stmt.where(m.Manual.status == status)
    out = []
    for x in db.scalars(stmt):
        card = manual_service.manual_card(x).model_dump()
        card["latest_revision"] = manual_service.latest_revision(db, x).number
        card["published_revision"] = x.published_revision.number if x.published_revision else None
        out.append(card)
    return out


@router.get("/manuals/{slug}")
def get_manual(slug: str, db: Session = Depends(get_db)):
    manual = get_by_slug(db, m.Manual, slug)
    latest = manual_service.latest_revision(db, manual)
    return {
        "manual": manual_service.manual_card(manual),
        "product_slug": manual.product.slug if manual.product else None,
        "category_slug": manual.category.slug if manual.category else None,
        "problem_slugs": [p.slug for p in manual.problems],
        "latest": {"number": latest.number, "content": latest.content, "change_note": latest.change_note,
                   "created_at": latest.created_at},
        "published_revision": manual.published_revision.number if manual.published_revision else None,
        "revisions": [api.RevisionMeta(id=r.id, number=r.number, change_note=r.change_note, created_at=r.created_at,
                                       author_name=r.author.display_name if r.author else None)
                      for r in reversed(manual.revisions)],
    }


@router.post("/manuals", status_code=201)
def create_manual(data: api.ManualCreate, user: m.User = Depends(require_editor), db: Session = Depends(get_db)):
    manual = manual_service.create_manual(db, data, user)
    db.commit()
    return {"slug": manual.slug, "id": manual.id}


@router.post("/manuals/validate")
def validate_manual(content: dict, db: Session = Depends(get_db)):
    """Dry-run validation used by the editor before saving."""
    parsed = manual_service.validate_content(content)
    manual_service.check_references(db, parsed)
    return {"ok": True, "steps": len(parsed.steps)}


@router.put("/manuals/{slug}")
def save_revision(slug: str, data: api.ManualUpdate, user: m.User = Depends(require_editor),
                  db: Session = Depends(get_db)):
    manual = get_by_slug(db, m.Manual, slug)
    rev = manual_service.add_revision(db, manual, data, user)
    db.commit()
    return {"slug": manual.slug, "revision": rev.number}


@router.post("/manuals/{slug}/status")
def set_status(slug: str, change: api.StatusChange, user: m.User = Depends(require_editor),
               db: Session = Depends(get_db)):
    manual = get_by_slug(db, m.Manual, slug)
    if change.verification == "verified" and user.role != "admin":
        raise HTTPException(403, "Only admins can mark a manual as technically verified")
    manual_service.change_status(db, manual, change)
    db.commit()
    return manual_service.manual_card(manual)


@router.delete("/manuals/{slug}", status_code=204, dependencies=[Depends(require_admin)])
def delete_manual(slug: str, db: Session = Depends(get_db)):
    manual = get_by_slug(db, m.Manual, slug)
    if manual.status == "published":
        raise HTTPException(409, "Archive a published manual before deleting it")
    db.delete(manual)
    rebuild_all(db)
    db.commit()


# ---------------------------------------------------------------- catalog
@router.post("/categories", response_model=api.CategoryOut)
def upsert_category(data: api.CategoryIn, db: Session = Depends(get_db)):
    c = get_by_slug(db, m.Category, data.slug, required=False) or m.Category(slug=data.slug)
    parent = get_by_slug(db, m.Category, data.parent_slug)
    if parent and parent.slug == data.slug:
        raise HTTPException(422, "A category cannot be its own parent")
    for k in ("name", "description", "intro", "icon", "sort_order"):
        setattr(c, k, getattr(data, k))
    c.parent = parent
    db.add(c)
    rebuild_all(db)
    db.commit()
    return api.CategoryOut.model_validate(c)


@router.post("/manufacturers", response_model=api.ManufacturerOut)
def upsert_manufacturer(data: api.ManufacturerIn, db: Session = Depends(get_db)):
    obj = get_by_slug(db, m.Manufacturer, data.slug, required=False) or m.Manufacturer(slug=data.slug)
    obj.name, obj.website, obj.description = data.name, data.website, data.description
    db.add(obj)
    db.commit()
    return obj


@router.get("/products/{slug}", response_model=api.ProductIn)
def get_product(slug: str, db: Session = Depends(get_db)):
    p = get_by_slug(db, m.Product, slug)
    return api.ProductIn(slug=p.slug, name=p.name, model_number=p.model_number, family=p.family, overview=p.overview,
                         specifications=p.specifications, components=p.components, aliases=p.aliases,
                         manufacturer_slug=p.manufacturer.slug if p.manufacturer else None,
                         category_slug=p.category.slug if p.category else None,
                         diagram_slug=p.diagram.slug if p.diagram else None, image_key=p.image_key)


@router.post("/products", response_model=api.ProductSummary)
def upsert_product(data: api.ProductIn, db: Session = Depends(get_db)):
    from app.schemas.content import SpecValue

    try:
        specs = [SpecValue.model_validate(s).model_dump(mode="json") for s in data.specifications]
    except ValidationError as e:
        _invalid(e)
    for comp in data.components:
        if not comp.get("id") or not comp.get("name"):
            raise HTTPException(422, "Each component needs an id and a name")
    p = get_by_slug(db, m.Product, data.slug, required=False) or m.Product(slug=data.slug)
    p.name, p.model_number, p.family, p.overview = data.name, data.model_number, data.family, data.overview
    p.specifications, p.components, p.aliases, p.image_key = specs, data.components, data.aliases, data.image_key
    p.manufacturer = get_by_slug(db, m.Manufacturer, data.manufacturer_slug)
    p.category = get_by_slug(db, m.Category, data.category_slug)
    p.diagram = get_by_slug(db, m.MediaAsset, data.diagram_slug)
    db.add(p)
    rebuild_all(db)
    db.commit()
    return product_summary(p)


@router.post("/tools", response_model=api.ToolOut)
def upsert_tool(data: api.ToolIn, db: Session = Depends(get_db)):
    t = get_by_slug(db, m.Tool, data.slug, required=False) or m.Tool(slug=data.slug)
    for k, v in data.model_dump(exclude={"slug"}).items():
        setattr(t, k, v)
    db.add(t)
    db.commit()
    return tool_out(t)


@router.post("/parts", response_model=api.PartOut)
def upsert_part(data: api.PartIn, db: Session = Depends(get_db)):
    p = get_by_slug(db, m.Part, data.slug, required=False) or m.Part(slug=data.slug)
    for k, v in data.model_dump(exclude={"slug"}).items():
        setattr(p, k, v)
    db.add(p)
    db.commit()
    return part_out(p)


@router.post("/problems", response_model=api.ProblemOut)
def upsert_problem(data: api.ProblemIn, db: Session = Depends(get_db)):
    p = get_by_slug(db, m.Problem, data.slug, required=False) or m.Problem(slug=data.slug)
    p.title, p.description, p.icon = data.title, data.description, data.icon
    p.symptoms, p.error_codes = data.symptoms, data.error_codes
    p.category = get_by_slug(db, m.Category, data.category_slug)
    db.add(p)
    rebuild_all(db)
    db.commit()
    return p


# ---------------------------------------------------------------- media
@router.get("/media", response_model=list[api.MediaOut])
def list_media(db: Session = Depends(get_db)):
    return [media_out(a) for a in db.scalars(select(m.MediaAsset).order_by(m.MediaAsset.updated_at.desc()))]


@router.post("/media", response_model=api.MediaOut)
def upsert_asset(data: api.MediaIn, db: Session = Depends(get_db)):
    try:
        spec = validate_asset_spec(data.kind, data.spec)
    except ValidationError as e:
        _invalid(e)
    a = get_by_slug(db, m.MediaAsset, data.slug, required=False) or m.MediaAsset(slug=data.slug)
    a.kind, a.title, a.spec, a.alt, a.credit = data.kind, data.title, spec, data.alt, data.credit
    db.add(a)
    db.commit()
    return media_out(a)


@router.post("/media/upload", response_model=api.MediaOut)
async def upload(slug: str = Form(pattern=r"^[a-z0-9-]+$"), kind: str = Form(pattern=r"^(image|lottie|model3d)$"),
                 title: str = Form(), alt: str = Form(default=""), credit: str = Form(default=""),
                 file: UploadFile = File(), db: Session = Depends(get_db)):
    content_type = file.content_type or "application/octet-stream"
    if file.filename and file.filename.lower().endswith(".glb"):
        content_type = "model/gltf-binary"
    if content_type not in ALLOWED_MIME:
        raise HTTPException(415, f"Unsupported file type {content_type}")
    limit = get_settings().max_upload_mb * 1024 * 1024
    data = await file.read(limit + 1)
    if len(data) > limit:
        raise HTTPException(413, "File is too large")
    key = new_key(file.filename or "upload")
    get_storage().put(key, data, content_type)
    a = get_by_slug(db, m.MediaAsset, slug, required=False) or m.MediaAsset(slug=slug)
    a.kind, a.title, a.alt, a.credit, a.storage_key, a.mime = kind, title, alt, credit, key, content_type
    db.add(a)
    db.commit()
    return media_out(a)


# ---------------------------------------------------------------- flows
@router.get("/flows")
def list_flows(db: Session = Depends(get_db)):
    return [flow_summary(f) for f in db.scalars(select(m.TroubleshootingFlow).order_by(m.TroubleshootingFlow.title))]


@router.get("/flows/{slug}")
def get_flow(slug: str, db: Session = Depends(get_db)):
    f = get_by_slug(db, m.TroubleshootingFlow, slug)
    return {"slug": f.slug, "title": f.title, "summary": f.summary, "status": f.status, "revision": f.revision,
            "spec": f.spec, "problem_slug": f.problem.slug if f.problem else None,
            "product_slug": f.product.slug if f.product else None,
            "category_slug": f.category.slug if f.category else None}


@router.post("/flows")
def upsert_flow(data: api.FlowIn, db: Session = Depends(get_db)):
    try:
        spec = FlowSpec.model_validate(data.spec).model_dump(mode="json")
    except ValidationError as e:
        _invalid(e)
    manual_slugs = {s for n in spec["nodes"].values() for s in n.get("manuals", [])}
    if manual_slugs:
        found = set(db.scalars(select(m.Manual.slug).where(m.Manual.slug.in_(manual_slugs))))
        if manual_slugs - found:
            raise HTTPException(422, f"Flow links unknown manuals: {sorted(manual_slugs - found)}")
    f = get_by_slug(db, m.TroubleshootingFlow, data.slug, required=False)
    if f is None:
        f = m.TroubleshootingFlow(slug=data.slug, revision=1)
    elif f.spec != spec:
        f.revision += 1
    f.title, f.summary, f.spec, f.status = data.title, data.summary, spec, data.status
    f.problem = get_by_slug(db, m.Problem, data.problem_slug)
    f.product = get_by_slug(db, m.Product, data.product_slug)
    f.category = get_by_slug(db, m.Category, data.category_slug)
    db.add(f)
    rebuild_all(db)
    db.commit()
    return flow_summary(f)


# ---------------------------------------------------------------- moderation
@router.get("/contributions", response_model=list[api.ContributionOut])
def list_contributions(status: str | None = None, db: Session = Depends(get_db)):
    stmt = select(m.Contribution).order_by(m.Contribution.created_at.desc())
    if status:
        stmt = stmt.where(m.Contribution.status == status)
    return [contribution_out(c) for c in db.scalars(stmt)]


@router.post("/contributions/{cid}/review", response_model=api.ContributionOut)
def review(cid: int, data: api.ReviewIn, user: m.User = Depends(require_editor), db: Session = Depends(get_db)):
    c = db.get(m.Contribution, cid)
    if c is None:
        raise HTTPException(404, "Contribution not found")
    if c.user_id == user.id and data.status == "approved":
        raise HTTPException(403, "You cannot approve your own contribution")
    c.status, c.review_note, c.reviewer_id = data.status, data.review_note, user.id
    db.commit()
    db.refresh(c)
    return contribution_out(c)


@router.post("/contributions/{cid}/draft-manual", status_code=201)
def draft_from_contribution(cid: int, user: m.User = Depends(require_editor), db: Session = Depends(get_db)):
    """Turn an approved guide submission into a draft manual marked `community` for technical review."""
    c = db.get(m.Contribution, cid)
    if c is None or c.kind != "guide" or c.status != "approved":
        raise HTTPException(409, "Only approved guide submissions can become draft manuals")
    content = c.payload.get("content")
    if not content:
        raise HTTPException(422, "Submission has no structured manual content")
    slug = c.payload.get("slug") or f"community-{c.id}"
    manual = manual_service.create_manual(db, api.ManualCreate(
        slug=slug, product_slug=c.product.slug if c.product else None, content=content,
        change_note=f"Imported from community submission #{c.id}"), user)
    manual.verification = "community"
    c.manual = manual
    db.commit()
    return {"slug": manual.slug}


# ---------------------------------------------------------------- users
@router.get("/users", response_model=list[api.UserOut], dependencies=[Depends(require_admin)])
def list_users(db: Session = Depends(get_db)):
    return db.scalars(select(m.User).order_by(m.User.created_at)).all()


@router.post("/users/{uid}/role", response_model=api.UserOut, dependencies=[Depends(require_admin)])
def set_role(uid: int, data: api.RoleIn, db: Session = Depends(get_db)):
    u = db.get(m.User, uid)
    if u is None:
        raise HTTPException(404, "User not found")
    u.role = data.role
    db.commit()
    return u
