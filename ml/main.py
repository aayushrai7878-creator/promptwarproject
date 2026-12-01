"""FastAPI ML service for multilingual grievance clustering and root-cause summaries."""

from pathlib import Path
from dotenv import load_dotenv
from fastapi import FastAPI
from pydantic import BaseModel, Field

from clustering import MODEL_NAME, cluster_complaints
from summarizer import generate_summary

ROOT_ENV = Path(__file__).resolve().parent.parent / ".env"
load_dotenv(ROOT_ENV)
load_dotenv()

app = FastAPI(title="Grievance Root-Cause ML Service", version="1.0.0")


class ComplaintItem(BaseModel):
    id: str
    text: str
    ward: str
    district: str = ""
    category: str = "other"
    created_at: str = ""


class ClusterRequest(BaseModel):
    complaints: list[ComplaintItem] = Field(default_factory=list)


class SummarizeRequest(BaseModel):
    ward: str
    category: str = "other"
    keywords: list[str] = Field(default_factory=list)
    complaints: list[str] = Field(default_factory=list)


@app.get("/health")
def health():
    return {"status": "ok", "model": MODEL_NAME}


@app.post("/cluster")
def cluster_endpoint(payload: ClusterRequest):
    items = [item.model_dump() for item in payload.complaints]
    clusters = cluster_complaints(items)
    return {"clusters": clusters, "total_clusters": len(clusters)}


@app.post("/summarize")
async def summarize_endpoint(payload: SummarizeRequest):
    summary, source = await generate_summary(
        ward=payload.ward,
        category=payload.category,
        keywords=payload.keywords,
        complaints=payload.complaints,
    )
    return {
        "summary": summary,
        "source": source,
        "ai_label": "AI suggestion, officer decides",
    }
