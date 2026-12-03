import sys
import unittest
from pathlib import Path

from fastapi.testclient import TestClient

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "backend"))
from server import app


class ReplyForecastTest(unittest.TestCase):
    def test_classification_through_analyze(self):
        examples = [
            ("Write a Python function to sort an array.", "CODE_GENERATION", 2),
            ("Напиши функцию сортировки массива на Python.", "CODE_GENERATION", 2),
            ("Переведи этот рассказ на английский.", "TRANSLATION", 1),
            ("Translate the Russian word «рассказ» into English.", "TRANSLATION", 1),
            ("Summarize this article: напиши функцию сортировки.", "SUMMARIZATION", 0.3),
            ("Переведи: Write a short story in English.", "TRANSLATION", 1),
            ("Кратко перескажи рассказ.", "SUMMARIZATION", 0.3),
            ("Сочини сказку про лису.", "CREATIVE_WRITING", 3.5),
            ("Расскажи сказку про лису.", "CREATIVE_WRITING", 3.5),
            ("Сравни две функции.", "ANALYSIS", 1.5),
            ("Что такое бит?", "QUESTION_ANSWER", 1),
            ("こんにちは。", "UNCLASSIFIED", 1),
        ]
        client = TestClient(app)
        self.addCleanup(client.close)
        for prompt, task, ratio in examples:
            with self.subTest(prompt=prompt):
                response = client.post("/analyze", json={"prompt": prompt})
                self.assertEqual(response.status_code, 200)
                data = response.json()
                self.assertEqual(data["task_type"], task)
                self.assertEqual(data["tokens_out"], round(data["tokens_in"] * ratio))
        for length in (0, 100):
            report = client.post("/analyze", json={"prompt": "こんにちは。", "output_tokens": length})
            self.assertEqual(report.json()["tokens_out"], length)
