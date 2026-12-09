# SELECT Kitchen Assistant

Read [PRODUCT.md](PRODUCT.md), [DESIGN.md](DESIGN.md), and the [management review architecture](docs/phase-04/01_DESIGN_SYSTEM.md) before changing the app. Phase 03 reports describe the historical identity pilot.

- Preserve original and extracted source bytes, exact Russian labels, raw quantities, PLUs, SAP codes and recipe identities. Investigate checksum differences at their source.
- The owner authorized supplied project content for the local management-review app and the confirmed private SELECT-Kitchen GitHub repository. Release files come from the deterministic generator and an audited asset allowlist. Keep paths with signin or personal credentials out of release and Git.
- Keep source observation, unresolved applicability, and operational approval distinct. Make original recipes and alternatives accessible during review. Never invent missing fields, implicitly confirm candidate relationships, auto-resolve safety conflicts or start timers/calculations from conflicting values.
- Keep the interface in Russian. Design mobile-first with native controls, visible keyboard focus, readable text and safe areas. Use local licensed fonts and exact-identity photographs.
- Separate view changes, repositories, persistence and validation. Run the tests relevant to the change, including the build audit when release assets change.
- Use the locally configured Impeccable skill for manual design guidance. Capture and audit the application with local Playwright.

## Git workflow

Use `develop` for implementation and reserve `main` for reviewed stable milestones. After every completed implementation task:

1. Review `git status`, `git diff` and new files. Run the tests and validation relevant to the change.
2. Check the asset scope, repository visibility and staged contents. Exclude credentials, unauthorized information, temporary files and unrelated changes.
3. Stage only reviewed task-related paths by name. Inspect `git diff --cached` before creating a descriptive Conventional Commit.
4. Push validated work to `origin/develop`. Preserve remote history and keep operational approvals separate from source visibility.
5. Verify the commit hash on GitHub against the local commit. Report the branch, commit hash and push status.
