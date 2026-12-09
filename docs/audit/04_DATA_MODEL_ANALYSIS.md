# 04 · Legacy data model analysis

## Scope and method

The legacy source is [pamyatka-povara (6).html](../../pamyatka-povara%20%286%29.html). Source line numbers below refer to that file. **VERIFIED** describes the observed legacy representation or a result derived from it. **INFERRED** marks an interpretation of legacy fields. **CONFLICT** marks divergent evidence in the HTML. **MISSING** marks an absent source or field. **UNVERIFIED** marks an operational or commercial interpretation awaiting evidence.

Run `node tools/audit/inspect-legacy-data.cjs` from the workspace for the counts and integrity checks. Add `--details` for individual timer steps, ingredient normalization collisions, source attributions, shelf lookup results, explicit component links, and input sums. The [script](../../tools/audit/inspect-legacy-data.cjs) reads the fixed workspace HTML and evaluates its factory declarations and ingredient lookup helpers. It excludes browser startup, event handlers, storage, and imported files. Audited with Node v24.11.1. The baseline describes the bundled dataset. A user's imported browser dataset can differ.

## Verified dataset counts

| Measure | Count | Counting rule and HTML evidence |
|---|---:|---|
| Categories | 7 | Keys in `CATS`, lines 217–225. |
| Subcategories | 16 | Parent-scoped `tabs` tuples. Fifteen contain recipe records, and `Правила и полка` contains three `SAND_INFO` cards. Lines 217–225, 228–649, 652–679, 1067–1089. |
| Recipe records | 99 | Entries in `RECIPES`, lines 228–649. |
| Finished-product and set recipe cards | 61 | Cards outside `pf`, all with a displayed `weight`. Includes 11 set-composition cards. Lines 228–649. |
| Semifinished and prep-process cards | 38 | Cards under `pf`, including alternative patty methods and reheat procedures. Distinct semifinished outputs cannot be counted without product identifiers. Lines 282–288, 303–343, 364–384, 509–582. |
| Other cards | 6 | Three sandwich operational cards with eight blocks and three defrost procedure cards. Lines 652–679, 705–716. |
| Addressable cards | 105 | Concatenation via `allCards()`, lines 766–767. |
| Preparation step entries | 565 | 551 recipe steps and 14 defrost steps. The 11 sets carry component compositions without a `steps` field. Lines 228–649, 705–716. |
| Timer-backed steps | 44 | 43 recipe steps and one defrost step. Recipe timers comprise 35 inline and eight indexed entries. A timer-backed step can cover cooking, mixing, cooling, or thawing. Renderer selection at lines 1017–1024. |
| Ordinary recipe ingredient rows | 306 | `ing` rows without target IDs. Lines 228–649, 834–843. |
| Batch ingredient rows | 51 | `batch.rows` across 18 tables. Those tables hold fixed columns for selectable sizes. Lines 283–285, 340–342, 377–384, 509–582. |
| Ingredient labels | 122 exact, 115 normalized | 357 combined ordinary ingredient and batch rows. `baseItems()` groups by normalized label and keeps the first display label. Lines 770–774, 834–843. No authoritative count of distinct raw ingredient products is available. |
| Direct recipe component references | 32 rows, 11 targets | Set ingredients with recipe IDs in tuple position three. Lines 599–638, 991–994. |
| Shelf-life table rows | 75 | Six `SHELF` groups with 8, 8, 32, 2, 19, and 6 rows. Several rows cover multiple ingredients, process states, or time conditions. Lines 682–696. |
| Additional shelf data | 4 general notes, 4 sandwich ingredient rows | `SHELF_NOTES` and the opened-ingredient table in `info-shelf`. Lines 675–677, 697–702. |
| Defrost records | 3 procedures and 8 mixed rows | `DEFROST` has three stand-alone procedures. The `g-meat` group separately has eight product-group rows with both cut/opened and thaw durations. Additional individual shelf rows mention included defrost time. Lines 683–684, 689–693, 705–716, 1126–1132. |
| Source references | 19 catalog labels, 105 card-level attributions | 18 labels used directly by cards. The remaining `Сроки годности КОК` label has no card `src` and the `SHELF` groups have no `src` field. Lines 228–718, 1062. |
| Commercial recipe identifiers | 0 explicit PLU or sales-SKU mappings | Recipe IDs are app routes. The separate sandwich guide has 11 distinct SAP codes for store-shelf ingredients. A count of unique sellable SKUs is **UNVERIFIED**. Lines 228–649, 671–677, 766–767. |

