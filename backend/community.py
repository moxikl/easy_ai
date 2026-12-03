"""Public totals from opt-in web, chat and coding-agent contributions."""
import os
import sqlite3
from contextlib import asynccontextmanager, contextmanager
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from typing import Literal
from uuid import UUID

from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel, ConfigDict, Field

from estimate_token.resources import PROFILE_ID, resources

router = APIRouter(prefix="/community")
SCHEMA = """CREATE TABLE IF NOT EXISTS community_usage (
    event_id TEXT PRIMARY KEY, day TEXT NOT NULL, input_tokens INTEGER NOT NULL,
    output_tokens INTEGER NOT NULL, energy DOUBLE PRECISION NOT NULL,
    water DOUBLE PRECISION NOT NULL, cost DOUBLE PRECISION NOT NULL
)"""


class Contribution(BaseModel):
    model_config = ConfigDict(extra="forbid")
    id: UUID
    reply_counted: bool = Field(default=False, strict=True)
    day: date | None = None
    input: int = Field(strict=True, ge=0, le=2_000_000)
    output: int = Field(strict=True, ge=0, le=10_000_000)
    energy: float = Field(ge=0, le=100_000, allow_inf_nan=False)
    water: float = Field(ge=0, le=100_000, allow_inf_nan=False)
    cost: float = Field(ge=0, le=100, allow_inf_nan=False)


class AgentUsage(BaseModel):
    model_config = ConfigDict(extra="forbid")
    id: UUID
    day: date
    agent: Literal["codex", "claude-code", "opencode"]
    input: int = Field(strict=True, ge=0, le=2_000_000_000)
    output: int = Field(strict=True, ge=0, le=2_000_000_000)


@contextmanager
def database():
    url = os.getenv("COMMUNITY_DATABASE_URL")
    if url:
        import psycopg
        conn = psycopg.connect(url, connect_timeout=5)
        param = "%s"
    elif os.getenv("VERCEL"):
        raise HTTPException(503, "Community storage needs a persistent database")
    else:
        conn = sqlite3.connect(os.getenv("COMMUNITY_SQLITE_PATH") or
                               str(Path(__file__).with_name("community.sqlite3")), timeout=5)
        param = "?"
    try:
        yield conn, param
        conn.commit()
    finally:
        conn.close()


@asynccontextmanager
async def community_lifespan(app):
    # Existing analyzer-only Vercel deployments can serve scoring without community storage.
    if os.getenv("VERCEL") and not os.getenv("COMMUNITY_DATABASE_URL"):
        yield
        return
    with database() as (conn, param):
        if param == "%s":
            # Serialize schema creation when multiple API workers start together.
            conn.execute("SELECT pg_advisory_xact_lock(87924751)")
        conn.execute(SCHEMA)
        conn.execute("""CREATE TABLE IF NOT EXISTS agent_usage (
            event_id TEXT PRIMARY KEY, day TEXT NOT NULL, agent TEXT NOT NULL,
            input_tokens INTEGER NOT NULL, output_tokens INTEGER NOT NULL)""")
        conn.execute("CREATE INDEX IF NOT EXISTS agent_usage_day ON agent_usage(day)")
        conn.execute("CREATE INDEX IF NOT EXISTS community_usage_day ON community_usage(day)")
    yield


def contribution_day(value):
    today = datetime.now(timezone.utc).date()
    recorded = value or today
    if recorded > today or recorded < today - timedelta(days=366):
        raise HTTPException(422, "Contribution date outside supported range")
    return recorded.isoformat()


@router.post("/agent-usage", status_code=204)
def record_agent(event: AgentUsage):
    day = contribution_day(event.day)
    with database() as (conn, param):
        conn.execute("INSERT INTO agent_usage (event_id, day, agent, input_tokens, output_tokens) VALUES (" +
                     ",".join([param] * 5) + ") ON CONFLICT(event_id) DO NOTHING",
                     (str(event.id), day, event.agent, event.input, event.output))


@router.post("/contributions", status_code=204)
def contribute(event: Contribution):
    day = contribution_day(event.day)
    impact = resources(event.input, event.output)
    with database() as (conn, param):
        conflict = """DO UPDATE SET output_tokens = excluded.output_tokens, energy = excluded.energy,
                      water = excluded.water, cost = excluded.cost
                      WHERE community_usage.day = excluded.day AND community_usage.input_tokens = excluded.input_tokens"""
        conn.execute("INSERT INTO community_usage VALUES (" + ",".join([param]*7) +
                     ") ON CONFLICT(event_id) " + (conflict if event.reply_counted else "DO NOTHING"),
                     (str(event.id), day, event.input, event.output, impact["energy"], impact["water"], impact["cost"]))


@router.get("/summary")
def summary(days: int = Query(30, ge=1, le=365)):
    today = datetime.now(timezone.utc).date()
    start = today - timedelta(days=days-1)
    keys = ("prompts", "input", "output", "energy", "water", "cost", "co2_kg", "searches_2009")
    with database() as (conn, param):
        rows = conn.execute(f"""SELECT day, COUNT(*), SUM(input_tokens), SUM(output_tokens) FROM community_usage
                    WHERE day BETWEEN {param} AND {param} GROUP BY day ORDER BY day""",
                            (start.isoformat(), today.isoformat())).fetchall()
        agent_rows = conn.execute(f"""SELECT day, agent, SUM(input_tokens), SUM(output_tokens)
                    FROM agent_usage WHERE day BETWEEN {param} AND {param} GROUP BY day, agent""",
                                  (start.isoformat(), today.isoformat())).fetchall()
    daily = {}
    for i in range(days):
        day = (start + timedelta(days=i)).isoformat()
        daily[day] = dict.fromkeys((*keys, "agent_input", "agent_output"), 0)
    # Reprice historical receipts from counts so older profiles cannot inflate totals.
    for day, prompts, inputs, outputs in rows:
        daily[day].update(prompts=prompts, input=inputs, output=outputs, **resources(int(inputs), int(outputs)))
    by_agent = {}
    for day, agent, inputs, outputs in agent_rows:
        daily[day]["agent_input"] += inputs
        daily[day]["agent_output"] += outputs
        by_agent[agent] = by_agent.get(agent, 0) + inputs + outputs
    totals = {key: sum(row[key] for row in daily.values()) for key in next(iter(daily.values()))}
    return {"profile_id": PROFILE_ID, "days": days, "totals": totals, "agent_tokens": by_agent,
            "daily": [{"day": day, **row} for day, row in daily.items()]}
