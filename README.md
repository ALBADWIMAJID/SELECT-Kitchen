# SELECT Kitchen Assistant

A local Russian-language engineering prototype for product lookup. The development release contains 75 sales identities and an index of 99 legacy recipes. Kitchen instructions require documented approval.

## Run locally

Use Node 24.11 or later in the 24.x line and npm. From the project root on PowerShell, run the commands below. The application tree includes the validated development fixture as a generated release. Regeneration requires the local Phase 02 staging files.

```powershell
npm ci --ignore-scripts --no-audit --fund=false
npm run dev
```

Open [the local app](http://127.0.0.1:5173/). The development server binds to loopback. Home, catalog, search, product detail, recipe index cards and settings are functional. Text scale and the validated release persist in a separate IndexedDB database.

## Reproduce the checks

```powershell
python -B tools/data/source_recovery.py --verify
python -B tests/data/validate_phase2.py
npm run data:migrate
npm run data:validate
npm run typecheck
npm run lint
npm test
npm run build
npx playwright install chromium --only-shell
npm run test:e2e
node tools/migration/benchmark.ts
```

For the production build, run `npm run preview` and open [the local preview](http://127.0.0.1:4173/). The browser suite launches its own loopback development and preview servers on ports 5183 and 4183. Run the build before the browser suite.

The browser source root is `app/`. The private normalized archive is generated at `data/private/phase-03/archive.json`. Only `dist/` contains the built application. No service worker, installation or deployment is configured.

Read the [architecture](docs/phase-03/01_ARCHITECTURE.md), [publication policy](docs/phase-03/04_PUBLICATION_POLICY.md), [test results](docs/phase-03/05_TEST_RESULTS.md) and [product direction](PRODUCT.md).
