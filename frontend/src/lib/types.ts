// Types mirroring the FastAPI response models (backend/app/schemas).

export type Verification = "verified" | "community" | "unreviewed";
export type SpecVerification = "sourced" | "requires_verification";
export type Difficulty = "beginner" | "moderate" | "advanced" | "expert";
export type SafetyLevel = "low" | "moderate" | "high" | "restricted";

export interface User { id: number; email: string; display_name: string; role: "user" | "editor" | "admin" }
export interface TokenOut { access_token: string; token_type: string; user: User }

export interface CategoryRef { id: number; slug: string; name: string; icon: string }
export interface Category extends CategoryRef {
  description: string; intro: string; sort_order: number; parent_id: number | null;
  manual_count: number; product_count: number;
}
export interface Manufacturer { id: number; slug: string; name: string; website: string | null; description: string }
export interface ProductSummary {
  id: number; slug: string; name: string; model_number: string | null; family: string | null;
  image_url: string | null; manufacturer: Manufacturer | null; category: CategoryRef | null;
}
export interface ProductSpec { label: string; value: string; verification?: SpecVerification; source?: string | null }
export interface ProductComponent { id: string; name: string; description?: string }
export interface FlowRef { slug: string; title: string; summary: string }
export interface ProductDetail extends ProductSummary {
  overview: string; specifications: ProductSpec[]; components: ProductComponent[]; aliases: string[];
  diagram: Media | null; manuals: ManualCard[]; problems: Problem[]; flows: FlowRef[]; related: ProductSummary[];
}
export interface Tool {
  id: number; slug: string; name: string; purpose: string; specification: string; icon: string;
  image_url: string | null; alternatives: string[];
}
export interface Part {
  id: number; slug: string; name: string; reference_number: string | null; function: string;
  compatibility: string; replacement_info: string; verification: SpecVerification; image_url: string | null;
}
export type MediaKind = "image" | "diagram" | "lottie" | "model3d";
export interface Media {
  id: number; slug: string; kind: MediaKind; title: string; mime: string | null;
  spec: Record<string, unknown> | null; alt: string; credit: string; url: string | null;
}
export interface Problem {
  id: number; slug: string; title: string; description: string; icon: string;
  symptoms: string[]; error_codes: string[]; category: CategoryRef | null;
}

export interface ManualCard {
  id: number; slug: string; title: string; summary: string; kind: string; status: string;
  verification: Verification; difficulty: Difficulty; safety_level: SafetyLevel;
  est_minutes_min: number; est_minutes_max: number; step_count: number; tool_slugs: string[];
  featured: boolean; published_at: string | null; updated_at: string;
  product: ProductSummary | null; category: CategoryRef | null;
}
export interface RevisionMeta { id: number; number: number; change_note: string; created_at: string; author_name: string | null }

// ------------------------------------------------------------------ manual content document
export interface Hazard { type: string; text: string }
export interface SafetyGate { id: string; title: string; text: string; requires: "acknowledge" | "qualification" }
export interface ToolUse { tool: string; quantity: number; purpose: string; notes: string; alternatives: string[] }
export interface PartUse { part: string; quantity: number; notes: string }
export interface StepWarning { level: "note" | "caution" | "danger"; text: string }
export interface StepVisual { asset: string; view?: string | null; sequence?: string | null; caption: string }
export interface RepairStep {
  title: string; objective: string; description: string; details: string;
  visual: StepVisual | null; extra_visuals: StepVisual[]; highlighted_components: string[];
  tools: string[]; warnings: StepWarning[]; expected_result: string; verification: string; troubleshooting: string[];
}
export interface SpecValue { label: string; value: string; verification: SpecVerification; source: string | null }
export interface Reference { title: string; publisher: string; url: string | null; accessed: string | null; note: string | null }
export interface ManualContent {
  title: string; summary: string; kind: string; problem_description: string; objective: string;
  difficulty: Difficulty; estimated_minutes: { min: number; max: number }; skill_level: string;
  safety_level: SafetyLevel; scope: { covers: string[]; excludes: string[] };
  safety: { hazards: Hazard[]; ppe: string[]; isolation: string[]; warnings: string[]; gates: SafetyGate[] };
  tools: ToolUse[]; parts: PartUse[]; prerequisites: string[]; steps: RepairStep[];
  completion: {
    final_checks: string[]; testing_procedure: string[]; expected_condition: string;
    verification_tests: string[]; post_repair_issues: string[]; maintenance: string[];
  };
  specifications: SpecValue[]; references: Reference[];
}
export interface ManualDetail extends ManualCard {
  content: ManualContent; revision: RevisionMeta; tools: Tool[]; parts: Part[];
  assets: Record<string, Media>; problems: Problem[]; product_components: ProductComponent[];
}