| Category | Subcategories and records | Total recipe cards |
|---|---|---:|
| Пицца | Пиццы 9, К-пицца 3, Тесто ПФ 1 | 13 |
| Бургеры | Рецепты 2, Заготовки ПФ 13 | 15 |
| Шаурма · Шаверма | Шаурма 4, Заготовки ПФ 6 | 10 |
| Сэндвичи КОК | Сэндвичи 4, Правила и полка 3 operational cards | 4 |
| Боулы | Рецепты 1 | 1 |
| Роллы | Роллы 15, Запечённые 7, Заготовки ПФ 18 | 40 |
| Онигири · Сеты · Буррито | Онигири 3, Сеты 11, Буррито 2 | 16 |

Timer seconds and counts are 15 × 5, 60 × 1, 180 × 11, 210 × 1, 240 × 1, 300 × 14, 600 × 1, 720 × 1, 900 × 1, 1020 × 1, 1800 × 6, and 2700 × 1. This counts occurrences across the expanded records, including reused `BAKE` and `SALAM` objects. HTML lines 198, 211, 228–649, 705–716, 1017–1024.

## Existing entities and relationships

| Entity or container | Shape and relationships | HTML evidence |
|---|---|---|
| `FACTORY` and active `D` | Envelope with `version`, `date`, `cats`, `recipes`, `sandInfo`, `shelf`, `shelfNotes`, `defrost`, `sources`. Factory metadata is `2.0` and `2026-12-07`. Source approval and effective dates are **MISSING**. | 718–753 |
| `CATS` | Keyed record of display `title`, `emoji`, `color`, and `[tabId, label]` tuples. A tab ID is scoped to its category. `cat + tab` locates a category list. `defrost` is injected as a synthetic category when `allCards()` maps procedure records. | 217–225, 766–767, 1067–1089 |
| `RECIPES` | `id`, `cat`, `tab`, `emoji`, `name`, `src`, and optional or variant-specific `weight`, `cut`, `note`, `ing`, `batch`, `steps`, `warn`, `info`, `storage`, `timers`, `calc`, `after`. Category and tab are referenced by text keys. `weight` and `cut` are display text with no unit field. | 228–649, 1091–1116 |
| Fixed ingredients and set components | `[name, quantityText, optionalRecipeId]`. The extra ID links composite recipes to component recipe cards. Other links use the runtime mappings or a raw ingredient page. Set component quantity strings represent whole or fractional portions and sometimes attach cutting instructions. | 230–232, 599–638, 981–994 |
| Batch table | `sizes`, optional `unit`, optional default slot `def`, `rows` tuples `[name, gramsBySize]`, optional `note`, and optional `extra` with `out` and `rest`. `sizes` can mean seed quantities, grams, portions, or number of units. There is one explicit output/remainder table. The other tables share a renderer that labels selected sizes `Выход`. | 282–285, 509–512, 559–562, 975–989, 1570–1579 |
| Steps, timers, instructions | Steps are strings or `{t, timer, tl}`. Separate `timers` maps integer step indexes to seconds. The inline value has precedence. Hints, warnings, and cut details also live outside `steps`. Shared constants standardize repeated text and time values. `danger:` selects warning styling. | 198–214, 303–336, 959–969, 1003–1027 |
| Storage chips | Optional `[description, CSS modifier]` pairs on recipes and defrost cards. Shared `ST_ROLL` and `ST_HOT` supply reusable strings. The storage chip data and `SHELF` have independent fields and no foreign key. | 213–214, 228–649, 705–716, 965–974 |
| `SAND_INFO` | Three operational cards comprising blocks with `h`, `p`, `quote`, `warn`, `list`, and `table`. `info-shelf` has separate `[SAP code, raw store product]` pairs and a free-text table of opened-ingredient rules. | 652–679, 1029–1040 |
| `SHELF` and `SHELF_NOTES` | Group fields `id`, `title`, `emoji`, `rows`, optional `meat`, `note`, `warn`. A normal row is `[name, conditionCode, durationText]`. A `meat` row is `[name, cut/open duration, defrost duration]`. `f` renders as refrigerated, `r` as room temperature, `z` as freezer. An unknown code also falls through to the refrigerated display. | 682–702, 970–974, 1117–1137 |
| `DEFROST` | Separate procedure cards with `id`, `emoji`, `name`, `src`, `steps`, optional `warn` and `storage`. `df-general`, `df-fish`, and `df-tobiko` receive links selected by raw ingredient text. | 705–716, 766–767, 827–833 |
| `SOURCES` and card `src` | Catalog strings and free-text attributions. No source document ID, filename field, page locator, revision, or persistent card-to-document join. `renderBaseEntry` can guess an uploaded PDF from a filename by comparing word prefixes. | 718–721, 904–921, 1062 |
| Ingredient cross-reference data | `ING_LINKS` has 37 global aliases. `ING_CTX` has nine context aliases with 15 target rules. Together they point to 32 distinct routes. `ING_SHELF` has six shelf aliases, and `ING_STOP` has nine excluded words. Global aliases have precedence over context aliases. | 770–833 |
| Derived ingredient and search indexes | `baseItems()` normalizes and groups ingredient rows, excluding linked set components. A lookup matches 140 of 357 ingredient uses to a hardcoded route and uses a raw ingredient route for 217. `INDEX` combines recipe fields, sandwich blocks, defrost text, shelf rows, and raw ingredient names for text search. | 804–843, 926–943 |
| Imported JSON, documents, and user data | `D` can be loaded from `pp_data`. `validateData` checks top-level shapes and some card fields. `normalizeData` fills missing optional datasets with factory arrays, and creates a date when absent. Checklists use stable-looking recipe IDs but positional indexes. PDF imports use IndexedDB `pp-docs`, store `docs`, keyed by filename with `{name, size, date, blob}`. Batch selections and active timers are in memory. | 723–760, 1188–1211, 1249–1291, 1394–1428, 1507–1530, 1570–1579 |

