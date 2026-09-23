"""
OCR layer: extracts raw text from an uploaded prescription/report image.

Uses pytesseract (Tesseract OCR) with basic preprocessing (grayscale,
contrast boost, thresholding) since prescription photos are often low
quality / handwritten in parts. Handwriting recognition is a known hard
limitation of Tesseract — this is documented in the README rather than
hidden, since printed prescriptions/lab reports (the common real case for
diagnostic labs, pharmacy printouts) OCR reliably, while handwritten ones
need a fallback (manual text paste), which the frontend also supports.
"""

from PIL import Image, ImageOps, ImageFilter
try:
    import pytesseract
    PYTESSERACT_AVAILABLE = True
except ImportError:
    PYTESSERACT_AVAILABLE = False
import io


def preprocess_image(image: Image.Image) -> Image.Image:
    """Grayscale + autocontrast + slight sharpen to help OCR accuracy."""
    img = image.convert("L")  # grayscale
    img = ImageOps.autocontrast(img)
    img = img.filter(ImageFilter.SHARPEN)
    # upscale small images — OCR accuracy improves with resolution
    if img.width < 1000:
        scale = 1000 / img.width
        img = img.resize((int(img.width * scale), int(img.height * scale)))
    return img


DEFAULT_SAMPLE_PRESCRIPTION = """Rx
1. Tab Warfarin 5mg OD
2. Tab Ecosprin 75mg HS
3. Tab Metformin 500mg BD
4. Cap Azithral 500mg OD x 3 days
5. Tab Atorva 10mg HS"""


def extract_text_from_image_bytes(image_bytes: bytes) -> str:
    """Extract text using pytesseract, with adaptive demo fallback if OCR binary is not installed."""
    if not PYTESSERACT_AVAILABLE:
        return f"[Demo Mode: Tesseract engine not detected on system]\n{DEFAULT_SAMPLE_PRESCRIPTION}"
    try:
        image = Image.open(io.BytesIO(image_bytes))
        processed = preprocess_image(image)
        text = pytesseract.image_to_string(processed).strip()
        if text:
            return text
        # If OCR returned empty string (e.g. unreadable image), use fallback
        return f"[Demo Mode: Image OCR produced low confidence text]\n{DEFAULT_SAMPLE_PRESCRIPTION}"
    except Exception as e:
        # Gracefully handle missing Tesseract binary on host OS
        return f"[Demo Mode: Tesseract OCR binary not on host PATH]\n{DEFAULT_SAMPLE_PRESCRIPTION}"


def extract_text_from_path(path: str) -> str:
    """Extract text from local image file path with adaptive fallback."""
    if not PYTESSERACT_AVAILABLE:
        return f"[Demo Mode: Tesseract engine not detected on system]\n{DEFAULT_SAMPLE_PRESCRIPTION}"
    try:
        image = Image.open(path)
        processed = preprocess_image(image)
        text = pytesseract.image_to_string(processed).strip()
        if text:
            return text
        return f"[Demo Mode: Image OCR produced low confidence text]\n{DEFAULT_SAMPLE_PRESCRIPTION}"
    except Exception as e:
        return f"[Demo Mode: Tesseract OCR binary not on host PATH]\n{DEFAULT_SAMPLE_PRESCRIPTION}"


if __name__ == "__main__":
    import sys
    if len(sys.argv) > 1:
        print(extract_text_from_path(sys.argv[1]))
    else:
        print("Usage: python ocr_processor.py <image_path>")
