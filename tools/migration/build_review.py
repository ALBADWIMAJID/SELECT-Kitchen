"""Generate the local management-review release from the reconciled sources."""
import hashlib
import io
import json
from pathlib import Path
import re
import sys

from PIL import Image
from pypdf import PdfReader, PdfWriter

STAGING = Path("data/staging")
OUT = Path("app/review-public/review")
CHECK = "--check" in sys.argv
RECEIPT = "src:b4fabde04f8249c0"
# Approved text-only derivative, for reproducing the release from a Git checkout.
RECEIPT_REFERENCE_SHA = "34a7e162cf8dc36ac7919fd4f70d7d5faf909901d2be072817ec7573c17f8845"


def load(relative):
    return json.loads((STAGING / relative).read_bytes())


def digest(data):
    return hashlib.sha256(data).hexdigest()


def verified(path, sha256):
    content = Path(path).read_bytes()
    if digest(content) != sha256:
        raise ValueError(f"Source digest differs for {path}")
    return content


def emit(path, content):
    dest = OUT / path
    if CHECK:
        if dest.read_bytes() != content:
            raise ValueError(f"Review release differs at {dest}")
    else:
        dest.parent.mkdir(parents=True, exist_ok=True)
        dest.write_bytes(content)
    return digest(content)


def compact(record):
    return (json.dumps(record, ensure_ascii=False, separators=(",", ":"), allow_nan=False) + "\n").encode()


def receipt_reference(original):
    """Retain the original page text as a PDF and remove all screenshot objects and links."""
    reader = PdfReader(io.BytesIO(original))
    writer = PdfWriter()
    for page in reader.pages:
        writer.add_page(page)
    writer.remove_images()
    for page in writer.pages:
        page.pop("/Annots", None)
    writer.compress_identical_objects(remove_identicals=True, remove_orphans=True)
    stream = io.BytesIO()
    writer.write(stream)
    result = stream.getvalue()
    copy = PdfReader(io.BytesIO(result))
    if [p.extract_text().split() for p in reader.pages] != [p.extract_text().split() for p in copy.pages]:
        raise ValueError("Receipt reference lost source text")
    if any(len(p.images) or p.get("/Annots") for p in copy.pages):
        raise ValueError("Receipt screenshot or annotation survived")
    return result


def generate():
    rec = "reconciled/"
    extract = "extracted/"
    sources = load("evidence/source-register.json")["files"]
    pilot = load("pilot/pilot-dataset.json")
    product_ids = {row["plu"] for row in pilot["products"]}
    coverage = {row["plu"]: row for row in load(rec + "coverage-matrix.json")["records"]}
    photos, qr, documents, assets = [], [], [], {}
    for row in load(rec + "image-manifest.json")["records"]:
        # The four ambiguous associations remain viewable in the source library.
        plu = row["plu"]
        if plu is not None and (plu not in product_ids or row["id"] not in coverage[plu]["photoIds"]):
            raise ValueError("Photo PLU association differs")
        original = verified(row["path"], row["sha256"])
        name = "photos/" + row["id"].replace(":", "-") + ".webp"
        small_name = name.replace(".webp", "-thumb.webp")
        for path, limit, quality in [(name, 760, 87), (small_name, 320, 82)]:
            buffer = io.BytesIO()
            with Image.open(io.BytesIO(original)) as image:
                image.thumbnail((limit, limit), Image.Resampling.LANCZOS)
                image.convert("RGB").save(buffer, "WEBP", quality=quality, method=6)
            assets[path] = emit(path, buffer.getvalue())
        photos.append({**row, "asset": name, "thumb": small_name})
    for row in load(rec + "qr-manifest.json")["records"]:
        plu = row["printedPlu"]
        if not (plu in product_ids and row["id"] in coverage[plu]["qrIds"]
                and row["decodeStatus"] == "DECODED" and row["decodedPayload"] == plu):
            raise ValueError("QR association or decode differs")
        path = "qr/" + plu + ".png"
        assets[path] = emit(path, verified(row["path"], row["sha256"]))
        qr.append({**row, "asset": path})
    for row in sources:
        if row["type"] != "pdf":
            continue
        path = "pdf/" + row["id"].removeprefix("src:") + ".pdf"
        redacted = row["id"] == RECEIPT
        if redacted and not Path(row["relativePath"]).is_file():
            content = verified(OUT / path, RECEIPT_REFERENCE_SHA)
        else:
            original = verified(row["relativePath"], row["sha256"])
            content = receipt_reference(original) if redacted else original
        if redacted and digest(content) != RECEIPT_REFERENCE_SHA:
            raise ValueError("Receipt reference digest differs")
        assets[path] = emit(path, content)
        documents.append({**row, "asset": path, "redacted": redacted})
    fields = load("evidence/field-observations.json")
    assets["observations.json"] = emit("observations.json", compact(fields))
    snapshot = load("legacy/legacy-snapshot.json")
    content = {
        "schemaVersion": 1, "visibility": "MANAGEMENT_REVIEW", "operationalApproval": "NOT_APPROVED_FOR_OPERATIONAL_USE",
        "legacy": snapshot["datasets"], "provenance": snapshot["recordProvenance"],
        "products": load(rec + "product-catalog.json")["records"],
        "mappings": load(rec + "recipe-mappings.json")["records"],
        "materials": load(rec + "ingredient-mappings.json"), "conflicts": load("evidence/conflicts.json"),
        "clusters": load(rec + "cluster-membership.json"), "assortment": load(extract + "assortment.json"),
        "workbook": load(extract + "products.json")["records"], "stores": load(extract + "stores.json")["records"],
        "sandwich": load(extract + "sandwich-products.json"), "technical": load(extract + "technical-cards.json")["records"],
        "guides": load(extract + "operational-guides.json")["records"], "pick": load(extract + "pick-list.json")["records"],
        "sources": sources, "photos": photos, "qr": qr, "documents": documents, "assets": assets,
    }
    pin = emit("content.json", compact(content))
    target = Path("app/src/data/review-pin.ts")
    text = f"export const reviewDigest = '{pin}'\n"
    if CHECK:
        if target.read_text(encoding="utf-8") != text:
            raise ValueError("Review release pin differs")
    else:
        target.write_text(text, encoding="utf-8", newline="\n")
    expected = {"content.json", *assets}
    actual = {p.relative_to(OUT).as_posix() for p in OUT.rglob("*") if p.is_file()}
    if expected != actual:
        raise ValueError(f"Unexpected review file inventory: {actual ^ expected}")
    counts = {key: len(content[key]) for key in ["products", "photos", "qr", "documents"]}
    print(json.dumps({**counts, "recipes": len(content["legacy"]["RECIPES"]), "assetFiles": len(assets), "sha256": pin}))


if __name__ == "__main__":
    generate()
