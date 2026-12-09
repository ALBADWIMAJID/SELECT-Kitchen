# Implemented components

| Component | Behavior | Location |
|---|---|---|
| App header and adaptive navigation | Direct search, active item, mobile bottom bar and desktop rail | `app/src/app/app-shell.ts` |
| Search field | Native labelled input, clear button and return focus | `app/src/shared/components.ts` |
| Category and product cards | Exact associated photography, PLU, label, full-surface link | `app/src/app/app-shell.ts`, `app/src/features/catalog/views.ts` |
| Product photo | Stable frame, lazy thumbnails, exact alt text, missing and load failure handling | `app/src/features/catalog/product-image.ts` |
| Product detail | PLU copy, observed commercial title mass, QR, candidate link and original source | `app/src/features/catalog/views.ts` |
| Recipe card | Ingredient rows, ordered steps, fixed batch selector, source flags and related products | `app/src/features/reference/recipe.ts` |
| Shelf, assortment, pick-list and document controls | Source/category filters, data disclosures and local PDF/QR viewers | `app/src/features/reference/library.ts` |
| Review and status UI | Text and icons, copy and persistence feedback, source evidence details | `app/src/shared/components.ts`, `app/src/features/reference/recipe.ts` |
| Text scale and favourites | Native radios, pressed state and IndexedDB persistence | `app/src/app/app-shell.ts`, `app/src/persistence/database.ts` |
| Loading, error and empty states | Announced loading/result feedback and contextual retry or link | `app/index.html`, `app/src/app/main.ts`, `app/src/features/search/view.ts` |

The project uses native controls and authored SVG outline glyphs, with no external icon runtime. The font comes from the official Google Fonts Golos Text v7 Cyrillic and Latin distribution. The build includes the original SIL Open Font License. [Golos Text](https://github.com/googlefonts/golos-text) · [Font license](../../app/src/assets/fonts/OFL.txt)
