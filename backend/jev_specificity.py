"""Alternative System One instructions for the draft specificity decision."""

# The choices and score ceilings stay fixed so the calibration compares instructions alone.
SPECIFICITY_PROMPTS = {
    "evidence": (
        "Find the subject, the intended deliverable, and concrete details the writer supplied that "
        "change what a successful answer looks like. Classify the draft from that evidence. An action "
        "and a medium with nothing to depict are bare. A topic or names alone give only a subject. "
        "A meaningful direction can guide the work. Choose precise for a self-contained question or "
        "operation with a natural answer, even in a few words. Choose detailed only when several "
        "independent details together define the intended result and its important requirements."
    ),
    "examples": (
        "Match the draft to the closest example by how specifically the user defines success. "
        "'Write something' is bare. 'Write about a lighthouse' is subject_only. 'Write a ghost "
        "story set in a deserted lighthouse' is guided. 'What is an isotope?' and 'Convert 12 "
        "inches to cm' are precise because they fully specify small tasks. "
        "'Write a 100-word ghost story for 10-year-olds, set in a deserted lighthouse during a "
        "power cut. End with the keeper discovering who rang the bell' is detailed. Transfer "
        "the distinctions to images, explanations, code, and other tasks in any language. A single "
        "clear operation on supplied material is also precise. Treat choices expressly left to the "
        "assistant as settled when the user has already given the work a direction."
    ),
    "assumptions": (
        "Imagine two competent assistants working independently. What important decisions would "
        "both have to invent? If even the subject is open, choose bare. If they share only a topic, "
        "choose subject_only. If they share some substantive direction but could produce materially "
        "different results on the essentials, choose guided. A bounded operation or question that "
        "both could answer directly is precise. Choose detailed only when multiple concrete, "
        "independent requirements in the draft would make both results recognizable as the same brief."
    ),
}

SPECIFICITY_CRITERIA = {
    "bare": "Only a generic action or medium is requested. The subject or task itself is absent.",
    "subject_only": "The draft supplies a topic, object or names, but little direction about the intended work.",
    "guided": "The subject and a meaningful direction are present. Important choices about the result are still open.",
    "precise": "A self-contained question, definition, calculation or bounded task has a clear answer, or the writer explicitly delegates the remaining choices.",
    "detailed": "Multiple relevant specifics ground the task and define a recognizable successful deliverable.",
}

SPECIFICITY_LIMITS = {
    "bare": (30, "Name the subject", "Say what the result should be about or show."),
    "subject_only": (55, "Give the subject some direction",
                     "Add what you want the answer to say, do, or show about your subject."),
    "guided": (75, "Describe the intended result",
               "Add a detail that would help you choose between two plausible results."),
    "precise": (90, None, None),
    "detailed": (100, None, None),
}