```mermaid
flowchart LR
  C[Category and tab] --> R[Recipe]
  R --> I[Ingredient or component rows]
  R --> P[Steps and timers]
  R --> S[Card storage chips]
  R --> F[Source title]
  I -->|Explicit recipe ID| R
  I -->|Normalized label and category| A[Ingredient mappings and raw ingredient page]
  A -->|Text match| L[Shelf rows]
  A -->|Name or shelf heuristic| D[Defrost procedure]
  D --> F
```

## Integrity and identity checks

- **VERIFIED**. All 105 addressable cards have unique local IDs, distinct display names after lowercasing and `ё` folding, and a `src` title present in the catalog. Category/tab routes for the recipe and sandwich cards resolve. All 32 explicit component rows and all distinct hardcoded ingredient routes resolve to an existing card or tab. Every shared factory constant has at least one lexical reference. The script checks IDs and actual route targets. HTML lines 198–225, 228–721, 766–810.
- **VERIFIED**. `Куриное филе запечённое готовое (нарезка)` appears in `g-sauce` and `g-pizza` with identical `f` and `24 ч` values. It adds a second row to the shelf total and gives two matches to a name-driven lookup. HTML lines 689, 693, 812–825.
- **VERIFIED**. Ingredient normalization merges seven pairs of distinct source labels. Examples include `Помидоры (кубик 1×1 см)` with `Помидоры (полукольца)`, `Филе форели (брусок)` with `Филе форели (слайс)`, and `Икра «Тобико масаго»` with `Икра Тобико-масаго`. Parentheses can contain real preparation attributes. `Тесто для пиццы 600 г п/ф` and `Тесто для пиццы 110 г пф` retain separate keys and share a preparation route. HTML lines 239–243, 291–297, 415–442, 770–788.
- **VERIFIED**. Across 338 fixed rows, 254 quantities are expressed in grams, 52 in pieces, and 32 as portion strings. Two gram rows use `8 г + 1 г` for divided applications. Several rows embed quantity or handling details in parentheses. All 18 batch tables have consistent column lengths and valid defaults, and the script found zero non-positive ingredient values in the analyzed factory data. All indexed timer references are in range and every effective timer value is a positive integer. Those checks establish structural validity. Operational amounts and safe timing are **UNVERIFIED**. HTML lines 228–649, 705–716, 975–1024.
- **VERIFIED**. The first seven set cards include a separate sentence about ginger and wasabi. The four remaining set cards list components and omit this sentence. The data cannot establish whether the same side items are included in each sales portion. HTML lines 599–638.
- **MISSING**. Recipe `weight` strings lack a basis such as finished-product weight, yield, nominal weight, or sales weight. Ingredient quantities lack gross/net stage, explicit recipe-level SAP links, preparation and cooking losses, and per-field provenance. There is no sale-product table, assortment/store assignment, PLU mapping, technical-card revision, or page-level field citation. HTML lines 217–225, 228–649, 671–677, 718–721.

