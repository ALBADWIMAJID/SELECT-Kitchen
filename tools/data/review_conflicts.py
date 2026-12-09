"""Carry Phase 01 decisions forward and attach independently checked Phase 02 evidence."""

from collections import Counter

from phase2_common import AUDIT, STAGING, UNAPPROVED, load, write
from reconcile_catalog import SHAWARMA_VARIANTS


PIZZA = "78039348 Пицца Мексиканская 998г.pdf"
SLICE = "78039349 Пицца Мексиканская кусок 123г.pdf"
CHEESE = "78039478 МЛ Шаурма сырная с чеддером 216г.pdf"
SPICY = "78039479 МЛ Шаурма острая с халапеньо 216г.pdf"
PEPPER = "Перец халапеньо резаный пф.pdf"
GREEN = "Перец зеленый сладкий зачищенный пф.pdf"
SANDWICH = "Мануал сэндвичи в КОК.pdf"
SHAWARMA = "Памятка по приготовлению шаурмы-шавермы.pdf"
ASSORTMENT = "Памятка_ассортимент_с_фото (1).pdf"
PICK = "Пик лист КОК.pdf"
XLSX = "Кластеризация_итог_ С ассортиментом по УА.xlsx"
SHEET = "E кластеры Много лосося"
LEGACY = "pamyatka-povara (6).html"


def page(filename, number, field, raw, document_date=None):
    return {"locator": {"filename": filename, "page": number, "section": field},
            "observedValue": raw, "documentDate": document_date}


def cells(address, raw):
    return {"locator": {"filename": XLSX, "sheet": SHEET, "range": address}, "observedValue": raw}


def html(lines, raw):
    return {"locator": {"filename": LEGACY, "lines": lines}, "observedValue": raw}


def scope_note(note, evidence=(), ids=(), status="INSUFFICIENT_EVIDENCE"):
    return {"possibleExplanation": note, "newEvidence": list(evidence),
            "affectedIds": list(ids), "status": status}


