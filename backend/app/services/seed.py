"""Load the content library (YAML files under content/) into the database.

Idempotent: catalog rows are upserted by slug; a manual gets a new revision only when its
content changed, and is then published. Run with `reperio seed`.
"""
import logging
from pathlib import Path

import yaml
from sqlalchemy import select
from sqlalchemy.orm import Session

from app import models as m
from app.schemas import api
from app.schemas.content import FlowSpec, validate_asset_spec
from app.services import manuals as manual_service
from app.services.search import rebuild_all

log = logging.getLogger("reperio.seed")


def _load(path: Path):
    with path.open(encoding="utf-8") as fh:
        return yaml.safe_load(fh)


def _upsert(db: Session, model, slug: str, **fields):
    obj = db.scalar(select(model).where(model.slug == slug))
    if obj is None:
        obj = model(slug=slug)
        db.add(obj)
    for k, v in fields.items():
        setattr(obj, k, v)
    db.flush()
    return obj


def _slug(db: Session, model, slug: str | None):
    if not slug:
        return None
    obj = db.scalar(select(model).where(model.slug == slug))
    if obj is None:
        raise ValueError(f"seed references unknown {model.__name__} '{slug}'")
    return obj


def seed(db: Session, content_dir: str) -> dict:
    root = Path(content_dir)
    counts: dict[str, int] = {}

    cats = _load(root / "categories.yaml")
    for i, c in enumerate(cats):
        _upsert(db, m.Category, c["slug"], name=c["name"], description=c.get("description", ""),
                intro=c.get("intro", ""), icon=c.get("icon", "box"), sort_order=c.get("sort_order", i), parent_id=None)
    for c in cats:
        for j, sub in enumerate(c.get("children", [])):
            parent = _slug(db, m.Category, c["slug"])
            _upsert(db, m.Category, sub["slug"], name=sub["name"], description=sub.get("description", ""),
                    intro=sub.get("intro", ""), icon=sub.get("icon", c.get("icon", "box")), sort_order=j,
                    parent_id=parent.id)
    counts["categories"] = len(cats)

    for mf in _load(root / "manufacturers.yaml"):
        _upsert(db, m.Manufacturer, mf["slug"], name=mf["name"], website=mf.get("website"),
                description=mf.get("description", ""))
    for t in _load(root / "tools.yaml"):
        _upsert(db, m.Tool, t["slug"], name=t["name"], purpose=t.get("purpose", ""),
                specification=t.get("specification", ""), icon=t.get("icon", "wrench"),
                alternatives=t.get("alternatives", []))
    for p in _load(root / "parts.yaml"):
        _upsert(db, m.Part, p["slug"], name=p["name"], reference_number=p.get("reference_number"),
                function=p.get("function", ""), compatibility=p.get("compatibility", ""),
                replacement_info=p.get("replacement_info", ""), verification=p.get("verification", "requires_verification"))

    for f in sorted((root / "assets").glob("*.yaml")):
        a = _load(f)
        _upsert(db, m.MediaAsset, a["slug"], kind=a["kind"], title=a["title"], alt=a.get("alt", ""),
                credit=a.get("credit", ""), spec=validate_asset_spec(a["kind"], a.get("spec")),
                mime="application/json" if a["kind"] != "image" else a.get("mime"))
    counts["assets"] = len(list((root / "assets").glob("*.yaml")))

    for pb in _load(root / "problems.yaml"):
        _upsert(db, m.Problem, pb["slug"], title=pb["title"], description=pb.get("description", ""),
                icon=pb.get("icon", "alert"), symptoms=pb.get("symptoms", []), error_codes=pb.get("error_codes", []),
                category=_slug(db, m.Category, pb.get("category")))

    for p in _load(root / "products.yaml"):
        _upsert(db, m.Product, p["slug"], name=p["name"], model_number=p.get("model_number"),
                family=p.get("family"), overview=p.get("overview", ""),
                specifications=p.get("specifications", []), components=p.get("components", []),
                aliases=p.get("aliases", []), manufacturer=_slug(db, m.Manufacturer, p.get("manufacturer")),
                category=_slug(db, m.Category, p.get("category")), diagram=_slug(db, m.MediaAsset, p.get("diagram")))

    n = 0
    for f in sorted((root / "manuals").glob("*.yaml")):
        doc = _load(f)
        n += 1
        manual = db.scalar(select(m.Manual).where(m.Manual.slug == doc["slug"]))
        if manual is None:
            manual = manual_service.create_manual(db, api.ManualCreate(
                slug=doc["slug"], product_slug=doc.get("product"), category_slug=doc.get("category"),
                content=doc["content"], problem_slugs=doc.get("problems", []),
                change_note=doc.get("change_note", "Initial publication"), featured=doc.get("featured", False)), None)
        else:
            latest = manual_service.latest_revision(db, manual)
            normalized = manual_service.validate_content(doc["content"]).model_dump(mode="json")
            if latest.content != normalized:
                manual_service.add_revision(db, manual, api.ManualUpdate(
                    content=doc["content"], change_note=doc.get("change_note", "Content library update"),
                    product_slug=doc.get("product"), category_slug=doc.get("category"),
                    problem_slugs=doc.get("problems", []), featured=doc.get("featured", False)), None)
        manual_service.change_status(db, manual, api.StatusChange(
            status="published", verification=doc.get("verification", "unreviewed")))
    counts["manuals"] = n

    k = 0
    for f in sorted((root / "flows").glob("*.yaml")):
        doc = _load(f)
        spec = FlowSpec.model_validate(doc["spec"]).model_dump(mode="json")
        flow = db.scalar(select(m.TroubleshootingFlow).where(m.TroubleshootingFlow.slug == doc["slug"]))
        revision = 1 if flow is None else (flow.revision + (1 if flow.spec != spec else 0))
        _upsert(db, m.TroubleshootingFlow, doc["slug"], title=doc["title"], summary=doc.get("summary", ""),
                spec=spec, status="published", revision=revision,
                problem=_slug(db, m.Problem, doc.get("problem")), product=_slug(db, m.Product, doc.get("product")),
                category=_slug(db, m.Category, doc.get("category")))
        k += 1
    counts["flows"] = k
    counts["search_documents"] = rebuild_all(db)
    db.commit()
    log.info("seed complete", extra={"extra_fields": counts})
    return counts
