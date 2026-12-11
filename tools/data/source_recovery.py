"""Verify recovered originals and generate the Phase 02 evidence source register."""

import argparse
import hashlib
from xml.etree import ElementTree as ET
from zipfile import ZipFile

from pypdf import PdfReader

from phase2_common import AUDIT, ROOT, STAGING, UNAPPROVED, load, sha, source_id, write


REGISTER = STAGING / "evidence/source-register.json"
TYPES = {".html", ".xlsx", ".pdf", ".zip"}
XLSX_NS = {"m": "http://schemas.openxmlformats.org/spreadsheetml/2006/main"}
# Observed at intake with the Phase 01 inventory script. The extracted files
# were compared against all 13 archive members before the ZIP left the workspace.
INTAKE_ARCHIVE = {
    "relativePath": "SELECT_missing_sources.zip", "sizeBytes": 6920963,
    "sha256": "7e4879965f063a7aa9bc488a204b18eb6216b8da59f2f901446c4c3fed84f819",
    "byteIdenticalMembersAtIntake": 13,
}
INTAKE_DIGESTS = {
    "cbaa36afd875cc42922d226fd5be4cf9e5256ef4ac4f0d57e41443acb18d86f4",
    "8553b36d8fc5f349faee0adf32e33f580044a0d4e554e3a4cfc39ceb2d283998",
    "bf2a7db7f15131a9a13e2d8a59378e8721d315caa890fb4f1a549c83cab943dc",
    "be75958d5a3038b00534d891171e4049131fb62e40f5e59fe9c5aecb30644f2d",
    "45fe5bc018888442c19da74c2e4910338dabf2c48b3494f1e519bb309acc8d67",
    "f8717bcc8aaea42f912099123ab69a728ad168855298597a800f7c87a05f382b",
    "b4fabde04f8249c0b8921bf457a72b49d82f17dd2d7069e375f134395d84c4d0",
    "be4ee2710821b2c7e27abc0c032fd7239e38f7fffd6c6f0341ffff5468942712",
    "0c7837313f937286029903c960e2e7da62e970ec20062004cbcf62559fa17627",
    "160f923674dc2629fbd4feecfd9e3d34f78b55851aae832d3d95f3061663e2d5",
    "5a2d1bd837f552d7c8f120eff664ff1ad2ebc66d7c27e272a13d93f18f2a5df2",
    "4531ed8eeaef86697059af22408fc9106acda1c0b37e3bcb065208f8e018c33f",
    "a709c4b32e1d50e000d74a7ac35b3c3c6a955828ce5a13343e9cf3988772d650",
    "f02b54256de552d66dc1d18ab54103c83824bd7af8bed7cf02213514e4af33e2",
}


def discover():
    # Application and dependency HTML are outside the original source intake.
    excluded = {"docs", "data", "tools", "tests", ".git", "app", "node_modules",
                "dist", "test-results", "playwright-report"}
    candidates = []
    for entry in ROOT.iterdir():
        # Recognize the later brand delivery by both name and bytes. Other ZIPs
        # still participate in the original intake comparison.
        if (entry.name == "perekrestok_logo_svg.zip" and entry.is_file()
                and sha(entry) == "17ab4e31fa3411be447d91f658e6758f7f3c92843c27ce61fe7118d2c6f56834"):
            continue
        if entry.name in excluded:
            continue
        candidates.extend(entry.rglob("*") if entry.is_dir() else [entry])
    for path in sorted(candidates):
        relative = path.relative_to(ROOT)
        if path.is_file() and path.suffix.lower() in TYPES:
            if path.is_symlink() or not path.resolve().is_relative_to(ROOT):
                raise ValueError(f"Source path resolves outside the workspace: {relative}")
            yield path