UPDATES = {
    "CF-01": scope_note("The technical card describes cut product and has an older date than the HTML dataset label. The opened jar is a separate state.",
        [page(PEPPER, 1, "Условия хранения; Срок годности; Технология приготовления",
              "Cut 0.5 × 0.5 cm, covered container, +2…+6 °C, no more than 72 h. Header PLU blank. Ingredient row PLU 3706452 identifies the source ingredient.", "2025-11-10")],
        ["legacy:sh-jalapeno", "technical-material:cut-jalapeno", "ingredient-plu:3706452"], "PENDING_OWNER_APPROVAL"),
    "CF-02": scope_note("Recovered documents contain no approved dressed-rice holding rule. Verify heating mode and physical controls.", ids=["legacy:rp-rice"]),
    "CF-03": scope_note("The assortment and pick list identify trout products. Product identification supplies no authority to reuse salmon defrost rules.",
        [page(PICK, 4, "РОЛЛЫ", "The pick list calls 78037979 a mini roll with trout fillet."),
         cells("A24:B24", "Workbook names a lightly salted trout product under PLU 78038076.")], ["legacy:df-fish", "legacy:rl-mini-trout", "sku:78037979", "sku:78038076"], "EVIDENCE_ADDED"),
    "CF-04": scope_note("К-пицца commercial identity is confirmed. No recovered card establishes its dough portion procedure.",
        [cells("A58:C60", "Three distinct К-пицца PLUs are по АП."), page(PICK, 2, "К-ПИЦЦА", "Separate printed identities 78038429, 78038430 and 78038431.")],
        ["legacy:pf-dough", "legacy:k-burger", "legacy:k-grill", "legacy:k-pepbbq"], "EVIDENCE_ADDED"),
    "CF-05": scope_note("The pick list supports product identity only. A scope-specific pickle technical card is still missing.",
        [page(PICK, 2, "К-ПИЦЦА", "78038429 К-пицца бургер")], ["legacy:k-burger", "legacy:pf-pickle", "sku:78038429"], "EVIDENCE_ADDED"),
    "CF-06": scope_note("The sandwich manual independently names a mayonnaise preparation for the topping. Sauce equivalence and allergen identity still require a formulation.",
        [page(SANDWICH, 2, "Организация приготовления", "The майонезный для шапок and Альфредо preparations are mentioned, with no formulation there.")],
        ["legacy:sand-tuna", "legacy:rp-bake-sauce"], "EVIDENCE_ADDED"),
    "CF-07": scope_note("The generic output label can be corrected in a future migration by treating the rice tier as dry input. The verified cooked yield is absent.", ids=["legacy:rp-rice"], status="RESOLUTION_PROPOSED"),
    "CF-08": scope_note("The supplied technical cards contain finished product masses. They do not establish this dough-batch input and remainder basis.", ids=["legacy:pf-dough"]),
    "CF-09": scope_note("Workbook and assortment titles supply a third type of mass evidence for several sets. Recipe output, condiments and commercial label mass may have distinct boundaries.",
        [cells("A42:B51", "Source title masses include Лайт 195 g, Сумо 365 g, Фукуи 400 g, №2 922 g and Филадельфия + Снежная Калифорния 215 g."),
         page(ASSORTMENT, 3, "СЕТЫ", "The high assortment repeats these commercial names and masses.")],
        ["legacy:set-2", "legacy:set-sumo", "legacy:set-fukui", "legacy:set-light", "legacy:set-phil-cal"], "EVIDENCE_ADDED"),
    "CF-10": scope_note("No corresponding raw input/production-yield source was recovered for the batch tables.", ids=["legacy:sh-bbq", "legacy:rp-lava", "legacy:rp-mango"]),
    "CF-11": scope_note("No recovered document establishes the portion and batch allowance convention.", ids=["legacy:rp-crab-shrimp"]),
    "CF-12": scope_note("A future exact unit calculation can avoid the float boundary. Approved rounding remains unknown.", ids=["legacy:rp-rice"], status="RESOLUTION_PROPOSED"),
    "CF-13": scope_note("A cucumber mini-roll commercial title confirms 110 g. The trout pick-list label has a distinct PLU with no printed mass. Neither establishes pre-trim yields.",
        [cells("A22:B22", "78037980 Мини ролл с огурцом 110г"), page(PICK, 4, "РОЛЛЫ", "Distinct IDs 78037979 trout and 78037980 cucumber.")],
        ["legacy:rl-mini-trout", "legacy:rl-mini-cuc", "sku:78037979", "sku:78037980"], "EVIDENCE_ADDED"),
    "CF-14": scope_note("Recovered pick-list identities leave the raw/cooked bacon association unverified.", ids=["legacy:pz-meat", "legacy:k-grill", "legacy:pf-bacon"]),
    "CF-15": scope_note("The workbook and pick list confirm a spicy trout onigiri identity. The filling formulation remains absent.",
        [cells("A24:B24", "78038076 Онигири с филе форели слабосоленым спайс 100г"),
         page(PICK, 5, "ОНИГИРИ и прочее", "78038076 Онигири с филе форели спайс")],
        ["legacy:on-trout", "legacy:rp-mix-trout", "sku:78038076"], "EVIDENCE_ADDED"),
}


