"""Generate private field observations, ingredient identities and the development pilot."""

import re
from hashlib import sha256
from pathlib import PurePosixPath

from phase2_common import STAGING, UNAPPROVED, load, sha, write
from reconcile_catalog import mass_from_title


def material_state(name):
    text = name.casefold().replace("ё", "е")
    clues = ((r"\bвскрыт", "OPENED"), (r"\bдефрост", "DEFROSTED"),
             (r"\bзаморож", "FROZEN"), (r"\bжарен|\bзапеч|\bварен|\bбланшир", "COOKED"),
             (r"\bнарез|\bзачищ", "CUT_OR_TRIMMED"), (r"\bсухо[йеая]", "DRY"),
             (r"\bп\s*/?\s*ф\b", "SEMIFINISHED"))
    states = [state for expression, state in clues if re.search(expression, text)]
    return states or ["UNSPECIFIED"]


def ingredient_keys(value):
    text = value.casefold().replace("ё", "е")
    text = re.sub(r"\([^)]*\)", " ", text)
    text = re.sub('[«»"\'`]', "", text)
    return " ".join(re.findall(r"[a-zа-я0-9/]+", text))


def ingredient_mappings(snapshot, technical):
    data = snapshot["datasets"]
    locations = {row["id"]: row["locator"] for row in snapshot["recordProvenance"]["RECIPES"]}
    critical_links = {"pf-dough": ["CF-04"], "pf-pickle": ["CF-05"], "rp-bake-sauce": ["CF-06"],
                      "pf-bacon": ["CF-14"], "rp-mix-trout": ["CF-15"]}
    materials = {}
    uses = []
    components = []
    for recipe in data["RECIPES"]:
        rid, category = recipe["id"], recipe["cat"]
        for field, rows in (("ing", recipe.get("ing", [])), ("batch.rows", recipe.get("batch", {}).get("rows", []))):
            for index, row in enumerate(rows):
                name, quantity, *component = row
                locator = {**locations[rid], "jsonField": f"{field}[{index}]"}
                if component:
                    portion = re.match(r"(?P<amount>\d+(?:[,.]\d+)?)\s+порци(?:я|и)(?P<note>.*)", quantity)
                    components.append({"setRecipeId": rid, "componentRecipeId": component[0],
                                       "nameRaw": name, "portionRaw": quantity, "locator": locator,
                                       "portionFactor": float(portion["amount"].replace(",", ".")) if portion else None,
                                       "cutInstructionRaw": portion["note"].strip() or None if portion else None,
                                       "matchStatus": "EXACT_IDENTIFIER_MATCH", "approvalStatus": UNAPPROVED})
                    continue
                label_key = " ".join(name.casefold().split())
                material_id = "material:" + sha256(label_key.encode()).hexdigest()[:16]
                material = materials.setdefault(material_id, {"id": material_id, "name": name,
                    "observedStates": material_state(name), "stateStatus": "NAME_DERIVED_UNVERIFIED",
                    "identityStatus": "HISTORICAL_MATERIAL_LABEL", "sourceLocators": []})
                material["sourceLocators"].append(locator)
                alias = ingredient_keys(name)
                context = data["ING_CTX"].get(alias, {})
                target = data["ING_LINKS"].get(alias) or context.get(category) or context.get("_")
                target_id = target.removeprefix("#/r/") if target and target.startswith("#/r/") else None
                conflict_ids = critical_links.get(target_id, [])
                if "форел" in name.casefold():
                    conflict_ids = [*conflict_ids, "CF-03"]
                if "халапеньо" in name.casefold():
                    conflict_ids = [*conflict_ids, "CF-01"]
                if "рис для суши" in name.casefold():
                    conflict_ids = [*conflict_ids, "CF-02"]
                technical_id = {"перец халапеньо": "technical-material:cut-jalapeno",
                                "перец зеленый сладкий": "technical-material:green-pepper"}.get(alias)
                uses.append({"id": f"{rid}:{field}:{index}", "recipeId": rid, "materialId": material_id,
                             "nameRaw": name, "quantityRaw": quantity, "locator": locator,
                             "legacyLookupKey": alias, "legacyTarget": target, "candidatePreparationId": target_id,
                             "candidateTechnicalMaterialId": technical_id,
                             "matchStatus": "AMBIGUOUS_MATCH" if conflict_ids else ("CANDIDATE_MATCH" if target else "UNMATCHED"),
                             "conflictIds": conflict_ids, "approvedRelationship": None})
    tech_ids = [card for card in technical if card["id"].startswith("technical-material:")]
    for row in uses:
        assert row["candidateTechnicalMaterialId"] is None or any(card["id"] == row["candidateTechnicalMaterialId"] for card in tech_ids)
    return {"formatVersion": 1, "approvalStatus": UNAPPROVED,
            "materials": list(materials.values()), "technicalMaterials": [
                {"id": card["id"], "nameRaw": card["nameRaw"], "outputPlu": card["plu"], "locator": card["locator"],
                 "inputIngredientPlus": [row["ingredientPlu"] for row in card["ingredients"] if row["ingredientPlu"]],
                 "state": "CUT_OR_TRIMMED", "approvalStatus": UNAPPROVED} for card in tech_ids],
            "ingredientUses": uses, "setComponents": components}


