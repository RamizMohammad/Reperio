"""Content documents: the structured formats every manual, diagram and flow must follow.

These are validated on every write, so the frontend can render any manual with one generic viewer.
"""
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, HttpUrl, model_validator

Difficulty = Literal["beginner", "moderate", "advanced", "expert"]
SafetyLevel = Literal["low", "moderate", "high", "restricted"]
HazardType = Literal["electrical", "battery", "mechanical", "chemical", "thermal", "pressure", "vehicle", "other"]
ManualKind = Literal["repair", "maintenance", "disassembly", "reassembly", "inspection"]
Verification = Literal["sourced", "requires_verification"]


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid")


class Reference(Strict):
    title: str
    publisher: str
    url: HttpUrl | None = None
    accessed: str | None = Field(default=None, description="ISO date the source was read")
    note: str | None = None


class SpecValue(Strict):
    label: str
    value: str
    verification: Verification = "requires_verification"
    source: str | None = Field(default=None, description="Reference title or note supporting the value")

    @model_validator(mode="after")
    def sourced_needs_source(self):
        if self.verification == "sourced" and not self.source:
            raise ValueError(f"specification '{self.label}' is marked sourced but has no source")
        return self


class Hazard(Strict):
    type: HazardType
    text: str


class SafetyGate(Strict):
    id: str
    title: str
    text: str
    requires: Literal["acknowledge", "qualification"] = "acknowledge"


class Safety(Strict):
    hazards: list[Hazard] = []
    ppe: list[str] = []
    isolation: list[str] = Field(default=[], description="Shutdown and isolation procedure, in order")
    warnings: list[str] = []
    gates: list[SafetyGate] = []


class ToolUse(Strict):
    tool: str = Field(description="Tool slug")
    quantity: int = 1
    purpose: str = ""
    notes: str = ""
    alternatives: list[str] = []


class PartUse(Strict):
    part: str = Field(description="Part slug")
    quantity: int = 1
    notes: str = ""


class StepWarning(Strict):
    level: Literal["note", "caution", "danger"] = "caution"
    text: str


class StepVisual(Strict):
    asset: str = Field(description="Media asset slug (diagram, image, lottie or model3d)")
    view: str | None = None
    sequence: str | None = None
    caption: str = ""


class RepairStep(Strict):
    title: str
    objective: str
    description: str
    details: str = ""
    visual: StepVisual | None = None
    extra_visuals: list[StepVisual] = []
    highlighted_components: list[str] = []
    tools: list[str] = []
    warnings: list[StepWarning] = []
    expected_result: str = ""
    verification: str = ""
    troubleshooting: list[str] = []


class Completion(Strict):
    final_checks: list[str] = []
    testing_procedure: list[str] = []
    expected_condition: str = ""
    verification_tests: list[str] = []
    post_repair_issues: list[str] = []
    maintenance: list[str] = []


class Duration(Strict):
    min: int = Field(ge=0)
    max: int = Field(ge=0)

    @model_validator(mode="after")
    def ordered(self):
        if self.max < self.min:
            raise ValueError("estimated_minutes.max must be >= min")
        return self


class Scope(Strict):
    covers: list[str] = []
    excludes: list[str] = []


class ManualContent(Strict):
    title: str = Field(min_length=3, max_length=240)
    summary: str
    kind: ManualKind = "repair"
    problem_description: str
    objective: str
    difficulty: Difficulty
    estimated_minutes: Duration
    skill_level: str
    safety_level: SafetyLevel
    scope: Scope = Scope()
    safety: Safety = Safety()
    tools: list[ToolUse] = []
    parts: list[PartUse] = []
    prerequisites: list[str] = []
    steps: list[RepairStep] = Field(min_length=1, max_length=200)
    completion: Completion = Completion()
    specifications: list[SpecValue] = []
    references: list[Reference] = []

    @model_validator(mode="after")
    def safety_rules(self):
        # Higher-risk manuals must carry hazards, an isolation procedure and at least one gate.
        if self.safety_level in ("high", "restricted"):
            if not self.safety.hazards:
                raise ValueError("high/restricted manuals must list hazards")
            if not self.safety.gates:
                raise ValueError("high/restricted manuals must define at least one safety gate")
        if self.safety_level == "restricted" and not any(g.requires == "qualification" for g in self.safety.gates):
            raise ValueError("restricted manuals need a qualification gate")
        step_tools = {t for s in self.steps for t in s.tools}
        listed = {t.tool for t in self.tools}
        missing = step_tools - listed
        if missing:
            raise ValueError(f"steps use tools not listed in the manual: {sorted(missing)}")
        return self


# ---------------------------------------------------------------- diagrams
Shape = Literal["rect", "circle", "ellipse", "path", "line", "polyline", "polygon", "text"]
Role = Literal["body", "part", "fastener", "fluid", "hazard", "annotation", "detail", "ghost"]


class DiagramLayer(Strict):
    id: str
    name: str
    visible: bool = True


class Offset(Strict):
    dx: float = 0
    dy: float = 0


