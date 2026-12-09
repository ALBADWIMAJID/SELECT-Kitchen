# 12 – Executive summary

**Phase 01 status · PARTIALLY COMPLETE.** The one available source, `pamyatka-povara (6).html`, was fully reviewed and its factory data and user-facing behavior were tested locally. The expected workbook and 12 PDFs are missing. That leaves assortment and store classification, technical-card authority, independent PLU matching, and photo/QR verification open. The original HTML size is 211,671 bytes. Its intake and final SHA-256 are both `cbaa36afd875cc42922d226fd5be4cf9e5256ef4ac4f0d57e41443acb18d86f4`. [Source inventory](01_SOURCE_INVENTORY.md).

## Verified catalog and behavior

| Metric | Result |
| --- | ---: |
| Categories and subcategories | 7 and 16 |
| Recipe records | 99, comprising 61 finished recipe or set cards and 38 preparation cards |
| Other addressable cards | 3 sandwich operational cards and 3 defrost procedure cards, for 105 total |
| Preparation or defrost steps | 565, with 44 timer-backed steps |
| Ingredient data | 357 ingredient uses across recipe and batch rows, 122 exact labels and 115 normalized directory entries |
| Preset batch tables and set links | 18 batch tables and 32 direct component-reference rows |
| Shelf reference | 75 rows across six `SHELF` groups, plus four sandwich ingredient rows and four general notes |
| Source references | 19 source labels and 105 card-level text attributions |
| Commercial identifiers | Zero explicit recipe-level sales PLUs. The 11 SAP codes belong to a separate store-shelf ingredient list. Unique sales SKUs remain unknown. |

Counts come from the factory declarations at HTML lines 217–721, the card and ingredient helpers at 766–843, and timer rendering at 1017–1024. Reproduce with `node tools/audit/inspect-legacy-data.cjs`. [Data model analysis](04_DATA_MODEL_ANALYSIS.md).

Local Chrome passed 14 of 14 smoke checks, including rendering all 105 embedded card routes, and exercised normal category and ingredient navigation, checklists, batch selection, search, font settings, parallel timers, JSON import/export and synthetic PDF handling. The feature inventory classifies 12 as working, 21 as partially working, one as unverified, and four as unimplemented. The page can continue browsing while its already-loaded document is open. Timers disappear on reload, search omits `ё`→`е` normalization and sales PLUs, and shelf tables overflow tested phone widths. Imported data also reaches unsafe markup sinks through shallow validation. Browser checks used ordinary inputs. Static security review traced the import and render paths. [Legacy code audit](02_LEGACY_CODE_AUDIT.md), [feature inventory](03_FEATURE_INVENTORY.md), [UI/UX audit](09_UI_UX_AUDIT.md).

## Highest-priority open issues

| ID | Verified discrepancy | Pending owner decision |
| --- | --- | --- |
| CF-01 | Cut jalapeño is described as 12 h in the preparation card and 36 h in the shelf table, both at +2…+6 °C. HTML lines 367–369 and 688–689. | Applicable approved holding time, start event and labeling. |
| CF-02 | Dressed rice is described as held in a switched-off cooker or covered container. The shelf row describes it `на подогреве` while the condition chip renders +15…+25 °C. HTML lines 509, 513–516, 689, 698 and 970–973. | Applicable holding method, conditions and equipment scope. |
| CF-03 | Some trout ingredient routes display salmon shelf rows and the salmon/eel defrost procedure. HTML lines 415–417, 427–429, 684, 709–711, 800–831 and 895–903. | Which approved procedures apply to trout and how to identify the relevant material. |

The audit also documents mismatched linked preparation specs, unverified sauce identity, yield labeling, and arithmetic differences. All approved operational values for the three critical findings remain **UNVERIFIED**. The four expected filename codes, including the two Mexican pizza titles, remain candidate identifiers until the corresponding files and pick list are inspected. [Conflict register](07_DATA_CONFLICTS.md), [Excel analysis](05_EXCEL_ANALYSIS.md), [PDF analysis](06_PDF_SOURCE_ANALYSIS.md), [image and QR inventory](08_IMAGE_QR_INVENTORY.md).

## Architecture and next phase

Use a modular TypeScript PWA with native HTML/DOM controls and Vite. Its local-first workflows fit the current catalog, search, render, document and timer scope. Use validated, versioned data releases, IndexedDB for transactional state and local documents, and a service worker with Cache Storage and a manifest for offline relaunch after provisioning. Approved static HTTPS can serve the first version if it meets access and retention rules. A custom backend decision should follow confirmed centralized requirements. Persist timer deadlines for restoration and verify screen-lock and suspension behavior on supported devices before committing to a critical timer workflow. [Architecture proposal](10_ARCHITECTURE_PROPOSAL.md).

Phase 02 should recover the local source originals, inspect every page and worksheet, and establish approved PLU, assortment, recipe and safety mappings for the pilot. Product operations and food safety must approve data scope and resolve or exclude conflict-affected facts. IT must confirm local retention, distribution, and supported device conditions. Application implementation follows those decisions and validation of the pilot data contract. [Implementation roadmap](11_IMPLEMENTATION_ROADMAP.md).