def observations(snapshot, register):
    files = {item["filename"]: item["id"] for item in register["files"]}
    records = []

    def observe(entity, field, raw, locator, normalized=None, unit=None, scope=None, evidence_status="OBSERVED"):
        filename = locator.get("filename") or PurePosixPath(locator["sourcePath"]).name
        source_id = files[filename]
        normalized_locator = {"filename": filename, **locator}
        records.append({"entityId": entity, "field": field, "originalValue": raw,
                        "normalizedValue": normalized, "unit": unit, "sourceId": source_id,
                        "locator": normalized_locator, "scope": scope, "evidenceStatus": evidence_status,
                        "approvalStatus": UNAPPROVED})

    data = snapshot["datasets"]
    for collection in ("RECIPES", "SAND_INFO", "DEFROST", "SHELF"):
        for item, provenance in zip(data[collection], snapshot["recordProvenance"][collection], strict=True):
            for field, value in item.items():
                normalized = mass_from_title(value) if field == "weight" else None
                observe(f"legacy:{item['id']}", "legacyCardNominalMass" if normalized else field, value,
                        {**provenance["locator"], "jsonField": field},
                        normalized["normalizedValue"] if normalized else None, normalized["unit"] if normalized else None,
                        {"dataset": collection, "category": item.get("cat"), "tab": item.get("tab")},
                        "HISTORICAL_SOURCE_EVIDENCE")

    extracted = STAGING / "extracted"
    for row in load(extracted / "products.json")["records"]:
        sku_id = f"sku:{row['plu']}"
        locator = row["locator"]
        observe(sku_id, "plu", row["plu"], {**locator, "cell": row["cells"]["A"]["cell"]}, row["plu"], scope="Workbook sellable-product identifier")
        observe(sku_id, "productTitle", row["name"], {**locator, "cell": row["cells"]["B"]["cell"]})
        observe(sku_id, "assortmentTier", row["assortmentCluster"], {**locator, "cell": row["cells"]["C"]["cell"]}, scope="Workbook listed tier")
        for price in row["priceObservations"]:
            observe(sku_id, "commercialNumber", price["valueRaw"], {**locator, "cell": price["cell"]},
                    scope={"label": price["label"], "currency": price.get("currency"), "date": price.get("effectiveDate")},
                    evidence_status="INTERPRETATION_UNVERIFIED")
        mass = mass_from_title(row["name"])
        if mass:
            observe(sku_id, "productTitleDeclaredMass", mass["raw"], {**locator, "cell": row["cells"]["B"]["cell"]}, mass["normalizedValue"], "g")

    for store in load(extracted / "stores.json")["records"]:
        entity = f"store-observation:{store['storeCode']}:{store['locator']['row']}"
        for column, name in zip("ABC", ("storeCode", "name", "displayCabinetCount"), strict=True):
            cell = store["cells"][column]
            observe(entity, name, cell["valueRaw"], {**store["locator"], "cell": cell["cell"]}, store[name], scope="Workbook store row")

    for item in load(extracted / "pick-list.json")["records"]:
        observe(f"sku:{item['plu']}", "plu", item["plu"], item["source"], item["plu"], scope="Pick-list printed identifier")
        observe(f"sku:{item['plu']}", "productTitle", item["productName"], item["source"])

    sandwich = load(extracted / "sandwich-products.json")
    for item in sandwich["records"]:
        entity, locator = f"sku:{item['plu']}", item["source"]
        observe(entity, "plu", item["plu"], locator, item["plu"], scope="Sandwich program sale item")
        observe(entity, "productTitle", item["productName"], locator)
        mass, price = item["salesMassObservation"], item["salePriceObservation"]
        observe(entity, "documentedSalePortionMass", mass["raw"], locator, mass["grams"], "g", "Sandwich program triangle")
        observe(entity, "documentedProgramPrice", price["raw"], locator, price["value"], "RUB", "Historical sandwich program price")
        observe(entity, "replacesProgramPlu", item["replacesPrintedPlu"], locator, item["replacesPrintedPlu"],
                scope={"replacementOutProductTitle": item["replacedProductRaw"]})
    for item in sandwich["addressProgramStores"]:
        observe(f"sandwich-program-store:{item['sapCode']}", "programSapCode", item["sapCode"], item["source"],
                item["sapCode"], scope={"storeName": item["storeName"], "currentEligibility": "UNVERIFIED"})

    for cluster in load(extracted / "assortment.json")["clusters"]:
        for index, pos in enumerate(cluster["positions"]):
            observe(f"assortment:{cluster['id']}:{index + 1}", "listedProductTitle", pos["nameRaw"], pos["locator"],
                    scope={"guideCluster": cluster["id"], "pluPrinted": False})

    for card in load(extracted / "technical-cards.json")["records"]:
        locator, entity = card["locator"], card["id"]
        for field, raw in card.items():
            if field in {"source", "locator", "ingredients", "steps"}:
                continue
            detail = raw if isinstance(raw, dict) else {}
            observe(entity, field, raw, {**detail.get("locator", locator), "jsonField": field},
                    normalized=detail.get("normalizedGrams"), unit="g" if detail.get("normalizedGrams") is not None else None,
                    scope="Technical document transcription",
                    evidence_status="OBSERVED_IN_TECHNICAL_CARD")
        for row in card["ingredients"]:
            part = f"{entity}:composition:{row['row']}"
            observe(part, "ingredientName", row["nameRaw"], row["locator"], scope=row["kind"])
            observe(part, "ingredientPlu", row["ingredientPlu"], {**row["locator"], "column": "PLU продуктов"},
                    row["ingredientPlu"], scope="Technical ingredient identifier namespace",
                    evidence_status="BLANK_SOURCE_CELL" if row["ingredientPlu"] is None else "OBSERVED")
            for field in ("grossMass", "coldProcessingLoss", "netMass", "thermalProcessingLoss", "finishedMass"):
                quantity = row[field]
                observed = quantity.get("rawValue")
                observe(part, field, observed, quantity["locator"], quantity.get("normalizedGrams", quantity.get("normalizedValue")),
                        "g" if "normalizedGrams" in quantity else quantity.get("unit"), scope=row["kind"],
                        evidence_status="BLANK_SOURCE_CELL" if observed is None else "OBSERVED")
        for step in card["steps"]:
            observe(entity, "preparationStep", step["textRaw"], step["locator"], scope={"order": step["order"]})
    return {"formatVersion": 1, "approvalStatus": UNAPPROVED, "observations": records,
            "approvedOperationalValues": [], "recordCount": len(records)}


