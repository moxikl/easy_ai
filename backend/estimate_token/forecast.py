"""Rule-based reply length forecasts for English and Russian prompts."""

import re
from enum import Enum

import spacy

_nlp = spacy.load("en_core_web_sm")


class TaskType(Enum):
    """Expected range of output-to-input token ratios by task."""

    QUESTION_ANSWER = (0.5, 1.5)
    SUMMARIZATION = (0.2, 0.4)
    CODE_GENERATION = (1.0, 3.0)
    CREATIVE_WRITING = (2.0, 5.0)
    TRANSLATION = (0.9, 1.1)
    ANALYSIS = (1.0, 2.0)
    UNCLASSIFIED = (1.0, 1.0)


def estimate_output_tokens(input_tokens: int, task_type: TaskType) -> int:
    low, high = task_type.value
    return round(input_tokens * (low + high) / 2)


ENGLISH_SIGNALS = {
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


def score_russian(text: str) -> dict[TaskType, float]:
    return {
        task: 4 * bool(re.search(rf"\b(?:{action})\b", text))
        + bool(re.search(rf"\b(?:{subject})\b", text))
        for task, (action, subject) in RUSSIAN_SIGNALS.items()
    }


def score_english(prompt: str) -> dict[TaskType, float]:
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

    scores = {}
    for task, signals in ENGLISH_SIGNALS.items():
        matched_verbs = verb_lemmas & signals["verbs"]
        matched_nouns = noun_lemmas & signals["nouns"]
        wh_bonus = len(wh_lemmas) * 1.5 if task == TaskType.QUESTION_ANSWER else 0
        scores[task] = (
            len(matched_verbs) * signals["score"]["verb"]
            + len(matched_nouns) * signals["score"]["noun"]
            + wh_bonus
        )

    return scores


def detect_task_type(prompt: str) -> tuple[TaskType, dict[TaskType, float]]:
    text = prompt.casefold()
    cyrillic = re.search(r"[а-яё]", text)
    russian_result = None
    if cyrillic:
        scores = score_russian(text)
        task = max(scores, key=scores.get)
        if scores[task]:
            russian_result = task, scores
            # A leading English instruction can introduce quoted Russian source text.
            if not re.search(r"[a-z]", text[:cyrillic.start()]):
                return russian_result

    scores = score_english(prompt)
    task = max(scores, key=scores.get)
    if scores[task]:
        return task, scores
    return russian_result or (TaskType.UNCLASSIFIED, scores)
