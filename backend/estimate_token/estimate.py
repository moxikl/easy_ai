import re
import spacy
import tiktoken
from dataclasses import dataclass, field
from datetime import datetime
from enum import Enum

from .resources import PROFILE_ID, resources

_nlp = spacy.load("en_core_web_sm")


class TaskType(Enum):
    """(min_multiplier, max_multiplier) — output/input token oranı tahmini"""
    QUESTION_ANSWER  = (0.5, 1.5)
    SUMMARIZATION    = (0.2, 0.4)
    CODE_GENERATION  = (1.0, 3.0)
    CREATIVE_WRITING = (2.0, 5.0)
    TRANSLATION      = (0.9, 1.1)
    ANALYSIS         = (1.0, 2.0)
    UNCLASSIFIED     = (1.0, 1.0)


def estimate_output_tokens(input_tokens: int, task_type: TaskType) -> int:
    low, high = task_type.value
    return round(input_tokens * (low + high) / 2)


TASK_SIGNALS: dict = {
    TaskType.CODE_GENERATION: {
        "verbs":  {"write", "code", "implement", "build", "create", "develop",
                   "generate", "debug", "fix", "refactor", "program", "script"},
        "nouns":  {"function", "class", "algorithm", "bug", "error", "api",
                   "loop", "array", "variable", "module", "script", "code",
                   "test", "snippet", "method", "parameter"},
        "score":  {"verb": 3, "noun": 2},
    },
    TaskType.SUMMARIZATION: {
        "verbs":  {"summarize", "shorten", "condense", "outline", "brief",
                   "recap", "digest", "compress", "reduce"},
        "nouns":  {"summary", "overview", "gist", "highlight", "abstract",
                   "digest", "tldr"},
        "score":  {"verb": 3, "noun": 2},
    },
    TaskType.TRANSLATION: {
        "verbs":  {"translate", "convert", "render", "localize", "interpret"},
        "nouns":  {"translation", "language", "french", "spanish", "german",
                   "turkish", "japanese", "chinese", "english", "arabic",
                   "portuguese", "italian", "russian"},
        "score":  {"verb": 4, "noun": 2},
    },
    TaskType.CREATIVE_WRITING: {
        "verbs":  {"write", "create", "compose", "draft", "craft", "tell",
                   "narrate", "imagine", "invent", "produce"},
        "nouns":  {"story", "poem", "essay", "article", "blog", "novel",
                   "fiction", "narrative", "plot", "character", "scene",
                   "dialogue", "script", "song", "letter"},
        "score":  {"verb": 2, "noun": 3},
    },
    TaskType.ANALYSIS: {
        "verbs":  {"analyze", "compare", "evaluate", "assess", "examine",
                   "investigate", "review", "critique", "study", "explore",
                   "measure", "interpret", "diagnose"},
        "nouns":  {"analysis", "comparison", "evaluation", "difference",
                   "similarity", "pattern", "trend", "insight", "metric",
                   "performance", "result", "data", "report"},
        "score":  {"verb": 3, "noun": 2},
    },
    TaskType.QUESTION_ANSWER: {
        "verbs":  {"explain", "describe", "define", "tell", "show", "help",
                   "clarify", "elaborate", "teach", "answer"},
        "nouns":  {"explanation", "definition", "concept", "meaning",
                   "reason", "example", "detail", "information"},
        "score":  {"verb": 2, "noun": 1},
    },
}


