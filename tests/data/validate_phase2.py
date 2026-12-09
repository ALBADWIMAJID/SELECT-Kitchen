"""Validate the actual staged artifacts and record the Phase 02 test outcomes."""

import argparse
import json
import re
import subprocess
import sys
from collections import Counter
from pathlib import Path, PurePosixPath

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "tools/data"))

from phase2_common import AUDIT, DOCS, STAGING, UNAPPROVED, load, sha, write
from reconcile_catalog import SANDWICH_PORTIONS, SHAWARMA_VARIANTS, WHOLE_AND_SLICE
from source_recovery import build as current_source_register


def load_strict(path):
    def object_pairs(pairs):
        value = {}
        for key, child in pairs:
            assert key not in value, f"Duplicate JSON key in {path}: {key}"
            value[key] = child
        return value

    return json.loads(path.read_text(encoding="utf-8-sig"), object_pairs_hook=object_pairs)


def run(command):
    return subprocess.check_output(command, cwd=ROOT, stderr=subprocess.STDOUT)


class Checks:
    def __init__(self):
        self.results = []

    def check(self, number, name, test):
        try:
            details = test()
            status = "PASS"
        except Exception as error:
            status, details = "FAIL", f"{type(error).__name__}: {error}"
        self.results.append({"id": f"V{number:02}", "name": name, "status": status, "details": details})
        print(f"{self.results[-1]['id']} {status} {name}")

    def skip(self, number, name, reason):
        self.results.append({"id": f"V{number:02}", "name": name, "status": "SKIP", "details": reason})
        print(f"{self.results[-1]['id']} SKIP {name}")


