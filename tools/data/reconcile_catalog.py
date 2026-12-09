"""Build Phase 02 commercial identities and auditable recipe and assortment links."""

import re
from collections import Counter, defaultdict

from phase2_common import STAGING, UNAPPROVED, load, write


WHOLE_AND_SLICE = {
    "pz-alfredo": ("78037891", "78037892"), "pz-bbq": ("78037889", "78037890"),
    "pz-margarita": ("78037897", "78037898"), "pz-ham": ("78037893", "78037894"),
    "pz-pepperoni": ("78037901", "78037902"), "pz-meat": ("78037899", "78037900"),
    "pz-4cheese": ("78037903", "78037904"), "pz-tomyam": ("78039432", "78039484"),
    "pz-mexican": ("78039348", "78039349"),
}
SHAWARMA_VARIANTS = {
    "sw-mini": ("78037928", "78037927"), "sw-chicken": ("78037930", "78037929"),
    "sw-cheese": ("78039478", "78039480"), "sw-spicy": ("78039479", "78039481"),
}
# Reviewed associations include commercial labels abbreviated or differently ordered in the sources.
# Each link retains both records and is scoped to identity investigation.
REVIEWED_ALIASES = {
    "78037933": "bg-cheese", "78037934": "bg-chicken",
    "78037980": "rl-mini-cuc", "78037979": "rl-mini-trout", "78038009": "rl-phil",
    "78038075": "on-shrimp-surimi", "78038076": "on-trout", "78037976": "rl-gunkan",
    "78038123": "set-mini-mix", "78038077": "bur-surimi", "78038051": "rl-samurai",
    "78038017": "bk-cucumber", "78038048": "rl-osaka", "78038047": "rl-okinawa",
    "78038018": "bk-california", "78038020": "bk-sake", "78037977": "rl-lava-shrimp",
    "78038011": "rl-snow-cal", "78038012": "rl-dragon", "78038015": "rl-dragon-light",
    "78038010": "rl-phil-light", "78038079": "set-phil-light-cal", "78037978": "rl-lava-trout",
    "78038019": "rl-mango", "78038129": "set-light", "78038078": "set-phil-cal",
    "78038082": "set-sumo", "78038132": "set-fukui", "78039674": "set-2",
    "78038081": "set-1", "78038080": "set-duo", "78038131": "set-premium",
    "78038514": "bowl-chicken", "78038429": "k-burger", "78038430": "k-grill",
    "78038431": "k-pepbbq", "78039345": "bur-shrimp",
}
SANDWICH_PORTIONS = {"78038277": "sand-tuna", "78038276": "sand-chick-pep",
                     "78038275": "sand-chick-moz", "78038274": "sand-turkey"}
PRODUCT_TITLE_MASS = re.compile(r"(?P<value>\d+(?:[.,]\d+)?)\s*(?P<unit>гр?)(?:\.)?$", re.I)


def key(text, strip_mass=False):
    value = text.casefold().replace("ё", "е").strip()
    if strip_mass:
        value = PRODUCT_TITLE_MASS.sub("", value).strip()
    else:
        value = PRODUCT_TITLE_MASS.sub(lambda match: f"{match['value'].replace(',', '.')}г", value)
    value = re.sub(r"^мл\W+", "", value)
    return " ".join(re.findall(r"\w+", value))


def mass_from_title(name):
    match = PRODUCT_TITLE_MASS.search(name.strip())
    if match is None:
        return None
    raw = match.group(0)
    grams = float(match["value"].replace(",", "."))
    return {"raw": raw, "normalizedValue": int(grams) if grams.is_integer() else grams,
            "unit": "g", "field": "PRODUCT_TITLE_DECLARED_MASS"}


def identity_type(plu, name):
    if any(plu == pair[0] for pair in WHOLE_AND_SLICE.values()):
        return "WHOLE_PRODUCT"
    if plu in SANDWICH_PORTIONS or any(plu == pair[1] for pair in WHOLE_AND_SLICE.values()):
        return "INDIVIDUAL_SALES_PORTION"
    if any(plu in pair for pair in SHAWARMA_VARIANTS.values()):
        return "SHAWARMA" if key(name).startswith("шаурма") else "SHAVERMA"
    if key(name).startswith("сет "):
        return "SET"
    return "SALES_PRODUCT"


def group_plu(records):
    groups = defaultdict(list)
    for row in records:
        identifier = row.get("plu")
        if identifier is not None:
            if not isinstance(identifier, str) or not re.fullmatch(r"\d+", identifier):
                raise ValueError(f"Invalid source PLU: {identifier!r}")
            groups[identifier].append(row)
    return groups