EXTERNAL_UPDATES = {
    "XR-01": scope_note("Distinct identified whole and slice SKUs. The PDF header PLUs are blank, and the card associations are supported by titles, product form and workbook/pick-list IDs.",
        [cells("A70:B71", "78039348 whole title 998 g and 78039349 slice title 123 g."),
         page(PICK, 1, "ПИЦЦА 40 СМ", "78039348 whole."), page(PICK, 2, "ПИЦЦА 40 СМ КУСОК", "78039349 slice."),
         page(PIZZA, 1, "Масса готового изделия", "0.998 kg", "2025-11-28"),
         page(SLICE, 1, "Масса готового изделия", "0.123 kg", "2025-11-28")],
        ["sku:78039348", "sku:78039349", "legacy:pz-mexican"], "EXPLAINED_BY_DIFFERENT_SCOPE"),
    "XR-02": scope_note("Eight printed PLUs are four paired, distinct Shawarma and Shaverma variants. The guide groups the variants in recipe prose. Code grouping does not approve method equivalence.",
        [cells("A16:B19, A66:B69", "Four Шаурма and four Шаверма identifiers."),
         page(PICK, 3, "Бургер/Шаверма/Шаурма", "Eight distinct PLUs."), page(SHAWARMA, 1, "Рецептуры", "Combined-name 220 g and 170 g recipes.")],
        [f"sku:{plu}" for pair in SHAWARMA_VARIANTS.values() for plu in pair], "EXPLAINED_BY_DIFFERENT_SCOPE"),
    "XR-03": scope_note("Both cards print their own exact PLUs and both outputs are 0.216 kg. Neither covers a separate Shaverma PLU in its header.",
        [page(CHEESE, 1, "PLU; Выход готового блюда", "78039478; 0.216 kg", "2026-02-27"),
         page(SPICY, 1, "PLU; Выход готового блюда", "78039479; 0.216 kg", "2026-02-27"), cells("A68:B69", "Exact workbook IDs.")],
        ["sku:78039478", "sku:78039479", "sku:78039480", "sku:78039481"], "EVIDENCE_ADDED"),
    "XR-04": scope_note("The manual's commercial rows describe a sold triangle. The legacy headline masses describe two-triangle assembly. The four named portions corroborate the legacy approximate half values within the documented 21-store program.",
        [page(SANDWICH, 1, "Вводимый ассортимент", "78038277 tuna 104 g; 78038276 chicken/pepperoni/ham 120 g; 78038275 chicken/mozzarella 115 g; 78038274 turkey/tomato 110 g. All show RUB 169 as documented program prices."),
         page(SANDWICH, 2, "Адресная программа", "21 named SAP store rows. The p. 1 implementation date is indicative, around 13 July 2026.")],
        ["legacy:sand-tuna", "legacy:sand-turkey", "legacy:sand-chick-pep", "legacy:sand-chick-moz",
         "sku:78038277", "sku:78038276", "sku:78038275", "sku:78038274"], "EXPLAINED_BY_DIFFERENT_SCOPE"),
    "XR-05": scope_note("Workbook and guide corroborate title masses for multiple rolls. Legacy recipe masses differ for Лава, Дракон Лайт, Филадельфия Лайт and some baked rolls; their measurement stages remain unverified.",
        [cells("A29:B41", "Commercial title mass observations."), page(ASSORTMENT, 3, "РОЛЛЫ", "Printed names with masses.")], status="EVIDENCE_ADDED"),
    "XR-06": scope_note("Workbook classifies three К-пицца SKUs as по АП. The guide's cumulative pages omit all three. No store eligibility field or rule was supplied.",
        [cells("A58:C60", "78038429/78038430/78038431 по АП"), page(ASSORTMENT, 3, "ВЫСОКИЙ КЛАСТЕР", "К-пицца not in the global list.")],
        ["sku:78038429", "sku:78038430", "sku:78038431"], "EXPLAINED_BY_DIFFERENT_SCOPE"),
    "XR-07": scope_note("Coverage now records product presence and candidate recipe associations. Lack of a source-to-legacy PLU means those recipe associations need owner review.",
        [cells("A2:B71", "68 workbook sales identities. Blank rows 43–44."), page(PICK, 1, "ПИЦЦА 40 СМ", "Example independent printed identifiers.")],
        status="EVIDENCE_ADDED"),
    "XR-08": scope_note("The recovered technical card supplies 72 h for the cut state; existing 12 h and 36 h remain conflicting pending applicability and authority review.",
        UPDATES["CF-01"]["newEvidence"], UPDATES["CF-01"]["affectedIds"], "PENDING_OWNER_APPROVAL"),
    "XR-09": scope_note("Mexican pizza cards and two Shawarma cards provide direct cook evidence that differs from legacy timing. See CF-16 and CF-17.",
        [page(PIZZA, 1, "Технология приготовления, 13–14", "300–350 °C and 4.5–5 min", "2025-11-28"),
         page(CHEESE, 1, "Технология приготовления, 7", "200 °C and 30–45 s с двух сторон", "2026-02-27")],
        ["sku:78039348", "sku:78039349", "sku:78039478", "sku:78039479"], "PENDING_OWNER_APPROVAL"),
    "XR-10": scope_note("The green pepper card confirms the cleaned semifinished state, precision cut, mass stages and holding. Its product PLU is blank.",
        [page(GREEN, 1, "Состав; Технология приготовления; Условия хранения", "Gross 1.177 kg, net 1 kg, finished 1 kg; strips 3 cm long and 0.3–0.4 cm thick; +2…+6 °C, no more than 12 h.", "2026-02-18")],
        ["technical-material:green-pepper", "legacy:pz-mexican"], "EVIDENCE_ADDED"),
}


def new_conflict(identifier, subject, severity, field, scope, new_evidence, ids, explanation, resolution, status):
    return {"id": identifier, "subject": subject, "severity": severity, "field": field, "scope": scope,
            "originalFinding": None, "newEvidence": new_evidence, "affectedIds": ids,
            "possibleExplanation": explanation, "recommendedResolution": resolution,
            "missingEvidence": "Current effective applicability and responsible-owner decision.",
            "approvalRequirements": "Product operations and food safety for operational fields. Assortment owner for commercial scope.",
            "status": status, "operationalApproval": UNAPPROVED}


