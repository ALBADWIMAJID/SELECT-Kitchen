# 07 – Data reconciliation and conflict register

**MISSING.** The workbook, official candidates, pick list, preparation manuals and assortment PDF are absent. No independent-document field comparison or exact PLU join was possible. The 15 entries below are discrepancies, unresolved applicability questions, or calculation differences observed inside the available HTML. The separate external checks describe evidence still needed. All critical findings are open and their approved operational values or scope remain **UNVERIFIED**. The [machine-readable register](data-conflicts.json) records evidence values, source filenames and locations, dates, impact and verification actions.

Use exact verified PLUs once source documents are available. Keep whole products, sale portions, variants, preparations and raw material IDs separate. Keep name-only matches as candidates. Determine authority at the field level using the approval, scope, product variant, source date and applicable store or equipment. The HTML factory date `2026-12-07` records the dataset version and cannot establish the date or authority of any underlying reference. All line references below are to `pamyatka-povara (6).html`.

## Critical discrepancies

| ID | Subject | Observed values and evidence | Impact and verification action |
| --- | --- | --- | --- |
| CF-01 | Перец халапеньо нарезанный п/ф | Preparation card gives 12 h at +2…+6 °C, while the shelf row gives 36 h in the same cold condition. Both give seven days for the separately identified opened jar. The card explicitly acknowledges the discrepancy. Lines 367–369 and 688–689. | Different holding limits can be shown for the same cut material. Verify against the approved pepper card and shelf standard, including the labeling start event and applicability. |
| CF-02 | Заправленный рис для роллов | Card specifies a switched-off cooker or covered container for cooled rice, with 12 h and no measured holding temperature. The shelf row says `на подогреве`, also 12 h, while its condition code renders +15…+25 °C. Lines 509, 513–516, 689, 698 and 970–973. | The daily preparation and shelf views give incompatible holding cues. Confirm approved mode, temperature or process controls, start event and equipment scope. |
| CF-03 | Филе форели | Recipe ingredients name trout. `ING_SHELF` aliases trout to salmon, fuzzy results can include salmon or mix rows, and `defrostMatch` routes trout to `Лосось и угорь`. Lines 415–417, 427–429, 684, 691, 709–711, 800–831 and 895–903. | Rules for another material can appear in the sourced workflow. Verify trout applicability explicitly before migrating links. |

## Preparation, identity and quantity discrepancies

| ID | Severity | Subject and comparison | Impact and verification action |
| --- | --- | --- | --- |
| CF-04 | HIGH | All three К-пицца recipes require a 110 g dough portion. Their link opens the 600 g dough-ball method. Lines 269, 273, 277, 282–288 and 777. | Verify the approved 110 g portioning procedure and its relationship to the main dough batch. |
| CF-05 | HIGH | `К-пицца бургер` requires 0.2–0.3 cm pickle slices. Its global ingredient link opens `Огурец маринованный ПФ` specifying 0.5 cm rings. Lines 269–270, 331–333 and 770–788. | Verify the preparation applicable to each use and encode context-specific links. |
| CF-06 | HIGH | The tuna sandwich names `Соус майонезный для шапки п/ф`. Its link opens the baked-roll sauce, which lists roe and two cheeses. The sandwich card gives no formulation for comparison. Lines 387–389, 567–570 and 780. | Confirm sauce identity, ingredients and allergen declaration before reusing the alias. |
| CF-07 | MEDIUM | The rice batch selector gives dry-rice input grams, then the common renderer repeats them as `Выход`. The recipe and separate calculator call for measuring cooked rice. Lines 509–516, 975–989, 1570–1579 and 1623–1628. | A raw input can be mistaken for cooked yield. Confirm field definitions and label the stages separately. |
| CF-08 | MEDIUM | Across seven dough tiers, `extra.out + extra.rest` exceeds the sum of listed inputs by 5/13/10/18/15/21/8 g. Lines 282–285 and 976–978. | Obtain the approved tier table, tolerances and weight stages before reconciling. |
| CF-09 | MEDIUM | Five of 11 set weights differ from sums of linked portions before condiments. For № 2, Сумо, Фукуи, Лайт and Филадельфия + Снежная Калифорния, the respective declared/computed pairs are 922/898, 396/393, 374/373, 184/178 and 202/203 g. First-seven-set notes separately list ginger and wasabi. Lines 415, 419, 427, 431, 443, 451, 491, 495, 499 and 599–638. | Verify set-specific dimensions, component weights, garnish and packaging inclusion, and sales weight. |
| CF-10 | MEDIUM | Twelve non-rice gram-based batch tables have input sums that differ from tiers rendered as yield. For `Соус Майонезный с BBQ`, 110/548/1098 g of listed input correspond to 100/500/1000 g display tiers. Lines 340–341, 377–382, 521–534, 563–580 and 975–989. | Determine whether the inputs and yields represent distinct approved stages, with documented losses or tolerances. The [data inspection script](../../tools/audit/inspect-legacy-data.cjs) enumerates the rows. |
| CF-11 | MEDIUM | `Крабовый микс с креветкой спайси ПФ` lists 1/3/5/10 portions with respective total inputs 50/150/264/528 g. This is 50 g per portion for the first two tiers and 52.8 g for the last two. Lines 559–562. | Confirm measured portion weight and whether the larger batches intentionally include an allowance. |
| CF-12 | MEDIUM | At 1500 g of cooked rice the oil formula implies exactly 13.5 g, while JavaScript floating-point multiplication and `Math.round` display 13 g. Lines 513 and 1623–1628. | Confirm the approved rounding policy and test boundary inputs. |
| CF-13 | MEDIUM | Two mini-roll cards say 110 g each. Each lists two gram quantities totaling 120 g plus a nori sheet, and mentions edge trimming. Lines 415–422. | The difference may represent a preparation loss or separate weight basis. Verify actual finished output and sales weight. |
| CF-14 | HIGH | Pizza cards name sliced `Бекон`, but the global link opens `Бекон жареный ПФ` from burger prep. The shelf dataset separately identifies bacon and fried bacon. Lines 238–240, 272–274, 334–336, 689, 693 and 770–788. | Verify ingredient state and preparation applicability for each product before migrating the link. |
| CF-15 | HIGH | `Онигири с филе форели спайс` calls for `Замес форель спайси`, but its link opens `Замес «Запечённая форель» ПФ` containing trout and baking sauce. Lines 575–578, 589–591 and 785. | Verify the approved onigiri filling and whether the names identify the same preparation. |

