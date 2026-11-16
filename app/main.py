"""
FastAPI backend for the Prescription/Report Simplifier.

Pipeline:  image/text -> OCR -> NER extraction -> interaction check -> LLM explanation

Run:
    pip install -r requirements.txt
    uvicorn app.main:app --reload
Then open http://127.0.0.1:8000
"""

import sys
import os

sys.path.append(os.path.join(os.path.dirname(__file__), ".."))

from fastapi import FastAPI, UploadFile, File
from fastapi.responses import HTMLResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

from app.ocr_processor import extract_text_from_image_bytes, OCRError
from app.ner_extractor import extract_entities
from app.interaction_checker import check_interactions
from app.llm_explainer import generate_explanation
from app.openfda_client import enrich_entities

app = FastAPI(title="Prescription Simplifier API")

STATIC_DIR = os.path.join(os.path.dirname(__file__), "static")
app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")


class TextAnalyzeRequest(BaseModel):
    text: str


def _run_pipeline(raw_text: str):
    entities = extract_entities(raw_text)

    # enrich each entity with drug info: openFDA label, or local data as fallback
    enrich_entities(entities)

    generics = [e["generic"] for e in entities]
    interactions = check_interactions(generics)

    explanation = generate_explanation(entities, interactions)

    return {
        "raw_text": raw_text,
        "entities": entities,
        "interactions": interactions,
        "explanation": explanation,
    }


@app.get("/", response_class=HTMLResponse)
def index():
    with open(os.path.join(os.path.dirname(__file__), "templates", "index.html"), encoding="utf-8") as f:
        return f.read()


@app.post("/api/analyze/image")
async def analyze_image(file: UploadFile = File(...)):
    image_bytes = await file.read()
    try:
        raw_text = extract_text_from_image_bytes(image_bytes)
    except OCRError as exc:
        # 422 = we received the file but can't process it. Never substitute sample data.
        return JSONResponse(status_code=422, content={"detail": {"code": exc.code, "message": exc.message}})
    result = _run_pipeline(raw_text)
    return JSONResponse(result)


@app.post("/api/analyze/text")
async def analyze_text(payload: TextAnalyzeRequest):
    result = _run_pipeline(payload.text)
    return JSONResponse(result)


@app.get("/api/health")
def health():
    return {"status": "ok"}
