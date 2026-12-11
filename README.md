# SELECT Kitchen Assistant

A mobile-first Russian kitchen reference application for management review. The authorized release includes the commercial catalogue, original recipes and reference cards, product photographs, QR codes, shelf-life and assortment data, and the document library. Operational approval remains pending.

## Run locally

Use Node 24.11 or later in the 24.x line and npm.

```powershell
npm ci --ignore-scripts --no-audit --fund=false
npm run dev
```

Open [the local app](http://127.0.0.1:5173/). For the built app, run `npm run build` and `npm run preview`, then open [the local preview](http://127.0.0.1:4173/). The server binds to loopback. Review assets and the pinned identity snapshot are in the private repository, so a checkout can build and run without source extraction.

The production preview supports local offline testing. Open **Настройки → Работа офлайн** and wait for **Доступно без интернета** before disconnecting. Testing installation on a phone requires a reachable, approved HTTPS host. [Offline installation and hosting guide](docs/phase-06/04_INSTALLATION_GUIDE.md)

## Validate

```powershell
npm run typecheck
npm run lint
npm test
npm run build
npx playwright install chromium --only-shell
npm run test:e2e
node tools/migration/benchmark.ts
```

Reproduce the reviewed pack with `python -B tools/migration/build_review.py --check` using Python 3.13, Pillow 12.1.0 and pypdf 6.4.2. Run the same command without `--check` to regenerate the app release from reviewed staging and the original source files. The text-only receipt PDF is pinned and available in the checkout. The full Phase 02 source-integrity suite requires the local original receipt PDF, which contains sign-in and transaction screenshots.

```powershell
python -B tools/data/source_recovery.py --verify
python -B tests/data/validate_phase2.py
npm run data:migrate
npm run data:validate
node tools/migration/capture-review.mjs
```

The app retains native DOM, TypeScript, Zod, Vite and IndexedDB. Historical instructions are read-only source material. Batch selection reads the original fixed columns. The audited build writes an offline inventory to `dist/offline-assets.json`.

[Design](DESIGN.md) · [PWA architecture](docs/phase-06/01_PWA_ARCHITECTURE.md) · [Offline coverage](docs/phase-06/02_OFFLINE_COVERAGE.md) · [Executed checks](docs/phase-06/06_TEST_RESULTS.md)