## External reconciliation pending

All rows are **UNVERIFIED**. The codes in the first and third rows come only from the titles in the brief, and remain distinct candidates.

| ID | Verification topic | Established in the HTML | Missing comparison |
| --- | --- | --- | --- |
| XR-01 | Пицца Мексиканская whole vs slice, candidate codes `78039348` and `78039349` | One 998 g recipe, eight-cut instruction, and whole/slice storage note, lines 246–249. | Confirm both identifiers and the slice weight against the two expected cards and pick list. Dividing the card weight by eight cannot verify the sales weight. |
| XR-02 | Separate Шаурма and Шаверма identifiers | Four combined-name cards, lines 220 and 346–361. | Obtain both product ranges and verify scope-specific PLUs. |
| XR-03 | Cheese and spicy variants, candidate codes `78039478` and `78039479` | Separate 216 g cards with distinct ingredients and combined naming, lines 354–361. | Verify exact PLUs, ingredient masses, instructions, storage and applicability against the expected technical cards. |
| XR-04 | Sandwich preparation yield and sales weight | Four cards list 208/220/240/230 g, each described as two approximate triangles of 104/110/120/115 g respectively. The operating guide calls one triangle one portion. Lines 387–406 and 653–661. | Obtain verified PLU-specific sales weights and any approved assembly yield. |
| XR-05 | Roll weight differences across sources | Roll and set cards can be compared internally, lines 415–506 and 599–638. CF-09 and CF-13 cover bounded arithmetic findings. | Obtain technical cards, pick list and assortment. Match weight type, variant and portion scope. |
| XR-06 | К-пицца assortment class | A UI tab has three recipes, lines 217–218 and 267–279. | Determine workbook and assortment-PDF assignments and `по АП` scope. |
| XR-07 | Missing products, missing recipes and recipes without applicable PLUs | 99 recipe IDs and 11 SAP-coded retail ingredients in a separate guide, lines 228–649 and 671–677. | Join a verified sales SKU and store-assortment baseline. Missing mappings in HTML cannot determine the count of orphaned products or recipes. |
| XR-08 | Approved cut jalapeño holding limit | CF-01 records differences inside the HTML, lines 367–369 and 689. | Obtain the cut pepper technical card, shelf standard and current applicability. |
| XR-09 | Cooking temperatures and times between sources | For example, whole and К-пицца temperatures both show 300–350 °C with respective legacy bake steps of 2.5–3 and 5 minutes. Salamander and per-side shawarma instructions have their own process scope. Lines 198, 211, 270, 274, 278, 348, 352, 356 and 360. | Verify equipment, start events and timer semantics against the official cards. Differences between product types cannot establish a source conflict. |
| XR-10 | Перец зелёный сладкий зачищенный п/ф | Pizza ingredient and shelf row provide limited related evidence, lines 247–248 and 687. | Confirm material state, cutting procedure, weights, losses and applicability in the technical source. |

## Record updates

For each supplied PDF or workbook value, record the exact filename, revision, effective scope, page or worksheet and cell, raw text, normalized unit, field type, and identity-match evidence. Ask the designated recipe, food-safety, or assortment owner to sign off applicable decisions. Keep disputed values and approval decisions as separate, versioned records.
