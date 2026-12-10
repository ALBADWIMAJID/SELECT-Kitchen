# Update lifecycle

1. Publish one coherent build to the existing application scope. When the browser checks `sw.js`, a changed worker starts preparing the next release in its own cache.
2. The worker reuses matching verified resources and downloads changed or missing ones. It checks status, media type, length and SHA-256 before storing a response.
3. If all files are present, the worker writes the successful preparation date. The new worker can then wait for activation. **Настройки** shows **Доступна новая версия** when the waiting release is ready.
4. Choose **Обновить** to activate the confirmed release and reload the requesting tab when it receives the new controller. If all old tabs close first, ordinary service worker lifecycle can activate the prepared update before the next launch.
5. Active older tabs can continue using their versioned resources. Cleanup deletes obsolete SELECT caches from the same scope when the worker can do so without disrupting overlapping app windows. The worker leaves IndexedDB and caches belonging to other apps intact.

A failed download leaves the working release available. Partially stored verified files can be reused on retry. Cache entries from different release revisions are only reused after checksum validation. Existing validated snapshots, favourites and text scale stay in IndexedDB. Settings reports the app version, validated catalogue version and most recent successful content preparation. [Worker implementation](../../app/src/pwa/worker.ts) · [IndexedDB implementation](../../app/src/persistence/database.ts)

For private staging, publish each build as a unit. Serve `sw.js`, `index.html` and `manifest.webmanifest` with revalidation, and serve static files at their actual paths with appropriate MIME types. Stable review paths should revalidate so a new worker can obtain current bytes. Fingerprinted bundles can use long-lived HTTP caching. Missing files must return a real error status. [Installation and hosting](04_INSTALLATION_GUIDE.md)
