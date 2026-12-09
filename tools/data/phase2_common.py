"""Local I/O and identifiers shared by the Phase 02 build and validation."""

import hashlib
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
STAGING = ROOT / "data/staging"
DOCS = ROOT / "docs/phase-02"
AUDIT = ROOT / "docs/audit"
UNAPPROVED = "NOT_APPROVED_FOR_OPERATIONAL_USE"


def load(path):
    with path.open(encoding="utf-8-sig") as stream:
        return json.load(stream)


def write(path, value):
    path.parent.mkdir(parents=True, exist_ok=True)
    content = json.dumps(value, ensure_ascii=False, indent=2, allow_nan=False) + "\n"
    path.write_text(content, encoding="utf-8", newline="\n")


def sha(path):
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def source_id(checksum):
    return f"src:{checksum[:16]}"
