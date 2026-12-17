"""The content library itself and the content schemas."""
import glob
from pathlib import Path

import pytest
import yaml
from pydantic import ValidationError

from app.schemas.content import FlowSpec, ManualContent, validate_asset_spec

CONTENT = Path(__file__).resolve().parents[1] / "content"


@pytest.mark.parametrize("path", sorted(glob.glob(str(CONTENT / "manuals" / "*.yaml"))))
def test_sample_manuals_validate(path):
    doc = yaml.safe_load(open(path, encoding="utf-8"))
    manual = ManualContent.model_validate(doc["content"])
    assert len(manual.steps) >= 4
    assert manual.references, "every sample manual cites its sources"
    for spec in manual.specifications:
        if spec.verification == "sourced":
            assert spec.source


@pytest.mark.parametrize("path", sorted(glob.glob(str(CONTENT / "assets" / "*.yaml"))))
def test_assets_validate(path):
    a = yaml.safe_load(open(path, encoding="utf-8"))
    validate_asset_spec(a["kind"], a["spec"])


def test_library_covers_required_domains():
    cats = {yaml.safe_load(open(p, encoding="utf-8"))["category"] for p in glob.glob(str(CONTENT / "manuals" / "*.yaml"))}
    assert {"laptops", "laundry", "bicycles", "tyres-wheels", "remotes-small-devices"} <= cats


def _minimal(**over):
    base = {
        "title": "Test manual", "summary": "s", "problem_description": "p", "objective": "o",
        "difficulty": "beginner", "estimated_minutes": {"min": 5, "max": 10}, "skill_level": "none",
        "safety_level": "low", "steps": [{"title": "One", "objective": "o", "description": "d"}],
    }
    base.update(over)
    return base


def test_high_risk_manual_requires_gate():
    with pytest.raises(ValidationError):
        ManualContent.model_validate(_minimal(safety_level="high",
                                              safety={"hazards": [{"type": "electrical", "text": "mains"}]}))


def test_restricted_manual_requires_qualification_gate():
    with pytest.raises(ValidationError):
        ManualContent.model_validate(_minimal(safety_level="restricted", safety={
            "hazards": [{"type": "electrical", "text": "high voltage"}],
            "gates": [{"id": "g", "title": "t", "text": "x", "requires": "acknowledge"}]}))


def test_step_tools_must_be_listed():
    with pytest.raises(ValidationError):
        ManualContent.model_validate(_minimal(steps=[{"title": "One", "objective": "o", "description": "d",
                                                      "tools": ["phillips-1"]}]))


def test_sourced_spec_needs_source():
    with pytest.raises(ValidationError):
        ManualContent.model_validate(_minimal(specifications=[{"label": "Torque", "value": "5 Nm", "verification": "sourced"}]))


def test_unknown_fields_rejected():
    with pytest.raises(ValidationError):
        ManualContent.model_validate(_minimal(torque_guess="5 Nm"))


def test_flow_rejects_cycles_and_missing_nodes():
    with pytest.raises(ValidationError):
        FlowSpec.model_validate({"start": "a", "nodes": {
            "a": {"type": "question", "text": "?", "answers": [{"label": "x", "next": "b"}, {"label": "y", "next": "a"}]},
            "b": {"type": "outcome", "title": "B"}}})
    with pytest.raises(ValidationError):
        FlowSpec.model_validate({"start": "a", "nodes": {
            "a": {"type": "question", "text": "?", "answers": [{"label": "x", "next": "b"}, {"label": "y", "next": "zz"}]},
            "b": {"type": "outcome", "title": "B"}}})


def test_diagram_rejects_unknown_references():
    with pytest.raises(ValidationError):
        validate_asset_spec("diagram", {"viewBox": "0 0 10 10", "layers": [{"id": "l", "name": "L"}],
                                        "elements": [{"id": "e", "layer": "l", "shape": "rect"}],
                                        "sequences": [{"id": "s", "title": "S", "frames": [{"highlight": ["nope"]}]}]})