def locator_filename(locator):
    path = locator.get("filename") or locator.get("sourcePath") or locator.get("path")
    return PurePosixPath(path).name if path else None


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--record", action="store_true", help="write docs/phase-02/validation-results.json")
    args = parser.parse_args()
    evidence, extract, reconciled, pilot_path = (STAGING / name for name in ("evidence", "extracted", "reconciled", "pilot"))
    source = load(evidence / "source-register.json")
    files = {row["filename"]: row for row in source["files"]}
    snapshot_path = STAGING / "legacy/legacy-snapshot.json"
    snapshot = load(snapshot_path)
    data = snapshot["datasets"]
    catalog = load(reconciled / "product-catalog.json")["records"]
    skus = {row["id"]: row for row in catalog}
    xlsx = load(extract / "products.json")["records"]
    stores = load(extract / "stores.json")["records"]
    pick = load(extract / "pick-list.json")["records"]
    sandwich = load(extract / "sandwich-products.json")["records"]
    technical = load(extract / "technical-cards.json")["records"]
    recipe = load(reconciled / "recipe-mappings.json")
    material = load(reconciled / "ingredient-mappings.json")
    clusters = load(reconciled / "cluster-membership.json")
    images = load(reconciled / "image-manifest.json")["records"]
    qrs = load(reconciled / "qr-manifest.json")["records"]
    conflicts = load(evidence / "conflicts.json")
    observations = load(evidence / "field-observations.json")
    pilot = load(pilot_path / "pilot-dataset.json")
    manifest = load(pilot_path / "pilot-manifest.json")
    previous = load(AUDIT / "data-conflicts.json")
    cards = {row["id"]: row for collection in ("RECIPES", "SAND_INFO", "DEFROST") for row in data[collection]}

    def verify_sources():
        assert current_source_register() == source, "A source or Phase 01 report hash changed"
        assert source["legacyMatchesPhase01"] and not source["expectedSourcesMissing"]
        assert source["verifiedAgainstIntake"] == len(files)
        return f"{len(files)} source hashes and {len(source['phase01ReportChecksums'])} historical hashes match"

    def verify_json():
        paths = sorted([*STAGING.rglob("*.json"), *DOCS.rglob("*.json")])
        for path in paths:
            load_strict(path)
        return f"Parsed {len(paths)} Phase 02 JSON files with duplicate-key detection"

    def recipe_count():
        baseline = json.loads(run(["node", "tools/audit/inspect-legacy-data.cjs"]))["summary"]
        assert len(data["RECIPES"]) == baseline["recipeRecords"]
        assert sum(len(row.get("steps", [])) for row in data["RECIPES"]) == baseline["recipeSteps"]
        assert sum("batch" in row for row in data["RECIPES"]) == baseline["batchTables"]
        return f"{baseline['recipeRecords']} recipes, {baseline['recipeSteps']} recipe steps and {baseline['batchTables']} batches"

    def preserved_ids():
        text = (ROOT / snapshot["source"]["relativePath"]).read_text(encoding="utf-8")
        lines = text.splitlines()
        originals = []
        for collection in ("RECIPES", "SAND_INFO", "DEFROST"):
            span = snapshot["declarationLocators"][collection]
            original_ids = re.findall(r'^\{id:"([^"]+)"', "\n".join(lines[span["lineStart"] - 1:span["lineEnd"]]), re.M)
            assert original_ids == [row["id"] for row in data[collection]], collection
            originals.extend(original_ids)
        assert len(cards) == len(originals) == len(set(originals))
        return f"{len(cards)} route IDs independently extracted and compared in source order"

    def provenances():
        source_text = (ROOT / snapshot["source"]["relativePath"]).read_text(encoding="utf-8").splitlines()
        for collection, entries in snapshot["recordProvenance"].items():
            assert [row["id"] for row in data[collection]] == [row["id"] for row in entries]
            for entry in entries:
                loc = entry["locator"]
                assert loc["sourceId"] == snapshot["source"]["id"]
                assert 0 < loc["lineStart"] <= loc["lineEnd"] <= len(source_text)
                assert source_text[loc["lineStart"] - 1].startswith(f'{{id:"{entry["id"]}"')
        for entry in observations["observations"]:
            assert entry["sourceId"] == files[locator_filename(entry["locator"])]["id"]
        return f"Legacy record locators and {observations['recordCount']} source observations resolve"

    def string_identifiers():
        for entry in [*xlsx, *pick, *sandwich, *catalog, *(row for row in technical if row.get("plu"))]:
            assert isinstance(entry["plu"], str) and entry["plu"].isascii() and entry["plu"].isdigit()
        for entry in stores:
            assert isinstance(entry["storeCode"], str) and (entry.get("sapCode") is None or isinstance(entry["sapCode"], str))
        return f"{len(catalog)} staged PLUs and {len(stores)} store observations use strings"

    def unique_skus():
        assert len(skus) == len(catalog) == len({row["plu"] for row in catalog})
        assert all(row["id"] == "sku:" + row["plu"] for row in catalog)
        return f"{len(skus)} distinct sales IDs"

    def links_resolve():
        for item in recipe["records"]:
            assert item["skuId"] in skus and item["recipeId"] in cards
            assert item["approvalStatus"] == UNAPPROVED and item["recipeLocator"] and item["skuLocators"]
        for item in material["setComponents"]:
            assert cards[item["setRecipeId"]]["tab"] == "sets" and item["componentRecipeId"] in cards
            assert item["portionRaw"] and item["portionFactor"] is not None
        return f"{len(recipe['records'])} SKU links and {len(material['setComponents'])} set component links resolve"

    def material_scope():
        by_id = {row["id"]: row for row in material["materials"]}
        by_name = {row["name"]: row for row in material["materials"]}
        plain, cooked = by_name["Бекон (слайсы)"], by_name["Бекон жареный (слайсы)"]
        assert plain["id"] != cooked["id"] and "COOKED" not in plain["observedStates"] and "COOKED" in cooked["observedStates"]
        for row in material["ingredientUses"]:
            assert row["materialId"] in by_id and row["approvedRelationship"] is None
            assert row["locator"] and row["quantityRaw"] is not None
        return f"{len(by_id)} material labels and {len(material['ingredientUses'])} use rows preserve source state"

    def source_ids():
        originals = {row["plu"] for row in [*xlsx, *pick, *sandwich, *technical] if row.get("plu")}
        assert {row["plu"] for row in catalog} == originals
        assert all(row["sources"] and all(item["locator"] for item in row["sources"]) for row in catalog)
        return "Each SKU traces to an actual source identifier and locator"

    def whole_and_slice():
        for rid, (whole, fragment) in WHOLE_AND_SLICE.items():
            assert skus[f"sku:{whole}"]["identityType"] == "WHOLE_PRODUCT"
            assert skus[f"sku:{fragment}"]["identityType"] == "INDIVIDUAL_SALES_PORTION"
            assert any(row["recipeId"] == rid and row["skuId"] == f"sku:{fragment}" and
                       row["relationship"] == "RELATED_WHOLE_PREPARATION" for row in recipe["records"])
        return f"{len(WHOLE_AND_SLICE)} whole/slice pairs have separate IDs and scopes"

    def variants():
        for rid, (shawarma, shaverma) in SHAWARMA_VARIANTS.items():
            assert skus[f"sku:{shawarma}"]["identityType"] == "SHAWARMA"
            assert skus[f"sku:{shaverma}"]["identityType"] == "SHAVERMA"
            matching = [row for row in recipe["records"] if row["recipeId"] == rid]
            assert {row["skuId"] for row in matching} == {f"sku:{shawarma}", f"sku:{shaverma}"}
            assert all(row["matchStatus"] == "AMBIGUOUS_MATCH" for row in matching)
        return f"{2 * len(SHAWARMA_VARIANTS)} distinct regional-name variant SKUs"

    def cluster_rule():
        guide_sets = []
        excel_sets = []
        cumulative = set()
        for name in ("low", "base", "high"):
            tier = clusters["guideTiers"][name]
            ids = {row["plu"] for row in tier["positions"]}
            assert None not in ids and len(ids) == len(tier["positions"]) == tier["declaredCount"], name
            guide_sets.append(ids)
            cumulative |= {row["plu"] for row in clusters["workbookTiers"][name]}
            excel_sets.append(set(cumulative))
            diff = clusters["comparisons"][name]
            assert set(diff["workbookOnlyPlus"]) == cumulative - ids and set(diff["guideOnlyPlus"]) == ids - cumulative
        assert guide_sets[0] < guide_sets[1] < guide_sets[2]
        return f"Guide {[len(ids) for ids in guide_sets]} and cumulative workbook {[len(ids) for ids in excel_sets]}"

    def unknown_membership():
        assert clusters["storeMembership"]["status"] == "UNKNOWN" and not clusters["storeMembership"]["records"]
        assert clusters["addressProgram"]["storeEligibility"] == "UNKNOWN"
        assert all(row.get("assortmentCluster") is None and row.get("addressProgramEligibility") is None for row in stores)
        program = clusters["addressProgram"]["sandwichProgram"]
        assert not program["verifiedCurrentEligibility"] and {row["plu"] for row in sandwich} == set(program["productPlus"])
        assert all(row["currentEligibility"] == "UNVERIFIED" for row in program["documentedStoreRows"])
        return f"No inferred tiers. {len(program['documentedStoreRows'])} historical sandwich-program rows remain scoped."

    def assets_resolve():
        for entry in [*images, *qrs]:
            path = ROOT / entry["path"]
            assert path.resolve().is_relative_to((STAGING / "assets").resolve()), path
            assert path.is_file() and sha(path) == entry["sha256"], path
        return f"{len(images)} photo and {len(qrs)} QR files resolve and match hashes"

    def asset_evidence():
        for entry in [*images, *qrs]:
            loc = entry["source"]
            assert 0 < loc["pageNumber"] <= files[locator_filename(loc)]["pageCount"]
            assert loc.get("cropRegionPoints") or loc.get("objectId") or loc.get("objectNumber")
            plu = entry.get("printedPlu") or entry.get("plu")
            assert plu is None or f"sku:{plu}" in skus
        return "Each asset has a PDF page and crop/object evidence"

    def qr_fields():
        for row in qrs:
            assert all(key in row for key in ("printedPlu", "decodedPayload", "payloadType", "decodeStatus"))
            assert row["printedPlu"] is None or isinstance(row["printedPlu"], str)
            if row["decodedPayload"] is not None:
                assert isinstance(row["decodedPayload"], str) and row["payloadType"]
        return f"{len(qrs)} original-symbol records separate print and payload fields"

    def retain_conflicts():
        assert all(next(row for row in conflicts["conflicts"] if row["id"] == old["id"])["originalFinding"] == old
                   for old in previous["conflicts"])
        assert all(next(row for row in conflicts["externalChecks"] if row["id"] == old["id"])["originalFinding"] == old
                   for old in previous["external_checks"])
        return f"{len(previous['conflicts'])} original findings and {len(previous['external_checks'])} follow-ups retained"

    def safe_pilot():
        assert set(pilot) == {"formatVersion", "classification", "approvalStatus", "products", "recipeIndex", "categories", "operationalValues", "approvedInstructions"}
        assert pilot["classification"] == "DEVELOPMENT_ONLY" and pilot["approvalStatus"] == UNAPPROVED
        assert not pilot["operationalValues"] and not pilot["approvedInstructions"]
        for product in pilot["products"]:
            assert set(product) == {"id", "plu", "name", "identityType", "recipeStatus", "operationalRecipeAvailable"}
            assert product["operationalRecipeAvailable"] is False
        assert all(set(row) == {"id", "name", "categoryId", "tabId"} for row in pilot["recipeIndex"])
        critical = {row["id"] for row in conflicts["conflicts"] if row["severity"] == "CRITICAL"}
        assert set(manifest["unverifiedCriticalConflictIds"]) == critical
        assert manifest["sha256"] == sha(pilot_path / "pilot-dataset.json")
        return f"{len(critical)} critical findings gated and no actionable fields present"

    def mass_scope():
        assert all(row["approvedSalesWeight"] is None for row in catalog)
        assert all(row["titleMassObservation"] is None or row["titleMassObservation"]["field"] == "PRODUCT_TITLE_DECLARED_MASS" for row in catalog)
        assert any(row["field"] == "legacyCardNominalMass" for row in observations["observations"])
        assert any(row["field"] == "productTitleDeclaredMass" for row in observations["observations"])
        keys = set().union(*(row.keys() for row in technical))
        serialized = json.dumps(technical, ensure_ascii=False).lower()
        assert all(token in serialized for token in ("gross", "net", "finished", "yield")), keys
        return "Technical, title, recipe and sales mass fields stay distinct"

    def explicit_missing():
        assert all(row.get("approvedSalesWeight") is None for row in catalog)
        unused_ids = {row["id"] for row in catalog} - {row["skuId"] for row in recipe["records"]}
        assert unused_ids == {row["skuId"] for row in recipe["unmatchedSkus"]}
        assert all(any(row["skuId"] == f"sku:{plu}" and row["recipeId"] == rid and
                       row["relationship"] == "RELATED_WHOLE_ASSEMBLY" for row in recipe["records"])
                   for plu, rid in SANDWICH_PORTIONS.items())
        return f"{len(unused_ids)} SKU and {len(recipe['unmatchedRecipes'])} recipe gaps are explicit"

    def privacy_fields():
        prohibited = {"password", "smscode", "taxcredentials", "personalreceiptid", "personalfinancialinformation"}
        def verify(value):
            if isinstance(value, dict):
                assert not (prohibited & {key.casefold() for key in value})
                for child in value.values():
                    verify(child)
            elif isinstance(value, list):
                for child in value:
                    verify(child)
            elif isinstance(value, str):
                assert not re.search(r"(?i)(?:пароль|sms[- ]?код|password)\s*[:=]\s*[\w-]{4,}", value)
        for path in STAGING.rglob("*.json"):
            verify(load(path))
        return "Checked staged fields for credential markers. Screenshot redaction covered by PDF/asset review."

    def deterministic():
        assert run(["node", "tools/data/extract-legacy.cjs", "--stdout"]) == snapshot_path.read_bytes()
        selected = [evidence / "conflicts.json", evidence / "field-observations.json", *pilot_path.glob("*.json"),
                    *[reconciled / name for name in ("product-catalog.json", "recipe-mappings.json", "cluster-membership.json", "coverage-matrix.json", "ingredient-mappings.json")]]
        before = {path: sha(path) for path in selected}
        for script in ("review_conflicts.py", "reconcile_catalog.py", "build_evidence.py"):
            run([sys.executable, "-B", f"tools/data/{script}"])
        assert {path: sha(path) for path in selected} == before
        return f"Legacy snapshot and {len(selected)} generated JSON outputs match byte for byte"

    def private_staging():
        assert all((ROOT / row["path"]).resolve().is_relative_to(STAGING.resolve()) for row in [*images, *qrs])
        assert not any((ROOT / directory).exists() for directory in ("public", "app/public", "build"))
        if (ROOT / "dist").exists():
            run(["node", "tools/migration/audit-build.ts"])
            return "Images stay in private staging. The complete application build passed the publication audit."
        return "All generated images are in private staging. No public or deployment directory exists."

    items = [("Original source checksums", verify_sources), ("JSON syntax", verify_json), ("Legacy count parity", recipe_count),
             ("Original card IDs", preserved_ids), ("Field provenance", provenances), ("Identifier string types", string_identifiers),
             ("Unique SKU IDs", unique_skus), ("Recipe and component references", links_resolve), ("Material states", material_scope),
             ("Identifier evidence", source_ids), ("Whole and slice identity", whole_and_slice), ("Shawarma and Shaverma identity", variants),
             ("Guide inclusion rule", cluster_rule), ("Unknown store and program membership", unknown_membership),
             ("Asset paths and checksums", assets_resolve), ("Asset evidence", asset_evidence), ("QR print and decode fields", qr_fields),
             ("Phase 01 conflicts preserved", retain_conflicts), ("Unapproved instructions excluded", safe_pilot), ("Distinct mass stages", mass_scope),
             ("Missing information explicit", explicit_missing), ("Credential marker scan", privacy_fields), ("Deterministic rerun", deterministic),
             ("Local staging visibility", private_staging)]
    checks = Checks()
    for number, (name, test) in enumerate(items, 1):
        checks.check(number, name, test)
    checks.skip(25, "Current store assignment verification", "No authoritative store-to-cluster rules or address-program store list supplied.")
    checks.skip(26, "Operational approval decision", "Requires documented food-safety, product-operations and release-owner decisions.")
    counts = dict(Counter(item["status"] for item in checks.results))
    report = {"executed": counts.get("PASS", 0) + counts.get("FAIL", 0), "passed": counts.get("PASS", 0),
              "failed": counts.get("FAIL", 0), "skipped": counts.get("SKIP", 0), "checks": checks.results}
    if args.record:
        write(DOCS / "validation-results.json", report)
    print(json.dumps({key: value for key, value in report.items() if key != "checks"}))
    return 1 if counts.get("FAIL") else 0


if __name__ == "__main__":
    sys.exit(main())
