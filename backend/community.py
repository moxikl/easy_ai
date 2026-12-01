"""Public totals from opt-in extension submissions. No prompt or user columns."""
import os
import sqlite3
from contextlib import contextmanager
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from uuid import UUID

from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel, ConfigDict, Field

router = APIRouter(prefix="/community")
SCHEMA = """CREATE TABLE IF NOT EXISTS community_usage (
    event_id TEXT PRIMARY KEY, day TEXT NOT NULL, input_tokens INTEGER NOT NULL,
    output_tokens INTEGER NOT NULL, energy DOUBLE PRECISION NOT NULL,
    water DOUBLE PRECISION NOT NULL, cost DOUBLE PRECISION NOT NULL
)"""


class Contribution(BaseModel):
    model_config = ConfigDict(extra="forbid")
    id: UUID
    day: date | None = None
    input: int = Field(strict=True, ge=0, le=2_000_000)
    output: int = Field(strict=True, ge=0, le=10_000_000)
    energy: float = Field(ge=0, le=100_000, allow_inf_nan=False)
    water: float = Field(ge=0, le=100_000, allow_inf_nan=False)
    cost: float = Field(ge=0, le=100, allow_inf_nan=False)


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
        conn.execute(SCHEMA)
        conn.execute("CREATE INDEX IF NOT EXISTS community_usage_day ON community_usage(day)")
        yield conn, param
        conn.commit()
    finally:
        conn.close()


@router.post("/contributions", status_code=204)
def contribute(event: Contribution):
    today = datetime.now(timezone.utc).date()
    recorded = event.day or today
    if recorded > today or recorded < today - timedelta(days=366):
        raise HTTPException(422, "Contribution date outside supported range")
    day = recorded.isoformat()
    with database() as (conn, param):
        conn.execute("INSERT INTO community_usage VALUES (" + ",".join([param]*7) +
                     ") ON CONFLICT(event_id) DO NOTHING",
                     (str(event.id), day, event.input, event.output, event.energy, event.water, event.cost))


@router.get("/summary")
def summary(days: int = Query(30, ge=1, le=365)):
    today = datetime.now(timezone.utc).date()
    start = today - timedelta(days=days-1)
    keys = ("prompts", "input", "output", "energy", "water", "cost")
    with database() as (conn, param):
        rows = conn.execute(f"""SELECT day, COUNT(*), SUM(input_tokens), SUM(output_tokens),
                    SUM(energy), SUM(water), SUM(cost) FROM community_usage
                    WHERE day >= {param} GROUP BY day ORDER BY day""", (start.isoformat(),)).fetchall()
    daily = {r[0]: dict(zip(keys, r[1:])) for r in rows}
    return {"days": days, "totals": {k: sum(row[k] for row in daily.values()) for k in keys},
            "daily": [{"day": day, **daily.get(day, dict.fromkeys(keys, 0))}
                      for day in ((start+timedelta(days=i)).isoformat() for i in range(days))]}
