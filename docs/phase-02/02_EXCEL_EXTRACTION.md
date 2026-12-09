# 02 · Excel extraction

Read `SELECT_missing_sources/sources/Кластеризация_итог_ С ассортиментом по УА.xlsx` directly through Python's ZIP and XML standard library. The source hash is `be4ee2710821b2c7e27abc0c032fd7239e38f7fffd6c6f0341ffff5468942712`. Both worksheets were inspected. The extractor reads Excel's stored value and shared-string text and preserves sheet, row, cell, storage type and style. [Workbook inspection](../../data/staging/extracted/workbook-inspection.json)

## Sheet structure

| Worksheet | State | Declared and populated bounds | Populated rows including header | Populated cells | Data rows |
| --- | --- | --- | ---: | ---: | ---: |
| `E кластеры Много лосося` | Visible | `A1:H71` | 69 | 552 | 68 |
| `Лист3` | Hidden | `A1:C399` | 399 | 1197 | 398 |

Headers are in row 1 on each sheet. The product sheet defines an autofilter over `A1:H71`. Rows 43 and 44 contain styles and zero stored values. Both sheets have zero hidden rows, hidden columns, merged ranges, formula cells, and cached formula values. The observed data rows contain values in every headed column.

## Product catalogue

| Column | Header | Extraction decision |
| --- | --- | --- |
| A | `PLU` | 68 nonempty and unique identifiers, stored as numeric General cells and emitted as exact strings. No leading zeroes appear in the stored representation. |
| B | `Наименование` | 68 distinct raw names. An explicit trailing integer gram token is present in 64 names. Missing token locators are `B54`, `B56`, `B57`, and `B60`. `massInName` preserves its original spelling and source cell. `salesWeight` remains null because the worksheet lacks a dedicated or defined sales-weight field. |
| C | `Ассортиментный кластер` | Preserve each exclusive raw value. Counts are 40 `низкий`, 17 `базовый`, 8 `высокий`, and 3 `по АП`. |
| D–F | `Низкий`, `Базовый`, `Высокий` | All 204 values are numeric General cells. They are consistent with tiered price observations, including entries for tiers below some labels in C. The workbook gives no currency, date or price definition. Each value remains an unverified price interpretation with its original heading and cell. |
| G–H | `Тип`, `УИ4` | Preserve printed product type and classification code as text. No codebook is attached. |

The workbook identifies Mexican pizza whole and slice separately at `A70:B71`. `A16:B19` and `A66:B69` distinguish the mini, regular, spicy and cheese `Шаурма` and `Шаверма` identities. `A58:C60` classifies exactly three К-пицца products as `по АП`. Reconciliation compares the workbook's raw cohort labels with the PDF's cumulative guidance. Treat a raw price column as independent of actual membership for the same tier. [Extracted products](../../data/staging/extracted/products.json) · [Assortment reconciliation](05_ASSORTMENT_RECONCILIATION.md)

## Store observations

`Лист3!A1:C1` labels `Код СМ`, `СМ название`, and `Кол-во витрин`. The 398 records contain 316 distinct store codes. Column A holds 200 numeric observations and 198 shared-string observations. Both kinds are emitted as strings, including alphanumeric codes and their zero padding. `sapCode`, `cluster`, and `addressProgramEligibility` remain null in the workbook dataset because the worksheet supplies none of those fields. Separately, `Мануал сэндвичи в КОК.pdf` p. 2 prints 21 store codes explicitly labeled SAP for its historical sandwich program. Twenty match workbook store code strings and `2572` appears only in the manual. The match does not establish a general SAP namespace for column A or current eligibility. [Assortment reconciliation](05_ASSORTMENT_RECONCILIATION.md)

Eighty-two store codes repeat. Fifty-one repetitions match the first observation in all three columns. Thirty-one codes have different cabinet counts and identical names across the two observations. Examples include `B324` at `A67:C67` and `A304:C304`, and `B327` at `A170:C170` and `A298:C298`. All source records remain in the output, including both observations for every duplicate code. The frequencies by observation are 248 with one cabinet, 126 with two, 21 with three, two with four, and one with five. There is no documented rule for resolving a repeated cabinet count or determining cluster membership from it. [Extracted store observations](../../data/staging/extracted/stores.json) · [Duplicate evidence](../../data/staging/extracted/workbook-inspection.json)

## Reproduce locally

Run `python tools/data/extract_workbook.py`. The command discovers the exact filename recursively and writes the three UTF-8 staging files linked above. Use `--workbook` to supply a workspace-relative source path or `--output-dir` to direct audit runs to a separate local folder. The extractor reads the OOXML records without opening Excel or recalculating the workbook. Its row mapper checks the known header layouts and fails explicitly if the workbook does not match them.
