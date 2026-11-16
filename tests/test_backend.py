import sys
import os
sys.path.append(os.path.join(os.path.dirname(__file__), ".."))

from app.ner_extractor import extract_entities
from app.interaction_checker import check_interactions
from data.drug_database import GENERIC_INFO

def test_ner_extraction():
    text = "Tab Ecosprin 75mg HS\nTab Warfarin 5mg OD"
    entities = extract_entities(text)
    
    assert len(entities) == 2
    
    # Check if Warfarin is correctly identified
    warfarin = next((e for e in entities if e['generic'] == 'warfarin'), None)
    assert warfarin is not None
    assert warfarin['dosage'] == '5 mg'
    assert warfarin['frequency'] == 'OD'

    # Check if Ecosprin (Aspirin) is correctly identified
    aspirin = next((e for e in entities if e['generic'] == 'aspirin'), None)
    assert aspirin is not None
    assert aspirin['dosage'] == '75 mg'
    assert aspirin['frequency'] == 'HS'

def test_interaction_checker_major():
    generics = ['warfarin', 'aspirin']
    interactions = check_interactions(generics)
    
    assert len(interactions) == 1
    interaction = interactions[0]
    
    # The interaction between warfarin and aspirin should be major
    assert interaction['severity'].lower() == 'major'
    assert 'bleeding' in interaction['reason'].lower()

def test_interaction_checker_safe():
    generics = ['paracetamol', 'vitamin c']
    interactions = check_interactions(generics)
    
    # These should be safe with no interactions in our limited DB
    assert len(interactions) == 0

def test_empty_input():
    entities = extract_entities("")
    assert len(entities) == 0

    interactions = check_interactions([])
    assert len(interactions) == 0

def test_ocr_reads_sample_image():
    # Real OCR on the sample image. Previously this passed even without Tesseract,
    # because OCR failures returned a hardcoded sample containing "Warfarin".
    import pytesseract
    from app.ocr_processor import extract_text_from_path
    try:
        pytesseract.get_tesseract_version()
    except pytesseract.TesseractNotFoundError:
        import pytest
        pytest.skip("Tesseract not installed; OCR failure paths are covered in test_ocr.py")
    sample_path = os.path.join(os.path.dirname(__file__), "..", "sample_images", "sample_rx.png")
    text = extract_text_from_path(sample_path)
    assert "Dolo" in text and "Ecosprin" in text          # words actually printed in the image
    assert "Warfarin" not in text                          # not in the image: no fake sample data

def test_fastapi_endpoints():
    from fastapi.testclient import TestClient
    from app.main import app
    client = TestClient(app)

    # Health check
    res_health = client.get("/api/health")
    assert res_health.status_code == 200
    assert res_health.json() == {"status": "ok"}

    # Text analysis
    payload = {"text": "Tab Warfarin 5mg OD\nTab Ecosprin 75mg HS"}
    res_text = client.post("/api/analyze/text", json=payload)
    assert res_text.status_code == 200
    data = res_text.json()
    assert len(data["entities"]) == 2
    assert len(data["interactions"]) >= 1
    assert data["interactions"][0]["severity"] == "major"