def catalog(excel, pick, cards, sandwich):
    by_excel = group_plu(excel)
    by_pick = group_plu(pick)
    by_tech = group_plu(cards)
    by_sandwich = group_plu(sandwich)
    by_tech_candidate = {row["filenamePluCandidate"]: row for row in cards if row.get("filenamePluCandidate")}
    result = []
    for plu in sorted(by_excel.keys() | by_pick.keys() | by_tech.keys() | by_sandwich.keys()):
        xlsx, pick_rows, tech, program = by_excel[plu], by_pick[plu], by_tech[plu], by_sandwich[plu]
        if xlsx:
            name = xlsx[0]["name"]
        elif pick_rows:
            name = pick_rows[0]["productName"]
        elif program:
            name = program[0]["productName"]
        else:
            name = tech[0]["nameRaw"]
        evidence = [{"role": "EXCEL", "rawName": row["name"], "locator": row["locator"]} for row in xlsx]
        evidence += [{"role": "PICK_LIST", "rawName": row["productName"], "locator": row["source"]}
                     for row in pick_rows]
        evidence += [{"role": "SANDWICH_PROGRAM", "rawName": row["productName"], "locator": row["source"]}
                     for row in program]
        evidence += [{"role": "TECHNICAL_CARD", "rawName": row["nameRaw"], "association": "EXACT_IDENTIFIER_MATCH",
                      "locator": row["locator"]} for row in tech]
        candidate = by_tech_candidate.get(plu)
        if candidate is not None:
            if not xlsx or not pick_rows or key(candidate["nameRaw"]) != key(name):
                raise ValueError(f"Technical card title and independent sales identity disagree: {plu}")
            evidence.append({"role": "TECHNICAL_CARD", "rawName": candidate["nameRaw"],
                             "association": "SOURCE_SUPPORTED_MATCH", "locator": candidate["locator"],
                             "basis": "Matching technical title, product form and weight; workbook/pick list verify the filename PLU."})
        result.append({
            "id": f"sku:{plu}", "plu": plu, "name": name, "identityType": identity_type(plu, name),
            "sources": evidence, "identifierVerification": "VERIFIED_SOURCE_IDENTIFIER",
            "identityMatchStatus": "EXACT_IDENTIFIER_MATCH" if sum(bool(rows) for rows in (xlsx, pick_rows, tech, program)) > 1
            else "SOURCE_SUPPORTED_MATCH",
            "titleMassObservation": mass_from_title(name), "approvedSalesWeight": None,
            "approvalStatus": UNAPPROVED,
        })
    return result


def recipe_links(skus, recipes, locators):
    by_plu = {item["plu"]: item for item in skus}
    by_id = {row["id"]: row for row in recipes}
    links = []

    def add(plu, recipe_id, relationship, status, explanation):
        sku, recipe = by_plu[plu], by_id[recipe_id]
        if relationship == "SAME_RECIPE_CANDIDATE" and sku["titleMassObservation"]:
            expected = sku["titleMassObservation"]["normalizedValue"]
            legacy = mass_from_title(recipe.get("weight", ""))
            if legacy and legacy["normalizedValue"] != expected:
                explanation += " The commercial title mass and legacy card mass differ."
        links.append({"skuId": sku["id"], "recipeId": recipe_id, "relationship": relationship,
                      "matchStatus": status, "basis": explanation, "recipeLocator": locators[recipe_id],
                      "skuLocators": [row["locator"] for row in sku["sources"]], "approvalStatus": UNAPPROVED})

    for recipe_id, (whole, portion) in WHOLE_AND_SLICE.items():
        add(whole, recipe_id, "SAME_RECIPE_CANDIDATE", "CANDIDATE_MATCH",
            "Whole product identity and nominal mass correspond to the legacy whole-pizza card.")
        add(portion, recipe_id, "RELATED_WHOLE_PREPARATION", "CANDIDATE_MATCH",
            "Separate slice PLU for the same pizza family. This is a whole-recipe reference and carries no slice sales weight.")
    for recipe_id, variants in SHAWARMA_VARIANTS.items():
        for plu in variants:
            add(plu, recipe_id, "LEGACY_COMBINED_CARD_CANDIDATE", "AMBIGUOUS_MATCH",
                "The combined card names both products. Procedure equivalence for this specific variant remains unapproved.")
    for plu, recipe_id in SANDWICH_PORTIONS.items():
        add(plu, recipe_id, "RELATED_WHOLE_ASSEMBLY", "SOURCE_SUPPORTED_MATCH",
            "The sandwich program lists the matching named triangle for sale. Preserve the legacy whole assembly and the documented sale portion as separate values.")
    for plu, recipe_id in REVIEWED_ALIASES.items():
        add(plu, recipe_id, "SAME_RECIPE_CANDIDATE", "CANDIDATE_MATCH",
            "Reviewed product label and legacy card form or composition. The legacy row carries no PLU.")

    missing_recipes = [
        {"recipeId": row["id"], "name": row["name"], "recipeLocator": locators[row["id"]],
         "matchStatus": "UNMATCHED", "scope": "PREPARATION" if row["tab"] == "pf" else "FINISHED_OR_SET"}
        for row in recipes if row["id"] not in {link["recipeId"] for link in links}
    ]
    missing_skus = [{"skuId": sku["id"], "matchStatus": "UNMATCHED"} for sku in skus
                    if sku["id"] not in {link["skuId"] for link in links}]
    return {"records": sorted(links, key=lambda row: row["skuId"]),
            "unmatchedSkus": missing_skus, "unmatchedRecipes": missing_recipes}


