"""Convert prompt and reply token counts into a resource report."""

from dataclasses import dataclass, field
from datetime import datetime

import tiktoken

from .forecast import detect_task_type, estimate_output_tokens
from .resources import PROFILE_ID, resources


@dataclass(frozen=True)
class AIResourceResponseDTO:
    model_id: str
    task_type: str
    task_scores: dict[str, float]
    tokens_in: int
    tokens_out: int
    total_tokens: int
    ewk_wh: float
    joule_total: float
    water_liters: float
    costs_euro: float
    co2_kg: float
    searches_2009: float
    timestamp: str = field(default_factory=lambda: datetime.now().isoformat())


def calculate_ewk_dto(prompt: str, output_tokens: int | None = None) -> AIResourceResponseDTO:
    task_type, scores = detect_task_type(prompt)
    encoding = tiktoken.encoding_for_model("gpt-4o")
    input_tokens = len(encoding.encode_ordinary(prompt))
    if output_tokens is None:
        output_tokens = estimate_output_tokens(input_tokens, task_type)
    impact = resources(input_tokens, output_tokens)

    return AIResourceResponseDTO(
        model_id=PROFILE_ID,
        task_type=task_type.name,
        task_scores={task.name: round(score, 2) for task, score in scores.items()},
        tokens_in=input_tokens,
        tokens_out=output_tokens,
        total_tokens=input_tokens + output_tokens,
        ewk_wh=impact["energy"],
        joule_total=impact["energy"] * 3600,
        water_liters=impact["water"],
        costs_euro=impact["cost"],
        co2_kg=impact["co2_kg"],
        searches_2009=impact["searches_2009"],
    )
