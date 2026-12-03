"""Standalone collection service for deployments using a separate analysis API."""
from fastapi import FastAPI

from community import community_lifespan, router

app = FastAPI(lifespan=community_lifespan, title="EasyAI community usage")
app.include_router(router)