## Quantity and semantic discrepancies

| Status | Evidence and operational meaning | HTML lines |
|---|---|---|
| **CONFLICT · UNVERIFIED** | The jalapeño preparation card states `12 ч` chilled after cutting and cites `36 ч` in the shelf table. `SHELF` displays `36 ч` for cut jalapeño. The opened-jar entry has its own `7 суток` value. No approved applicability or effective revision is available. | 367–369, 689 |
| **CONFLICT · UNVERIFIED** | The dressed rice procedure says to transfer cooled rice to a switched-off cooker or covered container with a 12-hour label. The shelf row names rice `на подогреве`, uses `r` (rendered `+15…+25`), and also gives `12 ч`. The notes identify the heating condition with a rice cooker or thermos. The intended condition is unresolved. | 509–516, 689, 698, 970–974 |
| **VERIFIED · UNVERIFIED applicability** | `Филе форели` is aliased to `лосось`. The lookup returns `Лосось п/ф` and a grouped list of mixed semifinished products with a score of 1 for both, and surfaces the `Лосось и угорь` defrost card. Species, ingredient state, and the procedure's operational applicability require separate verification. | 684, 691, 709–711, 800–833, 895–901 |
| **VERIFIED · UNVERIFIED applicability** | All three `К-пицца` cards list a 110 g dough ball. The global alias routes that input to `Тесто для пиццы — замес`, which describes 600 g balls. The `К-пицца бургер` cucumber instruction calls for 0.2–0.3 cm slices, while its global alias leads to the burger prep card specifying 0.5 cm rings. `Бекон` also globally routes to the fried bacon card, although pizza recipes generally list `Бекон` with cut specifications. Procedure identity needs explicit links. | 239–240, 268–288, 331–336, 770–790 |
| **VERIFIED · UNVERIFIED basis** | The rice batch columns select 1000–3000 g of dry rice and show 1200–3600 g water. The generic renderer calls the selected dry mass `Выход`. The recipe and separate calculator use measured cooked rice for dressing. The calculator coefficients `0.15` for сушидза and `0.009` for oil agree with the 150 g and 9 g per kilogram stated in the steps. At 1500 g, floating-point `Math.round` displays 13 g oil for a mathematical result of 13.5 g. The cooked yield and approved rounding policy are absent. | 509–516, 975–1001, 1570–1579, 1623–1628 |
| **CONFLICT · UNVERIFIED** | In `Тесто для пиццы — замес`, seven ingredient-column totals are 2524, 3780, 5048, 6304, 7572, 8830, and 10096 g. Declared outputs plus remainders are 2529, 3793, 5058, 6322, 7587, 8851, and 10104 g. Differences are +5, +13, +10, +18, +15, +21, and +8 g. The timing and measurement basis for expected remainder are absent. | 282–286, 975–979 |
| **VERIFIED · UNVERIFIED basis** | Thirteen gram-size batch tables show values labeled `Выход` that differ from their ingredient input sums, including the dry rice case. Examples for size 1000 g are `Соус «Манго» ПФ` input 1100 g, `Соус «Лава» ПФ` 1098 g, and `Замес «Запечённая форель» ПФ` 1063 g. For `Крабовый микс с креветкой спайси ПФ`, 1, 3, 5, and 10 portions have input totals 50, 150, 264, and 528 g. A difference may represent process loss, a nominal target, or an erroneous label. The dataset gives no field to identify which interpretation applies. | 340–342, 377–384, 509–516, 521–536, 559–582, 975–989 |
| **VERIFIED · UNVERIFIED basis** | Five set header weights differ from sums of portion factors multiplied by linked recipe weights, before condiments. `№ 2` gives 922 g versus 898 g, `Сумо` 396 versus 393 g, `Фукуи` 374 versus 373 g, `Лайт` 184 versus 178 g, and `Филадельфия + Снежная Калифорния` 202 versus 203 g. Set weight basis and included condiments need confirmation. | 415–434, 443–446, 491–506, 599–638 |
| **VERIFIED · UNVERIFIED default** | Shared static timers target the upper end of instruction ranges for pizza (180 s for 2.5–3 minutes), salamander cooking (300 s for 3–5 minutes), and chicken in the combi oven (720 s for 10–12 minutes). For four shawarma cards a single 15-second timer accompanies text specifying 15 seconds per side. The source supplies no separate per-side sequence or approval of default timing. | 198, 211, 312–314, 346–361, 1017–1024 |