// ------------------------------------------------------------------ diagrams
export interface DiagramElement {
  id: string; layer: string; shape: "rect" | "circle" | "ellipse" | "path" | "line" | "polyline" | "polygon" | "text";
  attrs: Record<string, string | number>; role: "body" | "part" | "fastener" | "fluid" | "hazard" | "annotation" | "detail" | "ghost";
  label?: string | null; component?: string | null; explode?: { dx: number; dy: number } | null;
}
export interface Transform { dx?: number; dy?: number; rotate?: number; scale?: number; opacity?: number; ox?: number | null; oy?: number | null }
export interface Frame { duration: number; caption: string; highlight: string[]; hidden: string[]; show: string[]; transforms: Record<string, Transform> }
export interface DiagramSpec {
  viewBox: string; note: string;
  layers: { id: string; name: string; visible: boolean }[];
  elements: DiagramElement[];
  callouts: { target: string; x: number; y: number; text: string }[];
  views: { id: string; label: string; layers: string[] }[];
  sequences: { id: string; title: string; loop: boolean; frames: Frame[] }[];
}
export interface ModelPart {
  id: string; label: string; geometry: "box" | "cylinder" | "sphere"; size: number[]; position: number[];
  rotation: number[]; color: string; component?: string | null; explode?: number[] | null;
}
export interface ModelSpec { note: string; gltf_url: string | null; camera: number[]; parts: ModelPart[] }

// ------------------------------------------------------------------ troubleshooting
export interface FlowAnswer { label: string; next: string }
export interface FlowNode {
  type: "question" | "outcome"; text?: string | null; help: string; answers: FlowAnswer[];
  title?: string | null; likelihood: "possible" | "likely"; explanation: string; manuals: string[];
  next_steps: string[]; professional: boolean;
}
export interface FlowSpec { start: string; disclaimer: string; nodes: Record<string, FlowNode> }
export interface FlowSummary {
  id: number; slug: string; title: string; summary: string; status: string; revision: number;
  problem: Problem | null; product: ProductSummary | null;
}
export interface FlowDetail extends FlowSummary { spec: FlowSpec; manuals: Record<string, ManualCard> }

// ------------------------------------------------------------------ search, user
export interface SearchHit { kind: string; slug: string; title: string; subtitle: string; url: string; score: number }
export interface SearchOut { query: string; corrected: string | null; groups: Record<string, SearchHit[]>; total: number }

export interface Progress {
  manual_id: number; revision_number: number; completed_steps: number[]; acknowledged_gates: string[];
  current_step: number; status: "in_progress" | "completed"; started_at: string; updated_at: string;
  completed_at: string | null; manual: ManualCard | null;
}
export interface Collection { id: number; name: string; description: string; created_at: string; manuals: ManualCard[] }
export type ContributionKind = "guide" | "correction" | "report" | "product_info" | "experience";
export interface Contribution {
  id: number; kind: ContributionKind; title: string; body: string; payload: Record<string, unknown>;
  attachments: string[]; status: "submitted" | "in_review" | "approved" | "rejected"; review_note: string;
  created_at: string; updated_at: string; manual_slug: string | null; product_slug: string | null; author_name: string | null;
}

export interface HomeData {
  categories: Category[]; popular: ManualCard[]; featured: ManualCard[]; recent: ManualCard[];
  problems: Problem[]; community: { id: number; kind: string; title: string; author: string; updated_at: string }[];
  stats: { manuals: number; products: number; flows: number };
}
export interface CategoryDetail {
  category: Category; parent: CategoryRef | null; children: Category[]; products: ProductSummary[];
  manuals: ManualCard[]; problems: Problem[]; flows: FlowRef[];
}
export interface ProblemDetail { problem: Problem; manuals: ManualCard[]; flows: FlowRef[] }
export interface Page<T> { total: number; page: number; page_size: number; items: T[] }
export interface Dashboard {
  ongoing: Progress[]; completed: Progress[]; saved: ManualCard[];
  recent: { viewed_at: string; manual: ManualCard }[]; contribution_count: number;
}
