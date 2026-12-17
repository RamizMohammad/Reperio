"""Request/response models for the REST API."""
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field


class ORM(BaseModel):
    model_config = ConfigDict(from_attributes=True)


# ---------------------------------------------------------------- auth
class RegisterIn(BaseModel):
    email: EmailStr
    password: str = Field(min_length=10, max_length=200)
    display_name: str = Field(min_length=2, max_length=80)


class LoginIn(BaseModel):
    email: EmailStr
    password: str


class UserOut(ORM):
    id: int
    email: str
    display_name: str
    role: str


class TokenOut(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


class RoleIn(BaseModel):
    role: Literal["user", "editor", "admin"]


class UserUpdate(BaseModel):
    display_name: str | None = Field(default=None, min_length=2, max_length=80)
    password: str | None = Field(default=None, min_length=10, max_length=200)
    current_password: str | None = None


# ---------------------------------------------------------------- catalog
class CategoryRef(ORM):
    id: int
    slug: str
    name: str
    icon: str


class CategoryOut(ORM):
    id: int
    slug: str
    name: str
    description: str
    intro: str
    icon: str
    sort_order: int
    parent_id: int | None
    manual_count: int = 0
    product_count: int = 0


class CategoryIn(BaseModel):
    slug: str = Field(pattern=r"^[a-z0-9-]+$", max_length=80)
    name: str
    description: str = ""
    intro: str = ""
    icon: str = "box"
    sort_order: int = 0
    parent_slug: str | None = None


class ManufacturerOut(ORM):
    id: int
    slug: str
    name: str
    website: str | None
    description: str


class ManufacturerIn(BaseModel):
    slug: str = Field(pattern=r"^[a-z0-9-]+$", max_length=80)
    name: str
    website: str | None = None
    description: str = ""


class ProductSummary(ORM):
    id: int
    slug: str
    name: str
    model_number: str | None
    family: str | None
    image_url: str | None = None
    manufacturer: ManufacturerOut | None
    category: CategoryRef | None


class ProductIn(BaseModel):
    slug: str = Field(pattern=r"^[a-z0-9-]+$", max_length=120)
    name: str
    model_number: str | None = None
    family: str | None = None
    overview: str = ""
    specifications: list[dict] = []
    components: list[dict] = []
    aliases: list[str] = []
    manufacturer_slug: str | None = None
    category_slug: str | None = None
    diagram_slug: str | None = None
    image_key: str | None = None


class ToolOut(ORM):
    id: int
    slug: str
    name: str
    purpose: str
    specification: str
    icon: str
    image_url: str | None = None
    alternatives: list[str]


class ToolIn(BaseModel):
    slug: str = Field(pattern=r"^[a-z0-9-]+$", max_length=80)
    name: str
    purpose: str = ""
    specification: str = ""
    icon: str = "wrench"
    image_key: str | None = None
    alternatives: list[str] = []


class PartOut(ORM):
    id: int
    slug: str
    name: str
    reference_number: str | None
    function: str
    compatibility: str
    replacement_info: str
    verification: str
    image_url: str | None = None


class PartIn(BaseModel):
    slug: str = Field(pattern=r"^[a-z0-9-]+$", max_length=80)
    name: str
    reference_number: str | None = None
    function: str = ""
    compatibility: str = ""
    replacement_info: str = ""
    verification: Literal["sourced", "requires_verification"] = "requires_verification"
    image_key: str | None = None


class MediaOut(ORM):
    id: int
    slug: str
    kind: str
    title: str
    mime: str | None
    spec: dict | None
    alt: str
    credit: str
    url: str | None = None


class MediaIn(BaseModel):
    slug: str = Field(pattern=r"^[a-z0-9-]+$", max_length=120)
    kind: Literal["image", "diagram", "lottie", "model3d"]
    title: str
    spec: dict | None = None
    alt: str = ""
    credit: str = ""


class ProblemOut(ORM):
    id: int
    slug: str
    title: str
    description: str
    icon: str
    symptoms: list[str]
    error_codes: list[str]
    category: CategoryRef | None


class ProblemIn(BaseModel):
    slug: str = Field(pattern=r"^[a-z0-9-]+$", max_length=120)
    title: str
    description: str = ""
    icon: str = "alert"
    symptoms: list[str] = []
    error_codes: list[str] = []
    category_slug: str | None = None


# ---------------------------------------------------------------- manuals
class ManualCard(ORM):
    id: int
    slug: str
    title: str
    summary: str
    kind: str
    status: str
    verification: str
    difficulty: str
    safety_level: str
    est_minutes_min: int
    est_minutes_max: int
    step_count: int
    tool_slugs: list[str]
    featured: bool
    published_at: datetime | None
    updated_at: datetime
    product: ProductSummary | None
    category: CategoryRef | None


class RevisionMeta(ORM):
    id: int
    number: int
    change_note: str
    created_at: datetime
    author_name: str | None = None


class ManualDetail(ManualCard):
    content: dict
    revision: RevisionMeta
    tools: list[ToolOut]
    parts: list[PartOut]
    assets: dict[str, MediaOut]
    problems: list[ProblemOut]
    product_components: list[dict] = []


class ManualCreate(BaseModel):
    slug: str = Field(pattern=r"^[a-z0-9-]+$", max_length=160)
    product_slug: str | None = None
    category_slug: str | None = None
    content: dict
    problem_slugs: list[str] = []
    change_note: str = "Initial draft"
    featured: bool = False


class ManualUpdate(BaseModel):
    content: dict
    change_note: str = Field(min_length=1, max_length=500)
    product_slug: str | None = None
    category_slug: str | None = None
    problem_slugs: list[str] | None = None
    featured: bool | None = None


class StatusChange(BaseModel):
    status: Literal["draft", "in_review", "published", "archived"]
    revision_number: int | None = None
    verification: Literal["verified", "community", "unreviewed"] | None = None


# ---------------------------------------------------------------- troubleshooting
class FlowSummary(ORM):
    id: int
    slug: str
    title: str
    summary: str
    status: str
    revision: int
    problem: ProblemOut | None
    product: ProductSummary | None


class FlowDetail(FlowSummary):
    spec: dict
    manuals: dict[str, ManualCard] = {}


class FlowIn(BaseModel):
    slug: str = Field(pattern=r"^[a-z0-9-]+$", max_length=160)
    title: str
    summary: str = ""
    spec: dict
    problem_slug: str | None = None
    product_slug: str | None = None
    category_slug: str | None = None
    status: Literal["draft", "published", "archived"] = "draft"


# ---------------------------------------------------------------- search
class SearchHit(BaseModel):
    kind: str
    slug: str
    title: str
    subtitle: str
    url: str
    score: float


class SearchOut(BaseModel):
    query: str
    corrected: str | None = None
    groups: dict[str, list[SearchHit]]
    total: int


# ---------------------------------------------------------------- user activity
class ProgressIn(BaseModel):
    completed_steps: list[int]
    current_step: int = Field(ge=1)
    acknowledged_gates: list[str] = []
    status: Literal["in_progress", "completed"] = "in_progress"


class ProgressOut(ORM):
    manual_id: int
    revision_number: int
    completed_steps: list[int]
    acknowledged_gates: list[str]
    current_step: int
    status: str
    started_at: datetime
    updated_at: datetime
    completed_at: datetime | None
    manual: ManualCard | None = None


class CollectionIn(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    description: str = ""


class CollectionOut(ORM):
    id: int
    name: str
    description: str
    created_at: datetime
    manuals: list[ManualCard] = []


class ContributionIn(BaseModel):
    kind: Literal["guide", "correction", "report", "product_info", "experience"]
    title: str = Field(min_length=4, max_length=240)
    body: str = Field(min_length=10, max_length=20000)
    manual_slug: str | None = None
    product_slug: str | None = None
    payload: dict = {}
    attachments: list[str] = []


class ContributionOut(ORM):
    id: int
    kind: str
    title: str
    body: str
    payload: dict
    attachments: list[str]
    status: str
    review_note: str
    created_at: datetime
    updated_at: datetime
    manual_slug: str | None = None
    product_slug: str | None = None
    author_name: str | None = None


class ReviewIn(BaseModel):
    status: Literal["in_review", "approved", "rejected"]
    review_note: str = ""
