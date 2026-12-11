# SELECT design system

## Identity and hierarchy

A forest-green shell marks navigation, warm ivory holds the reading surface, and neutral frames give the original food photographs room. Lead recipe details with food identification and preparation. Use native controls and consistent text hierarchy for short kitchen interactions.

## Colors

| Tokens | Values |
|---|---|
| Forest, accent, salmon, ivory | `#24583D`, `#72A83B`, `#D69389`, `#F7F5F0` |
| Surface, text, secondary, critical red | `#FFFFFF`, `#202820`, `#59675B`, `#B42318` |
| Rail, selected rail, rail label | `#173D2B`, `#365845`, `#D5E4D7` |
| Borders, control outline, image frame | `#DEDFD4`, `#788675`, `#EBE8DE` |
| Selected, hover, pressed, disabled | `#E4EDDD`, `#EDF2E8`, `#DCE8D5`, `#E2E4DD` |
| Review ink, review background, focus | `#63451B`, `#F6E8D2`, `#1C69A2` |

Green text on the selected surface represents selection or trusted source association. Review labels use an icon and explanatory text. Source-backed association is independent of permission to use an operational value.

## Typography

Golos Text variable Cyrillic and Latin WOFF2 is hosted in the app with its OFL license. The fallback is system-ui. At 100%, page titles are 28 px, product and recipe titles 24 px, section headings 20 px, quantities 18 px, ingredient names 16 px, steps 16.4 px, and metadata 13–14 px. Labels wrap and PLUs and quantities use tabular numbers. Text scale persists at 100%, 115% and 130%.

## Layout and geometry

Spacing uses a 4/8/12/16/20/24/32/40/48 px scale at the default text size. Radii are 8 px for small states, 10 px for controls and 14 px for cards. Surfaces use borders for separation. Product grids use one column at narrow widths, two columns from 360 px and three to four on desktop. Enlarged text can reduce the column count. Ingredient and recipe text keeps a readable measure. Wide source tables scroll within labelled regions.

Phones have a compact header with search and bottom navigation for Главная, Каталог, Рецепты and Ещё. Tablets and desktop widths from 740 px have a side rail. Navigation restores the result focus and scroll position when going back from a result. Safe-area insets protect the header and bottom navigation.

## Components and states

- Outline icons support familiar navigation and status cues. Decorative icons are hidden from assistive technology. Interactive controls have text labels or accessible names.
- Catalogue photos use a contained 16:11 frame. Home uses eleven categories on white cards, two wide cards followed by three rows of three. Cards share available mobile height and reflow at large text sizes. Keep real product shapes, their source identity and a continuous card surface. Search uses small thumbnails, product detail uses the larger derivative, and only absent or failed assets show a placeholder.
- Cards are native links with full product names, PLU, category where available and relationship status. Product and recipe routes share a continuous detail view. Keep the star beside the back link. Show the real photo first, followed by the title, weight or yield, PLU copy and original QR access.
- Search contains a labelled input, clear button, announced result count, type groups and exact-PLU badge. A matching document stays separate from a matching product.
- Form, category and assortment filters use native selects. Recipe sections and source details use headings and native disclosures. The existing controls provide the subsection behavior without a custom tab widget.
- Use a two-column Состав table with a flexible name column. Right-align original quantities, keep each number with its unit and let portion instructions wrap. Show Приготовление directly after the table. Preserve step order and use compact green step numbers. The batch picker switches among actual source columns. Original QR codes sit in a white square frame with padding. Document rows provide local preview, native open and download.
- Loading has a short status message. Blank and missing data have contextual empty states. Invalid releases have a blocking error and retry. Settings carries the overall review status. Documents retains source references and reconciliation records. Put specific conflicting times, temperatures and preparation details beside the affected instruction.
- Primary input and button targets are at least 44 CSS pixels. Focus is visible, async status uses native live regions, and 150 ms color transitions respect reduced motion.

## Recipe details

At 390 px use a contained photograph about 168 px high for wide dishes and 195 px for compact ones. Use the whole product for a whole-pizza recipe and the exact PLU for a sales portion. Text-first preparation cards reserve no photo space. Keep single-column reading width on desktop.

Use real Golos variable weights of 680 for titles, 660 for headings, 500 for ingredient names, 630 for numbers, 530 for units and 440 for preparation text. Use tabular numerals, 1.45 line height for names and 1.56 for steps. Across all three text sizes keep link targets and unabridged names usable.

Put labelled Хранение rows after the instructions. Group the original restrictions and notes together under Важно, always expanded. Fixed batch recipes show the selected composition before the steps and keep the full table below. Explicit set components link directly. Candidate preparations disclose uncertainty before navigation. Keep distinct product variants available through compact links.

## Offline and installation

Use the existing Settings surface for concise connection, readiness and update information. Use native progress and actual verified file counts for preparation. Keep install and update actions context-aware. The header and rail use the official SELECT vector lockup on white. Installation icons use the official short mark on its supplied turquoise field. [PWA installation and hosting](docs/phase-06/04_INSTALLATION_GUIDE.md)

[Implemented components and accessibility checks](docs/phase-04/05_COMPONENT_INVENTORY.md)
