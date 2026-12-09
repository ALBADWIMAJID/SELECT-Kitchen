"""Run the local Phase 02 pipeline from the recorded source baseline."""

import argparse
import subprocess
import sys

from phase2_common import DOCS, ROOT, STAGING, UNAPPROVED, load, sha, write


def stage(*command):
    print(f"Running {' '.join(command)}", flush=True)
    subprocess.run(command, cwd=ROOT, check=True)


def usable_assets():
    try:
        for name in ("pick-list.json", "sandwich-products.json"):
            if not load(STAGING / "extracted" / name)["records"]:
                return False
        for name in ("image-manifest.json", "qr-manifest.json"):
            manifest = load(STAGING / "reconciled" / name)
            assets = manifest["records"]
            if not assets:
                return False
            for entry in [*assets, *([manifest["contactSheet"]] if "contactSheet" in manifest else [])]:
                path = (ROOT / entry["path"]).resolve()
                if not path.is_relative_to(STAGING / "assets") or sha(path) != entry["sha256"]:
                    return False
        return True
    except (OSError, KeyError, TypeError, ValueError):
        return False


def record_summary():
    def dataset(path):
        return load(STAGING / path)

    sources = dataset("evidence/source-register.json")
    mappings = dataset("reconciled/recipe-mappings.json")
    ingredients = dataset("reconciled/ingredient-mappings.json")
    summary = {
        "technicalStatus": "COMPLETE", "operationalApproval": UNAPPROVED,
        "images": dataset("reconciled/image-manifest.json")["summary"],
        "qr": dataset("reconciled/qr-manifest.json")["summary"],
        "sources": {"originals": len(sources["files"]), "pdfPages": dataset("extracted/pdf-inspection.json")["pageCount"],
                    "worksheets": sum(len(row["worksheets"] or []) for row in sources["files"]),
                    "missing": sources["expectedSourcesMissing"], "legacyMatchesPhase01": sources["legacyMatchesPhase01"]},
        "counts": {"legacyRecipes": len(dataset("legacy/legacy-snapshot.json")["datasets"]["RECIPES"]),
                   "legacyAddressableCards": sum(len(row) for name, row in dataset("legacy/legacy-snapshot.json")["recordProvenance"].items() if name != "SHELF"),
                   "salesSkus": len(dataset("reconciled/product-catalog.json")["records"]),
                   "workbookProducts": len(dataset("extracted/products.json")["records"]),
                   "storeRows": len(dataset("extracted/stores.json")["records"]),
                   "distinctStoreCodes": len({row["storeCode"] for row in dataset("extracted/stores.json")["records"]}),
                   "technicalCards": len(dataset("extracted/technical-cards.json")["records"]),
                   "operationalGuides": len(dataset("extracted/operational-guides.json")["records"]),
                   "fieldObservations": dataset("evidence/field-observations.json")["recordCount"],
                   "recipeMappings": len(mappings["records"]), "unmatchedSkus": len(mappings["unmatchedSkus"]),
                   "unmatchedRecipes": len(mappings["unmatchedRecipes"]), "ingredientUses": len(ingredients["ingredientUses"]),
                   "materialLabels": len(ingredients["materials"]), "setComponents": len(ingredients["setComponents"]),
                   "coverageRows": len(dataset("reconciled/coverage-matrix.json")["records"])},
        "assortment": dataset("reconciled/cluster-membership.json")["comparisons"],
        "conflicts": dataset("evidence/conflicts.json")["summary"],
        "pilot": dataset("pilot/pilot-manifest.json"),
        "validation": load(DOCS / "validation-results.json"),
        "openIssues": ["CF-01", "CF-02", "CF-03", "CF-16", "CF-17", "Current store assignments and commercial scope", "Owner approval"],
    }
    write(DOCS / "phase-02-summary.json", summary)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--refresh-assets", action="store_true", help="repeat private photo and QR extraction")
    args = parser.parse_args()
    python = (sys.executable, "-B")
    try:
        stage(*python, "tools/data/source_recovery.py", "--verify")
        stage("node", "tools/data/extract-legacy.cjs")
        stage(*python, "tools/data/extract_workbook.py")
        stage(*python, "tools/data/extract_pdfs.py")
        if args.refresh_assets or not usable_assets():
            stage(*python, "tools/data/extract_product_assets.py")
        else:
            print("Reusing staged photos, original QR symbols and contact sheet after checksum verification", flush=True)
        for script in ("reconcile_catalog.py", "review_conflicts.py", "build_evidence.py"):
            stage(*python, f"tools/data/{script}")
        stage(*python, "tests/data/validate_phase2.py", "--record")
        record_summary()
    except subprocess.CalledProcessError as error:
        print(f"Phase 02 stopped at {' '.join(error.cmd)} (exit {error.returncode})", file=sys.stderr)
        return error.returncode or 1
    except OSError as error:
        print(f"Phase 02 could not start a local command: {error}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
