import asyncio
import json
import os
import sqlite3
import sys
import tempfile
import unittest
from datetime import datetime, timezone
from pathlib import Path
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "backend"))
from community import Contribution, community_lifespan, contribute, summary
from estimate_token.resources import resources


class ResourceProfileTest(unittest.TestCase):
    def test_reference_cases(self):
        for case in json.loads(Path(__file__).with_name("resource_cases.json").read_text()):
            impact = resources(case["input"], case["output"])
            for key, value in impact.items():
                self.assertAlmostEqual(value, case[key], places=12)

    def test_summary_recalculates_legacy_receipts(self):
        with tempfile.TemporaryDirectory() as tmp:
            db = str(Path(tmp) / "community.sqlite3")
            with patch.dict(os.environ, COMMUNITY_DATABASE_URL="", COMMUNITY_SQLITE_PATH=db, VERCEL=""):
                async def initialize():
                    async with community_lifespan(None):
                        pass
                asyncio.run(initialize())
                day = datetime.now(timezone.utc).date().isoformat()
                with sqlite3.connect(db) as conn:
                    conn.execute("INSERT INTO community_usage VALUES (?, ?, ?, ?, ?, ?, ?)",
                                 ("legacy", day, 100, 500, 4.6667, 4.5, 0.0007))
                report = summary(7)
                for key, value in resources(100, 500).items():
                    self.assertAlmostEqual(report["totals"][key], value)
                    self.assertAlmostEqual(report["daily"][-1][key], value)

    def test_completed_reply_replaces_prediction_across_retries(self):
        with tempfile.TemporaryDirectory() as tmp, patch.dict(
            os.environ, COMMUNITY_DATABASE_URL="", COMMUNITY_SQLITE_PATH=str(Path(tmp) / "usage.db"), VERCEL=""
        ):
            async def initialize():
                async with community_lifespan(None):
                    pass
            asyncio.run(initialize())
            forecast = Contribution(id="ba547f9d-cdba-4537-a767-ec582a710034", input=100,
                                    output=300, energy=0, water=0, cost=0)
            counted = forecast.model_copy(update={"output": 850, "reply_counted": True})
            for receipt in (forecast, counted, counted, forecast):
                contribute(receipt)
            totals = summary(1)["totals"]
            self.assertEqual(totals["prompts"], 1)
            self.assertEqual(totals["input"] + totals["output"], 950)
            for key, value in resources(100, 850).items():
                self.assertAlmostEqual(totals[key], value)
