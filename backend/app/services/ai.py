"""Integration boundary for future AI features (natural-language search, symptom matching,
step explanations, image-assisted identification).

Contract for any implementation:
- Answers must be grounded in stored, published manuals and return their slugs as citations.
- Generated text is always labelled `generated=True`; it is never presented as a verified procedure.
- It must refuse to produce torque values, electrical ratings, compatibility claims or safety
  procedures that are not present in a cited source.
"""
from dataclasses import dataclass, field


@dataclass
class AIAnswer:
    text: str
    citations: list[str] = field(default_factory=list)
    generated: bool = True


class AIProvider:
    enabled = False

    def answer(self, question: str, context_manual_slugs: list[str]) -> AIAnswer:
        raise NotImplementedError("AI features are not enabled in this deployment")


def get_ai() -> AIProvider:
    return AIProvider()
