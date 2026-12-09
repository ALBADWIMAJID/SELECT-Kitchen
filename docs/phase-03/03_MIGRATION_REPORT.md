# Migration results

The Phase 03 migration reads the local Phase 02 staging files, validates the source shapes and checks the pilot against its reviewed SHA-256. It reconciles the pilot against product, recipe and mapping evidence before writing the browser release. The archive retains the full legacy snapshot, locators, original evidence statuses, missing values and unresolved conflicts. A deterministic source/field/locator hash identifies each observation. A document-content revision anchors each historical procedure and step.

| Verified input or output | Count |
|---|---:|
| Original sources / PDFs / physical pages / workbook sheets | 14 / 12 / 31 / 2 |
| Sales products / recipe index / legacy card routes | 75 / 99 / 105 |
| Private observations / photos / QR records | 3,527 / 74 / 66 |
| Recipe mappings, total / candidate / ambiguous / source-supported | 67 / 55 / 8 / 4 |
| Unmatched sales products / legacy recipes | 8 / 45 |
| Exact material labels / ingredient uses / set components | 121 / 357 / 32 |
| Preset batch tables / shelf rows | 18 / 75 |
| Conflicts / unresolved critical issues | 23 / 5 |
| Approved operational values / actionable instructions | 0 / 0 |

All baseline counts matched. The private archive retains the ten external follow-ups alongside the 23 conflicts. The four source-supported recipe links refer to assembly-to-sale-portion relationships. An original route survives privately for every addressable card. Public recipe routes expose only the 99 permitted index entries.

Workbook cumulative comparison gives **40 / 57 / 65**. The guide gives **40 / 55 / 63**. Three workbook rows have the separate “по АП” classification. The private filter requires source, status and tier. The archive records 398 workbook store observations and the separate historical sandwich address-program rows. Store cabinet counts grant no eligibility.

| Output | Location |
|---|---|
| Private normalized archive | `data/private/phase-03/archive.json` |
| Sanitized development release | `app/src/data/generated/pilot.json` |
| Runtime integrity pin | `app/src/data/generated/release-pin.ts` |
| Measured migration counts | [migration-counts.json](migration-counts.json) |

Run `npm run data:migrate` to regenerate the outputs locally. Run `npm run data:validate` to compute them again and compare every byte with disk. The integration suite independently deep-compares the archived legacy content with its Phase 02 input. Source extraction is unnecessary for this migration.