# PDF positions carry no PLUs. These manually reviewed name variants preserve mass and product form
# and point to published Excel/pick-list evidence for use in this comparison only.
ASSORTMENT_ALIASES = {
    "сет мини ролл с огурцом мини ролл с форелью 122г": "78038123",
    "сет филадельфия лайт снежная калифорния 200г": "78038079",
    "сет филадельфия снежная калифорния 215г": "78038078",
    "мл боул рисом мяса кур зап соус сп 230г": "78038514",
    "онигири с креветкой ванамей и сурими спайс 100г": "78038075",
    "лава ролл с креветкой ванамей 250г": "78037977",
    "ролл с креветкой ванамей и соусом манго 212г": "78038016",
    "ролл с филе форели и соусом манго 194г": "78038019",
}


def cluster_membership(excel, guide, skus, stores, sandwich):
    by_plu = {row["plu"]: row for row in skus}
    labels = {"низкий": "low", "базовый": "base", "высокий": "high", "по ап": "addressProgram"}
    workbook_tiers = {tier: [] for tier in labels.values()}
    for row in excel:
        tier = labels[row["assortmentCluster"].casefold().strip()]
        workbook_tiers[tier].append({"plu": row["plu"], "locator": row["locator"]})
    excel_names = defaultdict(set)
    catalog_names = defaultdict(set)
    for sku in skus:
        for evidence in sku["sources"]:
            name = evidence["rawName"]
            if not name:
                continue
            if evidence["role"] == "EXCEL":
                excel_names[key(name)].add(sku["plu"])
            if evidence["role"] == "PICK_LIST":
                catalog_names[key(name, strip_mass=True)].add(sku["plu"])
    manual = {key(name): plu for name, plu in ASSORTMENT_ALIASES.items()}
    guide_tiers = {}
    for cluster in guide["clusters"]:
        matches = []
        for position in cluster["positions"]:
            name = position["nameRaw"]
            comparable = key(name)
            candidates = excel_names.get(comparable) or ({manual[comparable]} if comparable in manual else None)
            if not candidates:
                candidates = catalog_names.get(key(name, strip_mass=True), set())
            plu = next(iter(candidates)) if len(candidates) == 1 else None
            if plu is not None and plu not in by_plu:
                raise ValueError(f"Assortment alias points to an absent SKU: {plu}")
            matches.append({"nameRaw": name, "locator": position["locator"], "plu": plu,
                            "candidatePlus": sorted(candidates), "matchStatus":
                            "SOURCE_SUPPORTED_MATCH" if plu else ("AMBIGUOUS_MATCH" if candidates else "UNMATCHED")})
        guide_tiers[cluster["id"]] = {"declaredCount": cluster["declaredCount"], "positions": matches}

    combined = set()
    comparisons = {}
    for tier in ("low", "base", "high"):
        combined |= {row["plu"] for row in workbook_tiers[tier]}
        pdf = {row["plu"] for row in guide_tiers[tier]["positions"] if row["plu"]}
        comparisons[tier] = {"workbookTierCount": len(workbook_tiers[tier]),
                             "workbookCumulativeCount": len(combined),
                             "guidePrintedCount": len(guide_tiers[tier]["positions"]),
                             "guideMatchedCount": len(pdf), "sharedCount": len(combined & pdf),
                             "workbookOnlyPlus": sorted(combined - pdf), "guideOnlyPlus": sorted(pdf - combined),
                             "guideUnmatchedPositions": [row for row in guide_tiers[tier]["positions"] if not row["plu"]]}
    positions = [{row["plu"] for row in guide_tiers[tier]["positions"] if row["plu"]} for tier in ("low", "base", "high")]
    by_store_code = defaultdict(list)
    for store in stores:
        by_store_code[store["storeCode"]].append(store["locator"])
    program_rows = [{**row, "workbookCodeMatches": by_store_code[row["sapCode"]],
                     "currentEligibility": "UNVERIFIED"} for row in sandwich["addressProgramStores"]]
    return {"workbookTiers": workbook_tiers, "guideTiers": guide_tiers, "comparisons": comparisons,
            "guideCumulativeByMatchedIdentity": positions[0] <= positions[1] <= positions[2],
            "workbookCumulativeStatus": "DERIVED_COMPARISON_USING_GUIDE_SCOPE",
            "storeMembership": {"status": "UNKNOWN", "records": [], "basis": "No store tier or program field in the available worksheet."},
            "addressProgram": {"listedProducts": len(workbook_tiers["addressProgram"]), "storeEligibility": "UNKNOWN",
                                "sandwichProgram": {"productPlus": [row["plu"] for row in sandwich["records"]],
                                    "documentedStoreRows": program_rows, "verifiedCurrentEligibility": False,
                                    "workbookCodeOverlap": sum(bool(row["workbookCodeMatches"]) for row in program_rows)}},
            "approvalStatus": UNAPPROVED}