NEW = [
    new_conflict("CF-16", "Пицца Мексиканская", "CRITICAL", "Cooking duration", "Whole and slice technical documents; legacy whole recipe",
        [page(PIZZA, 1, "Технология приготовления, 13–14", "300–350 °C, 4.5–5 min", "2025-11-28"),
         page(SLICE, 1, "Технология приготовления, 13–14", "300–350 °C, 4.5–5 min", "2025-11-28"),
         html("198, 246–249", "300–350 °C, 2.5–3 min; 180 s timer")],
        ["sku:78039348", "sku:78039349", "legacy:pz-mexican"],
        "Shared legacy bake instructions and technical method may have different process or equipment scope.",
        "Confirm current equipment-specific bake procedure and timer semantics. No pilot timer.", "PENDING_OWNER_APPROVAL"),
    new_conflict("CF-17", "Шаурма сырная и острая", "CRITICAL", "Grill duration and side semantics", "Specialty Shawarma only in technical PLU headers",
        [page(CHEESE, 1, "Технология приготовления, 7", "200 °C, 30–45 сек. с двух сторон", "2026-02-27"),
         page(SPICY, 1, "Технология приготовления, 7", "200 °C, 30–45 сек. с двух сторон", "2026-02-27"),
         page(SHAWARMA, 2, "Рецептуры острой и сырной", "Manual specifies 15 seconds per side."),
         html("354–361", "200 °C, 15 seconds each side; one 15 s timer on each card.")],
        ["sku:78039478", "sku:78039479", "legacy:sw-cheese", "legacy:sw-spicy"],
        "Technical wording leaves the 30–45 seconds per-side versus total interpretation open.",
        "Confirm approved grill timing, packaging sequence and applicability by PLU, equipment and side. No pilot timer.", "PENDING_OWNER_APPROVAL"),
    new_conflict("CF-18", "Роллы и наборы", "MEDIUM", "Title mass vs legacy nominal recipe mass", "Commercial titles and recipe-card header string fields",
        [cells("A29:B41", "Examples: baked cucumber 250 g, baked California 246 g, Lava shrimp/trout 250 g, Dragon Light 190 g, Philadelphia Light 185 g."),
         page(ASSORTMENT, 3, "РОЛЛЫ", "Repeats the commercial title masses."),
         html("431–448, 467–506", "Values include 238/234 g for baked cucumber/California, 238 g for both Lava rolls, 170 g for Dragon Light and 186 g for Philadelphia Light.")],
        [f"sku:{plu}" for plu in ("78038017", "78038018", "78037977", "78037978", "78038015", "78038010")],
        "The fields can represent different weight stages or commercially revised formulations.",
        "Retain separate mass observations and request current product and technical records.", "PENDING_OWNER_APPROVAL"),
    new_conflict("CF-19", "Шаурма сырная и острая", "HIGH", "Cabbage identity in technical cards", "Ingredient table and organoleptic description within each technical card",
        [page(CHEESE, 1, "Состав; Органолептические показатели", "The ingredient table lists white cabbage. Description says red cabbage.", "2026-02-27"),
         page(SPICY, 1, "Состав; Органолептические показатели", "The ingredient table lists white cabbage. Description says red cabbage.", "2026-02-27"),
         html("354–360", "Both legacy cards list white cabbage.")],
        ["sku:78039478", "sku:78039479", "legacy:sw-cheese", "legacy:sw-spicy"], "Potentially reused description text.",
        "Confirm the intended cabbage material per PLU and document a corrected approved source.", "PENDING_OWNER_APPROVAL"),
    new_conflict("CF-20", "Пицца Мексиканская", "HIGH", "Dough edge formation", "Whole recipe and two technical cards",
        [page(PIZZA, 1, "Технология приготовления, 3 and 5", "БЕЗ БОРТОВ; grease circumference.", "2025-11-28"),
         page(SLICE, 1, "Технология приготовления, 3 and 5", "БЕЗ БОРТОВ; grease circumference.", "2025-11-28"),
         html("199, 246–249", "Generic DOUGH instruction says формируем борты. The Mexican step list does not invoke OIL.")],
        ["sku:78039348", "sku:78039349", "legacy:pz-mexican"], "Legacy shared dough text may not reflect this technical-card scope.",
        "Confirm product-specific edge and oil application with the recipe owner.", "PENDING_OWNER_APPROVAL"),
    new_conflict("CF-21", "Ассортимент кластеров", "MEDIUM", "Product membership across workbook and guide", "Global tier comparisons. Store assignments unknown.",
        [cells("A2:C71", "Incremental counts 40/17/8, plus 3 по АП. Cumulative workbook comparison 40/57/65."),
         *[page(ASSORTMENT, index, "ВСЕГО", f"{count} positions") for index, count in enumerate((40, 55, 63), 1)]],
        ["assortment:low", "assortment:base", "assortment:high"], "The guide omits the four Шаверма variants and lists two rolls absent from Excel. Pick list corroborates the two roll identifiers.",
        "Confirm the current tier and regional scope with product operations. Keep source memberships separate.", "PENDING_OWNER_APPROVAL"),
]