# Common Russian instructions and inflected subjects. An explicit action takes
# precedence over a subject mentioned in the material (e.g. "переведи рассказ").
RUSSIAN_SIGNALS = {
    TaskType.CODE_GENERATION: (
        r"реализу\w*|запрограммиру\w*|отрефактор\w*|отла(?:дь|дить)\w*",
        r"функци\w*|код(?:а|ом|е)?|скрипт\w*|алгоритм\w*|программ[ауые]|массив\w*",
    ),
    TaskType.SUMMARIZATION: (
        r"сократ\w*|резюмиру\w*|обобщи\w*|перескаж\w*|подытож\w*",
        r"резюме|конспект\w*|выжимк\w*|тезис\w*|кратк\w*\s+содержани\w*",
    ),
    TaskType.TRANSLATION: (r"перевед\w*|перевест\w*", r"перевод\w*"),
    TaskType.CREATIVE_WRITING: (
        r"сочин\w*|придум\w*",
        r"рассказ(?:а|ом|е|ы)?|истори[яюи]|стих\w*|сказк\w*|сценари\w*|письм\w*",
    ),
    TaskType.ANALYSIS: (
        r"проанализиру\w*|анализиру\w*|сравни\w*|сопостав\w*|оцени\w*",
        r"анализ\w*|сравнени\w*|различи\w*",
    ),
    TaskType.QUESTION_ANSWER: (
        r"объясни\w*|поясни\w*|ответь\w*|расскажи(?:те)?\s+(?:мне\s+)?(?:о|как|почему)",
        r"почему|зачем|когда|что\s+такое",
    ),
}


def detect_task_type(prompt: str) -> tuple:
    russian_task = None
    words = prompt.casefold()
    cyrillic = re.search(r"[а-яё]", words)
    if cyrillic:
        russian_scores = {
            task: 4 * bool(re.search(rf"\b(?:{action})\b", words))
                  + bool(re.search(rf"\b(?:{subject})\b", words))
            for task, (action, subject) in RUSSIAN_SIGNALS.items()
        }
        best = max(russian_scores, key=russian_scores.get)
        if russian_scores[best]:
            russian_task = best, russian_scores
            # A leading English instruction can introduce quoted Russian source text.
            if not re.search(r"[a-z]", words[:cyrillic.start()]):
                return russian_task
    doc = _nlp(prompt.lower())

    verb_lemmas = {
        token.lemma_ for token in doc
        if token.pos_ in ("VERB", "AUX") and not token.is_stop
    }
    noun_lemmas = {
        token.lemma_ for token in doc
        if token.pos_ in ("NOUN", "PROPN") and not token.is_stop
    }
    wh_lemmas = {
        token.lemma_ for token in doc
        if token.tag_ in ("WDT", "WP", "WRB")
    }

    scores: dict = {}
    for task, signals in TASK_SIGNALS.items():
        matched_verbs = verb_lemmas & signals["verbs"]
        matched_nouns = noun_lemmas & signals["nouns"]
        wh_bonus = len(wh_lemmas) * 1.5 if task == TaskType.QUESTION_ANSWER else 0
        scores[task] = (
            len(matched_verbs) * signals["score"]["verb"]
            + len(matched_nouns) * signals["score"]["noun"]
            + wh_bonus
        )

    best_task = max(scores, key=lambda t: scores[t])
    if scores[best_task] == 0:
        return russian_task or (TaskType.UNCLASSIFIED, scores)

    return best_task, scores


@dataclass(frozen=True)
class AIResourceResponseDTO:
    model_id:      str
    task_type:     str
    task_scores:   dict

    tokens_in:     int
    tokens_out:    int
    total_tokens:  int

    ewk_wh:        float
    joule_total:   float

    water_liters:  float
    costs_euro:    float

    co2_kg:        float
    searches_2009: float

    timestamp:     str = field(default_factory=lambda: datetime.now().isoformat())


def calculate_ewk_dto(
    prompt:    str,
    output_tokens: int | None = None,
) -> AIResourceResponseDTO:
    task_type, scores = detect_task_type(prompt)

    encoding = tiktoken.encoding_for_model("gpt-4o")
    t_in  = len(encoding.encode_ordinary(prompt))
    t_out = estimate_output_tokens(t_in, task_type) if output_tokens is None else output_tokens
    total = t_in + t_out

    impact = resources(t_in, t_out)

    return AIResourceResponseDTO(
        model_id     = PROFILE_ID,
        task_type    = task_type.name,
        task_scores  = {t.name: round(s, 2) for t, s in scores.items()},
        tokens_in    = t_in,
        tokens_out   = t_out,
        total_tokens = total,
        ewk_wh       = impact["energy"],
        joule_total  = impact["energy"] * 3600,
        water_liters = impact["water"],
        costs_euro   = impact["cost"],
        co2_kg       = impact["co2_kg"],
        searches_2009 = impact["searches_2009"],
    )
