# Visual review

The baseline captures show a text-only product list, full-width navigation on desktop and a recipe page limited to identity metadata. The rebuilt screens use the same validated identities with real images, clearer source context and access to the original instructions.

| Screen | Mobile comparison | Desktop comparison |
|---|---|---|
| Home | [390 px](screenshots/comparison/home-mobile.png) | [1440 px](screenshots/comparison/home-desktop.png) |
| Catalog | [390 px](screenshots/comparison/catalog-mobile.png) | [1440 px](screenshots/comparison/catalog-desktop.png) |
| Search | [390 px](screenshots/comparison/search-mobile.png) | [1440 px](screenshots/comparison/search-desktop.png) |
| Product | [390 px](screenshots/comparison/product-mobile.png) | [1440 px](screenshots/comparison/product-desktop.png) |
| Recipe | [390 px](screenshots/comparison/recipe-mobile.png) | [1440 px](screenshots/comparison/recipe-desktop.png) |
| Settings | [390 px](screenshots/comparison/settings-mobile.png) | [1440 px](screenshots/comparison/settings-desktop.png) |

Before appears on the left. The comparison pairs use actual local Playwright captures. Mobile and desktop series also cover [the original batch columns](screenshots/11-batch-table-mobile.png), [shelf life](screenshots/12-shelf-life-mobile.png), [assortment](screenshots/14-assortment-mobile.png), [QR](screenshots/16-qr-viewer-mobile.png) and [technical documents](screenshots/17-documents-mobile.png).

Review findings led to shorter search placeholder text, a photo-first default catalogue order, the QR action beside the product identifier, an additional review banner near critical procedure steps, corrected accessible names and wrapping at 320 px with 200% text. Original photo resolution and source backgrounds remain visible. Missing photos, ambiguous mappings and limited product weight evidence are shown as source limitations.

The 85 screenshots include the baseline, final screens, edge cases and comparison sheets. Viewport captures include 320, 390, 430 and 1440 px. Browser layout tests cover nine widths and Chromium landscape. Physical-device touch and mobile PDF behavior remain unverified.