class DiagramElement(Strict):
    id: str
    layer: str
    shape: Shape
    attrs: dict[str, float | str] = {}
    role: Role = "part"
    label: str | None = None
    component: str | None = Field(default=None, description="Component id on the product")
    explode: Offset | None = None


class Callout(Strict):
    target: str
    x: float
    y: float
    text: str


class DiagramView(Strict):
    id: str
    label: str
    layers: list[str]


class ElementTransform(Strict):
    dx: float = 0
    dy: float = 0
    rotate: float = 0
    scale: float = 1
    opacity: float = 1
    ox: float | None = Field(default=None, description="Rotation/scale origin x (defaults to element centre)")
    oy: float | None = None


class Frame(Strict):
    duration: float = Field(default=1.2, gt=0, le=20)
    caption: str = ""
    highlight: list[str] = []
    hidden: list[str] = []
    show: list[str] = Field(default=[], description="Elements shown in this frame even if their layer is hidden")
    transforms: dict[str, ElementTransform] = {}


class Sequence(Strict):
    id: str
    title: str
    loop: bool = False
    frames: list[Frame] = Field(min_length=1)


class DiagramSpec(Strict):
    viewBox: str
    note: str = "Schematic, not to scale"
    layers: list[DiagramLayer]
    elements: list[DiagramElement]
    callouts: list[Callout] = []
    views: list[DiagramView] = []
    sequences: list[Sequence] = []

    @model_validator(mode="after")
    def references_resolve(self):
        layer_ids = {l.id for l in self.layers}
        el_ids = [e.id for e in self.elements]
        if len(el_ids) != len(set(el_ids)):
            raise ValueError("duplicate element ids in diagram")
        ids = set(el_ids)
        for e in self.elements:
            if e.layer not in layer_ids:
                raise ValueError(f"element {e.id} uses unknown layer {e.layer}")
        for c in self.callouts:
            if c.target not in ids:
                raise ValueError(f"callout targets unknown element {c.target}")
        for v in self.views:
            unknown = set(v.layers) - layer_ids
            if unknown:
                raise ValueError(f"view {v.id} uses unknown layers {sorted(unknown)}")
        for s in self.sequences:
            for f in s.frames:
                refs = set(f.highlight) | set(f.hidden) | set(f.show) | set(f.transforms)
                if refs - ids:
                    raise ValueError(f"sequence {s.id} references unknown elements {sorted(refs - ids)}")
        return self


# ---------------------------------------------------------------- 3D primitive models
class ModelPart(Strict):
    id: str
    label: str
    geometry: Literal["box", "cylinder", "sphere"]
    size: list[float] = Field(min_length=1, max_length=3)
    position: list[float] = Field(min_length=3, max_length=3)
    rotation: list[float] = [0, 0, 0]
    color: str = "#9CA3AF"
    component: str | None = None
    explode: list[float] | None = None


class ModelSpec(Strict):
    note: str = "Simplified model, not to scale"
    gltf_url: str | None = None
    camera: list[float] = [4, 3, 5]
    parts: list[ModelPart] = []


# ---------------------------------------------------------------- troubleshooting flows
class FlowAnswer(Strict):
    label: str
    next: str


class FlowNode(Strict):
    type: Literal["question", "outcome"]
    text: str | None = None
    help: str = ""
    answers: list[FlowAnswer] = []
    title: str | None = None
    likelihood: Literal["possible", "likely"] = "possible"
    explanation: str = ""
    manuals: list[str] = []
    next_steps: list[str] = []
    professional: bool = False

    @model_validator(mode="after")
    def shape(self):
        if self.type == "question" and (not self.text or len(self.answers) < 2):
            raise ValueError("question nodes need text and at least two answers")
        if self.type == "outcome" and not self.title:
            raise ValueError("outcome nodes need a title")
        return self


class FlowSpec(Strict):
    start: str
    disclaimer: str = (
        "These are possible causes based on your answers, not a confirmed diagnosis. "
        "Confirm each one with the linked procedure before replacing parts."
    )
    nodes: dict[str, FlowNode]

    @model_validator(mode="after")
    def graph_is_sound(self):
        if self.start not in self.nodes:
            raise ValueError("start node does not exist")
        for nid, node in self.nodes.items():
            for a in node.answers:
                if a.next not in self.nodes:
                    raise ValueError(f"node {nid} points to missing node {a.next}")
        # reachability + cycle detection (DFS)
        seen: set[str] = set()
        stack: set[str] = set()

        def visit(n: str):
            if n in stack:
                raise ValueError(f"flow has a cycle through {n}")
            if n in seen:
                return
            stack.add(n)
            for a in self.nodes[n].answers:
                visit(a.next)
            stack.discard(n)
            seen.add(n)

        visit(self.start)
        unreachable = set(self.nodes) - seen
        if unreachable:
            raise ValueError(f"unreachable flow nodes: {sorted(unreachable)}")
        return self


def validate_asset_spec(kind: str, spec: dict | None) -> dict | None:
    if spec is None:
        return None
    if kind == "diagram":
        return DiagramSpec.model_validate(spec).model_dump(mode="json")
    if kind == "model3d":
        return ModelSpec.model_validate(spec).model_dump(mode="json")
    return spec