## Recipe and sales boundaries

- **VERIFIED**. `Пицца Мексиканская` is one `pz-mexican` card, carries `998 г` and directs cutting into eight pieces. Its own storage annotation covers whole pizza and piece. A separate slice card and machine-readable sales relationship are **MISSING**. The identifiers in the audit brief are candidate external references. HTML lines 246–249.
- **VERIFIED**. Four distinct variant cards cover chicken, mini, cheese with cheddar, and spicy with jalapeño. Each display name uses both `Шаурма/шаверма`. Separate sales identities and PLUs are **UNVERIFIED**. HTML lines 346–361.
- **VERIFIED**. Four sandwich cards show whole-assembly values 208, 220, 240, and 230 g and approximate triangle weights 104, 110, 120, and 115 g respectively. The sandwich guide explicitly defines one triangle as one portion. The actual retail weights and packaging-to-PLU mapping are **UNVERIFIED**. HTML lines 387–406, 659–660.
- **VERIFIED**. `К-пицца` is a `pizza` subcategory with three variants in the HTML. This establishes UI taxonomy. Assortment cluster, store applicability, and `по АП` classification are **MISSING** from the source. HTML lines 217–225, 267–279.
- **VERIFIED**. `pf-beef-oven` and `pf-beef-combi` describe equipment variants for beef patties, and the analogous chicken cards do the same. `pf-reheat-oven` and `pf-reheat-grill` describe reheating procedures. Release data should distinguish a preparation procedure, its equipment variant, and the actual semifinished output. HTML lines 303–324.

## Requirements for a versioned migration

1. Assign stable IDs to catalog products, preparation procedure variants, recipe revisions, component rows, and numbered steps. Keep external identifiers as separately typed claims with evidence and effective scope. Link product and portion identities to approved recipe revisions after reconciliation. Legacy IDs remain useful for old links. HTML lines 246–249, 303–324, 346–361, 599–638, 766–767.
2. Record typed quantity, unit, process stage, measurement basis, and source evidence. Preserve input and output quantities separately and represent split applications and per-portion counts directly. Keep verbatim source values alongside interpretations. HTML lines 282–285, 387–406, 496–505, 509–516, 559–562, 599–638.
3. Give storage, defrost, cooking parameters, warnings, and recipes distinct sourced records. Match ingredient variants and procedure applicability by explicit IDs and store/equipment scope. Await kitchen and food-safety owner verification of unresolved critical fields before publishing them as instructions. HTML lines 367–369, 509–516, 689, 705–716, 770–833.
4. Validate nested fields, reference integrity, units, step indexes, batch dimensions, and completeness before replacing active data. Commit the verified dataset and search index together. Preserve per-field source filename and page, sheet/cell, or code line along with revision and approval metadata. Keep installed datasets distinct from draft imports. HTML lines 730–753, 904–921, 926–943, 1264–1279.