def describe(path):
    checksum = sha(path)
    item = {
        "id": source_id(checksum), "filename": path.name,
        "relativePath": path.relative_to(ROOT).as_posix(), "sha256": checksum,
        "sizeBytes": path.stat().st_size, "type": path.suffix[1:].lower(),
        "pageCount": None, "worksheets": None, "archiveMemberCount": None,
        "inspectionStatus": "READABLE", "error": None,
    }
    try:
        if item["type"] == "pdf":
            item["pageCount"] = len(PdfReader(path).pages)
            if path.name[0].isdigit() or path.name.startswith("Перец "):
                item["role"] = "TECHNICAL_CARD"
            elif path.name.startswith("Пик лист"):
                item["role"] = "PICK_LIST_AND_LABEL_REFERENCE"
            elif path.name.startswith("Памятка_ассортимент"):
                item["role"] = "ASSORTMENT_GUIDE"
            else:
                item["role"] = "OPERATIONAL_OR_PREPARATION_GUIDE"
        elif item["type"] == "xlsx":
            item["role"] = "COMMERCIAL_AND_STORE_OBSERVATIONS"
            with ZipFile(path) as workbook:
                xml = ET.fromstring(workbook.read("xl/workbook.xml"))
            item["worksheets"] = [
                {"name": sheet.attrib["name"], "state": sheet.attrib.get("state", "visible")}
                for sheet in xml.findall("m:sheets/m:sheet", XLSX_NS)
            ]
        elif item["type"] == "zip":
            item["role"] = "SUPPLIED_ARCHIVE_CONTAINER"
            with ZipFile(path) as archive:
                item["archiveMemberCount"] = sum(not info.is_dir() for info in archive.infolist())
        else:
            item["role"] = "LEGACY_FACTORY_HTML"
            path.read_text(encoding="utf-8")
    except Exception as error:
        item.update(inspectionStatus="UNREADABLE", error=f"{type(error).__name__}: {error}")
    return item


def build():
    phase1 = load(AUDIT / "source-inventory.json")
    baseline = phase1["discovered_sources"][0]
    files = [describe(path) for path in discover()]
    paths = {item["relativePath"]: item for item in files}
    legacy = paths.get(baseline["relative_path"])
    if not legacy or legacy["sha256"] != baseline["sha256"]:
        raise ValueError("The original HTML no longer matches the Phase 01 checksum")
    if {item["sha256"] for item in files if item["type"] != "zip"} != INTAKE_DIGESTS:
        raise ValueError("A source document is missing, new, or differs from the Phase 02 intake bytes")
    expected = [baseline["filename"], *(row["filename"] for row in phase1["missing_expected_sources"])]
    archive_members = []
    for item in files:
        if item["type"] != "zip" or item["inspectionStatus"] != "READABLE":
            continue
        with ZipFile(ROOT / item["relativePath"]) as archive:
            for entry in archive.infolist():
                if entry.is_dir():
                    continue
                member_path = f"{item['filename'].removesuffix('.zip')}/{entry.filename}"
                with archive.open(entry) as stream:
                    digest = hashlib.file_digest(stream, "sha256").hexdigest()
                local = paths.get(member_path)
                archive_members.append({"containerSourceId": item["id"], "member": entry.filename,
                                        "localPath": member_path, "sha256": digest,
                                        "matchesLocal": bool(local and local["sha256"] == digest)})
    return {
        "formatVersion": 1, "approvalStatus": UNAPPROVED,
        "files": files, "expectedSourceCount": len(expected),
        "expectedSourcesMissing": sorted(set(expected) - {item["filename"] for item in files}),
        "archiveMembers": archive_members, "legacyMatchesPhase01": True,
        "verifiedAgainstIntake": len(INTAKE_DIGESTS),
        "intakeArchive": {**INTAKE_ARCHIVE, "presentAtVerification": INTAKE_ARCHIVE["relativePath"] in paths},
        "phase01ReportChecksums": {path.name: sha(path) for path in sorted(AUDIT.iterdir()) if path.is_file()},
    }


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--verify", action="store_true", help="compare current originals to the captured register")
    args = cli.parse_args()
    current = build()
    if args.verify:
        if current != load(REGISTER):
            cli.error("Current source files or Phase 01 report checksums differ from the captured register")
    else:
        write(REGISTER, current)
    print(f"Verified {len(current['files'])} source files/containers, {len(current['archiveMembers'])} archive members")


if __name__ == "__main__":
    main()
