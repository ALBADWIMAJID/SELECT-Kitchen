# Executed verification

Local Windows run on 2026-12-09 with Node 24.11.1, npm 11.6.2 and the locked dependencies. Both the development application and production preview launched on loopback. The final production browser suite completed in 11.4 seconds.

| Suite or gate | Passed | Failed | Skipped |
|---|---:|---:|---:|
| Existing Phase 02 data validation | 24 | 0 | 2 |
| Phase 03 Vitest unit and integration tests | 37 | 0 | 0 |
| Phase 03 Playwright browser tests | 10 | 0 | 0 |
| **Total** | **71** | **0** | **2** |

The two skips require current store assignment evidence and documented operational approval. All 14 original source checksums and all 15 Phase 01 report checksums matched before implementation and after the final build.

## Data and persistence

Migration, deterministic output verification, TypeScript strict checking and lint passed. Tests covered malformed nested data, duplicate and missing references, namespaces, incompatible versions, unsupported units, measurement bounds, mismatched approval scope, private field injection, title tampering, malformed JSON and size limits. Real-data migration checks included full legacy parity, all 105 routes, all five critical exclusions, original preset tables, unmatched records, source locators, ingredient and assortment queries.

Isolated database tests exercised valid activation, reload, invalid candidates, a quota failure during the last write, an asynchronous abort, denied database access, version mismatch and corrupt stored data. The last valid snapshot survived rejection. Browser tests restored the real release from IndexedDB with the network data request disabled. Text scale persisted after reload.

## Search and browser

The local Node benchmark queried 174 metadata entries. Ten queries covered exact PLU, exact title, common substrings, Russian case, whitespace, variants, category and no results. Following 1,000 warm-up lookups, 20,000 timed lookups took **420.04 ms** in aggregate. Per-query median was **0.0179 ms**, p95 **0.0374 ms**, and maximum **0.5149 ms**. These measurements cover the search engine on this workstation. Rendering, device startup and physical phone performance need separate measurements. Reproduce with `node tools/migration/benchmark.ts`.

Chromium exercised 320, 360, 390, 430, 768 and 1440 CSS pixels. Each width covered opening the application, the development warning, browsing 75 products, form filtering, title and PLU search, a product card, back navigation, 115% and 130% text, reload, a missing SKU, an invalid route and a legacy recipe index card. The default scale was 100%. The flows detected zero uncaught browser errors, console errors or external requests. Additional tests checked an invalid bootstrap, cached-data restore, development launch and inaccessible private paths.

| Screenshot | Phone · 390 × 844 | Desktop · 1440 × 900 |
|---|---|---|
| Search | [Phone search](screenshots/search-390.png) | [Desktop search](screenshots/search-1440.png) |
| Product | [Phone product](screenshots/product-390.png) | [Desktop product](screenshots/product-1440.png) |

These are local browser captures. Physical-device, offline shell and installed-PWA tests remain outside this phase.

## Build and preservation

`npm run build` succeeded. The audit verified exactly four outputs totaling **136,049 bytes**. HTML was 948 bytes, CSS 4,413, JavaScript 103,934 and the digest-verified pilot JSON 26,754. Rollup removed two misplaced optimizer annotations in Zod dependency comments. Browser checks passed on that output. The packaging dry run listed only the four build files, package.json and README.md.

The initial Phase 02 suite passed on the historical workspace. After application build-out, its recursive discovery treated application/dependency HTML as new intake, and V24 assumed a build directory could never exist. Two compatibility changes preserve the original checks in the expanded workspace. `tools/data/source_recovery.py` excludes application, dependency and generated-output trees during intake discovery. `tests/data/validate_phase2.py` verifies private asset paths, rejects public copy directories and requires the complete Phase 03 build audit when `dist/` exists. All original intake digests, extraction and reconciliation rules, and recorded Phase 01/02 reports were preserved. The post-build Phase 02 suite passed.
