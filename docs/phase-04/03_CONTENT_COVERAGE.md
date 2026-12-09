# Content coverage

The application uses the existing extraction and reconciliation results. The legacy dataset is semantically identical to the validated snapshot. The route regression visits every commercial product and every addressable card.

| Area | Count | Review state |
|---|---:|---|
| Sales product identities | 75 | PRESENT_AND_ACCESSIBLE |
| Legacy recipes, including 38 preparations | 99 | PRESENT_WITH_REVIEW_STATUS |
| Addressable cards including 3 sandwich guides and 3 defrost cards | 105 | PRESENT_WITH_REVIEW_STATUS |
| Original preparation and procedure steps | 565 | PRESENT_AS_READ_ONLY_REFERENCE |
| Source timer definitions | 44 | PRESENT_AS_READ_ONLY_REFERENCE |
| Fixed batch tables | 18 | PRESENT_AS_READ_ONLY_REFERENCE |
| Shelf-life rows in 6 categories | 75 | PRESENT_WITH_REVIEW_STATUS |
| Legacy category labels and subcategories | 7 categories, 16 subcategories | PRESENT_AND_ACCESSIBLE |
| Prepared material labels, ingredient uses, set links | 121, 357, 32 | PRESENT_WITH_REVIEW_STATUS |
| Product–recipe relationships | 67 | PRESENT_WITH_REVIEW_STATUS |
| Technical cards, PDFs and source observations | 6 transcriptions, 12 PDF entries, 3,527 observations | PRESENT_AS_READ_ONLY_REFERENCE |
| Workbook store observations | 398 | PRESENT_WITH_REVIEW_STATUS |
| Reviewed conflict register | 23 records, including 5 critical | PRESENT_WITH_REVIEW_STATUS |
| Mapped photos and verified QR images | 70 SKU photos, 66 QR images | PRESENT_AND_ACCESSIBLE |
| SKU photos missing from source | 5 | MISSING_FROM_SOURCE |
| Receipt screenshot examples | See photo and document report | PRESENT_AS_READ_ONLY_REFERENCE for the document text |

The site retains 55 candidate, eight ambiguous and four source-supported recipe associations. Eight sales products lack an identified recipe relationship. The 45 unmatched recipes remain independently accessible. Workbook cumulative counts are 40/57/65, and guide counts are 40/55/63. The workbook adds three address-program positions. The assortment view separates both sources and preserves historical store observations without inferring current eligibility.

Known critical review items cover cut jalapeño, dressed rice, trout defrost applicability, Mexican pizza bake time and specialty Shawarma grill time. Fixed batch selection reads existing cells and follows the original display unit conventions. Live timers, cooking checklists and formulas requiring operational decisions belong to later work.

[SKU photography and QR coverage matrix](coverage-matrix.json) · [Phase 02 reconciliation](../phase-02/10_EXECUTIVE_SUMMARY.md)
