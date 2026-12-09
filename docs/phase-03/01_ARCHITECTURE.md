# Phase 03 architecture

SELECT runs as a static native DOM application. Node 24.11.1 runs the private TypeScript migration tools directly. Vite builds the browser entry under `app/`. Zod is the sole application dependency. Vitest tests contracts and repositories, fake-indexeddb supplies isolated transaction tests, and Playwright runs the built and development applications in Chromium. ESLint with typescript-eslint checks TypeScript and enforces the DOM insertion restrictions. Exact installed versions are recorded in the root lockfile.

| Path | Responsibility |
|---|---|
| `app/index.html`, `app/src/app/` | Russian entry point, initialization, guarded hash routes, focus and browser history |
| `app/src/domain/` | Strict development envelope, structural validation, relation checks, publication digest |
| `contracts/` | Browser-independent private evidence, measurement, revision, review and authorization contracts |
| `tools/migration/` | Local staging adapters, normalization, private review queries, release generation, build inspection and benchmark |
| `app/src/data/` | Sanitized release and pin, repository contracts, immutable reader views, normalized search index |
| `app/src/persistence/` | Versioned IndexedDB, atomic activation, preference and storage error handling |
| `app/src/features/`, `shared/`, `styles/` under `app/src/` | Catalog, search and product views, native DOM utilities and responsive design tokens |
| `tests/unit/`, `tests/integration/`, `tests/browser/` | Pure contracts, real-source migration, isolated database tests and local browser smoke tests |
| `data/private/phase-03/` | Restricted normalized archive. Local migration output |
| `dist/` | Four audited application files produced by the build |

The Vite root is one directory below the workspace to keep originals and private tools outside normal static serving. The application uses native HTML and DOM events with a small hash router. Routes cover home, catalog, search, product detail, a legacy recipe index detail and settings. Invalid routes and unavailable records have explicit Russian states. Dataset failures stop catalog initialization and expose a retry action.

## Data access

The in-memory Catalog opens only after release verification. It supports exact ID/PLU lookup, product form and mapping-evidence filters, recipe identity lookup and dataset version. Reads return detached records. Product form is the pilot’s available commercial classification. Recipe categories and tabs belong to recipe identities. The browser has zero published ingredient relations.

Product, recipe, ingredient, assortment, source, document, preference and timer repository contracts are defined. The private ReviewRepository supports source- and status-specific assortment, linked ingredients, document/source identity and candidate mappings. Timer state has a contract for future work. The shell reads its data through repositories.

Search indexes 75 products and 99 recipe names locally. It normalizes Unicode NFKC, case, whitespace and е/ё. It ranks exact PLU, exact product title, product prefix, product substring, verified alias, then other permitted text. Code-unit title, kind and ID comparisons break ties reproducibly. Ingredient labels and verified aliases have synthetic tests. The release contains neither as a separate published field.

## Persistence

Version 1 of `select-kitchen-phase03` creates four stores during upgrade. A transaction writes manifest and validated snapshot under the same version key and switches the active pointer. Success resolves on transaction completion. Restore reads the pointer, manifest and payload in one transaction, checks compatibility and revalidates the release. A separate preferences store persists the selected text scale. Connections close on version changes. Open, upgrade, quota, schema, invalid data and transaction failures have explicit error codes.

Local data can be restored when the bootstrap data file is unavailable. Loading the application shell still requires local serving. Document blobs, timers, checklists, service workers, installation and upstream integrations have no runtime implementations in this phase.
