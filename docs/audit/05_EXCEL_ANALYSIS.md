# 05 – Excel assortment and store analysis

**MISSING.** The expected `Кластеризация_итог_ С ассортиментом по УА.xlsx` and any alternate workbook are absent from the workspace. The recursive [source inventory](01_SOURCE_INVENTORY.md) found one HTML file. Workbooks found and worksheets inspected are both zero. The expected workbook's actual worksheet, row, and product counts are unknown.

## Available related evidence

| Topic | What the HTML establishes | Traceable reference |
| --- | --- | --- |
| Product categories and subcategories | UI grouping includes `Пиццы`, `К-пицца` and `Тесто ПФ` under `Пицца`. The `k` tab has three named recipe entries. | `pamyatka-povara (6).html`, lines 217–225 and 267–279 |
| Product records and sales identity | Recipe `id` is a route key. The 99 recipe records carry no sales PLU field or active assortment/store mapping. | HTML lines 228–649 and 766–767, and [data model analysis](04_DATA_MODEL_ANALYSIS.md) |
| SAP identifiers | The sandwich guide lists 11 SAP-coded retail ingredients, including bread, turkey products, mustard and tuna. These are ingredient references. | HTML lines 671–677 |
| Local exceptions | The shelf table describes frozen pizza dough `для СМ в тестовом формате`. Its scope text gives neither store IDs nor membership criteria. | HTML lines 692–693 |

## Worksheet and business checks

| Requested verification | Status and evidence required |
| --- | --- |
| Worksheet names, visibility, headers and populated ranges | **MISSING.** Inspect every worksheet, including hidden worksheets where available. Record first and last populated cells, multilevel headers, hidden rows and columns, and merge ranges. Metadata dimensions alone cannot establish populated row counts. |
| Formulas and data quality | **MISSING.** Record formula cells, cached values, blank meaningful fields, duplicate keys and duplicate rows. Preserve raw cell type and displayed text for identifiers. |
| PLUs, names, prices, store IDs and SAP codes | **MISSING.** Record column meanings and evidence for shared or distinct identifier namespaces. Keep product PLUs, ingredient SAP codes, and store identifiers in their documented scopes. |
| Store names, address programs and display cabinets | **MISSING.** Capture any explicit worksheet-level relationships, definitions, and exceptions with sheet and cell ranges. Confirm whether address and cabinet columns affect eligibility. |
| `Низкий кластер`, `Базовый кластер`, `Высокий кластер` | **UNVERIFIED.** Their business meanings, order, and possible cumulative inclusion are unknown. With the workbook, identify product rows and level columns, enumerate distinct assignments, and check set inclusion within the same product and store scope. An observed pattern still needs a rule or owner confirmation. |
| `по АП` | **UNVERIFIED.** The field definition, possible address-program relationship, eligibility conditions, and precedence are unknown. Verify against the workbook legend or an approved business rule. |
| Comparison with `Памятка_ассортимент_с_фото (1).pdf` | **MISSING.** Both sides are absent. Match by verified PLU and scope where available, and keep name-only candidates with confidence and evidence. |

Store cluster membership, display-cabinet entitlements, missing HTML products, and workbook assortment counts remain open. Obtain the actual workbook and assortment PDF, plus the business owner’s documented rules and store mapping if the files omit them. See the [reconciliation register](07_DATA_CONFLICTS.md) and [implementation roadmap](11_IMPLEMENTATION_ROADMAP.md).
