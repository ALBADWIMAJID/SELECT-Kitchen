# 09 · Development pilot dataset

**DEVELOPMENT_ONLY · NOT_APPROVED_FOR_OPERATIONAL_USE.** The pilot is a fixture for catalog browsing, identity lookup and migration tests. It includes the source-backed commercial identity rows, an index of all 99 legacy recipes, and the seven category names with their 16 tab labels. Product names can retain a mass token printed as part of the title. No sale, yield or preparation weight is exported as an actionable field. [Pilot dataset](../../data/staging/pilot/pilot-dataset.json), [pilot manifest](../../data/staging/pilot/pilot-manifest.json).

| Data group | Pilot disposition |
|---|---|
| SKU and recipe metadata | Product IDs, names, product form and association status. Recipe index IDs, names, category and tab IDs. No candidate relationship becomes executable preparation guidance. |
| All 99 executable recipes, three sandwich reference cards, three defrost procedures and 75 shelf rows | Excluded from the actionable pilot. Preserved in the immutable legacy evidence snapshot. |
| Ingredient amounts, 18 batches, calculations and 44 timer-backed steps | Excluded from actionable fields. The approved operational arrays are empty. |
| Cut jalapeño, dressed rice, trout defrost, Mexican bake timing and specialty Shawarma grill timing | All five critical issues are covered by the pilot exclusion and remain in the conflict register. |
| Technical cards, operational PDFs, private photos and QR crops/payloads, stores and assortment assignments | Kept in restricted staging/evidence. Eligibility, retention, authorities and online/offline distribution require owner confirmation. |

The manifest records the pilot checksum, included and excluded counts, classification and outstanding critical IDs. The validation suite enforces a closed field allowlist on pilot products and recipes and verifies the absence of approved values. Owner sign-off would be a separate documented release action. [Validation](08_DATA_VALIDATION_REPORT.md), [updated conflicts](06_UPDATED_CONFLICT_REGISTER.md).
