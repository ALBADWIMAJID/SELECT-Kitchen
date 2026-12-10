# Offline coverage

Open **Настройки → Работа офлайн** and wait for **Доступно офлайн**. The download count advances as the worker verifies and stores required files. Presence of all required files and the completed-release record confirms readiness. The connection label describes the browser's network state. The offline status comes from the worker.

| Area | Available after preparation |
|---|---|
| App | Home, catalogue, local search, favourites and settings |
| Product reference | 75 products with PLUs, preparation links and variant details |
| Recipe reference | 99 recipes, 105 addressable cards and 565 original procedure steps |
| Supporting reference | 75 shelf-life records, 18 fixed batch tables, prepared ingredients, storage, assortment, pick-list and defrost |
| Images | 74 extracted photographs in two display sizes, exact photographs for 70 products and 66 reviewed original QR codes |
| Documents | All 12 reviewed PDFs, including the text-only receipt guide, and the reviewed observations journal |
| App resources | Shell, JavaScript, CSS, Golos Text, font license, web manifest and five icons |

The exact file list and decoded byte totals are generated into `dist/offline-assets.json` and reported by `npm run build`. All listed resources are eligible for offline access without a previous item visit. The browser stores the service worker through its registration. The downloadable inventory is a build diagnostic.

PDFs use the browser's built-in viewer where available. The app supplies full `application/pdf` responses and supports single byte ranges with `206` and `416` handling. **Скачать PDF** retrieves the file through the controlled page and saves it under the original filename. It works offline even when the browser's download manager fetches direct links independently of the worker. **Открыть PDF** and the download link provide alternatives when the embedded viewer is unavailable. The browser or operating system determines how it presents the file. [Document rendering](../../app/src/features/reference/library.ts)

The browser can evict data or block writes in a private window. If required resources go missing, Settings reports an incomplete copy, and **Повторить загрузку** restores the missing files when a connection is available. If Settings offers **Защитить офлайн-данные**, the browser decides whether to grant the storage request. Local app copies remain on the device until the browser or device removes them. Use the existing managed-device policy for copies of reviewed internal material.
