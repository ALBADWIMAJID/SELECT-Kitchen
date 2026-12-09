# SELECT Kitchen Assistant

Read [PRODUCT.md](PRODUCT.md), the [architecture](docs/phase-03/01_ARCHITECTURE.md), [domain contracts](docs/phase-03/02_DOMAIN_MODEL.md) and [publication policy](docs/phase-03/04_PUBLICATION_POLICY.md) before changing this application.

- Preserve original HTML, PDFs, workbook, Phase 01 reports, Phase 02 evidence, scripts and extracted assets. Investigate checksum differences at their source.
- Use the existing staging datasets for local migration. Preserve printed Russian text, string PLUs, SAP codes, recipe IDs, legacy routes and separate preparation states. Keep missing or ambiguous values explicit.
- Keep the interface in Russian. Design mobile-first with accessible native controls, keyboard focus, readable text and one-handed navigation.
- Keep rendering, repository queries, persistence and domain validation separate. Justify additional dependencies with a specific need.
- Keep all internal sources outside the application root. Publish only the fields allowed by the reviewed development release policy. Never bypass the policy or transmit internal materials.
- Preserve operational exclusions. Software changes cannot grant approval, resolve food-safety conflicts, invent catalog values or turn candidate links into instructions.
- Run the applicable validation, type checks, lint, unit/integration tests, build audit and browser tests after changes. Report the executed results and owner-dependent gaps.

## Git workflow

Use `develop` for implementation and reserve `main` for reviewed stable milestones. After every completed implementation task:

1. Review `git status`, `git diff` and new files. Run the tests and validation relevant to the change.
2. Inspect changed files for confidential company material, including real identifiers in tests, screenshots, QR payloads, private datasets, reports and credentials. Keep unrelated changes local.
3. Stage only reviewed task-related paths by name. Inspect `git diff --cached` before creating a descriptive Conventional Commit.
4. Push validated work to `origin/develop`. Never push confidential files, credentials, unrelated changes or a milestone with failed validation. Preserve remote history.
5. Verify the commit hash on GitHub against the local commit. Report the branch, commit hash and push status.

The GitHub checkout contains the reviewed application source and release checksum. The pilot JSON, private staging inputs, internal reports and tests with real catalog examples are local materials. A fresh checkout needs the corresponding authorized pilot for application launch and the private inputs for the full build audit and data validation. Keep them out of Git.