def coverage(skus, links, clusters, images, qrs):
    rows = []
    for sku in skus:
        plu = sku["plu"]
        roles = {source["role"] for source in sku["sources"]}
        memberships = [tier for tier, value in clusters["guideTiers"].items()
                       if any(position["plu"] == plu for position in value["positions"])]
        recipe = [link for link in links["records"] if link["skuId"] == sku["id"]]
        photographs = [row["id"] for row in images if row.get("plu") == plu]
        qr = [row for row in qrs if row.get("printedPlu") == plu]
        rows.append({"skuId": sku["id"], "plu": plu, "name": sku["name"],
                     "inWorkbook": "EXCEL" in roles, "inPickList": "PICK_LIST" in roles,
                     "inSandwichProgram": "SANDWICH_PROGRAM" in roles,
                     "assortmentGuideTiers": memberships, "technicalCardAvailable": "TECHNICAL_CARD" in roles,
                     "legacyRecipeIds": [item["recipeId"] for item in recipe], "productionRecipeAvailable": False,
                     "recipeStatus": recipe[0]["matchStatus"] if recipe else "UNMATCHED",
                     "photoIds": photographs, "qrIds": [row["id"] for row in qr],
                     "verifiedQrIds": [row["id"] for row in qr if row.get("decodeStatus") in {"DECODED", "VERIFIED"}],
                     "identifierVerification": sku["identifierVerification"], "approvalStatus": UNAPPROVED})
    return rows


def main():
    extracted = STAGING / "extracted"
    reconciled = STAGING / "reconciled"
    excel = load(extracted / "products.json")["records"]
    pick = load(extracted / "pick-list.json")["records"]
    sandwich = load(extracted / "sandwich-products.json")
    stores = load(extracted / "stores.json")["records"]
    cards = load(extracted / "technical-cards.json")["records"]
    guide = load(extracted / "assortment.json")
    snapshot = load(STAGING / "legacy/legacy-snapshot.json")
    locators = {row["id"]: row["locator"] for row in snapshot["recordProvenance"]["RECIPES"]}
    images = load(reconciled / "image-manifest.json")["records"]
    qrs = load(reconciled / "qr-manifest.json")["records"]

    skus = catalog(excel, pick, cards, sandwich["records"])
    links = recipe_links(skus, snapshot["datasets"]["RECIPES"], locators)
    clusters = cluster_membership(excel, guide, skus, stores, sandwich)
    coverage_rows = coverage(skus, links, clusters, images, qrs)
    write(reconciled / "product-catalog.json", {"formatVersion": 1, "approvalStatus": UNAPPROVED, "records": skus})
    write(reconciled / "recipe-mappings.json", {"formatVersion": 1, "approvalStatus": UNAPPROVED, **links})
    write(reconciled / "cluster-membership.json", {"formatVersion": 1, **clusters})
    write(reconciled / "coverage-matrix.json", {"formatVersion": 1, "approvalStatus": UNAPPROVED, "records": coverage_rows})
    print(f"Reconciled {len(skus)} source SKUs. Recipe link statuses: {dict(Counter(row['matchStatus'] for row in links['records']))}")


if __name__ == "__main__":
    main()
