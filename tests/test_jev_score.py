import os
import sys
import unittest
from pathlib import Path
from unittest.mock import AsyncMock, patch

import httpx
from fastapi.testclient import TestClient

test_dir = Path(__file__).resolve().parent
sys.path[:0] = [str(test_dir), str(test_dir.parent / "backend")]
import jev
from server import app
from jev_calibration import CASES


class JevScoreTest(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app, headers={"Authorization": "Bearer test-user"})
        self.addCleanup(self.client.close)
        self.addCleanup(jev.recent_calls.clear)

    def test_decisions_to_score(self):
        cases = [
            ("Сколько будет 2+2?", ("clear", "clear", "clear"), .9, "Excellent", 0),
            ("Summarize [paste article]", ("clear", "missing", "clear"), 0.4, "Low", 1),
            ("Edit this", ("partial", "partial", "partial"), 0.5, "Average", 3),
            ("...", ("missing", "clear", "clear"), 0, "Very Low", 1),
        ]
        for prompt, choices, score, label, tip_count in cases:
            with self.subTest(prompt=prompt):
                answers = {name: {"choice": value} for name, value in zip(("goal", "inputs", "result"), choices)}
                answers["focus"] = {"choice": "directed"}
                answers["specificity"] = {"choice": "precise"}
                with patch("jev.httpx.AsyncClient.post", new_callable=AsyncMock,
                           return_value=httpx.Response(200, json={"answers": answers})) as post:
                    response = self.client.post("/score", json={"prompt": prompt})
                self.assertEqual(response.status_code, 200)
                post.assert_awaited_once()
                self.assertEqual(post.await_args.kwargs["headers"]["Authorization"], "Bearer test-user")
                payload = post.await_args.kwargs["json"]
                self.assertEqual(payload["state"], {"prompt": prompt})
                self.assertEqual(set(payload["questions"]), set(answers))
                data = response.json()
                self.assertEqual((data["score"], data["label"], len(data["tips"])), (score, label, tip_count))

    def test_paid_review_limit_is_per_key_and_expires(self):
        answers = {k: {"choice": v} for k, v in
                   {"goal": "clear", "inputs": "clear", "result": "clear", "focus": "directed",
                    "specificity": "precise"}.items()}
        with patch("jev.monotonic", return_value=100) as clock, patch(
            "jev.httpx.AsyncClient.post", new_callable=AsyncMock,
            return_value=httpx.Response(200, json={"answers": answers}),
        ) as upstream:
            for _ in range(30):
                jev.reserve_review("test-user")
            limited = self.client.post("/score", json={"prompt": "Explain bits"})
            self.assertEqual(limited.status_code, 429)
            self.assertEqual(limited.headers["Retry-After"], "60")
            upstream.assert_not_awaited()
            other = self.client.post("/score", headers={"Authorization": "Bearer other-user"},
                                     json={"prompt": "Explain bits"})
            self.assertEqual(other.status_code, 200)
            clock.return_value = 160
            self.assertEqual(self.client.post("/score", json={"prompt": "Explain bits"}).status_code, 200)
            self.assertEqual(len(jev.recent_calls), 1)
            self.assertNotIn("test-user", repr(jev.recent_calls))

    def test_draft_report_scores_and_explains_fit_in_one_call(self):
        answers = {name: {"choice": "clear"} for name in ("goal", "inputs", "result")}
        answers["focus"] = {"choice": "directed"}
        answers["specificity"] = {"choice": "precise"}
        answers["fit"] = {"choice": "calculator"}
        with patch("jev.httpx.AsyncClient.post",
                new_callable=AsyncMock, return_value=httpx.Response(200, json={"answers": answers})) as post:
            response = self.client.post("/score", json={"prompt": "Calculate 2+2", "include_feedback": True})
        post.assert_awaited_once()
        self.assertEqual(response.status_code, 200)
        report = response.json()
        self.assertEqual(report["score"], .9)
        self.assertEqual(report["tips"], [])
        self.assertEqual(len(report["findings"]), 5)
        self.assertEqual(report["findings"][-1]["finding"], jev.FIT["calculator"])

    def test_extension_and_website_apply_the_same_goal_criterion(self):
        prompt = "make a pretty long text about the apple boy"
        for goal, expected in (("clear", "clear"), ("partial", "vague"), ("missing", "missing")):
            answers = {k: {"choice": v} for k, v in
                       {"goal": goal, "inputs": "clear", "result": "partial", "fit": "ai",
                        "focus": "directed", "specificity": "subject_only"}.items()}
            with self.subTest(goal=goal), patch(
                "jev.httpx.AsyncClient.post", new_callable=AsyncMock,
                return_value=httpx.Response(200, json={"answers": answers}),
            ) as post:
                site = self.client.post("/score", json={"prompt": prompt, "include_feedback": True})
                panel = self.client.post("/review", json={"mode": "prompt", "text": prompt})
                self.assertEqual((site.status_code, panel.status_code), (200, 200))
                self.assertEqual(post.await_count, 2)
                self.assertEqual(post.await_args_list[0].kwargs["json"], post.await_args_list[1].kwargs["json"])
                clarity = next(f for f in panel.json()["findings"] if f["criterion"] == "clarity")
                self.assertEqual(clarity["choice"], expected)
                self.assertEqual(clarity["finding"], site.json()["findings"][0]["finding"])
                self.assertEqual(panel.json()["score"], site.json()["score"])

    def test_first_suggestion_prioritizes_blockers_and_excludes_tool_fit(self):
        cases = [
            ("clear", "clear", "clear", "calculator", 1, "Ready to send"),
            ("clear", "clear", "clear", "human", 1, "Ready to send"),
            ("partial", "missing", "clear", "ai", .4, "Include the source"),
            ("clear", "partial", "conflict", "ai", .4, "Resolve the conflict"),
            ("clear", "clear", "partial", "ai", .85, "Clarify the output"),
            ("missing", "missing", "missing", "unclear", 0, "State the task"),
        ]
        for goal, inputs, output, fit, score, title in cases:
            choices = dict(goal=goal, inputs=inputs, result=output, fit=fit, focus="directed", specificity="detailed")
            with self.subTest(choices=choices), patch("jev.decide", new_callable=AsyncMock,
                                                      return_value=(choices, 700)) as decide:
                data = self.client.post("/review", json={"mode": "prompt", "text": "Test draft"}).json()
                decide.assert_awaited_once()
                self.assertEqual((data["score"], data["verdict"]["title"]), (score, title))
                if data["tips"]:
                    self.assertEqual(data["tips"][0], data["verdict"]["detail"])
                findings = {f["criterion"]: f["choice"] for f in data["findings"]}
                self.assertEqual((findings["result"], findings["fit"]), (output, fit))
                parts = [f for f in data["findings"] if "earned" in f]
                self.assertEqual(sum(f["possible"] for f in parts), 100)
                if sum(f["earned"] for f in parts) > score * 100:
                    self.assertTrue(data["score_note"])

    def test_standalone_number_skips_inference_but_arithmetic_and_chat_reach_jev(self):
        with patch("jev.decide", new_callable=AsyncMock) as decide:
            for number in ("1", " ١ ", "-3.5"):
                report = self.client.post("/score", json={"prompt": number}).json()
                panel = self.client.post("/review", json={"mode": "prompt", "text": number}).json()
                self.assertEqual((report["scorer"], report["score"]), ("rules", 0))
                self.assertEqual(report["verdict"], panel["verdict"])
                self.assertTrue(report["tips"])
            decide.assert_not_awaited()
            decide.return_value = (dict(goal="clear", inputs="clear", result="clear", focus="directed", specificity="precise"), 400)
            self.assertEqual(self.client.post("/score", json={"prompt": "1+1"}).json()["score"], .9)
            decide.return_value = (dict(clarity="clear", fit="ai", outcome="partial"), 400)
            self.assertEqual(self.client.post("/review", json={"text": "1", "mode": "session"}).json()["mode"], "session")
            self.assertEqual(decide.await_count, 2)

    def test_competing_explanations_reduce_goal_credit_once(self):
        for focus, expected in (("unspecified_layer", 0.8), ("directed", 1.0)):
            choices = dict(goal="clear", inputs="clear", result="clear", fit="ai", focus=focus, specificity="detailed")
            with self.subTest(focus=focus), patch("jev.decide", new_callable=AsyncMock,
                                                  return_value=(choices, 700)) as decide:
                data = self.client.post("/review", json={"text": "Explain the system", "mode": "prompt"}).json()
                self.assertEqual(data["score"], expected)
                if focus == "unspecified_layer":
                    self.assertEqual(data["verdict"]["title"], "Choose the angle")
                    self.assertEqual(data["findings"][0]["earned"], 20)
                    self.assertEqual(len(data["tips"]), 1)
                decide.assert_awaited_once()

    @unittest.skipUnless(os.getenv("EASYAI_LIVE_JEV") == "1", "opt-in live Jev calibration")
    def test_live_prompt_contrasts(self):
        # Real classification can drift independently of deterministic scoring and mocked decisions.
        cases = [
            ("1", 0, 0),
            ("а вот как вот эти работают 1 и нолики в компутере, я не помню особо", .4, .85),
            ("Объясни на примере числа 5, как записывают числа нулями и единицами.", .75, .95),
            ("How do those zeroes and ones in a computer work again?", .4, .85),
            ("Give me a quick overview of how computers use bits.", .75, .95),
            ("Write a long story about a child who lives inside a clock. Surprise me.", .75, .95),
            ("Which one should I buy?", 0, .8),
        ]
        cases.extend((draft, low / 100, high / 100) for _, draft, low, high in CASES)
        self.client.headers["Authorization"] = "Bearer " + os.environ["TYPESAFE_API_KEY"]
        for prompt, minimum, maximum in cases:
            with self.subTest(prompt=prompt):
                response = self.client.post("/review", json={"text": prompt, "mode": "prompt"})
                self.assertEqual(response.status_code, 200, response.text)
                data = response.json()
                self.assertLessEqual(minimum, data["score"], data["verdict"])
                self.assertLessEqual(data["score"], maximum, data["verdict"])
                if maximum <= .85:
                    self.assertTrue(data["tips"])

    def test_specificity_limits_even_when_all_readiness_checks_pass(self):
        cases = (("bare", 30), ("subject_only", 55), ("guided", 75), ("precise", 90), ("detailed", 100))
        for tier, ceiling in cases:
            choices = dict(goal="clear", inputs="clear", result="clear", focus="directed", specificity=tier)
            with self.subTest(tier=tier), patch("jev.decide", new_callable=AsyncMock, return_value=(choices, 700)):
                data = self.client.post("/score", json={"prompt": "A test draft"}).json()
                self.assertEqual(round(data["score"] * 100), ceiling)
                if ceiling < 100:
                    self.assertIn(f"{ceiling}/100", data["score_note"])
                if ceiling <= 75:
                    self.assertEqual(data["tips"][0], data["verdict"]["detail"])
                    self.assertEqual(data["verdict"]["tone"], "open")
                else:
                    self.assertEqual(data["tips"], [])

    def test_unavailable_or_incomplete_jev(self):
        with patch("jev.httpx.AsyncClient.post",
                new_callable=AsyncMock, return_value=httpx.Response(200, json={"answers": {}})):
            self.assertEqual(self.client.post("/score", json={"prompt": "Hello"}).status_code, 502)
        self.assertEqual(self.client.post("/score", json={"prompt": "  "}).status_code, 422)

    def test_requires_personal_key_even_when_server_has_one(self):
        with TestClient(app) as anonymous, patch.dict(os.environ, TYPESAFE_API_KEY="legacy-key"):
            for path, body in [("/score", {"prompt": "1"}), ("/review", {"text": "Draft", "mode": "prompt"}),
                               ("/jev/connection", {})]:
                self.assertEqual(anonymous.post(path, json=body).status_code, 401)

    def test_connection_checks_access_without_inference(self):
        with patch("jev.httpx.AsyncClient.get", new_callable=AsyncMock) as models, patch("jev.decide") as decide:
            for status, body, expected in [
                (200, {"models": [{"name": "jev-latest"}]}, 200),
                (200, {"models": [{"name": jev.MODEL}]}, 200), (200, {"models": []}, 403),
                (401, {}, 401), (402, {}, 402), (429, {}, 429),
            ]:
                models.return_value = httpx.Response(status, json=body)
                reply = self.client.post("/jev/connection")
                self.assertEqual(reply.status_code, expected)
                self.assertNotIn("test-user", reply.text)
                self.assertEqual(models.await_args.kwargs["headers"], {"Authorization": "Bearer test-user"})
            decide.assert_not_called()
