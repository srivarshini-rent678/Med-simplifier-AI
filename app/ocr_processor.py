"""
OCR layer: extracts raw text from an uploaded prescription/report image.

Uses pytesseract (Tesseract OCR) with basic preprocessing (grayscale,
contrast boost, thresholding) since prescription photos are often low
quality / handwritten in parts. Handwriting recognition is a known hard
limitation of Tesseract — this is documented in the README rather than
hidden, since printed prescriptions/lab reports (the common real case for
diagnostic labs, pharmacy printouts) OCR reliably, while handwritten ones
need a fallback (manual text paste), which the frontend also supports.

If OCR cannot produce usable text, an OCRError is raised (the API turns it
into HTTP 422). Earlier versions silently returned a hardcoded sample
prescription instead, which could show a patient medicines they never had.
"""

import io
import re

from PIL import Image, ImageOps, ImageFilter, UnidentifiedImageError

try:
    import pytesseract
    PYTESSERACT_AVAILABLE = True
except ImportError:
    PYTESSERACT_AVAILABLE = False


class OCRError(Exception):
    """OCR could not produce usable text. `code` is a stable id for the frontend."""

    def __init__(self, code: str, message: str):
        super().__init__(message)
        self.code = code
        self.message = message


MIN_USABLE = re.compile(r"[A-Za-z]{3,}")   # at least one 3-letter word, e.g. "Tab"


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


def _ocr(image_source) -> str:
    if not PYTESSERACT_AVAILABLE:
        raise OCRError("ocr_unavailable",
                       "Text recognition (OCR) isn't available on the server. Please paste the prescription text instead.")
    try:
        image = Image.open(image_source)
        image.load()
    except (UnidentifiedImageError, OSError, ValueError):
        raise OCRError("invalid_image", "That file couldn't be opened as an image. Please upload a PNG or JPG photo.")
    try:
        text = pytesseract.image_to_string(preprocess_image(image)).strip()
    except pytesseract.TesseractNotFoundError:
        raise OCRError("ocr_unavailable",
                       "The OCR engine (Tesseract) isn't installed on the server. Please paste the prescription text instead.")
    except Exception:
        raise OCRError("ocr_failed", "Reading text from the image failed. Please try another photo or paste the text.")
    if not MIN_USABLE.search(text):
        raise OCRError("no_text",
                       "No readable text was found in the image. Try a sharper, well-lit photo of a printed "
                       "prescription, or paste the text instead.")
    return text


def extract_text_from_image_bytes(image_bytes: bytes) -> str:
    """Extract text from uploaded image bytes. Raises OCRError if there's no usable text."""
    return _ocr(io.BytesIO(image_bytes))


def extract_text_from_path(path: str) -> str:
    """Extract text from a local image file. Raises OCRError if there's no usable text."""
    return _ocr(path)


if __name__ == "__main__":
    import sys
    if len(sys.argv) > 1:
        try:
            print(extract_text_from_path(sys.argv[1]))
        except OCRError as e:
            print(f"OCR error ({e.code}): {e.message}")
            sys.exit(1)
    else:
        print("Usage: python ocr_processor.py <image_path>")
