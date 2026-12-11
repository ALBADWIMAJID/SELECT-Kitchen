# SELECT Kitchen Assistant

Read [PRODUCT.md](PRODUCT.md), [DESIGN.md](DESIGN.md), and the [management review architecture](docs/phase-04/01_DESIGN_SYSTEM.md) before changing the app. Phase 03 reports describe the historical identity pilot.

- Preserve original and extracted source bytes, exact Russian labels, raw quantities, PLUs, SAP codes and recipe identities. Investigate checksum differences at their source.
- The owner authorized supplied project content for the local management-review app and the confirmed private SELECT-Kitchen GitHub repository. Release files come from the deterministic generator and an audited asset allowlist. Keep paths with signin or personal credentials out of release and Git.
- Keep source observation, unresolved applicability, and operational approval distinct. Make original recipes and alternatives accessible during review. Never invent missing fields, implicitly confirm candidate relationships, auto-resolve safety conflicts or start timers/calculations from conflicting values.
- Keep the interface in Russian. Design mobile-first with native controls, visible keyboard focus, readable text and safe areas. Use local licensed fonts, the supplied official SELECT artwork and exact-identity photographs. Preserve original bytes and map homepage derivatives to their source PLUs.
- Separate view changes, repositories, persistence and validation. Run the tests relevant to the change, including the build audit when release assets change.
- Use the locally configured Impeccable skill for manual design guidance. Capture and audit the application with local Playwright.

## Kitchen detail pages

- Keep product and recipe routes reading from the same structured recipe. Give the cook direct access to the ingredients and original ordered steps. Use the exact product photo above the title, or start with the title when a photo is unavailable.
- Use Golos Text for Russian, a two-column ingredient table with aligned original quantities and units, labelled storage rows, and one visible group for important notes. Verify reflow at the supported text scales.
- Keep variants, sale portions, assembly yields and candidate preparation links distinct. State unresolved cooking or storage alternatives beside the affected value. Keep filenames, reconciliation records and operational review status in Documents or Settings.

## Offline releases

- Keep the audited build inventory and worker in agreement. Verify required release bytes before showing offline readiness. Preserve working release caches and IndexedDB data during updates.
- Run production browser checks for offline access and scoped updates when routing, build output or caching changes. Keep installation and update controls in Settings and retain the recipe-first layouts. [PWA architecture](docs/phase-06/01_PWA_ARCHITECTURE.md)

## Git workflow

Use `develop` for implementation and reserve `main` for reviewed stable milestones. After every completed implementation task:

1. Review `git status`, `git diff` and new files. Run the tests and validation relevant to the change.
2. Check the asset scope, repository visibility and staged contents. Exclude credentials, unauthorized information, temporary files and unrelated changes.
3. Stage only reviewed task-related paths by name. Inspect `git diff --cached` before creating a descriptive Conventional Commit.
4. Push validated work to `origin/develop`. Preserve remote history and keep operational approvals separate from source visibility.
5. Verify the commit hash on GitHub against the local commit. Report the branch, commit hash and push status.