def pilot(snapshot, catalog, mappings, conflict_register):
    data = snapshot["datasets"]
    linked = {row["skuId"]: row["matchStatus"] for row in mappings["records"]}
    product_rows = [{"id": row["id"], "plu": row["plu"], "name": row["name"], "identityType": row["identityType"],
                     "recipeStatus": linked.get(row["id"], "UNMATCHED"), "operationalRecipeAvailable": False}
                    for row in catalog]
    recipe_index = [{"id": row["id"], "name": row["name"], "categoryId": row["cat"], "tabId": row["tab"]}
                    for row in data["RECIPES"]]
    result = {"formatVersion": 1, "classification": "DEVELOPMENT_ONLY", "approvalStatus": UNAPPROVED,
              "products": product_rows, "recipeIndex": recipe_index,
              "categories": [{"id": category_id, "title": category["title"], "tabs": category["tabs"]}
                             for category_id, category in data["CATS"].items()],
              "operationalValues": [], "approvedInstructions": []}
    manifest = {
        "formatVersion": 1, "classification": result["classification"], "approvalStatus": UNAPPROVED,
        "included": {"productIdentityRows": len(product_rows), "recipeIndexRows": len(recipe_index),
                     "categoryRows": len(result["categories"]), "operationalValues": 0},
        "excluded": {"operationalRecipeCards": len(data["RECIPES"]), "operationalGuideCardsFromLegacy": len(data["SAND_INFO"]),
                     "defrostProcedures": len(data["DEFROST"]), "shelfRows": sum(len(group["rows"]) for group in data["SHELF"]),
                     "assets": "ALL", "timers": "ALL", "calculators": "ALL", "storeEligibility": "ALL",
                     "commercialQuantitiesAndPrices": "ALL"},
        "unverifiedCriticalConflictIds": [row["id"] for row in conflict_register["conflicts"]
                                          if row["severity"] == "CRITICAL"],
        "approvalEvidence": [],
    }
    return result, manifest


def main():
    snapshot = load(STAGING / "legacy/legacy-snapshot.json")
    register = load(STAGING / "evidence/source-register.json")
    conflicts = load(STAGING / "evidence/conflicts.json")
    catalog = load(STAGING / "reconciled/product-catalog.json")["records"]
    mappings = load(STAGING / "reconciled/recipe-mappings.json")
    field_rows = observations(snapshot, register)
    write(STAGING / "evidence/field-observations.json", field_rows)
    technical = load(STAGING / "extracted/technical-cards.json")["records"]
    write(STAGING / "reconciled/ingredient-mappings.json", ingredient_mappings(snapshot, technical))
    dataset, manifest = pilot(snapshot, catalog, mappings, conflicts)
    destination = STAGING / "pilot/pilot-dataset.json"
    write(destination, dataset)
    manifest.update(datasetPath="data/staging/pilot/pilot-dataset.json", sha256=sha(destination))
    write(STAGING / "pilot/pilot-manifest.json", manifest)
    print(f"Generated {field_rows['recordCount']} private observations and a metadata-only pilot")


if __name__ == "__main__":
    main()
