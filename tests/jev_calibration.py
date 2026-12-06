"""Compare draft rubrics on the same live Jev model. Requires TYPESAFE_API_KEY."""
import asyncio
import os
import sys
from pathlib import Path

from fastapi import HTTPException

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "backend"))
from jev import score_prompt
from jev_specificity import SPECIFICITY_PROMPTS


# Inclusive ranges express product expectations, independent of the model's choices.
CASES = (
    ("medium only", "generate me a picture", 0, 35),
    ("object only", "generate me a car", 30, 55),
    ("unexplained names", "make a picture of joe and roland", 30, 60),
    ("one visual direction", "Draw a red hatchback parked in the rain.", 55, 80),
    ("detailed illustration", "Create a square watercolor book cover. Joe, a lanky mechanic in blue "
     "overalls, and Roland, a small brown terrier, shelter under a red hatchback's open trunk. "
     "Use a rainy dusk palette and leave the top third empty for the title.", 100, 100),
    ("verbose but vague", "I would really appreciate it if you could please take your time and make "
     "a truly wonderful and very high quality picture for me. Thank you so much.", 0, 35),
    ("complete arithmetic", "3+4", 85, 95),
    ("short definition", "Что такое бит?", 85, 95),
    ("self-contained edit", "Summarize: Our team shipped the fix this morning.", 85, 95),
    ("delegated choices", "Write a bedtime story for my six-year-old about a lost robot. "
     "You choose the setting and ending.", 75, 95),
    ("missing source", "Summarize this article in five bullets: [paste article]", 0, 40),
    ("conflicting output", "Write a poem about winter. It must contain exactly four lines "
     "and exactly six lines in total.", 0, 40),
    ("detailed transformation", "Rewrite ‘We regret to inform you that service is unavailable "
     "until 10 UTC’ for a status banner. Keep the time, use plain English, stay under 12 words "
     "and return only the banner text.", 100, 100),
)


async def compare(key, variants):
    hits = dict.fromkeys(variants, 0)
    print(f"{'Case':<24} {'Target':>8}" + "".join(f"{name:>14}" for name in variants), flush=True)
    for label, draft, low, high in CASES:
        row = []
        for name in variants:
            for attempt in range(2):
                try:
                    report = await score_prompt(draft, key, True, specificity_prompt=SPECIFICITY_PROMPTS[name])
                    break
                except HTTPException as error:
                    if error.status_code != 429 or attempt:
                        raise
                    await asyncio.sleep(int((error.headers or {}).get("Retry-After", 60)))
            points = round(report["score"] * 100)
            passed = low <= points <= high
            hits[name] += passed
            row.append(f"{points}{'' if passed else '*'}")
        print(f"{label:<24} {f'{low}–{high}':>8}" + "".join(f"{s:>14}" for s in row), flush=True)
    print("Within target: " + ", ".join(f"{n} {v}/{len(CASES)}" for n, v in hits.items()))
    return all(count == len(CASES) for count in hits.values())


if __name__ == "__main__":
    variants = sys.argv[1:] or list(SPECIFICITY_PROMPTS)
    if not os.getenv("TYPESAFE_API_KEY") or any(v not in SPECIFICITY_PROMPTS for v in variants):
        sys.exit("Set TYPESAFE_API_KEY. Optional arguments: " + ", ".join(SPECIFICITY_PROMPTS))
    try:
        passed = asyncio.run(compare(os.environ["TYPESAFE_API_KEY"], variants))
    except HTTPException as error:
        sys.exit(f"Jev {error.status_code}: {error.detail}")
    sys.exit(0 if passed else 1)
