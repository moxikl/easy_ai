from typing import Annotated

from fastapi import Depends, FastAPI, Response
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field, StringConstraints

from community import community_lifespan, router as community_router
from contact import router as contact_router
from estimate_token.estimate import calculate_ewk_dto
from jev import personal_key, router as jev_router, score_prompt

app = FastAPI(lifespan=community_lifespan)
app.include_router(community_router)
app.include_router(contact_router)
app.include_router(jev_router)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["https://easyai-prompt-analyzer.vercel.app"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


class PromptRequest(BaseModel):
    prompt: str


class AnalyzeRequest(PromptRequest):
    output_tokens: int | None = Field(default=None, strict=True, ge=0, le=10_000_000)


class ScoreRequest(PromptRequest):
    prompt: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=24_000)]
    include_feedback: bool = False


@app.get("/")
def read_root():
    return {"Hello": "World"}


@app.get("/health")
def health_check(response: Response):
    response.headers["Cache-Control"] = "no-store"
    return {"status": "ok", "api_version": 2}


@app.post("/score")
async def score_endpoint(body: ScoreRequest, response: Response, key: str = Depends(personal_key)):
    response.headers["Cache-Control"] = "no-store"
    return await score_prompt(body.prompt, key, include_feedback=body.include_feedback)


@app.post("/analyze")
def analyze(body: AnalyzeRequest):
    return calculate_ewk_dto(body.prompt, output_tokens=body.output_tokens)
