# 01 – Source inventory

**VERIFIED.** At intake on 2026-12-09, a recursive local scan including hidden files found one file in the workspace. Its exact relative path is `pamyatka-povara (6).html`. It was readable and its source was reviewed. The attached Phase 01 brief is outside the workspace and served as the list of expected references. The scan found no separate JavaScript, CSS, JSON, PDF, spreadsheet, image, or project documentation files. Reproduce the scan with `python tools/audit/source_inventory.py` and verify the source baseline with `python tools/audit/source_inventory.py --verify docs/audit/source-inventory.json`. The verification excludes audit outputs and scripts.

| Field | Verified value |
| --- | --- |
| Exact filename and relative path | `pamyatka-povara (6).html` at the workspace root |
| File type and size | UTF-8 HTML, 211,671 bytes |
| SHA-256 at intake and final check | `cbaa36afd875cc42922d226fd5be4cf9e5256ef4ac4f0d57e41443acb18d86f4` |
| PDF pages / worksheets | Not applicable |
| Purpose | Self-contained Russian kitchen reference and workflow assistant |
| Available information | Inline styles and application code, recipe and preparation cards, shelf-life and defrost references, named source labels, configurable local recipe data, locally imported PDF handling |
| Extraction and inspection | Full line-numbered UTF-8 source review, targeted executable dataset extraction, local browser verification as recorded in the code and feature audits |
| Limitations | Built-in source labels lack attached source files and page references. The factory file cannot describe documents added to user-specific browser storage. Browser verification covers the environments listed in [02](02_LEGACY_CODE_AUDIT.md). |
| Relationships | `FACTORY` collects the factory datasets, including 19 source labels. `renderRecipe` and related routes expose the corresponding references. A user-supplied PDF can be stored and opened separately. |

Source anchors in `pamyatka-povara (6).html` include the document/styles at lines 1–195, the factory datasets at 197–721, card and recipe rendering at 875–923 and 1091–1116, and the PDF storage, viewing, and import code at 1188–1246 and 1281–1291. See the [machine-readable inventory](source-inventory.json).

## Expected references missing from the workspace

Each filename below appears in the supplied brief. All 13 are **MISSING**. File paths, sizes, digests, pages and worksheet counts remain unknown. The relationship column identifies intended audit use based on the brief and, where applicable, a candidate HTML counterpart. Filename similarity alone cannot authenticate a document.

| Expected filename | Type | Intended relationship |
| --- | --- | --- |
| `Кластеризация_итог_ С ассортиментом по УА.xlsx` | XLSX | Assortment, store, PLU and classification reconciliation |
| `Пик лист КОК.pdf` | PDF | Pick-list product identity and PLU reconciliation |
| `Памятка_ассортимент_с_фото (1).pdf` | PDF | Assortment, product photo and possible QR reference |
| `Мануал сэндвичи в КОК.pdf` | PDF | Candidate counterpart to sandwich operating guides, HTML 652–679 |
| `Памятка по приготовлению шаурмы-шавермы.pdf` | PDF | Candidate counterpart to shawarma and shaverma cards, HTML 346–361 |
| `78039348 Пицца Мексиканская 998г.pdf` | PDF | Expected whole Mexican pizza technical card, candidate recipe `pz-mexican`, HTML 246–249 |
| `78039349 Пицца Мексиканская кусок 123г.pdf` | PDF | Expected Mexican pizza slice technical card, related portioning step at HTML 248 |
| `78039478 МЛ Шаурма сырная с чеддером 216г.pdf` | PDF | Expected cheese shawarma technical card, candidate recipe `sw-cheese`, HTML 358–361 |
| `78039479 МЛ Шаурма острая с халапеньо 216г.pdf` | PDF | Expected spicy shawarma technical card, candidate recipe `sw-spicy`, HTML 354–357 |
| `Перец зеленый сладкий зачищенный пф.pdf` | PDF | Expected semifinished pepper source, candidate ingredient in HTML 247–248 |
| `Перец халапеньо резаный пф.pdf` | PDF | Expected semifinished jalapeño source, candidate comparison with HTML 367–369 and 689 |
| `Инструкция создание заявок на принтер.pdf` | PDF | Expected printer request operating instruction |
| `Как_создать_чек_по_заказу_инструкция_.pdf` | PDF | Expected order receipt operating instruction |

The audit also found 19 textual source labels inside the HTML. These are embedded references in the one discovered file. The original source documents are absent from the workspace. The [data model analysis](04_DATA_MODEL_ANALYSIS.md) traces how these labels are used.
