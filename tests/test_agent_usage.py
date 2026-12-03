"""Regression cases for each supported export and repeated contributions."""
import asyncio
import importlib.util
import json
import os
import tempfile
import unittest
from datetime import datetime, timezone
from pathlib import Path
from unittest.mock import patch
import sys

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'backend'))
from community import AgentUsage, community_lifespan, record_agent, summary

spec = importlib.util.spec_from_file_location('impact', ROOT / 'frontend/skills/easyai-impact/scripts/impact.py')
impact = importlib.util.module_from_spec(spec)
spec.loader.exec_module(impact)


class UsageTest(unittest.TestCase):
    def test_standalone_skill_matches_analyzer_profile(self):
        for case in json.loads((ROOT / "tests/resource_cases.json").read_text()):
            with self.subTest(case=case):
                estimate = impact.resource_estimate(case["input"], case["output"])
                for key in ("energy", "water", "co2_kg", "cost", "searches_2009"):
                    self.assertAlmostEqual(estimate[key], case[key], places=12)

    def test_exports_and_idempotent_delivery(self):
        day = datetime.now(timezone.utc).date().isoformat()
        codex = '\n'.join(map(json.dumps, [
            {'type': 'thread.started', 'thread_id': 'example'},
            {'type': 'turn.completed', 'usage': {'input_tokens': 100, 'cached_input_tokens': 80, 'output_tokens': 5}},
        ]))
        claude = json.dumps({'type': 'result', 'uuid': 'result-id', 'usage': {
            'input_tokens': 5, 'output_tokens': 10, 'cache_read_input_tokens': 22, 'cache_creation_input_tokens': 3}})
        opencode = json.dumps({'messages': [
            {'type': 'user', 'text': 'This stays local'},
            {'type': 'assistant', 'id': 'example-msg', 'tokens': {
                'input': 3, 'output': 4, 'reasoning': 2, 'cache': {'read': 11, 'write': 0}}}]})
        with tempfile.TemporaryDirectory() as temp, patch.dict(os.environ, {
            'COMMUNITY_DATABASE_URL': '', 'COMMUNITY_SQLITE_PATH': str(Path(temp) / 'test.db'), 'VERCEL': ''}):
            async def initialize():
                async with community_lifespan(None):
                    pass
            asyncio.run(initialize())
            for agent, content in [('codex', codex), ('claude-code', claude), ('opencode', opencode)]:
                path = Path(temp) / agent
                path.write_text(content)
                for _ in range(2):
                    for row in impact.read_export(agent, path, day):
                        self.assertEqual(set(row), {'agent', 'day', 'id', 'input', 'output'})
                        record_agent(AgentUsage(**row))
            report = summary(7)
            self.assertEqual(report['agent_tokens'], {'codex': 105, 'claude-code': 40, 'opencode': 20})
            self.assertEqual(report['totals']['agent_output'], 21)
            self.assertEqual(report['totals']['agent_input'], 144)
            self.assertEqual(report['daily'][-1]['agent_input'], 144)
            self.assertEqual(report['totals']['energy'], 0)
            self.assertEqual(report['totals']['prompts'], 0)
