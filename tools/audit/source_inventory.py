"""List workspace files and optionally compare them to the audited originals."""

import argparse
import hashlib
import json
import sys
from pathlib import Path


ROOT = Path(__file__).resolve().parents[2]
REPORTS = {
    "01_SOURCE_INVENTORY.md", "02_LEGACY_CODE_AUDIT.md",
    "03_FEATURE_INVENTORY.md", "04_DATA_MODEL_ANALYSIS.md",
    "05_EXCEL_ANALYSIS.md", "06_PDF_SOURCE_ANALYSIS.md",
    "07_DATA_CONFLICTS.md", "08_IMAGE_QR_INVENTORY.md",
    "09_UI_UX_AUDIT.md", "10_ARCHITECTURE_PROPOSAL.md",
    "11_IMPLEMENTATION_ROADMAP.md", "12_EXECUTIVE_SUMMARY.md",
    "source-inventory.json", "feature-inventory.json", "data-conflicts.json",
}


def workspace_files():
    files = []
    for path in sorted(ROOT.rglob("*")):
        relative = path.relative_to(ROOT)
        if ".git" in relative.parts or relative.parts[:2] == ("tools", "audit"):
            continue
        if relative.parent.as_posix() == "docs/audit" and relative.name in REPORTS:
            continue
        if not path.is_file():
            continue
        if path.is_symlink() or not path.resolve().is_relative_to(ROOT):
            raise ValueError(f"Workspace file requires manual inspection: {relative}")
        size = path.stat().st_size
        with path.open("rb") as source:
            checksum = hashlib.file_digest(source, "sha256").hexdigest()
        files.append({
            "filename": relative.name,
            "relative_path": relative.as_posix(),
            "file_type": path.suffix.lower().removeprefix("."),
            "size_bytes": size,
            "sha256": checksum,
        })
    return files


def verify(files, inventory):
    recorded = {item["relative_path"]: item for item in inventory["discovered_sources"]}
    current = {item["relative_path"]: item for item in files}
    missing = sorted(recorded.keys() - current.keys())
    added = sorted(current.keys() - recorded.keys())
    changed = [
        path for path in sorted(recorded.keys() & current.keys())
        if any(recorded[path][field] != current[path][field] for field in ("size_bytes", "sha256"))
    ]
    matching = not (missing or added or changed)
    print(json.dumps({
        "verified": matching, "source_files": len(current),
        "missing": missing, "added": added, "changed": changed,
    }, ensure_ascii=True, indent=2))
    return 0 if matching else 1


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--verify", type=Path, help="audit inventory JSON with baseline sizes and hashes")
    args = parser.parse_args()
    files = workspace_files()
    if args.verify:
        with args.verify.open(encoding="utf-8-sig") as source:
            return verify(files, json.load(source))
    print(json.dumps(files, ensure_ascii=True, indent=2))
    return 0


if __name__ == "__main__":
    sys.exit(main())
