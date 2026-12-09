# 01 · Source recovery

Phase 02 recovered all 14 expected originals. The original HTML is at the workspace root. The workbook and all 12 PDFs are under `SELECT_missing_sources/sources/`. All copies are readable. The PDF set contains 31 physical pages. The workbook contains two worksheets, one visible and one hidden. The linked extraction reports identify page and worksheet evidence. [Source register](../../data/staging/evidence/source-register.json) · [Workbook extraction](02_EXCEL_EXTRACTION.md) · [PDF extraction](03_PDF_EXTRACTION.md)

## Inventory and checksums

The first row is a workspace-relative path. Every other row is the exact filename under `SELECT_missing_sources/sources/`. Each checksum was verified against the Phase 02 intake bytes. The HTML checksum also matches Phase 01.

| Source filename | Bytes | Coverage | SHA-256 |
| --- | ---: | --- | --- |
| `pamyatka-povara (6).html` | 211671 | Legacy HTML | `cbaa36afd875cc42922d226fd5be4cf9e5256ef4ac4f0d57e41443acb18d86f4` |
| `Кластеризация_итог_ С ассортиментом по УА.xlsx` | 26556 | 2 worksheets | `be4ee2710821b2c7e27abc0c032fd7239e38f7fffd6c6f0341ffff5468942712` |
| `Пик лист КОК.pdf` | 1531762 | 7 pages | `f02b54256de552d66dc1d18ab54103c83824bd7af8bed7cf02213514e4af33e2` |
| `Памятка_ассортимент_с_фото (1).pdf` | 90063 | 3 pages | `5a2d1bd837f552d7c8f120eff664ff1ad2ebc66d7c27e272a13d93f18f2a5df2` |
| `Мануал сэндвичи в КОК.pdf` | 653238 | 5 pages | `0c7837313f937286029903c960e2e7da970ec20062004cbcf62559fa17627` |
| `Памятка по приготовлению шаурмы-шавермы.pdf` | 1088861 | 2 pages | `160f923674dc2629fbd4feecfd9e3d34f78b55851aae832d3d95f3061663e2d5` |
| `78039348 Пицца Мексиканская 998г.pdf` | 405610 | 1 page | `8553b36d8fc5f349faee0adf32e33f580044a0d4e554e3a4cfc39ceb2d283998` |
| `78039349 Пицца Мексиканская кусок 123г.pdf` | 398750 | 1 page | `bf2a7db7f15131a9a13e2d8a59378e8721d315caa890fb4f1a549c83cab943dc` |
| `78039478 МЛ Шаурма сырная с чеддером 216г.pdf` | 358037 | 1 page | `be75958d5a3038b00534d891171e4049131fb62e40f5e59fe9c5aecb30644f2d` |
| `78039479 МЛ Шаурма острая с халапеньо 216г.pdf` | 364007 | 1 page | `45fe5bc018888442c19da74c2e4910338dabf2c48b3494f1e519bb309acc8d67` |
| `Перец зеленый сладкий зачищенный пф.pdf` | 284441 | 1 page | `4531ed8eeaef86697059af22408fc9106acda1c0b37e3bcb065208f8e018c33f` |
| `Перец халапеньо резаный пф.pdf` | 285239 | 1 page | `a709c4b32e1d50e000d74a7ac35b3c3c6a955828ce5a13343e9cf3988772d650` |
| `Инструкция создание заявок на принтер.pdf` | 666701 | 1 page | `f8717bcc8aaea42f912099123ab69a728ad168855298597a800f7c87a05f382b` |
| `Как_создать_чек_по_заказу_инструкция_.pdf` | 1547997 | 7 pages | `b4fabde04f8249c0b8921bf457a72b49d82f17dd2d7069e375f134395d84c4d0` |

The delivery ZIP was observed at intake with SHA-256 `7e4879965f063a7aa9bc488a204b18eb6216b8da59f2f901446c4c3fed84f819`. All 13 file members matched the corresponding local copies byte-for-byte. The root ZIP was absent at the final rescan and the 14 required originals were present. The Phase 01 inventory remains historical in `docs/audit/`. The Phase 02 register records all 15 Phase 01 report digests and the archive observation. [Phase 01 inventory](../audit/source-inventory.json) · [Phase 02 register](../../data/staging/evidence/source-register.json)

## Authority and remaining gaps

| Role | Evidence used for | Scope requiring confirmation |
| --- | --- | --- |
| Six technical cards | Ingredients, gross and net mass, process, equipment settings, output and storage | Product identity where a PLU field is blank, effective dates, revisions, equipment/site applicability and approvals |
| Assortment workbook and illustrated assortment guide | Printed PLUs, catalogue and store observations, product cluster levels, address-program markers and guide rules | Effective commercial values, store eligibility and how to reconcile scope differences |
| Pick list | Printed PLUs, product titles, original photos and label/QR evidence | Product-region applicability, payload interpretation and publication rights |
| Preparation or operating guides | Illustrated preparation, packaging, surface-level kitchen workflow and informational procedures | Publication and applicability approval, particularly where a technical card and guide differ |
| Legacy HTML | Historic recipe records, timers, batch/ingredient rules and implementation behavior | Owner approval for operational reuse |

Recovery closes the original file availability gap. The recovered bundle still lacks an applicable dressed-rice standard, an explicit trout defrost rule, complete product-specific preparation coverage, and a current store-to-cluster or address-program assignment. `Мануал сэндвичи в КОК.pdf` p. 2 lists 21 store SAP codes for a historical sandwich program. Current eligibility remains unverified. Acquiring original bytes establishes evidence availability. Operational approval is recorded separately. [Assortment reconciliation](05_ASSORTMENT_RECONCILIATION.md) · [Updated conflict register](06_UPDATED_CONFLICT_REGISTER.md)

Reproduce the inventory verification with `python tools/data/source_recovery.py --verify`. The command verifies the current byte baseline and existing Phase 01 report digests.
