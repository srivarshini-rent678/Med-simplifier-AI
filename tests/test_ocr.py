"""OCR failures must give a clear HTTP 422, never a hardcoded sample prescription."""

import io

import pytest
from fastapi.testclient import TestClient
from PIL import Image

from app import ocr_processor
from app.main import app
from app.ocr_processor import OCRError, extract_text_from_image_bytes

client = TestClient(app)


def png_bytes():
    buf = io.BytesIO()
    Image.new("RGB", (40, 20), "white").save(buf, format="PNG")
    return buf.getvalue()


def fake_ocr(monkeypatch, result):
    """Replace Tesseract: return `result`, or raise it if it's an exception."""
    def image_to_string(img):
        if isinstance(result, Exception):
            raise result
        return result
    monkeypatch.setattr(ocr_processor.pytesseract, "image_to_string", image_to_string)


def upload(data, name="rx.png"):
    return client.post("/api/analyze/image", files={"file": (name, data, "image/png")})


# ---------------------------------------------------------------- OCR module

def test_not_an_image_raises_invalid_image():
    with pytest.raises(OCRError) as e:
        extract_text_from_image_bytes(b"this is not an image")
    assert e.value.code == "invalid_image"


@pytest.mark.parametrize("ocr_output", ["", "   \n  ", "| 1 . ~", "Rx"])
def test_no_usable_text_raises_no_text(monkeypatch, ocr_output):
    fake_ocr(monkeypatch, ocr_output)
    with pytest.raises(OCRError) as e:
        extract_text_from_image_bytes(png_bytes())
    assert e.value.code == "no_text"


def test_tesseract_missing_raises_ocr_unavailable(monkeypatch):
    fake_ocr(monkeypatch, ocr_processor.pytesseract.TesseractNotFoundError())
    with pytest.raises(OCRError) as e:
        extract_text_from_image_bytes(png_bytes())
    assert e.value.code == "ocr_unavailable"


def test_pytesseract_not_installed_raises_ocr_unavailable(monkeypatch):
    monkeypatch.setattr(ocr_processor, "PYTESSERACT_AVAILABLE", False)
    with pytest.raises(OCRError) as e:
        extract_text_from_image_bytes(png_bytes())
    assert e.value.code == "ocr_unavailable"


def test_unexpected_ocr_crash_raises_ocr_failed(monkeypatch):
    fake_ocr(monkeypatch, RuntimeError("boom"))
    with pytest.raises(OCRError) as e:
        extract_text_from_image_bytes(png_bytes())
    assert e.value.code == "ocr_failed"


def test_usable_text_is_returned(monkeypatch):
    fake_ocr(monkeypatch, "  Tab Warfarin 5mg OD  ")
    assert extract_text_from_image_bytes(png_bytes()) == "Tab Warfarin 5mg OD"


def test_no_hardcoded_sample_left():
    assert not hasattr(ocr_processor, "DEFAULT_SAMPLE_PRESCRIPTION")


# ---------------------------------------------------------------- API

def test_endpoint_invalid_image_returns_422():
    res = upload(b"not an image")
    assert res.status_code == 422
    detail = res.json()["detail"]
    assert detail["code"] == "invalid_image"
    assert "PNG or JPG" in detail["message"]


def test_endpoint_blank_image_returns_422_not_sample(monkeypatch):
    fake_ocr(monkeypatch, "")
    res = upload(png_bytes())
    assert res.status_code == 422
    assert res.json()["detail"]["code"] == "no_text"
    assert "Warfarin" not in res.text and "Demo Mode" not in res.text


def test_endpoint_tesseract_missing_returns_422(monkeypatch):
    fake_ocr(monkeypatch, ocr_processor.pytesseract.TesseractNotFoundError())
    res = upload(png_bytes())
    assert res.status_code == 422
    assert res.json()["detail"]["code"] == "ocr_unavailable"


def test_endpoint_success_runs_pipeline(monkeypatch):
    fake_ocr(monkeypatch, "Tab Warfarin 5mg OD\nTab Ecosprin 75mg HS")
    res = upload(png_bytes())
    assert res.status_code == 200
    data = res.json()
    assert data["raw_text"].startswith("Tab Warfarin")
    assert [e["generic"] for e in data["entities"]] == ["warfarin", "aspirin"]
    assert data["interactions"][0]["severity"] == "major"
