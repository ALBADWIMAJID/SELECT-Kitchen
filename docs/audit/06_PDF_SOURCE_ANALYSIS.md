# 06 – PDF source analysis

**MISSING.** The recursive workspace scan found zero PDFs. Twelve PDF names appeared in the brief, and zero PDF pages were available for native extraction, page rendering, orientation correction, table inspection, OCR, or QR analysis. The page count, approval, revision and authority of each expected document remain unknown. The intended roles below follow the file titles and the brief. Source coverage is recorded in the [inventory](01_SOURCE_INVENTORY.md).

| Expected PDF | Intended role | Available HTML evidence and page-level status |
| --- | --- | --- |
| `Пик лист КОК.pdf` | Pick list | No verified pick-list rows or sales PLU mappings. PDF pages unavailable. |
| `Памятка_ассортимент_с_фото (1).pdf` | Assortment and photo reference | The HTML categories describe its own catalog, lines 217–225. PDF pages, photos and any QR symbols unavailable. |
| `Мануал сэндвичи в КОК.pdf` | Preparation and operational guide | Candidate text counterpart in `SAND_INFO`, lines 652–679. PDF pages unavailable. |
| `Памятка по приготовлению шаурмы-шавермы.pdf` | Preparation guide | Candidate text counterpart in finished shawarma/shaverma cards, lines 346–361. PDF pages unavailable. |
| `78039348 Пицца Мексиканская 998г.pdf` | Candidate official technical card, whole product | `pz-mexican` shows a 998 g card weight, lines 246–249. The filename code and PDF title, weights, process, and approval remain unverified. PDF pages unavailable. |
| `78039349 Пицца Мексиканская кусок 123г.pdf` | Candidate official technical card, portion | The HTML describes cutting a whole pizza into eight pieces, line 248. The filename code and 123 g portion weight remain unverified. PDF pages unavailable. |
| `78039478 МЛ Шаурма сырная с чеддером 216г.pdf` | Candidate official technical card | `sw-cheese` is a combined-name 216 g HTML card, lines 358–361. The filename code and corresponding formulation remain unverified. PDF pages unavailable. |
| `78039479 МЛ Шаурма острая с халапеньо 216г.pdf` | Candidate official technical card | `sw-spicy` is a combined-name 216 g HTML card, lines 354–357. The filename code and corresponding formulation remain unverified. PDF pages unavailable. |
| `Перец зеленый сладкий зачищенный пф.pdf` | Candidate semifinished product technical source | The HTML mentions sweet green pepper strips in the pizza recipe and a shelf row for cleaned green pepper, lines 247–248 and 687. PDF pages unavailable. |
| `Перец халапеньо резаный пф.pdf` | Candidate semifinished product technical source | The HTML preparation and shelf entries differ, lines 367–369 and 689. PDF pages unavailable. |
| `Инструкция создание заявок на принтер.pdf` | Printer request operating instruction | Document contents, workflow and link targets unavailable. PDF pages unavailable. |
| `Как_создать_чек_по_заказу_инструкция_.pdf` | Order receipt operating instruction | Document contents, workflow and link targets unavailable. PDF pages unavailable. |

All line references in the table are to `pamyatka-povara (6).html`. Lines 1188–1246 show a local IndexedDB document store and blob viewer. Lines 1281–1291 show that documents enter the store only through user import. The source ships zero PDF payloads. Version `2.0` and date `2026-12-07` are factory dataset metadata at line 721. PDF approval dates and revisions remain unknown.

## Source recovery and extraction fields

When originals are locally available, record the physical PDF page number for each fact and the printed page number where different. Check the title, issuer, effective scope, revision, and approval fields before identifying official technical cards. Run native extraction locally, render pages that need visual inspection, verify orientation and table alignment, and record uncertain or illegible values. Mark OCR-derived values and verify critical fields directly against the page.

Maintain separate source fields for `Масса брутто`, `Масса нетто`, `Масса готовой продукции`, `Выход готового блюда`, `Вес продажи`, `Срок годности` and `Условия хранения`. Keep ingredient identities, losses, process steps, dimensions, operating temperatures and durations, packaging, photo locations, and QR locations linked to the applicable page and product or material state. Keep operational instructions in their own reference class. See [conflicts](07_DATA_CONFLICTS.md) and the [image/QR inventory](08_IMAGE_QR_INVENTORY.md).