def build(previous):
    conflicts = []
    for row in previous["conflicts"]:
        update = UPDATES[row["id"]]
        conflicts.append({"id": row["id"], "subject": row["subject"], "severity": row["severity"], "field": row["field"],
                          "scope": "See per-source locators and affected identities.", "originalFinding": row, **update,
                          "recommendedResolution": row["verification_action"], "missingEvidence": update["possibleExplanation"],
                          "approvalRequirements": "Authorized owner review. Food safety approval required for critical parameters.",
                          "operationalApproval": UNAPPROVED})
    followups = [{"id": row["id"], "subject": row["subject"], "originalFinding": row,
                  **EXTERNAL_UPDATES[row["id"]], "operationalApproval": UNAPPROVED}
                 for row in previous["external_checks"]]
    workbook = load(STAGING / "extracted/workbook-inspection.json")
    store_groups = workbook["stores"]["sameCodeDifferentCabinetCount"]
    store_conflict = new_conflict("CF-22", "Витрины в Лист3", "MEDIUM", "Display cabinet counts for the same store code",
        "Hidden workbook sheet Лист3. No effective-date or cluster fields are present.",
        [{"locator": {**row["locator"], "cell": row["cell"]}, "observedValue": row["value"], "storeCode": group["storeCode"]}
         for group in store_groups for row in group["observations"]],
        [f"store-code:{group['storeCode']}" for group in store_groups],
        f"{len(store_groups)} repeated codes have different reported count observations. Their effective context is missing.",
        "Confirm current store/cabinet scope with the source owner. Preserve each raw row and leave cluster assignments unknown.",
        "PENDING_OWNER_APPROVAL")
    card_masses = new_conflict("CF-23", "Пицца Мексиканская", "MEDIUM", "Printed thermal loss percentages and row masses",
        "Whole and slice technical ingredient tables. Figures transcribed as separate columns.",
        [page(PIZZA, 1, "Состав, rows Перец халапеньо and Соус барбекю",
              "Jalapeño 0.030 kg net, 0.020 kg finished and 0.00% thermal loss. BBQ 0.040 kg net, 0.040 kg finished and 33.33% thermal loss.", "2025-11-28"),
         page(SLICE, 1, "Состав, rows Перец халапеньо and Соус барбекю",
              "Jalapeño 0.004 kg net, 0.002 kg finished and 0.00% thermal loss. BBQ 0.005 kg net, 0.005 kg finished and 33.33% thermal loss.", "2025-11-28")],
        ["sku:78039348", "sku:78039349", "technical-card:mexican-whole", "technical-card:mexican-slice"],
        "Printed percentages and column-to-column changes have inconsistent apparent arithmetic. The percentage basis or transcription history is unknown.",
        "Ask the document owner to confirm intended loss and mass definitions. Preserve all original columns.", "PENDING_OWNER_APPROVAL")
    new = [*NEW, store_conflict, card_masses]
    return {"formatVersion": 1, "approvalStatus": UNAPPROVED, "conflicts": [*conflicts, *new], "externalChecks": followups,
            "summary": {"originalConflictsRetained": len(conflicts), "newConflicts": len(new),
                        "externalChecksRetained": len(followups), "statusCounts": dict(Counter(item["status"] for item in [*conflicts, *new, *followups])),
                        "criticalOpen": sum(item["severity"] == "CRITICAL" for item in [*conflicts, *new]),
                        "approvedResolutions": 0}}


if __name__ == "__main__":
    result = build(load(AUDIT / "data-conflicts.json"))
    write(STAGING / "evidence/conflicts.json", result)
    print(result["summary"])
