"""Search service boundary.

Documents are denormalised into `search_documents` whenever published content changes.
Ranking: on PostgreSQL, pg_trgm narrows candidates; final ranking and spelling tolerance use
rapidfuzz in-process so behaviour is identical in tests (SQLite) and production.
"""
import re

from rapidfuzz import fuzz, process
from sqlalchemy import delete, or_, select, text
from sqlalchemy.orm import Session

from app import models as m

GROUP_ORDER = ["products", "manuals", "troubleshooting", "components", "maintenance", "problems"]
_TOKEN = re.compile(r"[a-z0-9][a-z0-9\-\.]*")


def _tokens(s: str) -> list[str]:
    return _TOKEN.findall(s.lower())


def _doc(kind, slug, owner, title, subtitle, body, keywords, url) -> m.SearchDocument:
    return m.SearchDocument(kind=kind, ref_slug=slug, owner_key=owner, title=title[:300],
                            subtitle=(subtitle or "")[:300], body=body or "", keywords=keywords or "", url=url)


def rebuild_all(db: Session) -> int:
    db.execute(delete(m.SearchDocument))
    docs: list[m.SearchDocument] = []

    for p in db.scalars(select(m.Product)):
        maker = p.manufacturer.name if p.manufacturer else ""
        sub = " · ".join(x for x in [maker, p.model_number or ""] if x)
        kw = " ".join([p.model_number or "", p.family or "", maker, p.category.name if p.category else "", *p.aliases])
        docs.append(_doc("products", p.slug, f"product:{p.slug}", p.name, sub, p.overview, kw, f"/p/{p.slug}"))
        for c in p.components or []:
            docs.append(_doc("components", f"{p.slug}#{c.get('id')}", f"product:{p.slug}", c.get("name", ""),
                             f"Component of {p.name}", c.get("description", ""),
                             " ".join([c.get("ref", "") or "", p.name, p.model_number or ""]),
                             f"/p/{p.slug}?component={c.get('id')}"))

    for man in db.scalars(select(m.Manual).where(m.Manual.status == "published")):
        rev = man.published_revision
        if rev is None:
            continue
        c = rev.content
        group = "maintenance" if man.kind in ("maintenance", "inspection") else "manuals"
        product = man.product
        sub = " · ".join(x for x in [product.name if product else "", man.difficulty.title(),
                                     f"{man.step_count} steps"] if x)
        problems = man.problems
        kw = " ".join([
            product.name if product else "", product.model_number or "" if product else "",
            product.manufacturer.name if product and product.manufacturer else "",
            *(pb.title for pb in problems), *(s for pb in problems for s in pb.symptoms),
            *(e for pb in problems for e in pb.error_codes), *man.tool_slugs, man.kind,
        ])
        body = " ".join([c.get("summary", ""), c.get("problem_description", ""), c.get("objective", ""),
                         *(s.get("title", "") for s in c.get("steps", []))])
        docs.append(_doc(group, man.slug, f"manual:{man.slug}", man.title, sub, body, kw, f"/m/{man.slug}"))

    for pb in db.scalars(select(m.Problem)):
        docs.append(_doc("problems", pb.slug, f"problem:{pb.slug}", pb.title,
                         pb.category.name if pb.category else "", pb.description,
                         " ".join([*pb.symptoms, *pb.error_codes]), f"/problems/{pb.slug}"))

    for f in db.scalars(select(m.TroubleshootingFlow).where(m.TroubleshootingFlow.status == "published")):
        kw = " ".join([f.problem.title if f.problem else "", *(f.problem.symptoms if f.problem else []),
                       f.product.name if f.product else ""])
        docs.append(_doc("troubleshooting", f.slug, f"flow:{f.slug}", f.title, "Guided diagnosis", f.summary, kw,
                         f"/troubleshoot/{f.slug}"))

    db.add_all(docs)
    db.flush()
    return len(docs)


def _vocabulary(docs: list[m.SearchDocument]) -> list[str]:
    vocab: set[str] = set()
    for d in docs:
        vocab.update(t for t in _tokens(f"{d.title} {d.keywords}") if len(t) > 2)
    return sorted(vocab)


def correct_query(q: str, vocab: list[str]) -> str | None:
    """Spelling tolerance: replace unknown tokens with the closest known term (score >= 80)."""
    if not vocab:
        return None
    vocab_set = set(vocab)
    changed = False
    out = []
    for tok in _tokens(q):
        if tok in vocab_set or len(tok) < 4 or tok.isdigit():
            out.append(tok)
            continue
        match = process.extractOne(tok, vocab, scorer=fuzz.ratio, score_cutoff=80)
        if match:
            out.append(match[0])
            changed = True
        else:
            out.append(tok)
    return " ".join(out) if changed else None


def _score(doc: m.SearchDocument, q: str, tokens: list[str]) -> float:
    title, kw, body = doc.title.lower(), doc.keywords.lower(), doc.body.lower()
    s_title = fuzz.WRatio(q, title)
    s_kw = fuzz.token_set_ratio(q, kw) * 0.9 if kw else 0
    hits = sum(1 for t in tokens if t in title or t in kw or t in body)
    s_cov = (50 + 40 * hits / len(tokens)) if tokens and hits else 0
    bonus = 15 if q in title else 0
    if doc.kind == "products" and any(t == tok for t in tokens for tok in _tokens(kw)):
        bonus += 5  # exact model-number style hit
    return max(s_title, s_kw, s_cov) + bonus


def _candidates(db: Session, q: str, limit: int = 400) -> list[m.SearchDocument]:
    stmt = select(m.SearchDocument)
    if db.bind is not None and db.bind.dialect.name == "postgresql":
        like = f"%{q}%"
        stmt = stmt.where(or_(
            m.SearchDocument.title.ilike(like), m.SearchDocument.keywords.ilike(like),
            m.SearchDocument.body.ilike(like),
            text("similarity(search_documents.title, :q) > 0.15 OR word_similarity(:q, search_documents.keywords) > 0.3"),
        )).params(q=q)
    return list(db.scalars(stmt.limit(limit)))


def search(db: Session, q: str, per_group: int = 8, kinds: set[str] | None = None) -> dict:
    q = q.strip().lower()[:200]
    if not q:
        return {"query": q, "corrected": None, "groups": {}, "total": 0}
    docs = _candidates(db, q)
    corrected = None
    if len(docs) < 3:
        all_docs = list(db.scalars(select(m.SearchDocument).limit(5000)))
        corrected = correct_query(q, _vocabulary(all_docs))
        docs = all_docs
    effective = corrected or q
    tokens = _tokens(effective)
    scored = [(d, _score(d, effective, tokens)) for d in docs if not kinds or d.kind in kinds]
    scored = [x for x in scored if x[1] >= 62]
    scored.sort(key=lambda x: -x[1])
    groups: dict[str, list[dict]] = {}
    for d, s in scored:
        g = groups.setdefault(d.kind, [])
        if len(g) < per_group:
            g.append({"kind": d.kind, "slug": d.ref_slug, "title": d.title, "subtitle": d.subtitle,
                      "url": d.url, "score": round(s, 1)})
    ordered = {k: groups[k] for k in GROUP_ORDER if k in groups}
    return {"query": q, "corrected": corrected, "groups": ordered, "total": sum(len(v) for v in ordered.values())}


def suggest(db: Session, q: str, limit: int = 8) -> list[dict]:
    res = search(db, q, per_group=4)
    flat = [h for g in res["groups"].values() for h in g]
    flat.sort(key=lambda h: -h["score"])
    return flat[:limit]
