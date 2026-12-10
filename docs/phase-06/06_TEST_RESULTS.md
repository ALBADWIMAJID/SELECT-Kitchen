# Phase 06 test results

Production release 0.6.0 was verified on loopback at `/` and `/kitchen/`. The standalone build is ready for approved static hosting. Installation and system integration on physical Android and iPhone devices are pending.

| Check | Result |
|---|---|
| TypeScript, ESLint, production build and publication audit | Passed |
| Vitest | 42 passed |
| Playwright Chromium against production | 53 passed, including 18 PWA cases |
| Original source inventory | 14 files and containers verified |
| Phase 02 source checks | 24 passed, 2 owner-dependent checks skipped |

Browser tests verified all cached assets against their SHA-256, offline cold startup, all 75 product routes and 105 card routes, unvisited images and QR codes, storage repair, and failed-install recovery. An update fixture changed the HTML, client bundle and review digest together. Failed preparation preserved release A. Explicit activation loaded B offline with favourites and text scale intact. The second tab kept its original recipe and verified resources until it opted to reload.

All 12 PDFs returned their original cached bytes with `application/pdf`. The unvisited sample downloaded under its original filename with the server disconnected. Chromium returned `206` with the requested bytes and `416` for an unsatisfiable range. Desktop Chrome 158.0.8127.108 reported zero installability errors and rendered an unvisited receipt guide in its native PDF viewer after the server disconnected. Playwright's headless Chromium shell captures the document page and its viewer frame. [Document page](screenshots/10-offline-document.png) · [Native Chrome viewer](screenshots/13-native-chrome-pdf.png)

Chromium checked widths from 320 to 1440 CSS pixels and the three supported text scales. The test suite also exercised browser installation hooks and the iPhone instructions using an emulated user agent. [Download](screenshots/03-offline-download.png) · [Ready](screenshots/04-offline-ready.png) · [Update](screenshots/06-update-available.png) · [Offline recipe](screenshots/08-offline-recipe.png) · [iPhone help](screenshots/12-iphone-installation-help.png)

A Windows WebKit 26.0 smoke test with iPhone 13 emulation verified a cold launch, reload, recipe photograph and PDF byte range after disconnecting the server. Playwright's offline toggle produced an internal error in that WebKit build, so the smoke test used a real connection drop from the loopback server.

## Measured payload

| Resource group | Decoded bytes |
|---|---:|
| HTML shell | 1,554 |
| Application JavaScript | 173,515 |
| CSS | 23,735 |
| Local fonts | 59,948 |
| Data and observation JSON | 3,438,640 |
| Photograph derivatives | 1,315,684 |
| QR images | 64,540 |
| PDF documents | 6,355,280 |
| Icons | 45,251 |
| Web app manifest and font license | 5,192 |
| **Offline payload and resource count** | **11,483,339 bytes across 241 assets** |

The full build has 243 files and 11,584,163 bytes, including the worker script and diagnostic inventory. Cache Storage also stores a small completion record. The inventory accounts for asset bodies before transport compression and browser storage overhead.

On the test computer, preparation took 3,580 ms in a single-test run and 10,849 ms during the parallel suite. Offline cold startup took 512–745 ms. Exact-PLU search took 85–406 ms from filling the field to observing its result. These are local Chromium samples.
